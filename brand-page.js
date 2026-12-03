'use strict';
// Brand pages: start the fit checker on this page's make (body data-make).
(() => {
  const make = document.body.dataset.make;
  const select = document.getElementById('owner-make');
  if (!make || !select || ![...select.options].some(option => option.value === make)) return;
  select.value = make;
  select.dispatchEvent(new Event('change'));
})();
