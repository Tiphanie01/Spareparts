const db = new Dexie('spareshop');
db.version(3).stores({ items: '++id, name', sales: '++id, date', debts: '++id', payments: '++id, date', expenses: '++id, date' });
const TABLES = ['items', 'sales', 'debts', 'payments', 'expenses'];
const $ = id => document.getElementById(id);
const num = id => Number($(id).value);
const ksh = n => 'KSh ' + n.toLocaleString();
const total = list => list.reduce((t, x) => t + x, 0);
let editing = null;

// Greeting and tabs
$('greeting').textContent = new Date().getDate() % 2 ? 'Karibu Njuguna' : 'Welcome Njuguna';
$('start').onclick = () => {
  $('greet').hidden = true;
  document.querySelector('main').hidden = false;
};
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
  document.querySelectorAll('main section').forEach(s => s.hidden = s.id !== b.dataset.tab);
  render();
});

// Screen helpers (textContent keeps typed text safe)
function row(text, ...controls) {
  const div = document.createElement('div');
  div.className = 'row';
  const p = document.createElement('p');
  p.textContent = text;
  div.append(p, ...controls);
  return div;
}
function button(label, action) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = action;
  return b;
}
function sms(phone, message) {
  location.href = `sms:${phone.replace(/[^\d+]/g, '')}?body=${encodeURIComponent(message)}`;
}

async function render() {
  const items = await db.items.orderBy('name').toArray();
  const chosen = $('item').value;
  $('item').replaceChildren(...items.map(i => new Option(`${i.name} (${i.model}), ${i.qty} left`, i.id)));
  if (items.some(i => String(i.id) === chosen)) $('item').value = chosen;
  const fill = () => { $('price').value = items.find(i => i.id === num('item'))?.sell ?? ''; };
  $('item').onchange = fill;
  if (!$('price').value) fill();

  const q = $('search').value.toLowerCase();
  $('list').replaceChildren(...items
    .filter(i => `${i.name} ${i.model}`.toLowerCase().includes(q))
    .map(i => {
      const r = row(`${i.name} (${i.model}): ${i.qty} left, ${ksh(i.sell)}`, button('Edit', () => {
        editing = i.id;
        for (const [field, key] of [['name','name'], ['model','model'], ['buy','buy'], ['sellPrice','sell'], ['qty','qty'], ['low','low']])
          $(field).value = i[key];
        scrollTo(0, 0);
      }));
      if (i.qty <= i.low) r.classList.add('low');
      return r;
    }));

  const debts = (await db.debts.toArray()).filter(d => d.amount > d.paid);
  $('debtList').replaceChildren(...debts.map(d => {
    const owed = d.amount - d.paid;
    const amount = document.createElement('input');
    amount.type = 'number';
    amount.placeholder = 'Amount paid now';
    const method = document.createElement('select');
    method.append(new Option('Cash'), new Option('M-Pesa'));
    return row(`${d.customer} ${d.phone}, ${d.item}: paid ${ksh(d.paid)}, remaining ${ksh(owed)}`,
      amount, method,
      button('Record payment', () => pay(d.id, Number(amount.value), method.value)),
      button('Send reminder', () => sms(d.phone,
        `Hello ${d.customer}, a reminder from Njuguna's Spare Parts: your balance for ${d.item} is ${ksh(owed)}. Thank you.`)));
  }));

  const start = new Date().setHours(0, 0, 0, 0);
  const today = table => db.table(table).where('date').aboveOrEqual(start).toArray();
  const sales = await today('sales'), pays = await today('payments'), costs = await today('expenses');
  const got = method => total(sales.filter(s => s.method === method).map(s => s.paid))
    + total(pays.filter(p => p.method === method).map(p => p.amount));
  const spent = total(costs.map(c => c.amount));
  // Restocking is left out of profit because each sale already subtracts its buying price
  const profit = total(sales.map(s => s.amount - s.cost * s.qty))
    - total(costs.filter(c => c.category !== 'Restocking').map(c => c.amount));
  $('summary').replaceChildren(
    row(`Cash received: ${ksh(got('Cash'))}`),
    row(`M-Pesa received: ${ksh(got('M-Pesa'))}`),
    row(`Expenses: ${ksh(spent)}`),
    row(`Full profit today: ${ksh(profit)}`),
    row(`Not yet paid from today's sales: ${ksh(total(debts.filter(d => d.date >= start).map(d => d.amount - d.paid)))}`),
    row(`Total owed by all customers: ${ksh(total(debts.map(d => d.amount - d.paid)))}`));

  $('countForm').onsubmit = e => {
    e.preventDefault();
    const expected = num('float') + got('Cash') - total(costs.filter(c => c.method === 'Cash').map(c => c.amount));
    const diff = num('counted') - expected;
    $('cashResult').textContent = `Expected ${ksh(expected)}. ` +
      (diff === 0 ? 'Cash matches.' : `${diff > 0 ? 'Over' : 'Short'} by ${ksh(Math.abs(diff))}.`);
  };

  $('saleList').replaceChildren(...sales.map(s => row(
    `${s.qty} x ${s.name}: total ${ksh(s.amount)}, paid ${ksh(s.paid)} by ${s.method}, on credit ${ksh(s.amount - s.paid)}`,
    button('Undo', () => undo(s.id)))));
  $('expenseList').replaceChildren(...costs.map(c => row(
    `${c.category}: ${ksh(c.amount)} (${c.method}) ${c.note}`,
    button('Delete', async () => {
      if (!confirm('Delete this expense?')) return;
      await db.expenses.delete(c.id);
      render();
    }))));
}

