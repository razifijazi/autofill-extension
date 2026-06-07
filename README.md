# AutoFill Pro v1.0

Chrome extension untuk auto-fill checkout forms — card info, billing details, address.

## Features

- ✅ Paste data `card|mm|yyyy|cvv|name|address|city|state|zip|country|phone`
- ✅ Auto-fill credit card number, expiry, CVV
- ✅ Auto-fill billing details (name, address, city, state, zip, country, phone)
- ✅ Detect card type (Visa, Mastercard, Amex, Discover)
- ✅ Search cards by name or number
- ✅ Save multiple cards
- ✅ Works on most checkout forms (fill.dev, RoboForm, etc.)

## Install

1. Open `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select this folder

## Usage

1. Click extension icon in toolbar
2. Go to **Import** tab
3. Paste card data (one card per line)
4. Click **Import Cards**
5. Go to **Cards** tab
6. Click **Fill** on the card you want to use

## Data Format

```
card_number|exp_month|exp_year|cvv|name|address|city|state|zip|country|phone
```

### Example

```
5343036020983663|08|2027|465|Stacy White|1401 south main street|Mitchell|SD|57301|United States|6057704124
```

## Supported Fields

| Field | Fills Into |
|-------|-----------|
| Card Number | `cc-number`, `CardNumber`, `41ccnumber` |
| Card Type | `cc-type`, `CardType`, `40cc__type` |
| Card Name | `cc-name`, `CardUserName`, `44cc_uname` |
| CVV | `cc-csc`, `cvv`, `43cvc` |
| Expiry Month | `cc-exp-month`, `CardExpMonth`, `42ccexp_mm` |
| Expiry Year | `cc-exp-year`, `CardExpYear`, `43ccexp_yy` |
| First Name | `given-name`, `FirstName`, `02frstname` |
| Last Name | `family-name`, `LastName`, `04lastname` |
| Full Name | `FullName`, `04fullname` |
| Address | `address-line1`, `Address1`, `10address1` |
| City | `city`, `City`, `13adr_city` |
| State | `state`, `State`, `14adrstate` |
| Zip | `postal-code`, `Zip`, `16addr_zip` |
| Country | `country`, `Country`, `15_country` |
| Phone | `tel`, `HomePhone`, `20homephon` |

## How It Works

```
User clicks Fill
       │
       ▼
popup.js → parse card data
       │
       ▼
chrome.scripting.executeScript → inject into page
       │
       ▼
Find fields by name/id/label → set values + fire events
       │
       ▼
Form filled ✓
```

## Limitations

- **Stripe iframes** — Card fields inside Stripe/Basis Theory iframes are cross-origin and cannot be filled by extensions (browser security restriction)
- **React/Angular forms** — Some frameworks override native input setters; we use `Object.getOwnPropertyDescriptor` to handle this
- **Dynamic forms** — Fields loaded after page load may not be found

## File Structure

```
autofill-extension/
├── manifest.json    # Extension manifest (MV3)
├── popup.html       # UI
├── popup.js         # Import/select/fill logic
├── icons/
│   ├── icon.svg
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## Credits

Created by [razifijazi](https://github.com/razifijazi)

## License

MIT
