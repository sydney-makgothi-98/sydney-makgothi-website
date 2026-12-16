/* Structures: every graph is black and white.
 * The simulators draw their graphs in blue, green, amber, pink. That cannot run on this look, so the 2D canvas
 * is patched before the simulators load: any saturated colour is replaced by a grey chosen by hue family, so two
 * series on one graph still differ in brightness. White and grey inputs pass through untouched. WebGL is not touched. */
(function () {
    'use strict';
    function parse(c) {
        var m;
        if ((m = /^#([0-9a-f]{3})$/i.exec(c))) { var h = m[1]; return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), 1]; }
        if ((m = /^#([0-9a-f]{6})$/i.exec(c))) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16), 1];
        if ((m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/i.exec(c))) {
            var a = m[4] === undefined ? 1 : (m[4].slice(-1) === '%' ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
            return [+m[1], +m[2], +m[3], a];
        }
        return null;
    }
    function hue(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0, s = mx ? d / mx : 0;
        if (d) { h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
        return [h, s, mx];
    }
    var cache = Object.create(null);
    function grey(c) {
        if (cache[c] !== undefined) return cache[c];
        var p = parse(c.trim()), out = c;
        if (p) {
            var x = hue(p[0], p[1], p[2]);
            if (x[1] > 0.22 && x[2] > 0.2) {
                var h = x[0], g;
                if (h < 40 || h >= 340) g = 255;            // red / orange
                else if (h < 75) g = 166;                   // amber / yellow
                else if (h < 185) g = 255;                  // green / teal
                else if (h < 260) g = 140;                  // cyan / blue
                else g = 212;                               // violet / pink / magenta
                out = 'rgba(' + g + ',' + g + ',' + g + ',' + p[3].toFixed(3) + ')';
            }
        }
        cache[c] = out; return out;
    }
    var proto = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
    if (!proto) return;
    ['fillStyle', 'strokeStyle'].forEach(function (k) {
        var d = Object.getOwnPropertyDescriptor(proto, k);
        Object.defineProperty(proto, k, { configurable: true, enumerable: true, get: d.get, set: function (v) { d.set.call(this, typeof v === 'string' ? grey(v) : v); } });
    });
    var fd = Object.getOwnPropertyDescriptor(proto, 'font');
    Object.defineProperty(proto, 'font', { configurable: true, enumerable: true, get: fd.get, set: function (v) { fd.set.call(this, typeof v === 'string' ? v.replace(/"JetBrains Mono"[^;]*$/, '"Barlow", sans-serif') : v); } });
    var bd = Object.getOwnPropertyDescriptor(proto, 'shadowBlur');
    Object.defineProperty(proto, 'shadowBlur', { configurable: true, enumerable: true, get: bd.get, set: function () { bd.set.call(this, 0); } });
    if (window.CanvasGradient) {
        var add = CanvasGradient.prototype.addColorStop;
        CanvasGradient.prototype.addColorStop = function (o, c) { return add.call(this, o, typeof c === 'string' ? grey(c) : c); };
    }
})();

/* Structures pages: behaviour for the launch-site look.
 *  - the top bar turns from clear to black once you scroll
 *  - a dot navigator on the right edge, one dot per section, built from the page itself
 *  - a short rise-and-fade reveal for the simulator pages' article blocks
 * Aerostructures has its own inline script for its reveal and charts; this file never touches those. */
(function () {
    'use strict';
    document.documentElement.classList.add('js');

    document.addEventListener('DOMContentLoaded', function () {
        var body = document.body;

        /* ---- top bar state ---- */
        function onScroll() { body.classList.toggle('scrolled', window.scrollY > 40); }
        window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

        /* ---- progress bar for the simulator pages (Aerostructures already has one) ---- */
        if (!document.getElementById('progress') && !document.querySelector('.progress')) {
            var bar = document.createElement('div'); bar.className = 'progress'; body.prepend(bar);
            window.addEventListener('scroll', function () {
                var max = document.documentElement.scrollHeight - innerHeight;
                bar.style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
            }, { passive: true });
        }

        /* ---- dot navigator ---- */
        var items = [];
        var hero = document.querySelector('.hero, #cover');
        if (hero) items.push({ el: hero, label: 'Top' });
        var tocTop = document.querySelectorAll('.toc a:not(.sub)');
        if (tocTop.length) {
            tocTop.forEach(function (a) {
                var el = document.querySelector(a.getAttribute('href'));
                if (el) items.push({ el: el, label: a.textContent.replace(/^\d+\s*[·.\-]\s*/, '').trim() });
            });
        } else {
            document.querySelectorAll('.sec, .stage').forEach(function (el) {
                var label;
                if (el.classList.contains('stage')) { var t = el.querySelector('.s-title h1'); label = t ? t.textContent.trim() : 'Simulator'; }
                else { var h = el.querySelector('h2'); label = h ? h.textContent.trim() : 'Section'; }
                items.push({ el: el, label: label.length > 34 ? label.slice(0, 32) + '…' : label });
            });
        }
        if (items.length > 1) {
            var nav = document.createElement('nav'); nav.className = 'sx-dots'; nav.setAttribute('aria-label', 'Sections');
            items.forEach(function (it, i) {
                var a = document.createElement('a'); a.href = '#'; a.setAttribute('aria-label', it.label);
                a.innerHTML = '<span></span>'; a.firstChild.textContent = it.label;
                a.addEventListener('click', function (e) { e.preventDefault(); it.el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
                nav.appendChild(a); it.dot = a;
            });
            body.appendChild(nav);
            var mark = function () {
                var cur = 0;
                items.forEach(function (it, i) { if (it.el.getBoundingClientRect().top < innerHeight * 0.45) cur = i; });
                items.forEach(function (it, i) { it.dot.classList.toggle('on', i === cur); });
            };
            window.addEventListener('scroll', mark, { passive: true }); window.addEventListener('resize', mark); mark();
        }

        /* ---- reveal (simulator pages) ---- */
        if (document.querySelector('.sec')) {
            var io = new IntersectionObserver(function (es) {
                es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
            }, { threshold: 0.1, rootMargin: '0px 0px -4% 0px' });
            document.querySelectorAll('.sec > *').forEach(function (el) { el.classList.add('reveal'); io.observe(el); });
        }
    });
})();


/* ======================================================================
   Scroll motion (see the SCROLL MOTION block in structures-sx.css)
   ====================================================================== */
(function () {
    'use strict';
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Wrap the words of an element, leaving inline tags (bold, sub) in place and skipping maths, which KaTeX must see whole.
    function wrapText(el, make) {
        var out = [];
        (function walk(node) {
            [].slice.call(node.childNodes).forEach(function (n) {
                if (n.nodeType === 3) {
                    var parts = n.nodeValue.split(/(\s+)/), frag = document.createDocumentFragment();
                    parts.forEach(function (w) {
                        if (!w) return;
                        if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
                        var s = make(w, out.length); out.push(s); frag.appendChild(s);
                    });
                    n.parentNode.replaceChild(frag, n);
                } else if (n.nodeType === 1 && !/katex/.test(n.className || '') && n.tagName !== 'SCRIPT') walk(n);
            });
        })(el);
        return out;
    }
    var hasMath = function (el) { return /\$\$|\\\(/.test(el.textContent); };

    document.addEventListener('DOMContentLoaded', function () {
        if (reduce) return;
        var vh = function () { return window.innerHeight; };
        var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

        /* ---- masked headline rise ---- */
        var heads = [].slice.call(document.querySelectorAll('.hero h1, .cover h1, article h2, .sec h2, .s-title h1'));
        heads.forEach(function (h) {
            if (hasMath(h)) return;
            wrapText(h, function (w, i) {
                var m = document.createElement('span'); m.className = 'wm';
                var s = document.createElement('span'); s.className = 'wi'; s.style.setProperty('--i', i); s.textContent = w; m.appendChild(s); return m;
            });
        });
        var io = new IntersectionObserver(function (es) {
            es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('fx-in'); io.unobserve(e.target); } });
        }, { threshold: 0.25 });
        heads.forEach(function (h) { io.observe(h); });
        document.querySelectorAll('article h3, .sec h3').forEach(function (h) { io.observe(h); });

        /* ---- text that fills in with scroll ---- */
        var fills = [];
        document.querySelectorAll('.lede, .sec > p:first-of-type').forEach(function (p) {
            if (hasMath(p)) return;
            var words = wrapText(p, function (w) { var s = document.createElement('span'); s.className = 'fx-w'; s.textContent = w; s.style.opacity = 0.18; return s; });
            if (words.length > 4) fills.push({ el: p, words: words });
        });

        /* ---- process rows light up in sequence ---- */
        var pipes = [].slice.call(document.querySelectorAll('.pipeline')).map(function (pl) { return { el: pl, steps: [].slice.call(pl.querySelectorAll('.pipe-step')) }; });

        /* ---- section counter ---- */
        var marks = [].slice.call(document.querySelectorAll('article, .sec, .stage')).filter(function (e) { return e.offsetParent !== null || e.classList.contains('stage'); });
        var count = null, cur = null;
        if (marks.length > 1) {
            count = document.createElement('div'); count.className = 'sx-count'; count.setAttribute('aria-hidden', 'true');
            count.innerHTML = '<b></b><small></small>'; document.body.appendChild(count);
            count.querySelector('small').textContent = '/ ' + String(marks.length).padStart(2, '0');
        }

        var ticking = false;
        function frame() {
            ticking = false;
            var y = window.scrollY, h = vh();
            document.body.style.setProperty('--hy', y < h * 1.2 ? y : h * 1.2);

            fills.forEach(function (f) {
                var r = f.el.getBoundingClientRect();
                if (r.bottom < -50 || r.top > h + 50) return;
                var p = clamp((h * 0.88 - r.top) / (r.height + h * 0.3), 0, 1), n = f.words.length, k = p * (n + 3);
                for (var i = 0; i < n; i++) f.words[i].style.opacity = (0.18 + 0.82 * clamp(k - i, 0, 1)).toFixed(3);
            });
            pipes.forEach(function (pl) {
                var r = pl.el.getBoundingClientRect();
                var p = clamp((h * 0.9 - r.top) / (h * 0.5), 0, 1.05), n = pl.steps.length;
                pl.steps.forEach(function (s, i) { s.classList.toggle('lit', p > (i + 0.4) / (n + 0.4)); });
            });
            if (count) {
                var idx = 0;
                marks.forEach(function (m, i) { if (m.getBoundingClientRect().top < h * 0.5) idx = i; });
                if (idx !== cur) {
                    var b = count.querySelector('b'); b.classList.add('swap');
                    setTimeout(function () { b.textContent = String(idx + 1).padStart(2, '0'); b.classList.remove('swap'); }, 220);
                    cur = idx;
                }
            }
        }
        window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
        window.addEventListener('resize', frame);
        frame();
        // first section number without the swap delay
        if (count && cur !== null) count.querySelector('b').textContent = String(cur + 1).padStart(2, '0');
    });
})();
