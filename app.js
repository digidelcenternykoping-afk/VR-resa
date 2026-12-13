/* VR-resor – Digidelcenter, Nyköpings stadsbibliotek
 * Visar öppna 360-bilder från Panoramax och Mapillary i Quest-webbläsaren.
 * Sidan sparar inga kakor och inga uppgifter om besökaren.
 */
(function () {
  'use strict';

  var PANORAMAX = 'https://api.panoramax.xyz/api';
  var MAPILLARY = 'https://graph.mapillary.com';
  var NOMINATIM = 'https://nominatim.openstreetmap.org/search';
  var MLY_FALT = 'id,thumb_2048_url,thumb_original_url,computed_compass_angle,sequence,creator,captured_at,geometry';

  // ---------- Hjälpfunktioner ----------

  function hamtaJson(url) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, 20000);
    return fetch(url, { credentials: 'omit', signal: ctrl.signal })
      .then(function (r) {
        if (!r.ok) { throw new Error('HTTP ' + r.status); }
        return r.json();
      })
      .finally(function () { clearTimeout(timer); });
  }

  function laddaBild(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Bilden gick inte att ladda')); };
      img.src = url;
    });
  }

  function iFrankrike(lat, lon) {
    return lat > 41 && lat < 51.3 && lon > -5.5 && lon < 9.8;
  }

  // Visa aldrig e-postadresser som fotografnamn.
  function snyggtNamn(namn, reserv) {
    if (!namn || namn.indexOf('@') !== -1) { return reserv; }
    return namn;
  }

  function datumText(d) {
    if (!d) { return ''; }
    var t = new Date(d);
    if (isNaN(t)) { return ''; }
    return t.toLocaleDateString('sv-SE', { year: 'numeric', month: 'long' });
  }

  // ---------- Källa: Panoramax (öppna bilder, främst Frankrike) ----------

  var panoramax = {
    namn: 'Panoramax',
    ar360: function (f) {
      var p = f.properties || {};
      var io = p['pers:interior_orientation'];
      var fov = (io && io.field_of_view) || p['pers:interior_orientation.field_of_view'];
      return Number(fov) === 360;
    },
    tillBild: function (f) {
      var p = f.properties || {};
      var lankar = {};
      (f.links || []).forEach(function (l) { lankar[l.rel] = l.href; });
      var fotograf = (f.providers && f.providers[0] && f.providers[0].name) || p['geovisio:producer'];
      var licens = p.license === 'etalab-2.0' ? 'Licence Ouverte (etalab-2.0)' : (p.license || 'öppen licens');
      return {
        kalla: panoramax,
        id: f.id,
        snabb: f.assets && f.assets.sd && f.assets.sd.href,
        skarp: f.assets && f.assets.hd && f.assets.hd.href,
        fotograf: snyggtNamn(fotograf, 'en Panoramax-fotograf'),
        licens: licens,
        datum: datumText(p.datetime),
        lank: 'https://panoramax.xyz/#focus=pic&pic=' + encodeURIComponent(f.id),
        nastaUrl: lankar.next || null,
        forraUrl: lankar.prev || null
      };
    },
    sok: function (lat, lon) {
      var radier = [0.002, 0.006, 0.015];
      var self = this;
      function prova(i) {
        if (i >= radier.length) { return Promise.resolve(null); }
        var r = radier[i];
        var url = PANORAMAX + '/search?limit=20&filter=' + encodeURIComponent('"field_of_view"=360') + '&bbox=' +
          [lon - r, lat - r, lon + r, lat + r].map(function (v) { return v.toFixed(5); }).join(',');
        return hamtaJson(url).then(function (svar) {
          var hit = (svar.features || []).filter(self.ar360)[0];
          return hit ? self.tillBild(hit) : prova(i + 1);
        });
      }
      return prova(0);
    },
    granne: function (bild, riktning) {
      var url = riktning > 0 ? bild.nastaUrl : bild.forraUrl;
      if (!url || url.indexOf(PANORAMAX) !== 0) { return Promise.resolve(null); }
      var self = this;
      return hamtaJson(url).then(function (f) {
        return self.ar360(f) ? self.tillBild(f) : null;
      });
    },
    harGranne: function (bild, riktning) {
      return !!(riktning > 0 ? bild.nastaUrl : bild.forraUrl);
    }
  };

  // ---------- Källa: Mapillary (öppna bilder, hela världen, kräver nyckel) ----------

  var mapillary = {
    namn: 'Mapillary',
    sekvenser: {},
    aktiv: function () { return !!(window.MAPILLARY_NYCKEL && window.MAPILLARY_NYCKEL.trim()); },
    nyckel: function () { return encodeURIComponent(window.MAPILLARY_NYCKEL.trim()); },
    tillBild: function (b) {
      return {
        kalla: mapillary,
        id: b.id,
        sekvens: b.sequence,
        snabb: b.thumb_2048_url,
        skarp: b.thumb_original_url,
        fotograf: snyggtNamn(b.creator && b.creator.username, 'en Mapillary-fotograf'),
        licens: 'CC BY-SA 4.0',
        datum: datumText(b.captured_at),
        lank: 'https://www.mapillary.com/app/?pKey=' + encodeURIComponent(b.id) + '&focus=photo'
      };
    },
    sok: function (lat, lon) {
      if (!this.aktiv()) { return Promise.resolve(null); }
      var radier = [0.003, 0.012, 0.04];
      var self = this;
      function prova(i) {
        if (i >= radier.length) { return Promise.resolve(null); }
        var r = radier[i];
        var url = MAPILLARY + '/images?access_token=' + self.nyckel() + '&is_pano=true&limit=20&fields=' + MLY_FALT +
          '&bbox=' + [lon - r, lat - r, lon + r, lat + r].map(function (v) { return v.toFixed(5); }).join(',');
        return hamtaJson(url).then(function (svar) {
          var hit = (svar.data || []).filter(function (b) { return b.thumb_2048_url; })[0];
          return hit ? self.tillBild(hit) : prova(i + 1);
        });
      }
      return prova(0);
    },
    sekvensLista: function (sekvensId) {
      if (this.sekvenser[sekvensId]) { return Promise.resolve(this.sekvenser[sekvensId]); }
      var self = this;
      var url = MAPILLARY + '/image_ids?access_token=' + this.nyckel() + '&sequence_id=' + encodeURIComponent(sekvensId);
      return hamtaJson(url).then(function (svar) {
        var lista = (svar.data || []).map(function (x) { return String(x.id); });
        self.sekvenser[sekvensId] = lista;
        return lista;
      });
    },
    granne: function (bild, riktning) {
      if (!bild.sekvens) { return Promise.resolve(null); }
      var self = this;
      return this.sekvensLista(bild.sekvens).then(function (lista) {
        var i = lista.indexOf(String(bild.id));
        var nyId = i === -1 ? null : lista[i + riktning];
        if (!nyId) { return null; }
        return hamtaJson(MAPILLARY + '/' + encodeURIComponent(nyId) + '?access_token=' + self.nyckel() + '&fields=' + MLY_FALT)
          .then(function (b) { return b && b.thumb_2048_url ? self.tillBild(b) : null; });
      });
    },
    harGranne: function (bild) { return !!bild.sekvens; }
  };

  // ---------- Tillstånd ----------

  var nu = { plats: null, platsIndex: -1, bild: null, laddning: 0, upptagen: false };

  // ---------- 2D-gränssnittet ----------

  var $ = function (id) { return document.getElementById(id); };

  function status(text, fel) {
    var s = $('status');
    s.textContent = text || '';
    s.className = fel ? 'status fel' : 'status';
    vrPanel.info(text || '');
  }

  function byggPlatsknappar() {
    var lista = $('platser');
    (window.PLATSER || []).forEach(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.namn;
      b.addEventListener('click', function () { besok(i); });
      lista.appendChild(b);
    });
  }

  function visaKalla(bild) {
    var k = $('kalla');
    k.textContent = '';
    if (!bild) { return; }
    k.appendChild(document.createTextNode('Bild: ' + bild.fotograf + (bild.datum ? ', ' + bild.datum : '') +
      '. Källa: ' + bild.kalla.namn + ', ' + bild.licens + '. '));
    var a = document.createElement('a');
    a.href = bild.lank;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = 'Visa originalbilden';
    k.appendChild(a);
  }

  function uppdateraKnappar() {
    var b = nu.bild;
    var fram = !!(b && b.kalla.harGranne(b, 1));
    var bak = !!(b && b.kalla.harGranne(b, -1));
    $('fram').disabled = !fram || nu.upptagen;
    $('bak').disabled = !bak || nu.upptagen;
    vrPanel.knappar(fram && !nu.upptagen, bak && !nu.upptagen);
  }

  // ---------- Bildvisning i 3D ----------

  function visaPaHimlen(img) {
    var himmel = $('himmel');
    var mesh = himmel.getObject3D('mesh');
    if (!mesh) { return; }
    var tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    var gammal = mesh.material.map;
    mesh.material.map = tex;
    mesh.material.color.set('#ffffff');
    mesh.material.needsUpdate = true;
    if (gammal) { gammal.dispose(); }
  }

  function visaBild(bild) {
    var minLaddning = ++nu.laddning;
    status('Laddar bilden…');
    return laddaBild(bild.snabb).then(function (img) {
      if (minLaddning !== nu.laddning) { return; }
      visaPaHimlen(img);
      nu.bild = bild;
      visaKalla(bild);
      status(nu.plats ? nu.plats.namn : '');
      vrPanel.kalla(bild);
      vrPanel.centrera();
      // Hämta en skarpare bild i bakgrunden.
      if (bild.skarp && bild.skarp !== bild.snabb) {
        laddaBild(bild.skarp).then(function (stor) {
          if (minLaddning === nu.laddning) { visaPaHimlen(stor); }
        }).catch(function () { /* den snabba bilden räcker */ });
      }
    });
  }

  function besok(index, egenPlats) {
    var plats = egenPlats || window.PLATSER[index];
    if (!plats || nu.upptagen) { return; }
    nu.plats = plats;
    nu.platsIndex = egenPlats ? -1 : index;
    nu.upptagen = true;
    uppdateraKnappar();
    status('Letar efter bilder vid ' + plats.namn + '…');

    var kallor = iFrankrike(plats.lat, plats.lon) ? [panoramax, mapillary] : [mapillary, panoramax];
    function prova(i) {
      if (i >= kallor.length) { return Promise.resolve(null); }
      return kallor[i].sok(plats.lat, plats.lon)
        .catch(function () { return null; })
        .then(function (bild) { return bild || prova(i + 1); });
    }

    prova(0).then(function (bild) {
      if (!bild) {
        if (!mapillary.aktiv() && !iFrankrike(plats.lat, plats.lon)) {
          status('Det finns inga bilder att visa här ännu. För platser utanför Frankrike behövs en Mapillary-nyckel (se instruktionen).', true);
        } else {
          status('Hittade inga 360-bilder vid ' + plats.namn + '. Prova en annan plats.', true);
        }
        return;
      }
      return visaBild(bild);
    }).catch(function () {
      status('Något gick fel när bilderna skulle hämtas. Kontrollera internet och försök igen.', true);
    }).finally(function () {
      nu.upptagen = false;
      uppdateraKnappar();
    });
  }

  function ga(riktning) {
    var b = nu.bild;
    if (!b || nu.upptagen) { return; }
    nu.upptagen = true;
    uppdateraKnappar();
    status(riktning > 0 ? 'Går framåt…' : 'Går bakåt…');
    b.kalla.granne(b, riktning).then(function (ny) {
      if (!ny) {
        status('Det går inte längre åt det hållet. Prova åt andra hållet eller byt plats.', true);
        return;
      }
      return visaBild(ny);
    }).catch(function () {
      status('Nästa bild gick inte att hämta. Försök igen.', true);
    }).finally(function () {
      nu.upptagen = false;
      uppdateraKnappar();
    });
  }

  function nastaPlats() {
    var antal = (window.PLATSER || []).length;
    if (!antal) { return; }
    besok((nu.platsIndex + 1) % antal);
  }

  function sokPlats(ev) {
    ev.preventDefault();
    var q = $('sokord').value.trim();
    if (!q || nu.upptagen) { return; }
    status('Söker efter ' + q + '…');
    var url = NOMINATIM + '?format=jsonv2&limit=1&accept-language=sv&q=' + encodeURIComponent(q);
    hamtaJson(url).then(function (svar) {
      var hit = svar && svar[0];
      if (!hit) { status('Hittade ingen plats som heter ' + q + '.', true); return; }
      besok(-1, { namn: q, lat: parseFloat(hit.lat), lon: parseFloat(hit.lon) });
    }).catch(function () {
      status('Sökningen fungerade inte just nu. Försök igen om en stund.', true);
    });
  }

  // ---------- Knappar inne i VR ----------

  function ritaText(el, rader, opt) {
    opt = opt || {};
    var w = opt.w || 512, h = opt.h || 160;
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.fillStyle = opt.bakgrund || '#1f4e79';
    if (g.roundRect) { g.beginPath(); g.roundRect(0, 0, w, h, 28); g.fill(); } else { g.fillRect(0, 0, w, h); }
    g.fillStyle = opt.farg || '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    var storlek = opt.storlek || 60;
    g.font = 'bold ' + storlek + 'px sans-serif';
    var radlista = [].concat(rader);
    var radhojd = storlek * 1.25;
    var start = h / 2 - (radlista.length - 1) * radhojd / 2;
    radlista.forEach(function (t, i) {
      g.font = (i === 0 ? 'bold ' : '') + (i === 0 ? storlek : Math.round(storlek * 0.6)) + 'px sans-serif';
      g.fillText(t, w / 2, start + i * radhojd, w - 30);
    });
    var satt = function () {
      var mesh = el.getObject3D('mesh');
      if (!mesh) { return; }
      var tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      var gammal = mesh.material.map;
      mesh.material.map = tex;
      mesh.material.transparent = true;
      mesh.material.needsUpdate = true;
      if (gammal) { gammal.dispose(); }
    };
    if (el.getObject3D('mesh')) { satt(); } else { el.addEventListener('loaded', satt, { once: true }); }
  }

  var vrPanel = {
    centrera: function () {
      var p = document.getElementById('vrpanel');
      if (p && p.components['folj-blick']) { p.components['folj-blick'].centrera(); }
    },
    info: function (text) {
      var el = document.getElementById('vr-info');
      if (el) { ritaText(el, [text || ' '], { w: 1024, h: 110, storlek: 44, bakgrund: 'rgba(0,0,0,0.65)' }); }
    },
    kalla: function (bild) {
      var el = document.getElementById('vr-kalla');
      if (el) {
        ritaText(el, ['Bild: ' + bild.fotograf + (bild.datum ? ', ' + bild.datum : ''),
          bild.kalla.namn + ', ' + bild.licens], { w: 1024, h: 110, storlek: 40, bakgrund: 'rgba(0,0,0,0.55)' });
      }
    },
    knappar: function (fram, bak) {
      var f = document.getElementById('vr-fram');
      var b = document.getElementById('vr-bak');
      if (f) { ritaText(f, ['Framåt ▶'], { bakgrund: fram ? '#1f6f3a' : '#555555' }); f.dataset.av = fram ? '' : '1'; }
      if (b) { ritaText(b, ['◀ Bakåt'], { bakgrund: bak ? '#1f6f3a' : '#555555' }); b.dataset.av = bak ? '' : '1'; }
    }
  };

  function kopplaVrKnapp(id, gora) {
    var el = document.getElementById(id);
    el.addEventListener('click', function () { if (!el.dataset.av) { gora(); } });
    el.addEventListener('mouseenter', function () { el.object3D.scale.set(1.08, 1.08, 1.08); });
    el.addEventListener('mouseleave', function () { el.object3D.scale.set(1, 1, 1); });
  }

  // ---------- Start ----------

  function start() {
    // A-Frame sparar en felsökningsinställning i webbläsaren. Den behövs inte, så vi tar bort den.
    try { window.localStorage.removeItem('debug'); } catch (e) { /* inget att göra */ }
    var scen = document.querySelector('a-scene');
    var siktet = $('sikte');
    var panel = $('vrpanel');

    byggPlatsknappar();
    $('fram').addEventListener('click', function () { ga(1); });
    $('bak').addEventListener('click', function () { ga(-1); });
    $('vr').addEventListener('click', function () { scen.enterVR(); });
    $('sok').addEventListener('submit', sokPlats);

    ritaText($('vr-plats'), ['Nästa plats']);
    ritaText($('vr-avsluta'), ['Avsluta VR'], { bakgrund: '#7a1f1f' });
    vrPanel.knappar(false, false);
    vrPanel.info('Välj en plats');
    ritaText($('vr-kalla'), [' '], { w: 1024, h: 110, bakgrund: 'rgba(0,0,0,0)' });
    kopplaVrKnapp('vr-fram', function () { ga(1); });
    kopplaVrKnapp('vr-bak', function () { ga(-1); });
    kopplaVrKnapp('vr-plats', nastaPlats);
    kopplaVrKnapp('vr-avsluta', function () { scen.exitVR(); });

    scen.addEventListener('enter-vr', function () {
      panel.setAttribute('visible', true);
      siktet.setAttribute('visible', true);
      siktet.setAttribute('raycaster', 'enabled', true);
      vrPanel.centrera();
    });
    scen.addEventListener('exit-vr', function () {
      panel.setAttribute('visible', false);
      siktet.setAttribute('visible', false);
      siktet.setAttribute('raycaster', 'enabled', false);
    });

    if (!navigator.xr) {
      $('vr').disabled = true;
      $('vr').title = 'VR-läget fungerar i webbläsaren i ett VR-headset.';
    }
    if (!mapillary.aktiv()) {
      $('nyckelinfo').hidden = false;
    }
  }

  var scen = document.querySelector('a-scene');
  if (scen.hasLoaded) { start(); } else { scen.addEventListener('loaded', start); }
})();
