/* Propulsion: service-manual behaviour for the teardown pages (pilot: Combustion / engine.html).
 *
 * 1. Canvas re-inking: the shared dark chart kit draws in neon. The 2D canvas is patched (before the
 *    simulator loads) so every saturated colour lands on the manual's four-colour palette: safety yellow,
 *    orange-red, steel blue and bone white. WebGL canvases are untouched.
 * 2. Step numbering: "01 · THE BRIEF" becomes a yellow STEP 3.1 plate (the number comes from CSS counters).
 * 3. Parts list: built from the exploded-view labels that already sit on the 3D parts, so it can never
 *    disagree with the model. Hover a row and its label lights up; hover a label and its row lights up;
 *    click either and the part card opens. An assembled / exploded toggle drives the existing Disassemble button.
 */
(function () {
    'use strict';

    /* ---------------- 1. canvas palette ---------------- */
    function parse(c) {
        var m;
        if ((m = /^#([0-9a-f]{3})$/i.exec(c))) { var h = m[1]; return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), 1]; }
        if ((m = /^#([0-9a-f]{6})$/i.exec(c))) { return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16), 1]; }
        if ((m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/i.exec(c))) {
            var a = m[4] === undefined ? 1 : (m[4].slice(-1) === '%' ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
            return [+m[1], +m[2], +m[3], a];
        }
        return null;
    }
    function hsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, s = 0;
        if (d) {
            s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
            h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
            h *= 60;
        }
        return [h, s, l];
    }
    var cache = Object.create(null);
    function recolour(c) {
        if (cache[c] !== undefined) return cache[c];
        var p = parse(c.trim()), out = c;
        if (p) {
            var x = hsl(p[0], p[1], p[2]), h = x[0], s = x[1], a = p[3], rgb = null;
            if (s > 0.28 && x[2] > 0.15) {
                if (h >= 40 && h < 80) rgb = [255, 196, 0];            // amber / yellow  -> safety yellow
                else if (h >= 12 && h < 40) rgb = [255, 140, 30];      // orange           -> orange
                else if (h >= 80 && h < 200) rgb = [143, 193, 227];    // green / cyan     -> steel blue
                else if (h >= 200 && h < 275) rgb = [232, 230, 221];   // blue / violet    -> bone white
                else rgb = [255, 106, 77];                             // pink / red       -> orange-red
            }
            if (rgb) out = 'rgba(' + rgb.join(',') + ',' + a.toFixed(3) + ')';
        }
        cache[c] = out;
        return out;
    }
    var proto = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
    if (proto) {
        ['fillStyle', 'strokeStyle'].forEach(function (k) {
            var d = Object.getOwnPropertyDescriptor(proto, k);
            Object.defineProperty(proto, k, { configurable: true, enumerable: true, get: d.get, set: function (v) { d.set.call(this, typeof v === 'string' ? recolour(v) : v); } });
        });
        var fd = Object.getOwnPropertyDescriptor(proto, 'font');
        Object.defineProperty(proto, 'font', {
            configurable: true, enumerable: true, get: fd.get,
            set: function (v) { fd.set.call(this, typeof v === 'string' ? v.replace(/"JetBrains Mono"[^;]*$/, '"IBM Plex Mono", monospace') : v); }
        });
        var bd = Object.getOwnPropertyDescriptor(proto, 'shadowBlur');
        Object.defineProperty(proto, 'shadowBlur', { configurable: true, enumerable: true, get: bd.get, set: function () { bd.set.call(this, 0); } });
    }
    if (window.CanvasGradient) {
        var add = CanvasGradient.prototype.addColorStop;
        CanvasGradient.prototype.addColorStop = function (o, c) { return add.call(this, o, typeof c === 'string' ? recolour(c) : c); };
    }

    document.addEventListener('DOMContentLoaded', function () {
        /* ---------------- 2. step plates ---------------- */
        document.querySelectorAll('.sec > .tag').forEach(function (t) {
            var txt = t.textContent.replace(/^\s*\d+\s*[··]\s*/, '').trim();
            t.textContent = '';
            var s = document.createElement('span'); s.className = 'st'; s.textContent = txt; t.appendChild(s);
        });

        /* ---------------- 3. parts list ---------------- */
        var stage = document.getElementById('stage'), labels = document.getElementById('labels'), card = document.getElementById('card'), apart = document.getElementById('b-apart');
        if (!stage || !labels) return;

        var sec = document.createElement('section'); sec.className = 'plist'; sec.id = 'parts'; sec.setAttribute('aria-label', 'Parts list');
        sec.innerHTML =
            '<div class="plist-head"><div><h2>Parts list</h2><p>Hover a row to find the part &middot; click to open its card</p></div>' +
            '<div class="seg" role="group" aria-label="View"><button type="button" data-v="assembled" class="on">Assembled</button><button type="button" data-v="exploded">Exploded</button></div></div>' +
            '<table><thead><tr><th>ITEM</th><th>PART</th><th></th></tr></thead><tbody></tbody></table>' +
            '<p class="note">Item numbers match the yellow tags on the model</p>';
        stage.parentNode.insertBefore(sec, stage.nextSibling);
        var tbody = sec.querySelector('tbody'), seg = sec.querySelector('.seg');

        var rows = [];
        function build() {
            tbody.textContent = ''; rows = [];
            [].slice.call(labels.querySelectorAll('.plabel')).forEach(function (lab, i) {
                var tr = document.createElement('tr'); tr.className = 'row'; tr.tabIndex = 0;
                tr.innerHTML = '<td class="n"></td><td class="nm"></td><td class="go">LOCATE &rarr;</td>';
                tr.children[0].textContent = String(i + 1).padStart(2, '0');
                var name = lab.textContent.trim(); tr.children[1].textContent = name;
                var dt = document.createElement('tr'); dt.className = 'detail'; dt.hidden = true; dt.innerHTML = '<td colspan="3"></td>';
                tbody.appendChild(tr); tbody.appendChild(dt);
                var r = { tr: tr, detail: dt, lab: lab, name: name };
                rows.push(r);
                var on = function () { tr.classList.add('hl'); lab.classList.add('hl'); };
                var off = function () { tr.classList.remove('hl'); lab.classList.remove('hl'); };
                tr.addEventListener('mouseenter', on); tr.addEventListener('mouseleave', off);
                tr.addEventListener('focus', on); tr.addEventListener('blur', off);
                lab.addEventListener('mouseenter', on); lab.addEventListener('mouseleave', off);
                var open = function () {
                    stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    setTimeout(function () { lab.click(); }, 350);
                };
                tr.addEventListener('click', open);
                tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
            });
            syncCard();
        }

        function syncCard() {
            var shown = card && card.classList.contains('on') ? (card.querySelector('h3') || {}).textContent : null;
            rows.forEach(function (r) {
                var sel = shown && r.name.trim().toLowerCase() === shown.trim().toLowerCase();
                r.tr.classList.toggle('sel', !!sel);
                r.detail.hidden = !sel;
                if (sel) r.detail.firstChild.textContent = (card.querySelector('p') || {}).textContent || '';
            });
        }
        // The labels are rebuilt whenever the model is (quality change), so rebuild the list with them.
        new MutationObserver(function () { build(); }).observe(labels, { childList: true });
        if (card) new MutationObserver(syncCard).observe(card, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true, characterData: true });
        build();
        setTimeout(build, 1500);   // the model builds asynchronously; catch the labels once they exist

        // assembled / exploded toggle drives the stage's own Disassemble button, and mirrors it
        function mirror() {
            var ex = apart && apart.getAttribute('aria-pressed') === 'true';
            [].forEach.call(seg.children, function (b) { b.classList.toggle('on', (b.dataset.v === 'exploded') === ex); });
        }
        seg.addEventListener('click', function (e) {
            var b = e.target.closest('button'); if (!b || !apart) return;
            var want = b.dataset.v === 'exploded', is = apart.getAttribute('aria-pressed') === 'true';
            if (want !== is) apart.click();
            if (want) stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        if (apart) { new MutationObserver(mirror).observe(apart, { attributes: true, attributeFilter: ['aria-pressed'] }); mirror(); }
    });
})();
