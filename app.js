'use strict';
// Shared editable business details. No analytics, network form submission or storage.
const DASHREV = { phone: '+16199537761' };
const VEHICLE_CATALOG = window.DASHREV_VEHICLES?.makes || [];
const OTHER_VEHICLE = 'Other / not sure';
function fillMakes(select) {
  select.replaceChildren(new Option('Choose a brand', ''));
  for (const make of VEHICLE_CATALOG) select.add(new Option(make.name, make.name));
  select.add(new Option(OTHER_VEHICLE, OTHER_VEHICLE));
}
function setupVehicleSelectors(container) {
  const make = container.querySelector('[name=make]');
  const model = container.querySelector('[name=model]');
  const details = container.querySelector('[data-vehicle-details]');
  const detailsInput = details.querySelector('input');
  fillMakes(make);
  function updateDetails() {
    const show = make.value === OTHER_VEHICLE || model.value === OTHER_VEHICLE;
    details.hidden = !show;
    detailsInput.disabled = !show;
    if (!show) detailsInput.value = '';
  }
  function updateModels() {
    model.replaceChildren(new Option(make.value ? 'Choose a model' : 'Choose a make first', ''));
    model.disabled = !make.value;
    for (const entry of VEHICLE_CATALOG.find(entry => entry.name === make.value)?.models || []) {
      model.add(new Option(entry.name, entry.name));
    }
    if (make.value) model.add(new Option(OTHER_VEHICLE, OTHER_VEHICLE));
    if (make.value === OTHER_VEHICLE) model.value = OTHER_VEHICLE;
    model.setCustomValidity('');
    detailsInput.value = '';
    updateDetails();
  }
  make.addEventListener('change', updateModels);
  model.addEventListener('change', () => { model.setCustomValidity(''); updateDetails(); });
  updateModels();
}
function vehicleDescription(container) {
  const value = name => container.querySelector('[name=' + name + ']').value.trim();
  const details = container.querySelector('[name=vehicleDetails]');
  const known = [value('year'), value('make'), value('model')].filter(v => v && v !== OTHER_VEHICLE);
  const extra = !details.disabled && details.value.trim();
  if (extra) known.push(extra);
  if (!known.length) return 'Vehicle details to confirm';
  if (!extra && (!value('make') || value('make') === OTHER_VEHICLE || value('model') === OTHER_VEHICLE)) known.push('vehicle — details to confirm');
  return known.join(' ');
}
function setContactLinks(container, message) {
  const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  container.querySelector('[data-sms]').href = `sms:${DASHREV.phone}${isApple ? '&' : '?'}body=${encodeURIComponent(message)}`;
  container.querySelector('[data-whatsapp]').href = `https://wa.me/${DASHREV.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
  container.dataset.message = message;
}
async function copyMessage(message, status) {
  try { await navigator.clipboard.writeText(message.value); status.textContent = 'Message copied. Paste it into your preferred messaging app.'; }
  catch {
    const preview = message.closest('details'); if (preview) preview.open = true;
    message.focus(); message.select();
    status.textContent = 'Your message is selected. Use your device’s Copy command.';
  }
}
// ---- Fit checker capture: the picks behind a message, saved under a short ref the message carries.
// The one exception to the first line of this file: sent when the visitor taps Text, WhatsApp or Copy, or asks for the
// price by text. Nothing is sent before that.
const FIT_API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8788' : 'https://dashrev-vin.dashrev.workers.dev';
const FIT_CONSENT = 'fit-price-v1';   // wording under the number field; change both together (dashrev-phone docs/consent-wording.md)
let fitPicks = null, fitSent = '';
function newRef() {   // no 0/O/1/I, so it survives being read aloud or retyped
  const letters = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  return [...crypto.getRandomValues(new Uint8Array(4))].map(n => letters[n % 32]).join('');
}
function sendFitTap(via) {
  if (!fitPicks) return;
  const body = JSON.stringify({ ...fitPicks(), via });
  if (body === fitSent) return;   // the same button again with nothing changed
  fitSent = body;
  // Leaves in the background as the messaging app opens. If it can't, the customer's message still works.
  try {
    if (!navigator.sendBeacon?.(FIT_API + '/fit', body)) fetch(FIT_API + '/fit', { method: 'POST', body, keepalive: true }).catch(() => {});
  } catch {}
}
document.addEventListener('click', event => {
  const result = document.querySelector('#owner-result');
  if (!result || result.hidden) return;
  const link = event.target.closest?.('a,button');
  if (!link || !(result.contains(link) || link.closest('.mobile-bar'))) return;
  if (link.matches('[data-whatsapp]')) sendFitTap('whatsapp');
  else if (link.matches('[data-copy-owner]')) sendFitTap('copy');
  else if (link.matches('[data-sms]') || (link.matches('.mobile-bar .btn') && link.href.startsWith('sms:'))) sendFitTap('sms');
});
// VINs never contain I, O or Q, so those are a misread 1 or 0.
function readVin(raw) {
  const typed = raw.toUpperCase().replace(/^\s*VIN\b/, '').replace(/[^A-Z0-9]/g, '');
  const vin = typed.replace(/I/g, '1').replace(/[OQ]/g, '0');
  const values = { A:1, B:2, C:3, D:4, E:5, F:6, G:7, H:8, J:1, K:2, L:3, M:4, N:5, P:7, R:9, S:2, T:3, U:4, V:5, W:6, X:7, Y:8, Z:9 };
  const weights = [8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2];
  const rest = [...vin].reduce((sum, c, i) => sum + (/\d/.test(c) ? Number(c) : values[c]) * (weights[i] || 0), 0) % 11;
  const note = !vin ? '' : vin.length !== 17 ? 'That’s ' + vin.length + ' character' + (vin.length === 1 ? '' : 's') + '. A VIN has 17.'
    : vin[8] !== (rest === 10 ? 'X' : String(rest)) ? 'That VIN doesn’t check out. One wrong character is enough, so compare it once more.'
    : vin !== typed ? 'Looks good. VINs never use the letters I, O or Q, so we changed them to 1 and 0.' : 'Looks good.';
  return { vin, note, ok: note.startsWith('Looks good') };
}
// "Text me the price": the one way to reach us here without sending a message first.
function addPriceForm(result) {
  result.querySelector('.fit-price')?.remove();
  const form = document.createElement('form');
  form.className = 'fit-price';
  form.noValidate = true;
  form.innerHTML = `
    <label for="fit-price-phone">Or have us text you the price</label>
    <div class="fit-price-row"><input id="fit-price-phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="32" placeholder="Mobile number" aria-describedby="fit-price-note">
      <button class="btn btn-outline" type="submit">Text me the price</button></div>
    <div class="fit-hp" aria-hidden="true"><label>Company<input name="company" type="text" tabindex="-1" autocomplete="off"></label></div>
    <p class="small" id="fit-price-note">Optional. DashRev will only use it to text you this price: one message, no marketing. Message and data rates may apply. Reply STOP to opt out or HELP for help. <a class="text-link" href="privacy.html">Privacy policy</a> · <a class="text-link" href="terms.html#sms">Terms</a></p>
    <p class="status-note" role="status"></p>`;
  result.querySelector('.message-preview').before(form);
  const input = form.querySelector('[type=tel]'), button = form.querySelector('button'), status = form.querySelector('[role=status]');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const phone = input.value.trim(), digits = phone.replace(/\D/g, '').length;
    if (digits < 10 || digits > 15 || /[a-z]/i.test(phone)) {
      status.textContent = 'That number doesn’t look right. Check it and try again.';
      input.focus();
      return;
    }
    button.disabled = true; button.textContent = 'Sending…'; status.textContent = '';
    let answer = '';
    try {
      const response = await fetch(FIT_API + '/fit', { method: 'POST', body: JSON.stringify({ ...fitPicks(), via: 'price', phone,
        consent: FIT_CONSENT, company: form.elements.company.value }), signal: AbortSignal.timeout?.(15000) });
      answer = (await response.json()).status;
    } catch {}
    if (answer === 'ok') {
      for (const part of form.children) part.hidden = part !== status;
      status.classList.add('fit-price-ok');
      status.textContent = 'Got it. We’ll text ' + phone + ', usually within the hour.';
      return;
    }
    button.disabled = false; button.textContent = 'Text me the price';
    status.textContent = (answer === 'rate_limited' ? 'Too many tries from this connection.' : 'That didn’t go through.') + ' Use the text button above instead.';
  });
}
// Optional details live only in this result until the visitor taps one of its buttons.
function prepareOwnerReply(result, { make, model, year, car, listed, activation, manual = false }) {
  const data = window.DASHREV_FIT_DATA;
  const brand = listed && data?.options[make];
  const variants = make === 'Lexus' ? data?.lexus[model] : null;
  const choices = Object.entries(brand?.prices || {}).filter(([kind]) =>
    make !== 'Lexus' || variants?.[kind]?.includes(year));
  const labels = { kept: 'Keep my screen', new: 'New screen' };
  const examples = (data?.examples || []).filter(item => !manual && item.make === make &&
    item.model === model && (item.year === year ||
      (make === 'BMW' && model === 'X5' && [2012, 2013].includes(year) && [2012, 2013].includes(item.year))));
  examples.sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year));
  result.querySelector('.fit-options')?.remove();
  const box = document.createElement('div');
  box.className = 'fit-options';
  box.innerHTML = `
    <div class="fit-prices"></div>
    <div class="fit-proof"></div>
    <details class="fit-more"><summary>Phone and city (optional)</summary>
      <div><label>Phone<select data-platform><option value="">Choose</option>
        <option>iPhone</option><option>Android</option><option>Both</option></select></label>
      <label>City<input data-city type="text" autocomplete="address-level2" maxlength="60"></label></div>
    </details>`;
  result.querySelector('.actions').before(box);
  const ref = newRef();
  let vinField = null;
  if (activation) {
    const field = document.createElement('div');
    field.className = 'fit-vin';
    field.innerHTML = `<label for="fit-vin">Your VIN, to check activation (optional)</label>
      <input id="fit-vin" data-vin type="text" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="17 characters" aria-describedby="fit-vin-note">
      <p class="small" id="fit-vin-note" role="status">On your registration or the driver’s door jamb.</p>`;
    box.querySelector('.fit-more').before(field);
    vinField = field.querySelector('input');
    const vinNote = field.querySelector('p');
    const judge = () => {
      const { vin, note, ok } = readVin(vinField.value);
      if (ok) vinField.value = vin;
      vinNote.textContent = note || 'On your registration or the driver’s door jamb.';
      vinNote.classList.toggle('fit-vin-ok', ok);
      vinField.setAttribute('aria-invalid', String(Boolean(note) && !ok));
    };
    vinField.addEventListener('change', judge);
    // Speak up while typing only once the VIN is complete.
    vinField.addEventListener('input', () => { if (readVin(vinField.value).vin.length >= 17) judge(); });
  }
  addPriceForm(result);
  let tapNote = result.querySelector('.fit-ref');
  if (!tapNote) {
    tapNote = document.createElement('p');
    tapNote.className = 'small fit-ref';
    (result.querySelector('.handoff-note') || result.querySelector('.actions')).after(tapNote);
  }
  tapNote.textContent = 'When you tap Text, WhatsApp or Copy, we also get these details as Ref ' + ref + ', so we can match your message.';
  const prices = box.querySelector('.fit-prices');
  let preference = '';
  if (choices.length > 1) {
    prices.setAttribute('role', 'group');
    prices.setAttribute('aria-label', 'Screen preference, optional');
    for (const [kind, price] of choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.screen = kind;
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = labels[kind];
      const cost = document.createElement('span');
      cost.textContent = 'From $' + price + ' installed';
      btn.append(cost);
      prices.append(btn);
    }
    const neutral = document.createElement('button');
    neutral.type = 'button';
    neutral.dataset.screen = '';
    neutral.textContent = 'Not sure yet';
    neutral.setAttribute('aria-pressed', 'true');
    prices.append(neutral);
    prices.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button) return;
      preference = button.dataset.screen;
      for (const b of prices.children) b.setAttribute('aria-pressed', String(b === button));
      updateProof();
      updateReply();
    });
  } else if (choices.length && (make === 'Lexus' || !ownerForm.hasAttribute('data-brand-fit'))) {
    const [kind, price] = choices[0];
    prices.textContent = (kind === 'kept' ? 'Factory screen' : 'New screen') + ' from $' + price + ' installed';
  } else prices.hidden = true;
  const proof = box.querySelector('.fit-proof');
  function updateProof() {
    const example = examples.find(item => !preference || item.kind === preference);
    proof.replaceChildren();
    proof.hidden = !example;
    if (!example) return;
    // Open separately so the in-progress reply, city and checker stay in place.
    const link = document.createElement('a');
    link.href = 'index.html#' + example.anchor;
    link.target = '_blank';
    link.rel = 'noopener';
    const image = document.createElement('img');
    image.src = example.image;
    image.alt = '';
    const caption = document.createElement('span');
    caption.textContent = 'View ' + example.label + '\u00a0↗';
    const detail = document.createElement('small');
    detail.textContent = (example.kind === 'new' ? 'New display' : 'Original screen') + ' · Previous install';
    caption.append(detail);
    link.append(image, caption);
    proof.append(link);
  }
  function updateReply() {
    const phone = box.querySelector('[data-platform]').value;
    const city = box.querySelector('[data-city]').value.trim();
    const want = {kept: 'I’d like to keep my screen.', new: 'I’d like a new screen.'}[preference];
    const platform = {iPhone: 'I use an iPhone.', Android: 'I use Android and would like Android Auto.',
                      Both: 'I use both iPhone and Android.'}[phone];
    const ask = listed ? 'Can you confirm fit and the installed price?' : 'Could you check what fits and the installed price?';
    // Activation covers Android Auto too ($350 on the activation page), so Android owners still send the VIN.
    const coded = { Android: 'Android Auto', Both: 'CarPlay and Android Auto' }[phone] || 'CarPlay';
    const typedVin = vinField ? readVin(vinField.value).vin : '';
    const vin = activation ? 'Please also check ' + coded + ' activation. ' + (typedVin ? 'My VIN is ' + typedVin + '.' : 'I’ll send my VIN.') : '';
    const code = 'Ref ' + ref + '.';
    // Without a city the message ends on the open question, so it can be typed right there.
    const location = city ? ['My installation location is ' + city + '.', code] : [code, 'My installation location is: '];
    const text = ['Hi DashRev! My vehicle is ' + car + '.', want, platform, ask,
      'I’ll attach a photo of my main menu.', vin, ...location].filter(Boolean).join(' ');
    fitPicks = () => ({ ref, car, want: preference, platform: phone, city, vin: typedVin,
      page: window.location.pathname.split('/').pop().replace('.html', '') || 'index' });
    setContactLinks(result, text);
    result.querySelector('#owner-message').value = text;
    result.querySelector('[data-owner-copy-status]').textContent = '';
    const mobile = document.querySelector('.mobile-bar .btn');
    if (mobile && !result.hidden) mobile.href = result.querySelector('[data-sms]').href;
  }
  box.addEventListener('input', updateReply);
  box.addEventListener('change', updateReply);
  result.querySelector('.message-preview').open = false;
  updateProof();
  updateReply();
}

function showResult(form, result, heading) {
  form.hidden = true; result.hidden = false;
  document.querySelector('.mobile-bar')?.classList.remove('form-active');
  heading.focus({ preventScroll: true });
  result.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
  const mobileButton = document.querySelector('.mobile-bar .btn');
  if (mobileButton) {
    if (!mobileButton.dataset.originalHref) { mobileButton.dataset.originalHref = mobileButton.getAttribute('href'); mobileButton.dataset.originalLabel = mobileButton.textContent; }
    mobileButton.href = result.querySelector('[data-sms]').href;
    mobileButton.textContent = form.id === 'fleet-form' ? 'Text my vehicle list ↗' : result.dataset.availability === 'yes' ? 'Text us for my price' : 'Text us about my car';
  }
}
function restoreForm(form, result) {
  result.hidden = true; form.hidden = false;
  form.querySelector('select,input').focus();
  if (form.hasAttribute('data-brand-fit')) form.closest('#owner-check').scrollIntoView({block: 'start'});
  const mobileButton = document.querySelector('.mobile-bar .btn');
  if (mobileButton?.dataset.originalHref) { mobileButton.href = mobileButton.dataset.originalHref; mobileButton.textContent = mobileButton.dataset.originalLabel; }
}
// A match refers only to supplier-listed CarPlay model years, not every trim or screen.
function checkVehicleAvailability(make, model, year) {
  const entry = VEHICLE_CATALOG.find(item => item.name === make)?.models.find(item => item.name === model);
  return Boolean(entry?.carplayYears.includes(Number(year)));
}
const ownerForm = document.querySelector('#owner-form');
if (ownerForm && !ownerForm.hasAttribute('data-brand-fit')) {
  setupVehicleSelectors(ownerForm);
  const result = document.querySelector('#owner-result');
  function renderOwnerResult(manual = false) {
    const data = new FormData(ownerForm);
    const model = String(data.get('model') || '').trim();
    if (!manual && !model) { ownerForm.elements.model.setCustomValidity('Please choose your model.'); ownerForm.reportValidity(); return; }
    const vehicle = vehicleDescription(ownerForm);
    const available = !manual && checkVehicleAvailability(data.get('make'), model, data.get('year'));
    const heading = document.querySelector('#owner-result-title'); heading.textContent = vehicle;
    result.dataset.availability = available ? 'yes' : 'no';
    document.querySelector('#owner-verdict').textContent = available ? 'Yes, CarPlay kits are available for your car.' : 'Let’s take a closer look.';
    document.querySelector('#owner-verdict-note').textContent = available
      ? 'Send a photo of your main menu. We’ll confirm fit and your exact price.'
      : 'Send a photo of your main menu and we’ll tell you which CarPlay kit or screen fits.';
    // 2016-2020 BMWs may take factory CarPlay activation (NBT Evo iDrive 5/6 or EntryNav2); the VIN decides.
    const year = Number(data.get('year'));
    const activation = !manual && data.get('make') === 'BMW' && year >= 2016 && year <= 2020;
    let activationNote = document.querySelector('#owner-activation-note');
    if (!activationNote) {
      activationNote = document.createElement('p'); activationNote.id = 'owner-activation-note';
      document.querySelector('#owner-verdict-note').after(activationNote);
    }
    activationNote.hidden = !activation;
    activationNote.innerHTML = activation
      ? '<strong>Activation may be an option too.</strong> Many 2016–2020 BMWs can run BMW’s own wireless CarPlay, coded in from $250 with no new screen or adapter box. We need your VIN to check. <a class="text-link" href="bmw-carplay-activation.html#vin-check">Check your VIN for BMW CarPlay activation</a>'
      : '';
    result.querySelector('[data-sms]').textContent = 'Send via text';
    result.querySelector('[data-whatsapp]').textContent = 'Send via WhatsApp';
    prepareOwnerReply(result, { make: data.get('make'), model, year, car: vehicle, listed: available, activation, manual });
    showResult(ownerForm, result, heading);
  }
  ownerForm.addEventListener('submit', event => {
    event.preventDefault(); renderOwnerResult();
  });
  document.querySelector('[data-manual-check]').addEventListener('click', () => renderOwnerResult(true));
  document.querySelector('[data-copy-owner]').addEventListener('click', () => copyMessage(document.querySelector('#owner-message'), document.querySelector('[data-owner-copy-status]')));
  ownerForm.elements.model.addEventListener('input', () => ownerForm.elements.model.setCustomValidity(''));
  document.querySelector('[data-edit-owner]').addEventListener('click', () => restoreForm(ownerForm, result));
}
const fleetForm = document.querySelector('#fleet-form');
if (fleetForm) {
  const rows = document.querySelector('#fleet-rows');
  const add = document.querySelector('#add-vehicle');
  const result = document.querySelector('#fleet-result');
  let serial = 0;
  function renumber() {
    const all = [...rows.children];
    all.forEach((row, i) => { row.querySelector('legend').textContent = `Vehicle ${i + 1}`; row.querySelector('.remove-row').hidden = all.length === 1; row.querySelector('.remove-row').setAttribute('aria-label', `Remove vehicle ${i + 1}`); });
    add.disabled = all.length >= 10;
    add.textContent = all.length >= 10 ? '10 vehicles added — mention any others in your message' : '＋ Add another vehicle';
  }
  function setCollapsed(row, collapsed) {
    row.classList.toggle('is-collapsed', collapsed);
    const button = row.querySelector('.fleet-edit');
    button.setAttribute('aria-expanded', String(!collapsed));
    button.textContent = collapsed ? 'Edit' : 'Done';
    row.querySelector('.fleet-row-summary').textContent = collapsed ? vehicleDescription(row) : 'Vehicle details';
  }
  function collapseCompletedRows() {
    for (const row of rows.children) {
      const complete = [...row.querySelectorAll('input,select')].every(input => input.disabled || input.checkValidity());
      if (complete) setCollapsed(row, true);
    }
  }
  function addVehicle(focus = true) {
    const id = ++serial;
    const fieldset = document.createElement('fieldset'); fieldset.className = 'fleet-row';
    fieldset.innerHTML = `<legend>Vehicle</legend><div class="fields"><div class="field full"><label for="make-${id}">Make</label><select id="make-${id}" name="make" required><option value="">Choose a brand</option></select></div><div class="field full"><label for="model-${id}">Model</label><select id="model-${id}" name="model" required disabled><option value="">Choose a make first</option></select></div><div class="field"><label for="year-${id}">Year</label><input id="year-${id}" name="year" type="number" min="1980" max="2027" inputmode="numeric" placeholder="e.g. 2016" required></div><div class="field full" data-vehicle-details hidden><label for="vehicle-details-${id}">Vehicle details (optional)</label><input id="vehicle-details-${id}" name="vehicleDetails" maxlength="100" placeholder="Tell us the make or model, if known" disabled></div></div><button type="button" class="remove-row">Remove vehicle</button>`;
    setupVehicleSelectors(fieldset);
    const header = document.createElement('div'); header.className = 'fleet-row-heading';
    header.innerHTML = `<strong class="fleet-row-summary">Vehicle details</strong><button type="button" class="fleet-edit" aria-expanded="true" aria-controls="vehicle-fields-${id}">Done</button>`;
    fieldset.querySelector('.fields').id = `vehicle-fields-${id}`;
    fieldset.insertBefore(header, fieldset.querySelector('.fields'));
    header.querySelector('button').addEventListener('click', () => {
      if (fieldset.classList.contains('is-collapsed')) { setCollapsed(fieldset, false); fieldset.querySelector('select').focus(); }
      else {
        const invalid = [...fieldset.querySelectorAll('input,select')].find(input => !input.disabled && !input.checkValidity());
        if (invalid) { invalid.reportValidity(); return; }
        setCollapsed(fieldset, true);
      }
    });
    fieldset.addEventListener('invalid', () => setCollapsed(fieldset, false), true);
    fieldset.querySelector('.remove-row').addEventListener('click', () => { fieldset.remove(); renumber(); add.focus(); });
    fieldset.querySelector('[name=model]').addEventListener('input', e => e.target.setCustomValidity(''));
    rows.append(fieldset); renumber(); if (focus) fieldset.querySelector('select').focus();
  }
  addVehicle(false); add.addEventListener('click', () => { collapseCompletedRows(); addVehicle(); });
  fleetForm.elements.location.addEventListener('input', e => e.target.setCustomValidity(''));
  fleetForm.addEventListener('submit', event => {
    event.preventDefault();
    for (const input of fleetForm.querySelectorAll('input[type=text],input:not([type])')) { if (input.required && !input.disabled && !input.value.trim()) { input.setCustomValidity('Please enter a value.'); input.reportValidity(); return; } }
    const vehicles = [...rows.children].map((row, i) => `${i + 1}. ${vehicleDescription(row)}`);
    const message = `Hi DashRev! I'm a host / fleet owner interested in CarPlay and screen upgrades.\n\nVehicles:\n${vehicles.join('\n')}\n\nBased in: ${fleetForm.elements.location.value.trim()}\n\nPlease review the right setup and quote each vehicle. I'd like to discuss installation between bookings. I'll attach labeled dashboard photos.`;
    document.querySelector('#fleet-message').value = message; setContactLinks(result, message);
    const heading = document.querySelector('#fleet-result-title'); heading.textContent = `${vehicles.length} vehicle${vehicles.length === 1 ? '' : 's'}. Let’s make a plan.`;
    document.querySelector('#copy-status').textContent = '';
    showResult(fleetForm, result, heading);
  });
  document.querySelector('[data-edit-fleet]').addEventListener('click', () => { setCollapsed(rows.firstElementChild, false); restoreForm(fleetForm, result); });
  document.querySelector('#copy-message').addEventListener('click', () => copyMessage(document.querySelector('#fleet-message'), document.querySelector('#copy-status')));
}

