/* Propulsion / Engine Design: the scroll-linked fly-through of the turbofan.
 *
 * The hero is a tall track with the engine pinned to the screen. As you scroll, the page walks the engine from
 * front to back: it takes the rivets out, takes the skin off, splits the engine into its modules and opens each one,
 * while a camera (a damped CSS zoom on the SVG) moves onto the part being described and a plate on the right says what it is.
 *
 * It drives the existing turbofan.js through window.TF (setStep, focus, info, subPoint, project), so the engine,
 * its animation and its numbers are the same ones the rest of the page uses.
 */
(function () {
    'use strict';
    var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    var $ = function (id) { return document.getElementById(id); };

    function init() {
        var fly = $('fly'), pin = $('fly-pin'), fig = $('fly-fig'), card = $('fly-card'), cue = $('fly-cue');
        var root = document.querySelector('#fly-fig .tf');
        if (!fly || !root || !window.TF || !window.TF.subPoint) return;
        var svg = root.querySelector('.tf-svg');
        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var mobile = function () { return window.innerWidth <= 900; };

        /* ---- picking the rivet and the nacelle region to zoom to (measured once, while everything is assembled) ---- */
        // positions are converted through each element's own transform matrix into the SVG's viewBox space
        // getCTM maps into CSS pixels (viewBox scaling included), so divide that scaling back out to get viewBox units
        function toView(el, x, y) {
            var W = fig.clientWidth, H = fig.clientHeight, sc = Math.min(W / 1000, H / 520), ox = (W - 1000 * sc) / 2, oy = (H - 520 * sc) / 2;
            var pt = svg.createSVGPoint(); pt.x = x; pt.y = y; var r = pt.matrixTransform(el.getCTM());
            return [(r.x - ox) / sc, (r.y - oy) / sc];
        }
        function centreOf(el) { var b = el.getBBox(); return toView(el, b.x + b.width / 2, b.y + b.height / 2); }
        var rivets = [].slice.call(svg.querySelectorAll('.tf-rivet'));
        var boxes = rivets.map(centreOf);
        var cx = 0, cy = 0; boxes.forEach(function (b) { cx += b[0]; cy += b[1]; }); cx /= boxes.length || 1; cy /= boxes.length || 1;
        var best = 0, bd = 1e9; boxes.forEach(function (b, i) { var d = Math.hypot(b[0] - cx, b[1] - cy); if (d < bd) { bd = d; best = i; } });
        var rivetEl = rivets[best], rivetPt = boxes[best] || [450, 240];
        var panelBox = (function () {
            var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
            svg.querySelectorAll('[data-panel]').forEach(function (p) {
                var b = p.getBBox();
                [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].forEach(function (c) {
                    var v = toView(p, c[0], c[1]); x0 = Math.min(x0, v[0]); y0 = Math.min(y0, v[1]); x1 = Math.max(x1, v[0]); y1 = Math.max(y1, v[1]);
                });
            });
            return { c: [(x0 + x1) / 2, (y0 + y1) / 2], w: x1 - x0, h: y1 - y0 };
        })();
        console.log('fly: rivet', rivetPt.map(Math.round), 'panels', panelBox.c.map(Math.round), Math.round(panelBox.w), Math.round(panelBox.h));

        /* ---- the steps, front to back ---- */
        var subStep = function (sub, s, extra) { var m = sub.split('.')[0]; return Object.assign({ k: sub, tf: 3, mod: m, sub: sub, s: s, pt: function () { return TF.subPoint(sub); } }, extra || {}); };
        var STEPS = [
            { k: 'enter', tf: 0, s: 1, pt: function () { return [480, 238]; }, fx: 0.5, fy: 0.66, card: null },
            { k: 'rivet', tf: 0, tfLate: 1, s: 7, pt: function () { return rivetPt; }, hl: 'rivet', card: {
                label: 'FASTENER', title: 'Rivet',
                desc: 'A rivet is a short metal pin with a head on one end. It is pushed through aligned holes in two parts and the plain end is hammered flat into a second head, clamping them together for good. Thousands of flights of pressure, vibration and heating cycles load a nacelle skin. Many small riveted joints share that load across the whole panel, and with flush heads they stay out of the airflow.',
                data: rivets.length + ' rivets drawn on this nacelle model' } },
            { k: 'nacelle', tf: 1, s: 1.3, pt: function () { return panelBox.c; }, hl: 'skin', card: {
                label: 'NACELLE', title: 'Nacelle skin',
                desc: 'The nacelle is the streamlined housing wrapped around the engine. It smooths the airflow into and around the engine, protects the engine and its accessories, and gives the intake and the exhaust their shape. Its skin is a set of thin panels over a frame of ribs and stringers, held on by the rivets you just watched come out.',
                data: '4 skin panels on the near side' } },
            { k: 'section', tf: 2, s: 1.12, pt: function () { return [470, 238]; }, card: {
                label: 'HALF SECTION', title: 'Skin off: the engine in section',
                desc: 'The near half of the skin is gone, so you are looking at the engine cut in half. The far half of the nacelle stays in place so you can see its inside, with the ribs and stringers that hold the shape. Next the engine itself comes apart into its five modules.',
                data: 'fan · compressor · combustor · turbine · nozzle' } },
            subStep('fan.lip', 3.6), subStep('fan.spinner', 3.6), subStep('fan.blades', 2.9),
            subStep('comp.stages', 2.5), subStep('comb.manifold', 3.2), subStep('comb.liner', 3.0),
            subStep('turb.hpt', 3.0), subStep('turb.lpt', 3.0), subStep('exh.cone', 3.2), subStep('exh.lip', 3.2),
            { k: 'done', tf: 0, s: 0.88, pt: function () { return [480, 238]; }, fx: 0.3, fy: 0.52, card: {
                label: 'REASSEMBLED', title: 'Now fly it',
                desc: 'The engine is back together. Pick a mission below and ride a single parcel of air through it, station by station, with the numbers from the report.',
                data: 'takeoff or cruise' } }
        ];
        var N = STEPS.length;
        fly.style.setProperty('--fly-n', N - 1);

        /* ---- camera: a damped zoom on the SVG ---- */
        var cam = { tx: 0, ty: 0, s: 1 }, tgt = { tx: 0, ty: 0, s: 1 }, focus = [0, 0], lastT = 0, running = false;
        function layout() { var W = fig.clientWidth, H = fig.clientHeight, sc = Math.min(W / 1000, H / 520); return { W: W, H: H, sc: sc, ox: (W - 1000 * sc) / 2, oy: (H - 520 * sc) / 2 }; }
        function aim(st) {
            var L = layout(), p = st.pt(), px = L.ox + p[0] * L.sc, py = L.oy + p[1] * L.sc;
            var fx = (mobile() ? 0.5 : (st.fx != null ? st.fx : 0.34)) * L.W, fy = (mobile() ? (st.k === 'enter' || st.k === 'done' ? 0.66 : 0.3) : (st.fy != null ? st.fy : 0.5)) * L.H;
            var s = mobile() ? Math.min(st.s, st.s > 3 ? st.s * 0.8 : st.s) : st.s;
            tgt = { s: s, tx: fx - px * s, ty: fy - py * s };
            focus = [fx, fy];
            if (!running) { running = true; lastT = 0; requestAnimationFrame(tick); }
            placeLeader();
        }
        function tick(now) {
            var dt = lastT ? Math.min((now - lastT) / 1000, 0.05) : 0.016; lastT = now;
            var k = reduce ? 1 : 1 - Math.exp(-dt / 0.34);
            cam.tx += (tgt.tx - cam.tx) * k; cam.ty += (tgt.ty - cam.ty) * k; cam.s += (tgt.s - cam.s) * k;
            var far = Math.abs(tgt.tx - cam.tx) + Math.abs(tgt.ty - cam.ty) + Math.abs(tgt.s - cam.s) * 100;
            svg.style.transformOrigin = '0 0';
            svg.style.transform = 'translate3d(' + cam.tx.toFixed(2) + 'px,' + cam.ty.toFixed(2) + 'px,0) scale(' + cam.s.toFixed(4) + ')';
            if (far > 0.4) { svg.style.willChange = 'transform'; requestAnimationFrame(tick); }
            else { cam.tx = tgt.tx; cam.ty = tgt.ty; cam.s = tgt.s; svg.style.transform = 'translate3d(' + cam.tx.toFixed(2) + 'px,' + cam.ty.toFixed(2) + 'px,0) scale(' + cam.s.toFixed(4) + ')'; svg.style.willChange = 'auto'; running = false; }
        }

        /* ---- leader line from the part to the plate ---- */
        var line = $('fly-line'), ring = $('fly-ring'), dot = $('fly-dot'), leader = $('fly-leader');
        function placeLeader() {
            var on = card.classList.contains('on'), pr = pin.getBoundingClientRect(), cr = card.getBoundingClientRect();
            if (!on || mobile()) { leader.style.opacity = 0; return; }
            leader.style.opacity = 1;
            var x1 = focus[0] + 16, y1 = focus[1], x2 = cr.left - pr.left, y2 = cr.top - pr.top + 34;
            line.setAttribute('x1', x1); line.setAttribute('y1', y1); line.setAttribute('x2', x2); line.setAttribute('y2', y2);
            ring.setAttribute('cx', focus[0]); ring.setAttribute('cy', focus[1]); dot.setAttribute('cx', focus[0]); dot.setAttribute('cy', focus[1]);
        }

        /* ---- description plate ---- */
        var elCount = $('fc-count'), elLabel = $('fc-label'), elTitle = $('fc-title'), elDesc = $('fc-desc'), elData = $('fc-data'), elBar = $('fc-bar');
        function fillCard(st, i) {
            var c = st.card;
            if (!c && st.sub) { var inf = TF.info(st.mod, st.sub) || {}; c = { label: inf.label || '', title: inf.title || '', desc: inf.desc || '', data: inf.data || '' }; }
            return c;
        }
        var swapTimer = 0;
        function showCard(st, i) {
            var c = fillCard(st, i);
            clearTimeout(swapTimer);
            if (!c) { card.classList.remove('on'); placeLeader(); return; }
            card.classList.add('swap');
            swapTimer = setTimeout(function () {
                elCount.textContent = String(i).padStart(2, '0') + ' / ' + String(N - 1).padStart(2, '0');
                elLabel.textContent = c.label; elTitle.textContent = c.title; elDesc.textContent = c.desc; elData.textContent = c.data || '';
                elData.style.display = c.data ? '' : 'none';
                elBar.style.width = (i / (N - 1) * 100).toFixed(1) + '%';
                card.classList.add('on'); card.classList.remove('swap');
                placeLeader();
            }, reduce ? 0 : 170);
        }

        /* ---- go to a step ---- */
        var cur = -1, lateTimer = 0;
        function go(i) {
            if (i === cur) return;
            var st = STEPS[i]; cur = i;
            clearTimeout(lateTimer);
            TF.setStep(st.tf);
            // blades only turn on the two overview steps; zoomed in, redrawing them every frame is what makes the page crawl
            TF.freeze(st.k !== 'enter' && st.k !== 'done');
            TF.focus(st.mod || null, st.sub || null);
            root.classList.toggle('fly-dim', !!st.sub);
            root.classList.toggle('fly-skin', st.hl === 'skin');
            rivetEl && rivetEl.classList.toggle('fly-hlrivet', st.hl === 'rivet');
            // the rivets are zoomed on first, then let go: they pop off right in front of the camera
            if (st.tfLate != null) lateTimer = setTimeout(function () { if (cur === i) TF.setStep(st.tfLate); }, reduce ? 0 : 1100);
            fly.classList.toggle('past', i > 0);
            showCard(st, i);
            aim(st);
        }

        /* ---- scroll ---- */
        var pending = false;
        function onScroll() {
            if (pending) return; pending = true;
            requestAnimationFrame(function () {
                pending = false;
                var r = fly.getBoundingClientRect(), total = r.height - window.innerHeight;
                var p = clamp(-r.top / total, 0, 1);
                go(Math.min(N - 1, Math.floor(p * N)));
            });
        }
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', function () { if (cur >= 0) aim(STEPS[cur]); });
        if (cue) cue.textContent = 'SCROLL TO TAKE IT APART';
        go(0); onScroll();
        // measuring happened with the engine assembled; re-aim once fonts and layout settle
        window.addEventListener('load', function () { aim(STEPS[Math.max(0, cur)]); });
    }

    if (document.readyState === 'complete') init();
    else window.addEventListener('load', init);
})();