$('saleForm').onsubmit = async e => {
  e.preventDefault();
  const id = num('item'), qty = num('saleQty'), price = num('price'), method = $('method').value;
  const amount = qty * price;
  const paid = $('paid').value === '' ? amount : num('paid');
  const balance = amount - paid;
  const customer = $('customer').value.trim(), phone = $('phone').value.trim();
  if (balance < 0) return alert('Paid is more than the total');
  if (method === 'M-Pesa' && paid > 0 && !$('confirmed').checked) return alert('Check the M-Pesa message first');
  if (balance > 0 && (!customer || !phone)) return alert('Enter customer name and phone');
  const part = await db.items.get(id);
  if (price < part.buy && !confirm('Below buying price. Continue?')) return;
  await db.transaction('rw', db.items, db.sales, db.debts, async () => {
    const item = await db.items.get(id);
    if (qty > item.qty) throw new Error('Not enough stock');
    const date = Date.now();
    await db.items.update(id, { qty: item.qty - qty });
    const saleId = await db.sales.add({ itemId: id, name: item.name, qty, amount, paid, method, cost: item.buy, date });
    if (balance > 0) await db.debts.add({ saleId, customer, phone, item: item.name, amount, paid, date });
  });
  const text = `Njuguna's Spare Parts receipt, ${new Date().toLocaleDateString('en-KE')}: ${qty} x ${part.name}. ` +
    `Total ${ksh(amount)}, paid ${ksh(paid)} by ${method}, balance ${ksh(balance)}. Thank you.`;
  $('receipt').replaceChildren(row(text, button('Send receipt by SMS', () => sms(phone, text))));
  e.target.reset();
  render();
};

async function pay(id, amount, method) {
  await db.transaction('rw', db.debts, db.payments, async () => {
    const d = await db.debts.get(id);
    if (!(amount > 0) || amount > d.amount - d.paid) throw new Error('Check the amount');
    await db.debts.update(id, { paid: d.paid + amount });
    await db.payments.add({ debtId: id, amount, method, date: Date.now() });
  });
  render();
}

async function undo(id) {
  if (!confirm('Undo this sale?')) return;
  await db.transaction('rw', db.items, db.sales, db.debts, db.payments, async () => {
    const s = await db.sales.get(id);
    const debt = await db.debts.filter(d => d.saleId === id).first();
    if (debt && await db.payments.filter(p => p.debtId === debt.id).count())
      throw new Error('This debt already has payments');
    const item = await db.items.get(s.itemId);
    await db.items.update(s.itemId, { qty: item.qty + s.qty });
    if (debt) await db.debts.delete(debt.id);
    await db.sales.delete(id);
  });
  $('receipt').replaceChildren();
  render();
}

$('itemForm').onsubmit = async e => {
  e.preventDefault();
  const item = { name: $('name').value.trim(), model: $('model').value.trim(),
    buy: num('buy'), sell: num('sellPrice'), qty: num('qty'), low: num('low') };
  if (editing) await db.items.update(editing, item);
  else await db.items.add(item);
  e.target.reset();
  $('price').value = '';
  render();
};
$('itemForm').onreset = () => { editing = null; };
$('search').oninput = () => render();

$('expenseForm').onsubmit = async e => {
  e.preventDefault();
  await db.expenses.add({ category: $('category').value, note: $('note').value.trim(),
    amount: num('expAmount'), method: $('expMethod').value, date: Date.now() });
  e.target.reset();
  render();
};

// Backup
$('export').onclick = async () => {
  const data = {};
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = `shop-backup-${new Date().toLocaleDateString('en-CA')}.json`;
  a.click();
};
$('import').onchange = async e => {
  const data = JSON.parse(await e.target.files[0].text());
  if (!TABLES.every(t => Array.isArray(data[t]))) return alert('Not a shop backup');
  if (!confirm('Replace all current records?')) return;
  await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      await db.table(t).bulkAdd(data[t]);
    }
  });
  render();
};

window.onunhandledrejection = e => alert(e.reason.message);
navigator.serviceWorker?.register('sw.js').catch(() => {});
navigator.storage?.persist?.();
render();
