// AutoFill Pro v1.0 - Popup Script

var $ = function(id) { return document.getElementById(id); };

// ── Parse card data line ──
function parseCard(line) {
  line = line.trim();
  if (!line || line.indexOf('|') === -1) return null;
  var p = line.split('|');
  if (p.length < 11) return null;
  var num = p[0].replace(/\s/g, '');
  return {
    id: num.slice(-4) + '_' + Date.now(),
    number: num,
    month: p[1].padStart(2, '0'),
    year: p[2],
    cvv: p[3],
    name: p[4].trim(),
    address: p[5].trim(),
    city: p[6].trim(),
    state: p[7].trim(),
    zip: p[8].trim(),
    country: p[9].trim(),
    phone: p[10].trim()
  };
}

// ── Detect card type ──
function cardType(num) {
  if (num.startsWith('4')) return 'visa';
  if (num.startsWith('5[1-5]') || num.startsWith('2[2-7]')) return 'mastercard';
  if (num.startsWith('3[47]')) return 'amex';
  if (num.startsWith('6011') || num.startsWith('65')) return 'discover';
  return 'default';
}

// ── Mask card number ──
function maskNum(num) {
  return '•••• ' + num.slice(-4);
}

// ── Show toast ──
function showToast(msg) {
  var t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(function() { t.classList.remove('show'); }, 1500);
}

// ── Load cards from storage ──
async function loadCards() {
  var data = await chrome.storage.local.get(['cards']);
  return data.cards || [];
}

// ── Save cards to storage ──
async function saveCards(cards) {
  await chrome.storage.local.set({ cards: cards });
}

// ── Render card list ──
async function renderCards(filter) {
  var cards = await loadCards();
  var list = $('cardList');
  var count = $('cardCount');
  count.textContent = cards.length + ' cards';

  if (filter) {
    var f = filter.toLowerCase();
    cards = cards.filter(function(c) {
      return c.name.toLowerCase().indexOf(f) !== -1 ||
             c.number.indexOf(f) !== -1 ||
             c.city.toLowerCase().indexOf(f) !== -1;
    });
  }

  if (!cards.length) {
    list.innerHTML = '<div class="empty-msg">No cards yet. Go to Import tab to add cards.</div>';
    return;
  }

  list.innerHTML = cards.map(function(c, i) {
    var type = cardType(c.number);
    return '<div class="card-item" data-idx="' + i + '">' +
      '<div class="card-icon ' + type + '">' + type.toUpperCase().slice(0, 4) + '</div>' +
      '<div class="card-info">' +
        '<div class="card-name">' + c.name + '</div>' +
        '<div class="card-num">' + maskNum(c.number) + ' &nbsp; ' + c.month + '/' + c.year + '</div>' +
      '</div>' +
      '<button class="fill-btn" data-idx="' + i + '">Fill</button>' +
      '<button class="del-btn" data-idx="' + i + '" title="Delete">&times;</button>' +
    '</div>';
  }).join('');

  // Fill buttons
  list.querySelectorAll('.fill-btn').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var idx = parseInt(e.target.dataset.idx);
      fillCard(cards[idx]);
    });
  });

  // Delete buttons
  list.querySelectorAll('.del-btn').forEach(function(btn) {
    btn.addEventListener('click', async function(e) {
      e.stopPropagation();
      var idx = parseInt(e.target.dataset.idx);
      var allCards = await loadCards();
      allCards.splice(idx, 1);
      await saveCards(allCards);
      renderCards($('searchBox').value);
      showToast('Card deleted');
    });
  });
}

