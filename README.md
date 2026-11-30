# Customer CRM

A simple customer CRM for small businesses, built on **Google Sheets** with a **phone app** (Google Apps Script).
Keep every customer, their visits and purchases in one place, and send ready-written WhatsApp messages in one tap.

Built by **Chandi Systems** · [chandisystems.com](https://chandisystems.com) · WhatsApp +92 324 0258090

## What it does

| Phone app | What you can do |
|---|---|
| **Dashboard** | Total customers, new this month, active in the last 30 days, sales this month, top tags, recent activity |
| **Customers** | Search by name, phone (any format: 0324-…, +92…, 92…), area, tags or notes; filter by tag |
| **Customer profile** | Details, total spent, visits, last contact, notes and a full history timeline. One tap to log a **visit, purchase, call or note** |
| **WhatsApp** | Pick a message ("Thank you", "New offer", "We miss you", "Payment reminder", "Order ready"…). WhatsApp opens with the text already written for that customer. **Nothing is sent automatically**: you press Send |
| **Add / edit** | Name and phone required; warns if the phone already belongs to another customer |

Everything is stored in your own Google Sheet:

| Sheet | Holds |
|---|---|
| **Customers** | ID, name, phone, WhatsApp, email, area, tags, source, first visit, last contact, total spent, visits, notes |
| **Activity** | One row per visit, purchase, call, note or WhatsApp message, with date, amount and who logged it |
| **Messages** | Your WhatsApp templates. Use `{{Name}}`, `{{First Name}}`, `{{Business Name}}`, `{{Area}}`, `{{Total Spent}}` |
| **Settings** | Business name, currency, country code, "how did they find you" choices, suggested tags |

## Set up (about 10 minutes)

1. Create a new Google Sheet and open **Extensions → Apps Script**.
2. Add these files from `src/` with the same names: `Code.gs`, `Config.gs`, `Data.gs`, `Helpers.gs`, `Setup.gs`
   (script files) and `App.html`, `Script.html`, `Styles.html` (HTML files).
3. Open **Project Settings**, tick *Show "appsscript.json" manifest file*, and replace its content with `src/appsscript.json`.
4. Reload the Sheet. Use **📇 CRM → ⚙️ Set up sheets** and allow the permissions. Say *Yes* to add 20 sample customers if you want to try it first.
5. In Apps Script: **Deploy → New deployment → Web app**
   - *Execute as*: **User accessing the web app**
   - *Who has access*: **Anyone with a Google account**
6. Open **📇 CRM → 📱 Open the phone app**, send the link to your phone and add it to the home screen.
7. Change **Settings → Business Name** to your business, and edit the **Messages** sheet to your own wording.

## Who can see the customers?

The app runs as **the person using it**, so it can only show customers to people the Google Sheet is shared with.
To let staff use it, share the Sheet with their Google account as **Editor**. Anyone else who opens the link sees an error, not your customers.

## Good to know

- **Sample data** uses made-up names and phone numbers in the unused 0399 range, so test messages can't reach a real person.
- **Editing in the Sheet** is fine. After changing the Activity sheet by hand, use **📇 CRM → 🔄 Rebuild totals from Activity**.
- **Emoji in messages:** WhatsApp's link page sometimes shows emoji as a box (�). The starter messages have none; if you add emoji, test one message on your phone first.
- **Google's grey banner** ("This application was created by a Google Apps Script user") is added by Google and can't be removed from inside the app. The app allows itself to be opened inside another web page, so you can load it from a page on your own domain, where Google doesn't show the banner. Sign-in still applies: only people you've shared the Sheet with can use it. Some browsers (notably iPhone Safari) block the Google sign-in inside another page; give those users the direct link.
- Formulas can't be typed in through the app: text that starts with `=`, `+`, `-` or `@` is saved as plain text.
- Google Sheets comfortably handles a few thousand customers. For much more, ask us about a database version.

## Tests

The phone-number, message, search and dashboard logic is tested without Google:

```
node test/run-tests.js
```

## Not in this version

Follow-up reminders and a sales pipeline (deal stages) can be added. Contact Chandi Systems.
