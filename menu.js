(() => {
  const main = document.querySelector('main');
  const nav = main.querySelector('nav');
  const make = (tag, props) => Object.assign(document.createElement(tag), props);

  document.head.append(make('style', { textContent: `
    nav { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    nav button { min-height: 110px; font-size: 18px; line-height: 1.8; white-space: pre-line;
      border: 2px solid #c9a227; border-radius: 16px; box-shadow: 0 4px 10px #0003; }
    #date { text-align: center; color: #555; }
    #summary .row, #list .row, #debtList .row, #saleList .row, #expenseList .row, #restock .row {
      border: 1px solid #c9a227; border-left: 6px solid #c9a227; border-radius: 10px;
      padding: 4px 12px; margin: 8px 0; }
    #summary .row { font-size: 18px; font-weight: bold; }
  ` }));

  // A separate Backup screen
  const backup = make('section', { id: 'backup', hidden: true });
  backup.append(document.getElementById('export'), document.getElementById('import').parentElement);
  main.append(backup);
  const backupButton = make('button', {});
  nav.append(backupButton);

  const labels = ['🛒\nNew sale', '📦\nStock', '📒\nDebts', '💸\nExpenses', "📊\nToday's sales", '💾\nBackup'];
  const buttons = [...nav.querySelectorAll('button')];
  buttons.forEach((b, i) => b.textContent = labels[i]);

  // Restock screen: parts at or below their warning level
  const restock = make('section', { id: 'restock', hidden: true });
  const restockList = make('div', {});
  restock.append(restockList);
  main.append(restock);
  const restockButton = make('button', { textContent: '🔁\nRestock' });
  nav.append(restockButton);
  restockButton.onclick = async () => {
    main.querySelectorAll('section').forEach(s => s.hidden = s !== restock);
    nav.hidden = true;
    back.hidden = false;
    const low = (await db.items.orderBy('name').toArray()).filter(i => i.qty <= i.low);
    const lines = low.map(i => `${i.name} (${i.model}): ${i.qty} left`);
    restockList.replaceChildren(...lines.map(t => row(t)));
    if (!low.length) return restockList.append(row('Nothing needs restocking.'));
    restockList.append(button('Send list by SMS',
      () => sms('', `Restock order, Njuguna's Spare Parts:\n${lines.join('\n')}`)));
  };

  const date = make('p', { id: 'date', textContent: new Date().toLocaleDateString('en-KE',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) });
  const back = make('button', { textContent: '← Back to menu' });
  nav.before(date, back);

  const home = () => {
    main.querySelectorAll('section').forEach(s => s.hidden = true);
    nav.hidden = false;
    back.hidden = true;
  };
  const opened = () => { nav.hidden = true; back.hidden = false; };
  buttons.forEach(b => b.addEventListener('click', opened));
  backupButton.addEventListener('click', () => {
    main.querySelectorAll('section').forEach(s => s.hidden = s !== backup);
  });
  back.onclick = home;
  home();
})();