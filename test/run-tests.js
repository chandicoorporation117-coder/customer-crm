/* Node tests for the parts of Customer CRM that don't need Google. Run: node test/run-tests.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const src = (f) => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8');
const ctx = {};
vm.createContext(ctx);
for (const f of ['Config.gs', 'Helpers.gs']) vm.runInContext(src(f), ctx, { filename: f });
const g = (expr) => vm.runInContext(expr, ctx);

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
const plain = (x) => JSON.parse(JSON.stringify(x));

console.log('Phone numbers');
test('local Pakistani formats become 92…', () => {
  const n = g('normPhone_');
  for (const raw of ['0324-0258090', '03240258090', '0324 025 8090', '+92 324 0258090', '92-324-0258090', '0092 324 0258090', '324 0258090']) {
    assert.strictEqual(n(raw, '92'), '923240258090', raw);
  }
});
test('rubbish and empty give empty', () => {
  const n = g('normPhone_');
  assert.strictEqual(n('', '92'), '');
  assert.strictEqual(n('abc', '92'), '');
  assert.strictEqual(n('12345', '92'), '');
  assert.strictEqual(n(null, '92'), '');
});
test('other countries keep their code', () => {
  assert.strictEqual(g('normPhone_')('+971 50 123 4567', '92'), '971501234567');
});
test('display format', () => {
  assert.strictEqual(g('displayPhone_')('923240258090'), '+92 324 0258090');
  assert.strictEqual(g('displayPhone_')('971501234567'), '+971501234567');
  assert.strictEqual(g('displayPhone_')(''), '');
});

console.log('WhatsApp messages');
test('fills name, first name and business, any case or spacing', () => {
  const v = g('messageValues_')({ name: 'Ayesha Malik', area: 'Johar Town', totalSpent: 12500 }, { businessName: 'Sultan Foods', currency: 'Rs' });
  assert.strictEqual(g('fillMsg_')('Hi {{first name}}! {{ Business Name }} · {{NAME}} · {{Total Spent}}', v),
    'Hi Ayesha! Sultan Foods · Ayesha Malik · Rs 12,500');
});
test('unknown tags stay visible so mistakes are easy to spot', () => {
  assert.strictEqual(g('fillMsg_')('Hi {{Nickname}}', { Name: 'A' }), 'Hi {{Nickname}}');
});
test('WhatsApp link encodes the text (Urdu, emoji, &) and keeps emoji intact', () => {
  const link = g('waLink_')('923990000001', 'Shukriya! 😊 & see you');
  assert.strictEqual(link, 'https://api.whatsapp.com/send?phone=923990000001&text=' + encodeURIComponent('Shukriya! 😊 & see you'));
  assert.ok(link.includes('%F0%9F%98%8A'), 'emoji must be encoded as UTF-8');
  assert.strictEqual(decodeURIComponent(new URL(link).searchParams.get('text') === null ? '' : encodeURIComponent(new URL(link).searchParams.get('text'))), 'Shukriya! 😊 & see you');
  assert.strictEqual(g('waLink_')('', 'x'), '');
  assert.strictEqual(g('waLink_')('923990000001', ''), 'https://api.whatsapp.com/send?phone=923990000001');
});
test('every starter template uses only known tags', () => {
  const v = g('messageValues_')({ name: 'Ali Raza' }, { businessName: 'Shop', currency: 'Rs' });
  for (const [name, text] of g('CRM.MESSAGES')) {
    assert.ok(!/\{\{/.test(g('fillMsg_')(text, v)), name + ' left a tag unfilled');
  }
});

console.log('Customers');
const people = [
  { id: 'C-0001', name: 'Ayesha Malik', phone: '+92 399 1000001', whatsapp: '', area: 'Johar Town', tags: 'VIP, Regular', notes: '' },
  { id: 'C-0002', name: 'Bilal Ahmed', phone: '+92 399 1000038', whatsapp: '+92 399 7777777', area: 'Model Town', tags: 'Regular', notes: 'evening calls' },
  { id: 'C-0003', name: 'Hamza Iqbal', phone: '+92 399 1000075', whatsapp: '', area: 'DHA Phase 5', tags: 'Wholesale', notes: '' }
];
test('search by name, area, notes, case-insensitive', () => {
  const s = (q, t) => plain(g('searchCustomers_')(people, q, t)).map((c) => c.id);
  assert.deepStrictEqual(s('ayesha'), ['C-0001']);
  assert.deepStrictEqual(s('model'), ['C-0002']);
  assert.deepStrictEqual(s('EVENING'), ['C-0002']);
  assert.deepStrictEqual(s(''), ['C-0001', 'C-0002', 'C-0003']);
});
test('search by phone in any format, including WhatsApp number', () => {
  const s = (q) => plain(g('searchCustomers_')(people, q, '')).map((c) => c.id);
  assert.deepStrictEqual(s('0399-1000038'), ['C-0002']);
  assert.deepStrictEqual(s('7777777'), ['C-0002']);
  assert.deepStrictEqual(s('1000075'), ['C-0003']);
});
test('tag filter', () => {
  const s = (q, t) => plain(g('searchCustomers_')(people, q, t)).map((c) => c.id);
  assert.deepStrictEqual(s('', 'regular'), ['C-0001', 'C-0002']);
  assert.deepStrictEqual(s('bilal', 'VIP'), []);
});
test('duplicate phone found in any format, but not against itself', () => {
  const d = g('findDuplicatePhone_');
  assert.strictEqual(d(people, '0399-1000001', '92', '').id, 'C-0001');
  assert.strictEqual(d(people, '0399 7777777', '92', '').id, 'C-0002');
  assert.strictEqual(d(people, '0399-1000001', '92', 'C-0001'), null);
  assert.strictEqual(d(people, '0399-5555555', '92', ''), null);
});
test('next ID after the highest, padded', () => {
  assert.strictEqual(g('nextId_')(['C-0001', 'C-0009', 'C-0004']), 'C-0010');
  assert.strictEqual(g('nextId_')([]), 'C-0001');
  assert.strictEqual(g('nextId_')(['C-9999']), 'C-10000');
});
test('tags split, trimmed, de-duplicated', () => {
  assert.deepStrictEqual(plain(g('parseTags_')(' VIP, vip ,Regular;; Wholesale ')), ['VIP', 'Regular', 'Wholesale']);
});
test('customer checks', () => {
  const e = g('customerError_');
  assert.strictEqual(e({ name: 'A', phone: '0324-0258090' }, '92'), '');
  assert.ok(e({ name: '', phone: '0324-0258090' }, '92'));
  assert.ok(e({ name: 'A', phone: '123' }, '92'));
  assert.ok(e({ name: 'A', phone: '0324-0258090', email: 'not-an-email' }, '92'));
  assert.ok(e({ name: 'A', phone: '0324-0258090', whatsapp: '12' }, '92'));
});
test('activity checks', () => {
  const e = g('activityError_');
  assert.strictEqual(e({ customerId: 'C-1', type: 'Visit' }), '');
  assert.ok(e({ customerId: 'C-1', type: 'Purchase', amount: '' }));
  assert.ok(e({ customerId: 'C-1', type: 'Purchase', amount: '-5' }));
  assert.strictEqual(e({ customerId: 'C-1', type: 'Purchase', amount: '2500' }), '');
  assert.ok(e({ customerId: 'C-1', type: 'Note', note: '  ' }));
  assert.ok(e({ customerId: 'C-1', type: 'Delete' }));
  assert.ok(e({ type: 'Visit' }));
});

console.log('Dashboard numbers');
const now = new Date(2026, 10, 30, 12);           // 30 Nov 2026
const d = (y, m, day) => new Date(y, m - 1, day, 10);
test('totals, new this month, active 30 days, sales this month, top tags', () => {
  const customers = [
    { firstVisit: d(2026, 11, 3), lastContact: d(2026, 11, 28), tags: 'VIP, Regular' },
    { firstVisit: d(2026, 9, 1), lastContact: d(2026, 11, 5), tags: 'Regular' },
    { firstVisit: d(2026, 8, 1), lastContact: d(2026, 9, 1), tags: 'Inactive' },
    { firstVisit: d(2025, 11, 10), lastContact: '', tags: '' }          // same month, other year: not new
  ];
  const activity = [
    { date: d(2026, 11, 28), type: 'Purchase', amount: 2500 },
    { date: d(2026, 11, 2), type: 'Purchase', amount: '1500' },
    { date: d(2026, 10, 31), type: 'Purchase', amount: 9999 },          // last month
    { date: d(2026, 11, 20), type: 'Visit', amount: '' }
  ];
  const s = plain(g('stats_')(customers, activity, now));
  assert.strictEqual(s.total, 4);
  assert.strictEqual(s.newThisMonth, 1);
  assert.strictEqual(s.active30, 2);
  assert.strictEqual(s.salesThisMonth, 4000);
  assert.strictEqual(s.purchasesThisMonth, 2);
  assert.deepStrictEqual(s.topTags, [{ tag: 'Regular', count: 2 }, { tag: 'Inactive', count: 1 }, { tag: 'VIP', count: 1 }]);
});
test('totals rebuilt from the activity log', () => {
  const t = plain(g('totalsFromActivity_')([
    { customerId: 'C-1', date: d(2026, 11, 1), type: 'Purchase', amount: 1000 },
    { customerId: 'C-1', date: d(2026, 11, 9), type: 'Visit' },
    { customerId: 'C-1', date: d(2026, 11, 12), type: 'Call' },
    { customerId: 'C-2', date: d(2026, 10, 1), type: 'Purchase', amount: '500' }
  ]));
  assert.strictEqual(t['C-1'].totalSpent, 1000);
  assert.strictEqual(t['C-1'].visits, 2);
  assert.strictEqual(new Date(t['C-1'].lastContact).getDate(), 12);
  assert.strictEqual(t['C-2'].totalSpent, 500);
});
test('money format', () => {
  assert.strictEqual(g('money_')(1234567, 'Rs'), 'Rs 1,234,567');
  assert.strictEqual(g('money_')(0, 'Rs'), 'Rs 0');
  assert.strictEqual(g('money_')('950.6', ''), '951');
});

console.log('Code files');
test('every .gs file and the app script are valid JavaScript', () => {
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'src')).filter((x) => x.endsWith('.gs'))) {
    new vm.Script(src(f), { filename: f });
  }
  const js = src('Script.html').replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, '');
  new vm.Script(js, { filename: 'Script.html' });
});
test('app pages include their parts', () => {
  const app = src('App.html');
  assert.ok(app.includes("include_('Styles')") && app.includes("include_('Script')"));
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