// Form anchors stay useful after results; never discard a customer's entries.
document.querySelectorAll('[data-form-jump]').forEach(link => link.addEventListener('click', event => {
  const href = link.getAttribute('href');
  if (!href?.startsWith('#')) return;
  const panel = document.querySelector(href);
  const form = panel?.querySelector('form');
  const result = panel?.querySelector('.result');
  if (!panel || !form) return;
  event.preventDefault();
  const target = result && !result.hidden ? result : panel;
  target.scrollIntoView({block:'start', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  // Focus the heading, not an input, so tapping the CTA doesn't open the phone keyboard.
  const heading = target.querySelector('h2,h3');
  if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); }
}));
// Yield screen space to the keyboard or the visible submit button on phones.
const activeForm = ownerForm || fleetForm;
const bottomBar = document.querySelector('.mobile-bar');
const heroAction = document.querySelector('.product-actions .btn');
if (bottomBar && heroAction) {
  // The hero already has the primary action. Show the fixed action only after it passes.
  bottomBar.classList.add('hero-active');
  // Also observe the hero itself. A jump can skip over the button in a single frame.
  const heroObserver = new IntersectionObserver(() => {
    bottomBar.classList.toggle('hero-active', heroAction.getBoundingClientRect().bottom > 84);
  }, {rootMargin:'-84px 0px 0px 0px',threshold:[0,1]});
  heroObserver.observe(heroAction);
  heroObserver.observe(heroAction.closest('.hero'));
}
if (activeForm && bottomBar) {
  let submitVisible = false, actionsVisible = false;
  const refreshBar = () => {
    const editing = activeForm.contains(document.activeElement) && document.activeElement.matches('input,select,textarea');
    bottomBar.classList.toggle('form-active', activeForm.hidden ? actionsVisible : submitVisible || editing);
  };
  new IntersectionObserver(entries => { submitVisible = entries[0].isIntersecting; refreshBar(); }, {rootMargin:'-90px 0px 0px 0px',threshold:0.1}).observe(activeForm.querySelector('[type=submit]'));
  const actions = document.querySelector('.result .actions');
  if (actions) new IntersectionObserver(entries => {
    actionsVisible = entries[0].isIntersecting;
    refreshBar();
  }, {rootMargin:'-90px 0px 0px 0px'}).observe(actions);
  document.addEventListener('focusin', refreshBar);
  document.addEventListener('focusout', () => requestAnimationFrame(refreshBar));
}
const allVideos = [...document.querySelectorAll('video')];
allVideos.forEach(video => video.addEventListener('play', () => allVideos.forEach(other => { if (other !== video) other.pause(); })));
document.querySelectorAll('[data-comparison]').forEach(comparison => {
  const mobile = matchMedia('(max-width:760px)');
  const panes = [...comparison.querySelectorAll('.comparison-pane')];
  const buttons = [...comparison.querySelectorAll('[data-compare]')];
  let selected = 1;
  // Prepare both photos near the viewport, including the hidden mobile pane.
  const preparePhotos = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    comparison.querySelectorAll('img').forEach(image => { image.loading = 'eager'; });
    preparePhotos.disconnect();
  }, { rootMargin: '400px' });
  preparePhotos.observe(comparison);
  function updateComparison() {
    panes.forEach((pane, i) => {
      pane.hidden = mobile.matches && selected !== i;
      if (pane.hidden) pane.querySelector('video')?.pause();
    });
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(selected === i)));
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => { selected = i; updateComparison(); }));
  mobile.addEventListener('change', updateComparison);
  updateComparison();
});
// One selected installation on desktop; native scroll-snap swiping on phones.
document.querySelectorAll('[data-installation-gallery]').forEach(gallery => {
  const track = gallery.querySelector('.installation-track');
  const panels = [...track.children];
  const buttons = [...gallery.querySelectorAll('[data-installation]')];
  const mobile = matchMedia('(max-width:760px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
  const status = gallery.querySelector('[data-installation-status]');
  const navigation = gallery.querySelector('.installation-nav');
  const statusRow = status.closest('.installation-status');
  const names = panels.map(panel => panel.dataset.installationName || panel.querySelector('h3').childNodes[0].textContent.trim());
  let selected = 0, frame;
  gallery.classList.add('gallery-ready');
  function fitTrackHeight() {
    track.style.height = mobile.matches ? panels[selected].offsetHeight + 'px' : '';
  }
  function render() {
    panels.forEach((panel, i) => {
      const inactive = selected !== i;
      panel.hidden = !mobile.matches && inactive;
      panel.inert = inactive;
      panel.setAttribute('aria-hidden', String(inactive));
      if (inactive) panel.querySelectorAll('video').forEach(video => video.pause());
    });
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)));
    status.textContent = (selected + 1) + ' / ' + panels.length + ' · ' + names[selected];
    fitTrackHeight();
  }
  function scrollToSelected(behavior = 'instant') {
    if (mobile.matches) track.scrollTo({ left: panels[selected].offsetLeft - panels[0].offsetLeft, behavior });
  }
  function select(index) {
    selected = index;
    render();
    scrollToSelected(reducedMotion.matches ? 'instant' : 'smooth');
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => select(i)));
  track.addEventListener('scroll', () => {
    if (!mobile.matches) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const index = Math.max(0, Math.min(panels.length - 1, Math.round(track.scrollLeft / (panels[0].offsetWidth + 20))));
      if (index !== selected) { selected = index; render(); }
    });
  });
  function placeControls() {
    // Match reading/tab order to the mobile visual order without cloning controls.
    if (mobile.matches && (navigation.nextElementSibling !== statusRow || statusRow.nextElementSibling !== track)) {
      track.before(navigation, statusRow);
    } else if (!mobile.matches && track.nextElementSibling !== navigation) {
      track.after(navigation, statusRow);
    }
  }
  const resetLayout = () => { placeControls(); render(); scrollToSelected(); };
  mobile.addEventListener('change', resetLayout);
  window.addEventListener('resize', resetLayout);
  function followAnchor() {
    const index = panels.findIndex(panel => '#' + panel.id === location.hash);
    if (index >= 0) { selected = index; render(); scrollToSelected(); }
  }
  window.addEventListener('hashchange', followAnchor);
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    const index = panels.findIndex(panel => '#' + panel.id === link.getAttribute('href'));
    if (index >= 0) link.addEventListener('click', () => select(index));
  });
  const panelResize = new ResizeObserver(fitTrackHeight);
  panels.forEach(panel => panelResize.observe(panel));
  gallery.querySelectorAll('details').forEach(details => details.addEventListener('toggle', () => {
    if (!details.open) details.querySelectorAll('video').forEach(video => video.pause());
    fitTrackHeight();
  }));
  gallery.querySelectorAll('video').forEach(video => {
    // Crop only the poster. Playback always reveals the complete original frame.
    video.addEventListener('play', () => { video.dataset.started = 'true'; });
  });
  placeControls(); render(); followAnchor();
});