// ── Fill card into active tab ──
async function fillCard(card) {
  var [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) { showToast('No active tab'); return; }

  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: function(data) {
      // Field mapping: try common selectors for each field
      var fields = {
        cardNumber: [
          'input[name="cardnumber"]', 'input[name="card_number"]',
          'input[name="cc-number"]', 'input[name="number"]',
          'input[autocomplete="cc-number"]', 'input[placeholder*="card"]',
          'input[placeholder*="Card"]', 'input[placeholder*="number"]',
          'input[id*="card"]', 'input[id*="Card"]',
          'input[name*="cardNum"]', 'input[name*="card_num"]',
          'input[name*="pan"]', 'input[name*="cc"]',
          'input[type="tel"][maxlength="19"]', 'input[type="tel"][maxlength="16"]',
          'input[type="text"][maxlength="19"]', 'input[type="text"][maxlength="16"]'
        ],
        expMonth: [
          'select[name="exp-month"]', 'select[name="cc-exp-month"]',
          'select[name="month"]', 'select[name="expirationMonth"]',
          'select[name="exp_month"]', 'select[autocomplete="cc-exp-month"]',
          'select[id*="month"]', 'select[id*="Month"]',
          'select[name*="expMon"]', 'select[name*="expiry_month"]'
        ],
        expYear: [
          'select[name="exp-year"]', 'select[name="cc-exp-year"]',
          'select[name="year"]', 'select[name="expirationYear"]',
          'select[name="exp_year"]', 'select[autocomplete="cc-exp-year"]',
          'select[id*="year"]', 'select[id*="Year"]',
          'select[name*="expYr"]', 'select[name*="expiry_year"]'
        ],
        cvv: [
          'input[name="cvv"]', 'input[name="cvc"]', 'input[name="cvv2"]',
          'input[name="cc-csc"]', 'input[name="cc_csc"]',
          'input[name="securityCode"]', 'input[name="security_code"]',
          'input[autocomplete="cc-csc"]', 'input[placeholder*="CVV"]',
          'input[placeholder*="cvv"]', 'input[placeholder*="CVC"]',
          'input[id*="cvv"]', 'input[id*="cvc"]', 'input[id*="csc"]',
          'input[name*="cvv"]', 'input[name*="cvc"]',
          'input[type="password"][maxlength="4"]'
        ],
        name: [
          'input[name="name"]', 'input[name="cardholder"]',
          'input[name="card_name"]', 'input[name="cc-name"]',
          'input[name="cardholderName"]', 'input[name="card_name_on_card"]',
          'input[autocomplete="cc-name"]', 'input[placeholder*="name"]',
          'input[placeholder*="Name"]', 'input[id*="name"]',
          'input[name*="holder"]', 'input[name*="fullname"]',
          'input[name*="cardName"]'
        ],
        address: [
          'input[name="address"]', 'input[name="address1"]',
          'input[name="street"]', 'input[name="billing_address"]',
          'input[name="address_line1"]', 'input[name="line1"]',
          'input[autocomplete="address-line1"]', 'input[placeholder*="address"]',
          'input[placeholder*="Address"]', 'input[id*="address"]',
          'input[name*="addr"]', 'input[name*="street"]'
        ],
        city: [
          'input[name="city"]', 'input[name="billing_city"]',
          'input[name="locality"]', 'input[autocomplete="address-level2"]',
          'input[placeholder*="city"]', 'input[placeholder*="City"]',
          'input[id*="city"]', 'input[name*="city"]'
        ],
        state: [
          'input[name="state"]', 'input[name="region"]',
          'select[name="state"]', 'select[name="region"]',
          'input[name="billing_state"]', 'input[autocomplete="address-level1"]',
          'input[placeholder*="state"]', 'input[placeholder*="State"]',
          'select[id*="state"]', 'select[id*="region"]',
          'input[name*="state"]', 'select[name*="state"]'
        ],
        zip: [
          'input[name="zip"]', 'input[name="postal"]',
          'input[name="zipcode"]', 'input[name="billing_zip"]',
          'input[name="postalCode"]', 'input[name="postal_code"]',
          'input[autocomplete="postal-code"]', 'input[placeholder*="zip"]',
          'input[placeholder*="ZIP"]', 'input[placeholder*="postal"]',
          'input[id*="zip"]', 'input[id*="postal"]',
          'input[name*="zip"]', 'input[name*="postal"]'
        ],
        phone: [
          'input[name="phone"]', 'input[name="telephone"]',
          'input[name="billing_phone"]', 'input[name="phone_number"]',
          'input[type="tel"]', 'input[autocomplete="tel"]',
          'input[placeholder*="phone"]', 'input[placeholder*="Phone"]',
          'input[id*="phone"]', 'input[name*="phone"]',
          'input[name*="tel"]'
        ]
      };

      function setVal(el, val) {
        if (!el) return false;
        var nativeSetter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype, 'value'
        ) || Object.getOwnPropertyDescriptor(
          window.HTMLSelectElement.prototype, 'value'
        );
        if (el.tagName === 'SELECT') {
          // Try to match option
          var opts = el.options;
          for (var i = 0; i < opts.length; i++) {
            if (opts[i].value === val || opts[i].text === val ||
                opts[i].value === val.replace(/^0/, '') || opts[i].text.toLowerCase() === val.toLowerCase()) {
              el.selectedIndex = i;
              break;
            }
          }
        } else if (nativeSetter && nativeSetter.set) {
          nativeSetter.set.call(el, val);
        } else {
          el.value = val;
        }
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.dispatchEvent(new Event('blur', { bubbles: true }));
        return true;
      }

      function findField(selectors) {
        for (var i = 0; i < selectors.length; i++) {
          var el = document.querySelector(selectors[i]);
          if (el) return el;
        }
        return null;
      }

      var filled = 0;
      var map = {
        cardNumber: data.number,
        expMonth: data.month,
        expYear: data.year,
        cvv: data.cvv,
        name: data.name,
        address: data.address,
        city: data.city,
        state: data.state,
        zip: data.zip,
        phone: data.phone
      };

      for (var key in map) {
        if (map[key] && findField(fields[key])) {
          if (setVal(findField(fields[key]), map[key])) filled++;
        }
      }

      // Show result
      var div = document.createElement('div');
      div.textContent = 'AutoFill: ' + filled + ' fields filled';
      div.style.cssText = 'position:fixed;top:10px;right:10px;background:#7c4dff;color:#fff;padding:8px 16px;border-radius:6px;font-size:12px;z-index:99999;font-family:sans-serif;';
      document.body.appendChild(div);
      setTimeout(function() { div.remove(); }, 2000);
    },
    args: [card]
  });

  showToast('Filled: ' + card.name);
}

