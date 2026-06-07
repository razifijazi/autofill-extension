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
    target: { tabId: tab.id, allFrames: true },
    func: function(d) {
      // Field mapping: try common selectors for each field
      var fields = {
        cardNumber: [
          'input[name="cc-number"]', 'input[name="cardnumber"]',
          'input[name="card_number"]', 'input[name="number"]',
          'input[name="41ccnumber"]', 'input[autocomplete="cc-number"]',
          'input[placeholder*="card"]', 'input[placeholder*="Card"]',
          'input[placeholder*="number"]', 'input[id*="card"]',
          'input[id*="Card"]', 'input[name*="cardNum"]',
          'input[name*="card_num"]', 'input[name*="pan"]',
          'input[name*="cc"]'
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
          'input[name="cc-csc"]', 'input[name="cvv"]',
          'input[name="cvc"]', 'input[name="cvv2"]',
          'input[name="cc_csc"]', 'input[name="43cvc"]',
          'input[name="securityCode"]', 'input[name="security_code"]',
          'input[autocomplete="cc-csc"]', 'input[placeholder*="CVV"]',
          'input[placeholder*="cvv"]', 'input[placeholder*="CVC"]',
          'input[placeholder*="Security"]', 'input[id*="cvv"]',
          'input[id*="cvc"]', 'input[id*="csc"]',
          'input[name*="cvv"]', 'input[name*="cvc"]',
          'input[type="password"][maxlength="4"]'
        ],
        firstName: [
          'input[name="given-name"]', 'input[name="first_name"]',
          'input[name="firstname"]', 'input[name="firstName"]',
          'input[name="fname"]', 'input[name="02frstname"]',
          'input[autocomplete="given-name"]',
          'input[id*="first"]', 'input[id*="First"]',
          'input[name*="first"]', 'input[placeholder*="first"]',
          'input[placeholder*="First"]'
        ],
        lastName: [
          'input[name="family-name"]', 'input[name="last_name"]',
          'input[name="lastname"]', 'input[name="lastName"]',
          'input[name="lname"]', 'input[name="04lastname"]',
          'input[autocomplete="family-name"]',
          'input[id*="last"]', 'input[id*="Last"]',
          'input[name*="last"]', 'input[placeholder*="last"]',
          'input[placeholder*="Last"]'
        ],
        middleName: [
          'input[name="additional-name"]', 'input[name="middle_name"]',
          'input[name="middleName"]', 'input[name="middle_initial"]',
          'input[name="middleInitial"]', 'input[name="mname"]',
          'input[autocomplete="additional-name"]'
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
          'input[name="10address1"]', 'input[autocomplete="address-line1"]',
          'input[placeholder*="address"]', 'input[placeholder*="Address"]',
          'input[id*="address"]', 'input[name*="addr"]',
          'input[name*="street"]'
        ],
        address2: [
          'input[name="address2"]', 'input[name="address_line2"]',
          'input[name="line2"]', 'input[name="apt"]',
          'input[autocomplete="address-line2"]', 'input[id*="address2"]',
          'input[name*="address2"]', 'input[name*="suite"]'
        ],
        city: [
          'input[name="city"]', 'input[name="billing_city"]',
          'input[name="locality"]', 'input[name="13adr_city"]',
          'input[autocomplete="address-level2"]',
          'input[placeholder*="city"]', 'input[placeholder*="City"]',
          'input[id*="city"]', 'input[name*="city"]',
          'select[name="city"]', 'select[id*="city"]'
        ],
        state: [
          'select[name="address-level1"]', 'select[name="state"]',
          'select[name="region"]', 'select[name="billing_state"]',
          'select[name="state_id"]', 'select[name="StateProvince"]',
          'select[id*="state"]', 'select[id*="State"]',
          'select[id*="region"]', 'select[name*="state"]',
          'select[name*="region"]', 'select[name*="province"]',
          'input[name="state"]', 'input[name="region"]',
          'input[name="billing_state"]', 'input[autocomplete="address-level1"]',
          'input[placeholder*="state"]', 'input[placeholder*="State"]',
          'input[id*="state"]', 'input[name*="state"]'
        ],
        zip: [
          'input[name="postal-code"]', 'input[name="zip"]',
          'input[name="postal"]', 'input[name="zipcode"]',
          'input[name="billing_zip"]', 'input[name="postalCode"]',
          'input[name="postal_code"]', 'input[name="16addr_zip"]',
          'input[autocomplete="postal-code"]', 'input[placeholder*="zip"]',
          'input[placeholder*="ZIP"]', 'input[placeholder*="postal"]',
          'input[id*="zip"]', 'input[id*="postal"]',
          'input[name*="zip"]', 'input[name*="postal"]'
        ],
        country: [
          'select[name="country"]', 'select[name="country_id"]',
          'select[name="billing_country"]', 'select[name="countryCode"]',
          'select[id*="country"]', 'select[id*="Country"]',
          'select[name*="country"]', 'select[name*="Country"]',
          'input[name="country"]', 'input[id*="country"]',
          'input[name="15_country"]'
        ],
        phone: [
          'input[name="tel"]', 'input[name="phone"]',
          'input[name="telephone"]', 'input[name="billing_phone"]',
          'input[name="phone_number"]', 'input[name="20homephon"]',
          'input[name="23cellphon"]', 'input[type="tel"]',
          'input[autocomplete="tel"]', 'input[placeholder*="phone"]',
          'input[placeholder*="Phone"]', 'input[id*="phone"]',
          'input[name*="phone"]', 'input[name*="tel"]'
        ]
      };

      function setVal(el, val) {
        if (!el || !val) return false;
        if (el.tagName === 'SELECT') {
          var opts = el.options;
          var valLower = val.toLowerCase();
          var matched = false;
          for (var i = 0; i < opts.length; i++) {
            var optVal = opts[i].value.toLowerCase();
            var optText = opts[i].text.toLowerCase();
            // Exact match on value or text
            if (optVal === valLower || optText === valLower) {
              el.selectedIndex = i; matched = true; break;
            }
            // Partial match (e.g. "SD" matches "South Dakota", "US" matches "United States")
            if (optText.indexOf(valLower) !== -1 || valLower.indexOf(optText) !== -1) {
              el.selectedIndex = i; matched = true; break;
            }
            // Match without spaces/dashes (e.g. "M4W3W1" matches "M4W 3W1")
            if (optVal.replace(/[\s-]/g, '') === valLower.replace(/[\s-]/g, '')) {
              el.selectedIndex = i; matched = true; break;
            }
          }
          if (!matched) {
            // Try setting value directly
            el.value = val;
          }
        } else {
          var nativeSetter = Object.getOwnPropertyDescriptor(
            window.HTMLInputElement.prototype, 'value'
          );
          if (nativeSetter && nativeSetter.set) {
            nativeSetter.set.call(el, val);
          } else {
            el.value = val;
          }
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

      // Label-based fallback: find input/select near a label text
      function findByLabel(labelText) {
        var labels = document.querySelectorAll('label');
        for (var i = 0; i < labels.length; i++) {
          var lbl = labels[i].textContent.trim().toLowerCase();
          if (lbl === labelText.toLowerCase() || lbl.indexOf(labelText.toLowerCase()) !== -1) {
            // Check for associated input
            if (labels[i].htmlFor) {
              var el = document.getElementById(labels[i].htmlFor);
              if (el) return el;
            }
            // Check for input/select inside label
            var inner = labels[i].querySelector('input, select');
            if (inner) return inner;
            // Check next sibling
            var next = labels[i].nextElementSibling;
            if (next && (next.tagName === 'INPUT' || next.tagName === 'SELECT')) return next;
            // Check parent's next sibling
            var parent = labels[i].parentElement;
            if (parent) {
              var sib = parent.nextElementSibling;
              if (sib) {
                var inp = sib.querySelector('input, select');
                if (inp) return inp;
              }
            }
          }
        }
        return null;
      }

      var filled = 0;

      // Split name into first/last
      var nameParts = data.name.trim().split(/\s+/);
      var firstName = nameParts[0] || '';
      var lastName = nameParts.slice(1).join(' ') || '';

      // Split address into address + address2 (look for apt/unit/trailer/suite)
      var addr = data.address;
      var addr2 = '';
      var aptMatch = addr.match(/(\b(?:apt|unit|trlr|trailer|suite|ste|floor|fl|bldg|building|#)\b\.?\s*\S+)$/i);
      if (aptMatch) {
        addr2 = aptMatch[1];
        addr = addr.substring(0, addr.length - addr2.length).trim();
      }

      var map = {
        cardNumber: data.number,
        expMonth: data.month,
        expYear: data.year,
        cvv: data.cvv,
        firstName: firstName,
        lastName: lastName,
        name: data.name,
        address: addr,
        address2: addr2,
        city: data.city,
        state: data.state,
        zip: data.zip,
        country: data.country,
        phone: data.phone
      };

      // Label fallback names
      var labelNames = {
        firstName: 'First name',
        lastName: 'Last name',
        address: 'Street address',
        address2: 'Address 2',
        city: 'City',
        state: 'State',
        zip: 'Zip',
        country: 'Country',
        phone: 'Phone'
      };

      for (var key in map) {
        if (!map[key]) continue;
        var el = null;
        // Try selector-based first
        if (fields[key]) el = findField(fields[key]);
        // Try label-based fallback
        if (!el && labelNames[key]) el = findByLabel(labelNames[key]);
        if (el && setVal(el, map[key])) filled++;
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
