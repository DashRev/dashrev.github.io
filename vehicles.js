'use strict';
// Vehicle list: quick year + model lookup, and three views (cards, by year, list) over fit-list.js.
(() => {
  const data = window.DASHREV_FIT_LIST;
  const root = document.querySelector('[data-fit-root]');
  if (!data || !root) return;
  const $ = (s) => document.querySelector(s);
  // Keep the sticky lookup below the actual header at every desktop size.
  const header = $('.header');
  if (header) {
    const syncHeaderHeight = () => document.documentElement.style.setProperty('--fit-header-height', `${header.getBoundingClientRect().height}px`);
    syncHeaderHeight();
    if ('ResizeObserver' in window) new ResizeObserver(syncHeaderHeight).observe(header);
    else window.addEventListener('resize', syncHeaderHeight);
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const img = (r) => `assets/vehicles/${esc(r.img)}.webp`;
  const yearList = (r) => Array.isArray(r.years)
    ? [...new Set(r.years)].sort((a, b) => a - b)
    : Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i);
  const ranges = (r) => yearList(r).reduce((out, y) => {
    const last = out[out.length - 1];
    if (last && last.to + 1 === y) last.to = y;
    else out.push({ from: y, to: y });
    return out;
  }, []);
  const rangeLabel = (r) => (r.from === r.to ? `${r.from}` : `${r.from}–${r.to}`);
  const span = (r) => ranges(r).map(rangeLabel).join(', ');
  const rows = data.makes.flatMap((m) => m.groups.flatMap((g) => g.models.map((r) => ({ ...r, make: m.name, makeId: m.id, group: g.name }))));
  const [Y0, Y1] = data.years;

  // ---- Search: words in any order, a year anywhere, trim names, M cars. Each word matches the start of a word.
  const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const joined = (s) => words(s).join('');
  const entry = (r, own) => ({ ...own, row: r, make: r.make, makeId: r.makeId, makeWords: [...words(r.make), joined(r.make)],
    codes: words(own.chassis), modelWords: [...words(own.model), joined(own.model)], body: words(own.variants || '') });
  // One entry per listed car, plus one per M car that shares its body (its own years and chassis code).
  const entries = rows.flatMap((r) => [entry(r, { model: r.model, chassis: r.chassis, variants: r.variants, years: yearList(r) }),
    ...(r.m || []).map((m) => entry(r, m))]);
  // The codes in a card's body line ("F31 Touring · F34 GT") belong to the car too.
  entries.forEach((e) => e.codes.push(...e.body.filter((w) => /^[a-z]\d+$/.test(w))));
  const MAKE_NAMES = { vw: 'volkswagen', mb: 'mercedes', chevy: 'chevrolet', infinity: 'infiniti' };
  const BMW_TRIM = /^(?:m(?=\d{3}i$))?(?:([1-4])(?:16|18|20|23|25|28|30|35|40)|([567])(?:18|20|23|25|28|30|35|40|45|50|60))(?:[a-z]{1,3})?$/;
  const BENZ_TRIM = /^(a|b|c|cl|cla|clk|cls|e|g|gl|gla|glb|glc|gle|glk|gls|ml|s|sl|slk)(160|180|200|220|230|240|250|280|300|320|350|400|420|430|450|500|550|560|580|600|35|43|45|53|55|63|65)[a-z]?$/;
  const LEXUS_TRIM = /^(ct|es|gs|gx|is|lc|ls|lx|nx|rc|rx|sc|ux)(200|250|300|330|350|400|430|450|460|470|500|570|600)[a-z]{0,2}$/;
  // 328i -> BMW 3 Series, C300 -> Mercedes C-Class, RX350 -> Lexus RX. Null when it isn't a trim name.
  const trim = (w) => {
    let m = BMW_TRIM.exec(w);
    if (m) return ['BMW', `${m[1] || m[2]}series`];
    if ((m = LEXUS_TRIM.exec(w))) return ['Lexus', m[1]];
    if ((m = BENZ_TRIM.exec(w))) return ['Mercedes-Benz', m[1].length === 1 ? `${m[1]}class` : m[1]];
    return null;
  };
  function parse(text) {
    let year = '';
    const list = [];
    for (const w of words(text)) {
      if (/^(19|20)\d\d$/.test(w)) { year = w; continue; }
      const last = list[list.length - 1];
      // "c 300", "x 5", "x5 m", "3 series", "e class" and "land rover" are one name.
      if (last && (/^[a-z]$/.test(last) && /^\d/.test(w) || !/\d/.test(last) && trim(last + w)
        || /^(x[56]m|[a-z1-8](class|series)|landrover)$/.test(last + w))) list[list.length - 1] = last + w;
      else list.push(w);
    }
    // A year still being typed ("201") isn't a car name.
    if (list.length && /^(19|20)\d?$/.test(list[list.length - 1])) list.pop();
    return { year, words: list };
  }
  const starts = (list, w) => list.some((x) => x.startsWith(w));
  // The cars a search names, whatever their year. known = the search names a model, not just a make.
  function find(list) {
    let hits = entries, known = false, missed = false;
    for (const typed of list) {
      const w = MAKE_NAMES[typed] || typed;
      if (hits.some((e) => e.makeWords.includes(w)) && !hits.some((e) => e.modelWords.includes(w))) {
        hits = hits.filter((e) => e.makeWords.includes(w));
        continue;
      }
      const t = trim(w), code = /^[a-z]\d{2,3}$/.test(w) && !t;
      const whole = (e) => (t ? e.make === t[0] && e.modelWords.includes(t[1]) : e.modelWords.includes(w) || e.codes.includes(w));
      let next = hits.filter(whole);
      // After a word we don't know ("tesla model 3"), only a clear name still counts ("quattro a4").
      if (missed) next = /^\d*$|^.$/.test(w) ? [] : next.filter((e) => t || e.modelWords[0] === w || e.codes.includes(w));
      else if (!next.length && !t) next = hits.filter((e) => starts(e.modelWords, w) || starts(e.codes, w));
      if (next.length) { hits = next; known = true; continue; }
      // Extra words narrow the list when they can ("5 series touring") and are skipped when they can't ("x5 xdrive35i").
      // A chassis code always counts: an X5 G05 isn't an X5 E70.
      const body = hits.filter((e) => w.length > 2 && starts(e.body, w)), makes = hits.filter((e) => starts(e.makeWords, w));
      if (code || t && !known) return { hits: [], known };
      if (body.length) hits = body;
      else if (!known && !missed && makes.length) hits = makes;   // a make still being typed
      else if (!known) missed = true;
    }
    return known || !missed ? { hits, known } : { hits: [], known };
  }

  let view = 'cards', make = 'all', year = '', query = '';

  const card = (r) => `
    <li class="fit-card">
      <div class="fit-render"><img src="${img(r)}" alt="${esc(`${r.make} ${r.model} ${r.chassis}`)}" loading="lazy" width="900" height="480"></div>
      <div class="fit-copy">
        <div class="fit-line"><h4>${esc(r.model)}</h4><span class="fit-chip">${esc(r.chassis)}</span></div>
        <p class="fit-years">${span(r)}</p>
        <p class="fit-variants">${esc(r.variants)}</p>${(r.m || []).map((m) => `
        <p class="fit-variants">${esc(m.model)} ${esc(m.chassis)}, ${span(m)}</p>`).join('')}
      </div>
    </li>`;

  const byGroup = (list, render, wrap) => {
    const out = [];
    for (const m of data.makes) {
      const mine = list.filter((r) => r.makeId === m.id);
      if (!mine.length) continue;
      out.push(`<section class="fit-make"><header class="fit-make-head">${m.logo ? `<img src="${esc(m.logo)}" alt="" width="40" height="40">` : ''}<h2>${esc(m.name)}</h2><span>${mine.length} ${mine.length === 1 ? 'generation' : 'generations'}</span></header>`);
      for (const g of m.groups) {
        const gl = mine.filter((r) => r.group === g.name);
        if (gl.length) out.push(`<div class="fit-group"><h3>${esc(g.name)}</h3>${wrap(gl.map(render).join(''))}</div>`);
      }
      out.push('</section>');
    }
    return out.join('');
  };
  const cards = (list) => byGroup(list, card, (h) => `<ul class="fit-cards">${h}</ul>`);

  const years = [];
  for (let y = Y0; y <= Y1; y++) years.push(y);
  const timeline = (list, year) => {
    const head = `<div class="tl-row tl-head"><div class="tl-name"></div><div class="tl-track">${years.map((y) => `<span class="${+year === y ? 'is-on' : ''}">’${String(y).slice(2)}</span>`).join('')}</div></div>`;
    const families = [];
    list.forEach((r) => { const k = `${r.makeId}|${r.model}`; let f = families.find((x) => x.k === k); if (!f) families.push(f = { k, model: r.model, make: r.make, gens: [] }); f.gens.push(r); });
    const laid = families.map((f) => {
      // Keep gaps blank. Overlapping generation transitions get separate lanes.
      const ends = [];
      const segments = f.gens.flatMap((r) => ranges(r).map((period) => ({ r, ...period })))
        .sort((a, b) => a.from - b.from || a.to - b.to)
        .map((period) => {
          let lane = ends.findIndex((end) => end < period.from);
          if (lane < 0) lane = ends.length;
          ends[lane] = period.to;
          return { ...period, lane: lane + 1 };
        });
      return { f, ends, segments };
    });
    const dim = (from, to) => year && !(from <= +year && +year <= to);
    const body = laid.map(({ f, ends, segments }) => `
      <div class="tl-row">
        <div class="tl-name"><img src="${img(f.gens[f.gens.length - 1])}" alt="" loading="lazy"><b>${esc(f.model)}</b></div>
        <div class="tl-track">${year ? `<span class="tl-yr" style="grid-column:${+year - Y0 + 1};grid-row:1 / ${ends.length + 1}"></span>` : ''}${segments.map(({ r, from, to, lane }) => `<span class="tl-bar${dim(from, to) ? ' is-dim' : ''}" style="grid-column:${from - Y0 + 1} / ${to - Y0 + 2};grid-row:${lane}" title="${esc(`${r.model} ${r.chassis} ${rangeLabel({from,to})}`)}"><b>${esc(r.chassis)}</b><small>${rangeLabel({from,to})}</small></span>`).join('')}</div>
      </div>`).join('');

    // Phones: one card per model, one line per generation, with a full-width mini timeline.
    const tick = (y) => (y === Y0 || y === Y1 || y % 5 === 0 || +year === y);
    const axis = `<div class="tlm-axis" aria-hidden="true">${years.map((y) => `<span class="${+year === y ? 'is-on' : ''}">${tick(y) ? `’${String(y).slice(2)}` : ''}</span>`).join('')}</div>`;
    const mobile = laid.map(({ f, segments }) => {
      const live = !year || segments.some(({ from, to }) => !dim(from, to));
      return `
      <article class="tlm-card${live ? '' : ' is-dim'}">
        <header class="tlm-head"><img src="${img(f.gens[f.gens.length - 1])}" alt="" loading="lazy"><div><b>${esc(f.model)}</b>${make === 'all' ? `<small>${esc(f.make)}</small>` : ''}</div></header>
        <ul class="tlm-gens">${segments.map(({ r, from, to }) => `
          <li class="tlm-gen${dim(from, to) ? ' is-dim' : ''}">
            <div class="tlm-label"><span class="fit-chip">${esc(r.chassis)}</span><span class="tlm-years">${rangeLabel({ from, to })}</span></div>
            <div class="tlm-track" aria-hidden="true">${year ? `<i class="tlm-yr" style="grid-column:${+year - Y0 + 1}"></i>` : ''}<i class="tlm-bar" style="grid-column:${from - Y0 + 1} / ${to - Y0 + 2}"></i></div>
          </li>`).join('')}
        </ul>
      </article>`;
    }).join('');

    return `<div class="fit-timeline" style="--tl-years:${years.length}">${head}${body}</div>
      <div class="tlm" style="--tl-years:${years.length}">${axis}${mobile}</div>
      <p class="tl-note">Model years by generation. Text us the VIN for an exact match.</p>`;
  };

  const table = (list) => `<table class="fit-table"><thead><tr><th scope="col"><span class="visually-hidden">Picture</span></th><th scope="col">Model</th><th scope="col">Chassis</th><th scope="col">Years</th><th scope="col">Body</th></tr></thead><tbody>${
    list.map((r) => `<tr><td><img src="${img(r)}" alt="" loading="lazy"></td><th scope="row">${esc(r.make)} ${esc(r.model)}</th><td><span class="fit-chip">${esc(r.chassis)}</span></td><td class="num">${span(r)}</td><td>${esc([r.variants, ...(r.m || []).map((m) => `${m.model} ${m.chassis}, ${span(m)}`)].join(' · '))}</td></tr>`).join('')}</tbody></table>`;

  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const smsLink = (text) => `sms:+16199537761${isApple ? '&' : '?'}body=${encodeURIComponent(text)}`;
  document.querySelectorAll('a[href="sms:+16199537761"]').forEach((a) => { a.href = smsLink('Hi DashRev! I’d like CarPlay in my '); });

  // The answer sits right under the search box.
  const verdict = (text, y, found, list) => {
    const v = $('[data-fit-verdict]');
    if (!v) return;
    v.hidden = !y && text.length < 2;
    if (v.hidden) return;
    const names = (es) => [...new Set(es.map((e) => `${e.make} ${e.model}`))];
    // "x5" also starts X5 M, "range rover" also starts Range Rover Sport. Name the one they typed.
    const phrases = found.words.flatMap((_, i) => found.words.slice(i).map((_, n) => found.words.slice(i, i + n + 1).join('')));
    const exact = (es) => { const e = es.filter((x) => phrases.includes(joined(x.model))); return e.length ? e : es; };
    const of = (es) => ranges({ years: es.flatMap((e) => e.years) }).map(rangeLabel).join(', ');
    let html, yes = list.length > 0;
    if (yes && found.known) {
      const es = exact(list), n = names(es);
      html = n.length === 1 ? `<strong>Yes, the ${y ? `${y} ` : ''}${esc(n[0])} is on our list.</strong>${y ? '' : ` ${of(es)}.`}`
        : `<strong>Yes, on our list${y ? ` for ${y}` : ''}:</strong> ${esc(n.slice(0, 3).join(', '))}${n.length > 3 ? ` and ${n.length - 3} more` : ''}.`;
    } else if (yes) {
      const n = names(list).length;
      html = `<strong>${n} ${n === 1 ? 'model' : 'models'} on our list${y ? ` for ${y}` : ''}.</strong>${text ? ' Add your model and year.' : ''}`;
    } else {
      const n = found.known ? names(exact(found.hits)) : [];
      html = `<strong>${y && n.length === 1 ? `The ${y} ${esc(n[0])} isn’t on our list yet.` : 'Not on our list yet.'}</strong> Text us, we can often still help.`;
    }
    v.className = `fit-verdict ${yes ? 'is-yes' : 'is-ask'}`;
    // The message carries what they typed, with the year from the menu if it isn't in there.
    const car = [y && !text.includes(y) && y, text].filter(Boolean).join(' ');
    v.innerHTML = `<p>${html}</p>${text ? `<a class="btn btn-sm" href="${esc(smsLink(`Hi DashRev! I’d like CarPlay in my ${car}. Could you check what fits and the installed price?`))}">Text us about this car</a>` : ''}`;
  };

  const ysel = $('[data-fit-year]'), search = $('[data-fit-search]'), bar = $('.mobile-bar');
  const render = () => {
    const found = parse(query);
    const y = found.year || year;
    Object.assign(found, find(found.words));
    // A car named in the search wins over a make picked earlier.
    if (found.known && !found.hits.some((e) => make === 'all' || e.makeId === make)) make = 'all';
    if (ysel) ysel.value = years.includes(+y) ? y : '';
    const inMake = found.hits.filter((e) => make === 'all' || e.makeId === make);
    const hits = y ? inMake.filter((e) => e.years.includes(+y)) : inMake;
    const pick = (es) => rows.filter((r) => es.some((e) => e.row === r));
    const tl = pick(inMake), list = pick(hits);
    root.innerHTML = (view === 'timeline' ? tl.length : list.length) ? (view === 'cards' ? cards(list) : view === 'timeline' ? timeline(tl, y) : table(list))
      : '<p class="fit-empty">No match on this list. Text us the car and a photo of your main menu.</p>';
    verdict(query, y, { ...found, hits: inMake }, hits);
    document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
    document.querySelectorAll('[data-make]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.make === make)));
    // Shared dealer links must preserve the actual lookup, not just the page URL.
    if (['http:', 'https:'].includes(location.protocol)) {
      const url = new URL(location.href);
      for (const [key, value] of Object.entries({ make: make === 'all' ? '' : make, year, q: query, view: view === 'cards' ? '' : view })) {
        if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
      }
      history.replaceState(null, '', url);
    }
  };

  if (ysel) ysel.innerHTML = '<option value="">Any year</option>' + years.slice().reverse().map((y) => `<option>${y}</option>`).join('');
  ysel?.addEventListener('change', () => {
    year = ysel.value;
    // The menu replaces a year typed in the search box.
    if (parse(query).year) search.value = query = query.replace(/\b(19|20)\d\d\b/g, ' ').replace(/\s+/g, ' ').trim();
    render();
  });
  search?.addEventListener('input', () => {
    query = search.value.trim();
    render();
    // Phones: bring the box to the top when the answer would land under the keyboard or the bottom bar.
    const v = $('[data-fit-verdict]');
    const edge = (window.visualViewport?.height || innerHeight) - (bar?.offsetHeight || 0);
    if (v && !v.hidden && v.getBoundingClientRect().bottom > edge) search.closest('.fit-tools').scrollIntoView({ block: 'start' });
  });
  search?.addEventListener('focus', () => bar?.classList.add('form-active'));
  search?.addEventListener('blur', () => bar?.classList.remove('form-active'));
  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { view = b.dataset.view; render(); }));

  const picker = $('[data-fit-makes]');
  if (picker) {
    picker.innerHTML = `<button type="button" aria-pressed="true" data-make="all">All makes</button>` +
      data.makes.map((m) => `<button type="button" aria-pressed="false" data-make="${esc(m.id)}">${esc(m.name)}</button>`).join('') +
      (data.upcoming || []).map(([n]) => `<button type="button" disabled title="Added in the full build">${esc(n)}</button>`).join('');
    picker.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-make]'); if (!b) return;
      make = b.dataset.make;
      // Another make than the car in the search box: start over with that make.
      const { hits, known } = find(parse(query).words);
      if (make !== 'all' && known && !hits.some((e) => e.makeId === make)) search.value = query = '';
      render();
    });
  }
  const p = new URLSearchParams(location.search);
  if (['cards', 'timeline', 'list'].includes(p.get('view'))) view = p.get('view');
  if (years.includes(Number(p.get('year'))) && ysel) { year = p.get('year'); ysel.value = year; }
  if (data.makes.some((m) => m.id === p.get('make'))) {
    make = p.get('make');
    const active = picker?.querySelector('[data-make="' + make + '"]');
    // Reveal the filter on a shared link without scrolling the page vertically.
    if (active) picker.scrollLeft = active.offsetLeft - picker.offsetLeft - (picker.clientWidth - active.offsetWidth) / 2;
  }
  if (p.get('q')) { query = p.get('q').trim(); if (search) search.value = p.get('q'); }

  document.querySelectorAll('[data-fit-share], [data-fit-share-hero]').forEach((share) => share.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href.split('#')[0]); share.textContent = 'Link copied'; } catch { share.textContent = location.href; }
  }));
  const makeCount = $('[data-fit-stat-makes]'), modelCount = $('[data-fit-stat-models]');
  if (makeCount) makeCount.textContent = data.makes.length;
  if (modelCount) modelCount.textContent = new Set(rows.map((r) => `${r.make}|${r.model}`)).size;
  render();
})();