// ── Tab switching ──
function switchTab(name) {
  document.querySelectorAll('.tab').forEach(function(t) {
    t.classList.toggle('active', t.dataset.tab === name);
  });
  document.querySelectorAll('.tab-content').forEach(function(c) {
    c.classList.toggle('active', c.id === 'tab-' + name);
  });
}

// ── Init ──
document.addEventListener('DOMContentLoaded', async function() {
  // Tabs
  document.querySelectorAll('.tab').forEach(function(tab) {
    tab.addEventListener('click', function() { switchTab(tab.dataset.tab); });
  });

  // Render cards
  await renderCards();

  // Search
  $('searchBox').addEventListener('input', function(e) {
    renderCards(e.target.value);
  });

  // Import
  $('importBtn').addEventListener('click', async function() {
    var text = $('importInput').value.trim();
    if (!text) { showToast('Paste data first'); return; }
    var lines = text.split('\n').filter(function(l) { return l.trim(); });
    var cards = await loadCards();
    var added = 0;
    lines.forEach(function(line) {
      var card = parseCard(line);
      if (card) {
        // Check duplicate
        var exists = cards.some(function(c) { return c.number === card.number; });
        if (!exists) {
          cards.push(card);
          added++;
        }
      }
    });
    await saveCards(cards);
    $('importInput').value = '';
    switchTab('cards');
    await renderCards();
    showToast(added + ' card(s) imported');
  });

  // Clear all
  $('clearAllBtn').addEventListener('click', async function() {
    if (confirm('Delete all cards?')) {
      await saveCards([]);
      await renderCards();
      showToast('All cards deleted');
    }
  });
});
