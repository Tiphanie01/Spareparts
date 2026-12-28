(() => {
  const el = id => document.getElementById(id);
  const make = (tag, props) => Object.assign(document.createElement(tag), props);
  const select = el('item'), qty = el('saleQty'), price = el('price'), paid = el('paid'), form = el('saleForm');
  const submit = form.querySelector('button:not([type])');

  document.head.append(make('style', { textContent: `
    body { background: #f6f5f1; }
    input, select { border: 1px solid #ddd; border-radius: 12px; background: white; }
    button { border-radius: 12px; font-weight: bold; transition: transform .1s; }
    button:active { transform: scale(.95); }
    #item { display: none; }
    #cards { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; max-height: 300px; overflow-y: auto; }
    #cards button { background: white; color: black; border: 2px solid #eee; white-space: pre-line; text-align: left; margin: 0; }
    #cards button.picked { border-color: #c9a227; background: #fff8e1; }
    #cards button:disabled { opacity: .4; }
    .stepper { display: flex; gap: 8px; }
    .stepper button { width: 64px; font-size: 24px; }
    .stepper input { text-align: center; }
    #totals { background: black; color: #d4af37; border-radius: 12px; padding: 12px; font-size: 20px; }
    #toast { position: fixed; left: 16px; right: 16px; bottom: 24px; max-width: 448px; margin: auto;
      background: #0b5d1e; color: white; padding: 14px; border-radius: 12px; text-align: center; }
  ` }));

  // Search box and tappable part cards in place of the dropdown
  const find = make('input', { placeholder: '🔍 Find a part' });
  const cards = make('div', { id: 'cards' });
  select.required = false;
  select.before(find, cards);

  // Quantity with minus and plus buttons
  const stepper = make('div', { className: 'stepper' });
  const step = n => { qty.value = Math.max(1, Number(qty.value || 1) + n); update(); };
  const minus = make('button', { type: 'button', textContent: '−', onclick: () => step(-1) });
  const plus = make('button', { type: 'button', textContent: '+', onclick: () => step(1) });
  qty.before(stepper);
  stepper.append(minus, qty, plus);
  qty.defaultValue = 1;

  const totals = make('div', { id: 'totals' });
  submit.before(totals);

  function update() {
    const total = Number(qty.value) * Number(price.value);
    const balance = total - (paid.value === '' ? total : Number(paid.value));
    totals.textContent = `Total KSh ${total.toLocaleString()} · Balance KSh ${balance.toLocaleString()}`;
    submit.disabled = !select.value;
  }

  function draw() {
    const q = find.value.toLowerCase();
    const list = [...select.options].filter(o => o.text.toLowerCase().includes(q));
    cards.replaceChildren(...list.map(o => make('button', {
      type: 'button',
      textContent: o.text.replace(/, (\d+) left$/, '\n$1 left'),
      className: o.value === select.value ? 'picked' : '',
      disabled: / 0 left$/.test(o.text),
      onclick: () => {
        select.value = o.value;
        select.dispatchEvent(new Event('change'));
        draw();
      }
    })));
    if (!select.options.length) cards.textContent = 'Add a part under Stock first.';
    update();
  }

  find.oninput = draw;
  form.addEventListener('input', update);
  form.addEventListener('reset', () => setTimeout(update));
  new MutationObserver(draw).observe(select, { childList: true });

  // Short confirmation after each sale
  new MutationObserver(() => {
    if (!el('receipt').children.length) return;
    const toast = make('div', { id: 'toast', textContent: '✓ Sale saved' });
    document.body.append(toast);
    setTimeout(() => toast.remove(), 2000);
  }).observe(el('receipt'), { childList: true });

  draw();
})();
