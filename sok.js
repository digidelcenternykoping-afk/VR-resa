/* Söksidan för Resor i VR. Hittar en plats hos OpenStreetMap och skickar den till startsidan. */
(function () {
  'use strict';
  var NOMINATIM = 'https://nominatim.openstreetmap.org/search';
  var form = document.getElementById('sok');
  var falt = document.getElementById('sokord');
  var status = document.getElementById('status');

  function visa(text, fel) {
    status.textContent = text;
    status.className = fel ? 'status fel' : 'status';
  }

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var q = falt.value.trim();
    if (!q) { visa('Skriv en ort eller sevärdhet först.', true); return; }
    visa('Söker efter ' + q + '…');
    var url = NOMINATIM + '?format=jsonv2&limit=1&accept-language=sv&q=' + encodeURIComponent(q);
    fetch(url, { credentials: 'omit' })
      .then(function (r) { if (!r.ok) { throw new Error('HTTP ' + r.status); } return r.json(); })
      .then(function (svar) {
        var hit = svar && svar[0];
        if (!hit) { visa('Hittade ingen plats som heter ' + q + '.', true); return; }
        var p = new URLSearchParams({ namn: q, lat: hit.lat, lon: hit.lon });
        window.location.href = './#' + p.toString();
      })
      .catch(function () { visa('Sökningen fungerade inte just nu. Försök igen om en stund.', true); });
  });
})();
