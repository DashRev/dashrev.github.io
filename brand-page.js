'use strict';
// Generated model options carry only this make's catalog years and screen choices.
(() => {
  const form = document.querySelector('[data-brand-fit]');
  if (!form) return;
  const make = document.body.dataset.make;
  const { model, year, vehicleDetails } = form.elements;
  const result = document.getElementById('owner-result');
  const title = document.getElementById('owner-result-title');
  const verdict = document.getElementById('owner-verdict');
  const note = document.getElementById('owner-verdict-note');
  const image = result.querySelector('.brand-car img');
  const guide = result.querySelector('.lx-guide');
  const message = document.getElementById('owner-message');
  const status = result.querySelector('[data-owner-copy-status]');

  function updateDetails() {
    const other = model.value === 'other';
    form.querySelector('[data-vehicle-details]').hidden = !other;
    vehicleDetails.disabled = !other;
    if (!other) vehicleDetails.value = '';
  }

  function showGuide(screen) {
    guide.open = false;
    guide.hidden = !screen;
    if (!screen) return;
    const menus = screen.menus;
    guide.querySelector('summary').textContent = menus.length ? 'Compare controller and menu photos' : 'See controller photos';
    guide.querySelector('.lx-menu-guide').hidden = !menus.length;
    guide.querySelectorAll('[data-example]').forEach(tile => {
      const key = tile.dataset.example;
      tile.hidden = !(screen.controller.includes(key) || menus.includes(key));
    });
  }

  function addNote(text) {
    const line = document.createElement('p');
    line.textContent = text;
    note.append(line);
    return line;
  }

  function lexusOptions(data, y) {
    const screen = data.new.find(row => row.first <= y && y <= row.last);
    const keep = data.keep.includes(y);
    showGuide(screen?.size ? screen : null);
    const upgrade = screen?.size ? 'a new ' + screen.size + ' screen' : '';
    if (keep && upgrade) verdict.textContent = 'Keep your factory screen or get ' + upgrade + '.';
    else if (keep) verdict.textContent = 'Add CarPlay to your factory screen.';
    else verdict.textContent = 'CarPlay with ' + upgrade + '.';
    if (screen?.size) {
      const controls = screen.controller.replace('no controller', 'a storage tray');
      addNote('Look for a ' + controls + ' by the shifter.');
      if (screen.menus.length) addNote('Check the menu photos below for fit.');
    } else if (screen) {
      addNote('Looking for a new screen? We’ll check the size against your center console.');
    }
    addNote('Text us photos of your main menu and the controls by your shifter to confirm fit and price.');
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const y = Number(year.value);
    const name = model.value === 'other' ? vehicleDetails.value.trim() : model.value;
    const car = [y, make, name].filter(Boolean).join(' ');
    const data = JSON.parse(model.selectedOptions[0].dataset.fit || '{}');
    const listed = data.years?.includes(y);
    const activation = make === 'BMW' && y >= 2016 && y <= 2020;
    title.textContent = car;
    result.dataset.availability = listed ? 'yes' : 'no';
    // Don't guess a body style in overlapping years, or substitute a nearby model.
    const cards = data.cards?.filter(card => card.years.includes(y)) || [];
    image.hidden = !listed || cards.length !== 1;
    if (!image.hidden) image.src = 'assets/vehicles/' + cards[0].image + '.webp';
    else image.removeAttribute('src');
    note.replaceChildren();
    if (guide) guide.hidden = true;
    if (!listed) {
      verdict.textContent = 'Let’s check your setup.';
      addNote('Text us a photo of your main menu and center console. We’ll check what fits and send your price.');
    } else if (make === 'Lexus') {
      lexusOptions(data, y);
    } else {
      verdict.textContent = form.dataset.start
        ? 'CarPlay on your factory screen from $' + form.dataset.start + ' installed.'
        : 'CarPlay kits are listed for your BMW.';
      addNote('Text us a photo of your main menu and center console to confirm the kit and installed price.');
    }
    const vinLink = document.querySelector('[data-vin-link]');
    if (vinLink) vinLink.hidden = activation;
    if (activation) {
      const link = document.createElement('a');
      link.className = 'text-link';
      link.href = 'bmw-carplay-activation.html#vin-check';
      link.textContent = 'Check your VIN for BMW CarPlay activation';
      addNote('').append(link);
    }
    const request = 'Can you confirm what fits and the installed price? I’ll attach photos of my main menu and center console.';
    setContactLinks(result, 'Hi DashRev! I have a ' + car + '. ' + request + ' My installation location is: ');
    result.querySelector('[data-sms]').textContent = listed ? 'Text us for a price' : 'Text us to check';
    message.value = result.dataset.message;
    status.textContent = '';
    result.querySelector('.message-preview').open = false;
    showResult(form, result, title);
  });

  result.querySelector('[data-copy-owner]').addEventListener('click', () => copyMessage(message, status));
  result.querySelector('[data-edit-owner]').addEventListener('click', () => {
    document.querySelector('[data-vin-link]')?.removeAttribute('hidden');
    restoreForm(form, result);
  });
  model.addEventListener('change', updateDetails);
  updateDetails();
  document.querySelector('[data-fit-fallback]').hidden = true;
  form.hidden = false;
})();
