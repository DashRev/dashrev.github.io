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
  const img = (r) => `assets/vehicles/560/${esc(r.img)}.webp`;
  // Cards offer the full 900 px picture too, for dense wide screens. build-seo.py writes the same srcset and sizes
  // into vehicles.html: if the two pick different files, every car downloads twice.
  const cardImg = (r) => {
    const full = `assets/vehicles/${esc(r.img)}.webp`;
    return `src="${full}" srcset="${img(r)} 560w, ${full} 900w" ` +
      'sizes="(max-width:767px) calc(50vw - 43px), (max-width:1100px) calc(33vw - 60px), 280px"';
  };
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

  // ---- Search: words in any order, a year anywhere. It says yes only to cars the homepage checker says yes to, found by
  // the whole model name, a trim (328i) or a chassis code (F30). A name still being typed shows the cars it could become.
  const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const joined = (s) => words(s).join('');
  // "3 Series" -> 3series, "X5 M" -> x5m, "F-150" -> f150, "Range Rover Sport" -> range, rover, sport.
  const units = (name) => words(name.replace(/ Super Duty$/, '')).reduce((out, w, i, all) => {
    if (i && (w.length === 1 || all[i - 1].length === 1)) out[out.length - 1] += w; else out.push(w);
    return out;
  }, []);
  const entry = (r, own) => ({ ...own, row: r, make: r.make, makeId: r.makeId, units: units(own.model),
    codes: words(own.chassis).filter((w) => /\d/.test(w)), body: words(own.variants || '') });
  // One entry per listed car, plus one per M or S car that shares its body (its own years and chassis code).
  const entries = rows.flatMap((r) => [entry(r, { model: r.model, chassis: r.chassis, variants: r.variants, years: yearList(r) }),
    ...(r.m || []).map((m) => entry(r, m))]);
  // The codes in a card's body line ("F31 Touring · F34 GT") belong to the car too.
  entries.forEach((e) => e.codes.push(...e.body.filter((w) => /^[a-z]\d+$/.test(w))));
  // What the homepage checker has and this list doesn't, as [make, model, years] (written by the generator). No card.
  for (const [name, model, ys] of JSON.parse($('[data-fit-also]')?.textContent || '[]')) {
    entries.push(entry({ make: name, makeId: data.makes.find((m) => m.name === name)?.id }, { model, chassis: '', years: ys }));
  }

  const MAKE = { __proto__: null, vw: 'Volkswagen', mb: 'Mercedes-Benz', merc: 'Mercedes-Benz', amg: 'Mercedes-Benz', chevy: 'Chevrolet', infinity: 'Infiniti', cooper: 'MINI' };
  for (const e of entries) for (const w of [joined(e.make), ...(e.make === 'Land Rover' ? [] : words(e.make))]) MAKE[w] = e.make;
  // Trim names, only the ones sold in the listed years: a C230 or an NX350 is not a car on this list.
  const BMW_TRIM = /^(?!m440)m?(?:(1)(?:16|18|20|23|25|28|30|35|40)|(2)(?:18|20|25|28|30|35|40)|(3)(?:16|18|20|23|25|28|30|35|40)|(4)(?:18|20|25|28|30|35|40)|(5)(?:20|23|25|28|30|35|40|45|50)|(6)(?:30|40|50)|(7)(?:30|40|50|60))(?:x?[ide]|[il]x|is|xit?|x?li|ld)?$/;
  const BENZ_TRIM = /^(?:(a)(?:180|200|220|250|35|45)|(b)(?:180|200|220|250)|(c)(?:180|200|220|250|300|350|400|450|43|63)|(cla)(?:180|200|220|250|35|45)|(cls)(?:350|400|450|550|53|63)|(e)(?:200|220|250|300|350|400|450|550|43|53|63)|(g)(?:350|550|63|65)|(gl)(?:350|450|550|63)|(gla)(?:180|200|220|250|35|45)|(glb)(?:200|250|35)|(glc)(?:200|250|300|350|43|63)|(gle)(?:300|350|400|450|500|550|580|43|53|63)|(glk)(?:250|350)|(gls)(?:350|400|450|500|550|580|600|63)|(ml)(?:250|350|400|550|63)|(s)(?:400|450|550|560|600|63|65)|(sl)(?:400|450|550|63|65)|(slk)(?:200|250|300|350|55))[a-z]?$/;
  const LEXUS_TRIM = /^(?:(ct)200|(es)(?:250|300(?=h)|350)|(gs)(?:200|300|350|450)|(is)(?:200|250|300|350)|(lc)500|(ls)(?:460|500|600)|(lx)570|(nx)(?:200|300)|(rc)(?:200|300|350)|(rx)(?:350|450)|(ux)(?:200|250))(?:hl?|t|l)?$/;
  // 328i -> BMW 3series, C300 -> Mercedes cclass, RX350 -> Lexus rx. Null when it isn't a trim name.
  const trim = (w) => {
    const name = (re) => re.exec(w)?.slice(1).find(Boolean);
    let m = name(BMW_TRIM);
    if (m) return { make: 'BMW', unit: `${m}series` };
    if ((m = name(LEXUS_TRIM))) return { make: 'Lexus', unit: m };
    if ((m = name(BENZ_TRIM))) return { make: 'Mercedes-Benz', unit: m.length === 1 ? `${m}class` : m };
    return null;
  };
  // Other spellings, on the words with a space around each.
  const SPELLING = [
    [/ (?:m sports?|msport|m (?:package|pkg|performance|tech)|tesla (?:style|type)|\d (?:doors?|dr|cyl|cylinder|seats?|seater|passenger))(?= )/g, ''],
    [/ (x[1-6])(m?\d\d[ide]|[di])(?= )/g, ' $1 $2'], [/ active ?hybrid(?: ?([357]))?(?= )/g, (_, n) => (n ? ` ${n}series` : '')],
    [/ ([1-8]) ?(?:series|gt|gran turismo)(?= )/g, ' $1series'], [/ series ([1-8])(?= )/g, ' $1series'],
    [/ ([a-z]) ?class(?= )/g, ' $1class'], [/ class ([abcegsv])(?= )/g, ' $1class'], [/ ([a-z]{2,3}) ?class(?= )/g, ' $1'],
    [/ land ?rover(?= )/g, ' landrover'], [/ rangerover(?= )/g, ' range rover'], [/ landcruiser(?= )/g, ' land cruiser'],
    [/ evoque(?= )/g, ' range rover evoque'], [/ clubman(?= )/g, ' cooper clubman'], [/ prado(?= )/g, ' land cruiser prado'],
    [/ (?:alltrack|sportwagen|sportwagon)(?= )/g, ' golf'], [/ metris(?= )/g, ' vclass'], [/ g ?wag[oe]n(?= )/g, ' gclass'],
    [/ (?:carrera(?! gt )|targa)(?= )/g, ' 911'], [/ 718(?= )/g, ' 982'], [/ a8 ?l(?= )/g, ' a8'], [/ i3s(?= )/g, ' i3'], [/ (328|335)ci(?= )/g, ' $1i'],
    [/ (?:tuareg|toureg|tourag|touarag|touarge|tourage)(?= )/g, ' touareg'],
  ];
  // Cars whose name contains one on the list but that are not it. x3m and x4m are there so "x3 m" isn't read as an X3.
  const NOT_THESE = [['velar'], ['lincoln'], ['mach'], ['lightning'], ['trac'], ['prime'], ['solara'], ['gr'], ['cross', 'corolla'], ['cross', 'yaris'],
    ['cross', 'atlas'], ['sport', 'bronco'], ['grand', 'highlander'], ['limited', 'tiguan'], ['limited', 'malibu'], ['spur'], ['van', 'eclass'], ['x3m'], ['x4m']];
  const BODY = ['convertible', 'coupe', 'roadster'];
  // Words that say nothing about the model, and engine sizes (35i, M40i, V8).
  const PLAIN = new RegExp('^(?:my|the|an|for|with|in|on|and|or|to|of|it|is|have|has|got|car|new|used|year|model|series|class|sedan|convertible|coupe|cabrio|cabriolet|'
    + 'roadster|wagon|touring|avant|estate|sportback|hatch|hatchback|gran|suv|truck|hybrid|electric|diesel|sports?|premium|plus|luxury|package|base|amg|quattro|xdrive|sdrive|awd|'
    + 'rwd|fwd|4matic|4motion|navi|nav|navigation|screen|carplay|android|auto|apple|wireless|black|white|silver|gr[ae]y|blue|red|\\d\\d[a-z]{0,2}|m\\d\\d[ide]+|v(?:6|8|10|12))$');
  // Chassis codes by shape, to catch the ones that aren't listed (X5 G05, C-Class W203, 911 992).
  const CODE = /^(?:[efgiu]\d\d|[abchlrsvwx]\d{3}|[bcd]\d|[78][a-z]|9\d\d|mk\d)$/;
  const VOCABULARY = new Set([...entries.flatMap((e) => [...e.units, ...e.codes]), 'x3m', 'x4m']);

  function parse(text) {
    const typedYears = new Set();
    const plain = String(text).toLowerCase().replace(/['’‘]([01]\d|2\d)(?!\d)/g, ' 20$1 ').replace(/(?:^|\s)\d\.\d\w*/g, ' ');
    let line = ` ${words(plain).filter((w) => !(/^(19|20)\d\d$/.test(w) && typedYears.add(w))).join(' ')} `;
    for (const [from, to] of SPELLING) line = line.replace(from, to);
    // Put names typed apart back together: x 5, c 300, x5 m, 4 runner, f pace.
    const typed = words(line), list = [], named = typed.map((w) => MAKE[w]);
    for (let i = 0; i < typed.length; i++) {
      const w = typed[i], size = [3, 2].find((n) => {
        const part = typed.slice(i, i + n), name = part.join('');
        // "a 4 runner" is an article, "audi a 4" is not.
        if (part.length < n || w === 'a' && !named.includes('Audi') && !named.includes('Mercedes-Benz')) return false;
        return part.some((p) => p.length === 1 || /^\d+[a-z]*$/.test(p)) && (VOCABULARY.has(name) || trim(name));
      }) || (/^(?:[a-z]{2}|discovery)$/.test(w) && VOCABULARY.has(w) && /^\d{1,3}$/.test(typed[i + 1] || '') ? 2 : 1);   // RX-8, CT6 and Discovery 4 are other cars
      list.push(typed.slice(i, i + size).join(''));
      i += size - 1;
    }
    // A year still being typed ("201") isn't a car name.
    if (list.length && /^(19|20)\d?$/.test(list[list.length - 1])) list.pop();
    // Two different years ("2014-2018 x5") don't pick one: the answer lists the years instead.
    return { year: typedYears.size === 1 ? [...typedYears][0] : '', words: list };
  }
  // The cars a search names, whatever their year. known = the search names a model, not just a make.
  function find(list) {
    const none = { hits: [], known: false };
    const makes = new Set(list.map((w) => MAKE[w]).filter(Boolean));
    const pool = makes.size ? entries.filter((e) => makes.has(e.make)) : entries;
    const bmw = makes.has('BMW') || list.some((w) => /^(?:[xm][1-6]m?|[1-7]series|z4)$/.test(w) || trim(w)?.make === 'BMW');
    const names = new Set(), codes = [], rest = [];
    let sure = true;
    for (const w of list) {
      // E53 and E63 are AMG trims and old BMW bodies.
      const t = !(bmw && /^e[56]3$/.test(w)) && trim(w);
      if (MAKE[w]) { if (w === 'cooper' || w === 'amg') names.add(w); }
      else if (t && (!makes.size || makes.has(t.make))) { names.add(t.unit); if (/^\d+$/.test(w)) sure = false; }
      else if (pool.some((e) => e.units.includes(w))) names.add(w);
      // A two-character code (B8, 4G) counts next to its make or as the whole search: "c7 corvette" is not an Audi.
      else if (pool.some((e) => e.codes.includes(w)) && (w.length > 2 || makes.size || list.length === 1)) codes.push(w);
      else rest.push(w);
    }
    if (NOT_THESE.some((car) => car.every((w) => names.has(w) || rest.includes(w)))) return none;
    const bodies = (e) => e.units.every((u) => BODY.includes(u));
    let hits = pool.filter((e) => e.units.every((u) => names.has(u)) && (!bodies(e) || makes.has(e.make)));
    // The longer name wins: Range Rover Sport over Range Rover, MINI Countryman over Cooper, E-Class over Convertible.
    const loses = (e, by) => by.make === e.make && by.model !== e.model && (e.units.every((u) => by.units.includes(u))
      || e.model === 'Cooper' && !by.units.includes('cooper') || e.make === 'Mercedes-Benz' && bodies(e));
    hits = hits.filter((e) => !hits.some((by) => loses(e, by)));
    const used = new Set(hits.flatMap((e) => e.units));
    const left = [...rest, ...[...names].filter((u) => !used.has(u))].filter((w) => w.length > 1 && !PLAIN.test(w));
    // LX, LS, SL and IS are trims and words too. Alone or next to "Lexus" they are the car.
    const short = (e) => e.units.every((u) => /^[a-z]{2}$/.test(u)) && !makes.has(e.make) && !list.some((w) => trim(w)?.unit === e.units[0]);
    if (left.length || new Set(hits.map((e) => e.model)).size > 1) hits = hits.filter((e) => !short(e));
    if (hits.length) {
      // A code that isn't this car's means another body. Audi's B8 or C7 only counts where the list uses such codes (A4, A6), not for an A5.
      const code = [...codes, ...rest].filter((w) => (/^[bcd]\d$/.test(w) ? hits.some((e) => e.codes.some((c) => c.length === 2 && c[0] === w[0]))
        : CODE.test(w) || entries.some((e) => e.codes.includes(w) && hits.some((h) => h.make === e.make))));
      if (code.length) hits = hits.filter((e) => code.some((w) => e.codes.includes(w)));
      // A bare number needs the make, or nothing else that could belong to another car ("c 230", "fiat 124").
      return !hits.length || !sure && !makes.size && (left.some((w) => w !== 'gt') || list.some((w) => w.length === 1)) ? none : { hits, known: true };
    }
    if (codes.length) return left.length ? none : { hits: pool.filter((e) => codes.some((w) => e.codes.includes(w))), known: true };
    // "BMW 3" and "Mercedes E" mean the series and the class.
    const lone = list.filter((w) => w.length === 1 && !MAKE[w]);
    if (!left.length && makes.size && lone.length === 1) {
      const by = pool.filter((e) => e.units.join('') === `${lone[0]}${/\d/.test(lone[0]) ? 'series' : 'class'}`);
      if (by.length) return { hits: by, known: true };
    }
    // A name still being typed: tigu, range ro, 3 ser, merc. A GT-R without AMG is a Nissan.
    const tail = (list.length > 1 ? list.filter((w) => !MAKE[w] && !PLAIN.test(w)) : list).join('');
    const begins = (e, w) => e.units.some((u) => u.startsWith(w) && !BODY.includes(u)), enough = (w) => w.length > 2 || /\d[a-z]|[a-z]\d/.test(w);
    if (tail.length > 1 && tail !== 'gtr') {
      const models = pool.filter((e) => left.some(enough) && [...left, ...lone].every((w) => begins(e, w)) || left.length < 2 && enough(tail) && begins(e, tail));
      const brands = makes.size || left.length > 1 ? [] : entries.filter((e) => [...words(e.make), joined(e.make)].some((w) => w.startsWith(tail)));
      if (models.length || brands.length) return { hits: [...new Set([...models, ...brands])], known: models.length > 0 };
    }
    if (left.length || lone.some((w) => /\d/.test(w)) || !makes.size && lone.length < list.length) return none;
    return { hits: pool, known: false };
  }

  let view = 'cards', make = 'all', year = '', query = '';

  const card = (r) => `
    <li class="fit-card">
      <div class="fit-render"><img ${cardImg(r)} alt="${esc(`${r.make} ${r.model} ${r.chassis}`)}" loading="lazy" width="900" height="480"></div>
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
  // The bare text links on this page all say "Text a VIN".
  document.querySelectorAll('a[href="sms:+16199537761"]').forEach((a) => { a.href = smsLink('Hi DashRev! I’d like CarPlay. My VIN is '); });

  // The answer sits right under the search box.
  const verdict = (text, y, found, list) => {
    const v = $('[data-fit-verdict]');
    if (!v) return;
    v.hidden = !y && text.length < 2;
    if (v.hidden) return;
    const names = (es) => [...new Set(es.map((e) => `${e.make} ${e.model}`))];
    const of = (es) => ranges({ years: es.flatMap((e) => e.years) }).map(rangeLabel).join(', ');
    let html, yes = list.length > 0;
    if (yes && found.known) {
      const n = names(list);
      html = n.length === 1 ? `<strong>Yes, the ${y ? `${y} ` : ''}${esc(n[0])} is on our list.</strong>${y ? '' : ` ${of(list)}.`}`
        : `<strong>Yes, on our list${y ? ` for ${y}` : ''}:</strong> ${esc(n.slice(0, 3).join(', '))}${n.length > 3 ? ` and ${n.length - 3} more` : ''}.`;
    } else if (yes) {
      const n = names(list).length;
      html = `<strong>${n} ${n === 1 ? 'model' : 'models'} on our list${y ? ` for ${y}` : ''}.</strong>${text ? ` Add your model${y ? '' : ' and year'}.` : ''}`;
    } else {
      const n = names(found.known ? found.hits : []);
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
      : `<p class="fit-empty">${hits.length ? 'No picture yet.' : 'No match on this list.'} Text us the car and a photo of your main menu.</p>`;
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
