/**
 * Customer CRM — sheet layout, settings and starter WhatsApp messages.
 */
var CRM = {
  SHEETS: { CUSTOMERS: 'Customers', ACTIVITY: 'Activity', MESSAGES: 'Messages', SETTINGS: 'Settings' },

  // Header text -> field name used by the app. Order = column order.
  CUSTOMER_COLS: [
    ['ID', 'id'], ['Name', 'name'], ['Phone', 'phone'], ['WhatsApp', 'whatsapp'], ['Email', 'email'],
    ['Area', 'area'], ['Tags', 'tags'], ['Source', 'source'], ['First Visit', 'firstVisit'],
    ['Last Contact', 'lastContact'], ['Total Spent', 'totalSpent'], ['Visits', 'visits'], ['Notes', 'notes'],
    ['Added By', 'addedBy']
  ],
  ACTIVITY_COLS: [
    ['Date', 'date'], ['Customer ID', 'customerId'], ['Customer', 'customerName'], ['Type', 'type'],
    ['Amount', 'amount'], ['Note', 'note'], ['By', 'by']
  ],
  MESSAGE_COLS: [['Name', 'name'], ['Message', 'text']],

  SETTINGS: [
    ['Business Name', 'Your Business', 'Shown in the app and used in WhatsApp messages as {{Business Name}}.'],
    ['Currency', 'Rs', 'Shown before amounts, e.g. Rs 2,500.'],
    ['Country Code', '92', 'Added to local numbers like 0324-0258090 so WhatsApp links work (92 = Pakistan).'],
    ['Sources', 'Walk-in, WhatsApp, Facebook, Instagram, Referral, Website', 'Choices for "How did they find you?", comma separated.'],
    ['Tags', 'VIP, Regular, Wholesale, New, Inactive', 'Suggested tags, comma separated. You can still type any tag.']
  ],

  MESSAGES: [
    ['Thank you', 'Assalam o Alaikum {{First Name}}! Thank you for visiting {{Business Name}}. It was great to see you. 😊'],
    ['New offer', 'Hi {{First Name}}, {{Business Name}} has a new offer this week. Reply here and we will share the details!'],
    ['We miss you', 'Assalam o Alaikum {{First Name}}, we haven\'t seen you at {{Business Name}} for a while. Come by soon, we\'d love to serve you again.'],
    ['Payment reminder', 'Dear {{Name}}, this is a gentle reminder from {{Business Name}} about your pending payment. Please let us know if you have any questions.'],
    ['Order ready', 'Hi {{First Name}}, your order at {{Business Name}} is ready for pickup. Thank you!']
  ]
};

function headersOf_(cols) { return cols.map(function (c) { return c[0]; }); }
