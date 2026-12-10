const { chromium } = require('playwright'); const { NASTY } = require('./common');
const URL = 'file:///mnt/project-files/family-app/index.html';
(async () => { const b = await chromium.launch(); let f = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) f++; };
  for (const [loc, scheme, w] of [['en-US', 'light', 320], ['en-GB', 'dark', 390]]) {
    const ctx = await b.newContext({ locale: loc, colorScheme: scheme, viewport: {width: w, height: 800} }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
    await p.addInitScript(() => { window.open = () => null; });
    await p.goto(URL); await p.evaluate(() => hideSplash());
    // seed a kid, car, routines so most sheets have something
    await p.evaluate(() => { D().kids = [{id: 'k1', name: 'Aisyah', dob: '2022-02-28', growth: [], milestones: {}, vaccines: {}, dates: [], classes: [], chores: [], unit: 'RM'}]; S().activeKid = 'k1'; S().babyDob = '2022-02-28'; render(); });
    // 1. every sheet that has a date box: box shows dd/mm/yyyy matching its value
    const r = await p.evaluate(() => { const names = Object.keys(window).filter(k => /Sheet$/.test(k) && typeof window[k] === 'function' && !/^(sheet|closeSheet|lpSheet)$/.test(k)); const bad = [], seen = []; let boxes = 0;
      for (const n of names) { try { window[n](); } catch (e) { try { window[n]('k1'); } catch (e2) { continue; } }
        const ins = [...document.querySelectorAll('#sheet input[type=date], .sheet input[type=date]')]; if (ins.length) seen.push(n);
        ins.forEach(i => { boxes++; const t = i.parentNode.querySelector('.dtxt'); const want = i.value ? i.value.split('-').reverse().join('/') : 'dd/mm/yyyy'; if (!t || t.textContent !== want) bad.push(n + '#' + i.id + ':' + (t && t.textContent) + '≠' + want);
          const a = t && t.getBoundingClientRect(), c = i.getBoundingClientRect(); if (a && c.width && ((r => { r.selectNodeContents(t); return r.getBoundingClientRect().width > t.clientWidth + 0.5; })(document.createRange()) || a.right > c.right || a.top < c.top - 1 || a.bottom > c.bottom + 1)) bad.push(n + '#' + i.id + ' text spills out of box'); });
        try { closeSheet(); } catch (e) {} }
      return {bad, seen, boxes}; });
    ok(r.bad.length === 0 && r.boxes > 15, `${loc} ${w}px: ${r.boxes} date boxes in ${r.seen.length} forms all show dd/mm/yyyy ${r.bad.slice(0, 6).join(' | ')}`);
    // 2. clearing a date (phone "Clear" button) shows the hint again
    await p.evaluate(() => eventSheet('2026-05-05')); await p.fill('#ed', ''); ok(await p.$eval('#ed', i => i.parentNode.querySelector('.dtxt').textContent) === 'dd/mm/yyyy', 'cleared date shows dd/mm/yyyy hint');
    await p.evaluate(() => saveEvent('')); ok(await p.evaluate(() => !D().events.some(e => !e.date)), 'cannot save an event with no date'); await p.evaluate(() => closeSheet());
    // 3. no text anywhere says Invalid / NaN / undefined after visiting every tab
    const tabs = await p.evaluate(() => { const out = []; for (const [t, s] of [['home'], ['tasks'], ['restock'], ['kids'], ['calendar'], ['money', 'Overview'], ['money', 'Expenses'], ['money', 'Bills'], ['money', 'Wealth'], ['more', 'Memories'], ['more', 'Notes'], ['more', 'Exercise'], ['more', 'Car'], ['more', 'Contacts'], ['more', 'Settings']]) { go(t, s); const x = document.getElementById('app').innerText; if (/Invalid Date|NaN|undefined/.test(x)) out.push(t + '/' + (s || '') + ': ' + x.match(/.{0,30}(Invalid Date|NaN|undefined).{0,20}/)[0]); } return out; });
    ok(!tabs.length, 'no Invalid Date / NaN / undefined on any page ' + tabs.join(' | '));
    // 4. no sideways scroll on any page with the new date boxes and birthdays list open
    const wide = await p.evaluate(w => { const out = []; st.bdOpen = true; for (const [t, s] of [['home'], ['calendar'], ['more', 'Exercise'], ['money', 'Bills']]) { go(t, s); if (document.documentElement.scrollWidth > w + 1) out.push(t); } eventSheet(todayISO()); if (document.documentElement.scrollWidth > w + 1) out.push('event sheet'); closeSheet(); return out; }, w);
    ok(!wide.length, 'no sideways scroll ' + wide);
    // 5. speed: heavy data + date boxes observer
    const ms = await p.evaluate(() => { for (let i = 0; i < 1500; i++) D().events.push({id: 'h' + i, title: 'E' + i, date: addDaysISO('2024-01-01', i), rep: ['', 'weekly', 'monthly', 'yearly', 'birthday'][i % 5], who: 'P' + i, born: i % 2 ? 1980 : ''}); const t0 = performance.now(); go('calendar'); st.bdOpen = true; render(); eventSheet(todayISO()); closeSheet(); go('home'); return performance.now() - t0; });
    ok(ms < 1500, `1,500 events (300 birthdays): calendar + Birthdays list + home in ${ms.toFixed(0)} ms`);
    const n = await p.evaluate(() => { go('calendar'); return [document.querySelectorAll('.bdays div.row').length, bdayList().filter(x => !/^P\d/.test(x.who)).map(x => x.who).join(',')]; }); ok(n[0] === 300 + n[1].split(',').length, 'all 300 birthdays listed plus kids: ' + n);
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
    await ctx.close();
  }
  // 6. birthday edge cases
  { const ctx = await b.newContext({ timezoneId: 'Asia/Kuala_Lumpur' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(URL); await p.evaluate(() => hideSplash());
    const t = await p.evaluate(() => { D().kids = [{id: 'a', name: '', dob: '2020-05-05'}, {id: 'b', name: 'Soon', dob: addDaysISO(todayISO(), 30)}, {id: 'c', name: 'Bad', dob: 'x'}];
      D().events = [{id: 'e1', title: 'T', rep: 'birthday', who: '', date: todayISO()}, {id: 'e2', title: 'Ended', rep: 'birthday', who: 'Gone', date: '2000-01-01', until: '2001-01-01'}, {id: 'e3', title: 'No date', rep: 'birthday', who: 'Nd'}];
      return bdayList().map(x => x.who + '@' + x.next); });
    ok(t.length === 2 && t[0].startsWith('T@') && t.some(x => x.startsWith('Child@')), 'birthdays: today first, unnamed kid as "Child", unborn/bad/no-date skipped: ' + t);
    await p.evaluate(() => { go('calendar'); st.bdOpen = true; render(); }); const tx = await p.evaluate(() => document.querySelector('.bdays').innerText);
    ok(/Today! 🎉/.test(tx), 'shows Today! for a birthday today');
    // Born year in the future / text
    await p.evaluate(() => { eventSheet(null, null, null, 'birthday'); }); await p.fill('#ebw', 'Z'); await p.fill('#eby', 'abc'); await p.evaluate(() => saveEvent(''));
    ok(await p.evaluate(() => { const e = D().events.find(x => x.who === 'Z'); return e && e.born === ''; }), 'non-number birth year ignored, still saved');
    // switch weekly with Until to birthday: Until dropped
    await p.evaluate(() => { D().events.push({id: 'w', title: 'W', date: '2026-01-01', rep: 'weekly', until: '2026-03-01'}); eventSheet(null, 'w'); }); await p.selectOption('#erp', 'birthday'); await p.fill('#ebw', 'Wb'); await p.evaluate(() => saveEvent('w'));
    ok(await p.evaluate(() => { const e = D().events.find(x => x.id === 'w'); return e.rep === 'birthday' && !e.until && evNext(e, '2030-01-01') === '2030-01-01'; }), 'weekly→birthday drops old Until date');
    // search finds a birthday by person
        // Today's exercise with routine for both + done by one: still shows Done
    await p.evaluate(() => { const dow = new Date(todayISO() + 'T00:00').getDay(); D().routines = [{id: 'r', name: 'Run', type: 'Run', who: 'both', days: [dow]}]; D().workouts = [{id: 'x', date: addDaysISO(todayISO(), -7), routineId: 'r', who: 'both'}]; go('home'); });
    { const hx = await p.evaluate(() => { const t = document.getElementById('app').innerText, i = t.indexOf("Today's exercise"); return t.slice(i, t.indexOf('Coming up')); }); ok(/Run/.test(hx) && !/Done ✓/.test(hx), "last week's workout doesn't mark today Done: " + hx.replace(/\n/g, ' ')); }
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
    await ctx.close(); }
  console.log(f ? 'FAILED' : 'ALL OK'); await b.close(); })();
