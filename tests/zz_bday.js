const { chromium } = require('playwright'); const { open, NASTY } = require('./common');
(async () => { const b = await chromium.launch(); const { p, errs } = await open(b); let f = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) f++; };
  const txt = () => p.evaluate(() => document.getElementById('app').innerText);
  await p.evaluate(() => { D().events = []; D().kids = []; go('calendar'); st.calSel = null; render(); });
  ok(/Birthdays/.test(await txt()) && /\(0\)/.test(await txt()), 'Birthdays section shows on the calendar, empty');
  // repeat menu keeps yearly and adds birthday
  await p.evaluate(() => eventSheet(todayISO()));
  const opts = await p.$$eval('#erp option', o => o.map(x => x.value)); ok(opts.includes('yearly') && opts.includes('birthday'), 'Repeat has both Every year and Birthday: ' + opts);
  ok(!(await p.isVisible('#ebw')), 'birthday fields hidden until picked');
  await p.selectOption('#erp', 'birthday'); ok(await p.isVisible('#ebw') && !(await p.isVisible('#eu')), 'picking Birthday shows Whose birthday + Born in, hides Until');
  await p.evaluate(() => saveEvent('')); ok(await p.evaluate(() => D().events.length === 0), 'needs a name');
  const soon = await p.evaluate(() => addDaysISO(todayISO(), 3));
  await p.fill('#ebw', NASTY[0]); await p.fill('#eby', '1965'); await p.fill('#ed', '2025' + soon.slice(4)); await p.evaluate(() => saveEvent(''));
  const ev = await p.evaluate(() => D().events[0]); ok(ev && ev.rep === 'birthday' && ev.born === 1965 && /birthday/.test(ev.title), 'saved, title filled in: ' + (ev && ev.title));
  // bad year
  await p.evaluate(() => { eventSheet(todayISO()); }); await p.selectOption('#erp', 'birthday'); await p.fill('#ebw', 'X'); await p.fill('#eby', '3000'); await p.evaluate(() => saveEvent(''));
  ok(await p.evaluate(() => D().events.length === 1), 'birth year in the future refused'); await p.evaluate(() => closeSheet());
  // kid + another birthday without year, 29 Feb
  await p.evaluate(() => { D().kids = [{id: 'k1', name: 'Aisyah', dob: '2022-02-28', growth: [], milestones: {}, vaccines: {}}]; D().events.push({id: 'l', title: '🎂 Leap', who: 'Leap', date: '2024-02-29', rep: 'birthday'}); render(); });
  await p.click('.bdays summary'); await p.waitForTimeout(150);
  let t = await txt(); ok(/\(3\)/.test(t), 'list counts 3 birthdays (event, kid, leap)');
  const order = await p.$$eval('.bdays .row .grow > div:first-child', d => d.map(x => x.textContent)); ok(order[0].includes('toy'), 'soonest first: ' + order.join(' | '));
  ok(new RegExp(`turns ${+soon.slice(0, 4) - 1965}`).test(t) && /in 3 days/.test(t), 'shows age it turns and days left');
  ok(/Aisyah 🧒/.test(t), "kids' birth dates included");
  ok(await p.evaluate(() => st.bdOpen === true), 'stays open after re-render'); await p.evaluate(() => render()); ok(await p.evaluate(() => document.querySelector('.bdays').open), 'still open');
  // calendar day shows birthday with age
  await p.evaluate(s => { st.calY = +s.slice(0, 4); st.calM = +s.slice(5, 7) - 1; st.calSel = s; render(); }, soon); t = await txt();
  ok(new RegExp(`Birthday 🎂 · turns ${+soon.slice(0, 4) - 1965}`).test(t), 'calendar day says Birthday · turns N');
  ok(await p.evaluate(() => evDates('2027-02-01', '2027-02-28').some(e => e.id === 'l' && e.date === '2027-02-28')), '29 Feb birthday on 28 Feb in 2027');
  ok(await p.evaluate(() => upcomingItems(5).some(x => /Birthday/.test(x.kind))), 'in Coming up on Home');
  // phone calendar
  const ics = await p.evaluate(async () => { let x = ''; const o = URL.createObjectURL; URL.createObjectURL = bl => { bl.text().then(v => x = v); return 'data:,'; }; icsExport(D().events[0].id); await new Promise(r => setTimeout(r, 100)); URL.createObjectURL = o; return x; });
  ok(/FREQ=YEARLY/.test(ics), 'phone calendar file repeats yearly');
  // + Add birthday button opens sheet with birthday picked
  await p.click('.bdays button:has-text("Add birthday")'); ok(await p.$eval('#erp', s => s.value) === 'birthday' && await p.isVisible('#ebw'), '+ Add birthday opens with Birthday picked');
  await p.evaluate(() => closeSheet());
  // switching an existing birthday back to yearly keeps working
  await p.evaluate(() => eventSheet(null, 'l')); await p.selectOption('#erp', 'yearly'); await p.evaluate(() => saveEvent('l'));
  ok(await p.evaluate(() => D().events.find(e => e.id === 'l').rep === 'yearly' && !D().events.find(e => e.id === 'l').who), 'changed to plain yearly, leaves the list');
  ok(await p.evaluate(() => document.body.scrollWidth <= 392), 'no sideways scroll');
  console.log(errs, f ? 'FAILED' : 'ALL OK'); await b.close(); })();
