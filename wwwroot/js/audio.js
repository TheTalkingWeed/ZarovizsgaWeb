// Hanglejátszó a tételekhez: a Blazor AudioPlayer komponens markupját kelti életre.
// A felületet közvetlenül frissíti (idősáv, idő), így nincs folyamatos .NET-hívás.
window.zvAudio = {
    cur: null,

    mount(root, key, dotnetRef) {
        this.unmount();
        const $ = (sel) => root.querySelector(sel);
        const a = $("audio"), range = $(".ap-range"), curEl = $("[data-cur]"),
              durEl = $("[data-dur]"), note = $(".ap-note"), play = $(".ap-play");
        const posKey = "zv.audio.pos." + key, rateKey = "zv.audio.rate";
        let dragging = false, lastSave = 0;

        const pad = (n) => String(n).padStart(2, "0");
        const fmt = (s) => {
            if (!isFinite(s)) return "--:--";
            s = Math.floor(s);
            const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
            return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
        };
        const setP = (p) => root.style.setProperty("--p", (p * 100).toFixed(2) + "%");
        const render = () => {
            if (!dragging) {
                const p = a.duration ? a.currentTime / a.duration : 0;
                range.value = Math.round(p * 1000);
                setP(p);
                curEl.textContent = fmt(a.currentTime);
            }
            durEl.textContent = fmt(a.duration);
            root.classList.toggle("playing", !a.paused);
            play.setAttribute("aria-label", a.paused ? "Lejátszás" : "Szünet");
        };
        const save = (force) => {
            const now = Date.now();
            if (!force && now - lastSave < 3000) return;
            lastSave = now;
            try {
                if (a.duration && a.currentTime > 5 && a.currentTime < a.duration - 5)
                    localStorage.setItem(posKey, a.currentTime.toFixed(1));
                else localStorage.removeItem(posKey);
            } catch { /* tárhely nem elérhető */ }
        };
        const seekBy = (d) => {
            const max = isFinite(a.duration) ? a.duration - 0.25 : Infinity;
            a.currentTime = Math.min(Math.max(0, a.currentTime + d), max);
            render(); save(true);
        };
        const toggle = () => { if (a.paused) a.play().catch(() => {}); else a.pause(); };
        const setRate = (r) => {
            a.playbackRate = r;
            try { localStorage.setItem(rateKey, String(r)); } catch { }
            root.querySelectorAll("[data-rate]").forEach(b => b.classList.toggle("on", parseFloat(b.dataset.rate) === r));
        };

        const onMeta = () => {
            let saved = NaN;
            try { saved = parseFloat(localStorage.getItem(posKey)); } catch { }
            if (saved > 5 && saved < a.duration - 5) {
                a.currentTime = saved;
                note.innerHTML = `Folytatás onnan, ahol abbahagytad (${fmt(saved)}). <button type="button" data-act="restart">Elölről</button>`;
            }
            render();
        };
        const onEnded = () => { try { localStorage.removeItem(posKey); } catch { } render(); };
        const onError = () => root.classList.add("error");
        const onTime = () => { render(); save(false); };

        const onClick = (e) => {
            const b = e.target.closest("[data-act],[data-rate]");
            if (!b || !root.contains(b)) return;
            if (b.dataset.rate) return setRate(parseFloat(b.dataset.rate));
            switch (b.dataset.act) {
                case "toggle": toggle(); break;
                case "seek": seekBy(parseFloat(b.dataset.d)); break;
                case "restart": a.currentTime = 0; note.textContent = ""; save(true); a.play().catch(() => {}); break;
            }
        };
        const onInput = () => {
            dragging = true;
            const p = range.value / 1000;
            setP(p);
            curEl.textContent = fmt(p * a.duration);
        };
        const onChange = () => {
            if (isFinite(a.duration)) a.currentTime = (range.value / 1000) * a.duration;
            dragging = false; render(); save(true);
        };
        const onKey = (e) => {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            // A lejátszó nem modális: az oldal saját mezőit és gombjait ne zavarjuk.
            const t = e.target;
            if (t && t !== range && t.closest &&
                (t.closest("input, select, textarea, [contenteditable='true']") ||
                 (t.closest("button, a[href]") && !root.contains(t)))) return;
            if (e.key === "Escape") { e.preventDefault(); dotnetRef.invokeMethodAsync("Close"); return; }
            if (e.key === " " || e.key === "k") { e.preventDefault(); toggle(); return; }
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                const d = e.shiftKey ? 30 : 10;
                seekBy(e.key === "ArrowLeft" ? -d : d);
            }
        };

        a.addEventListener("loadedmetadata", onMeta);
        ["timeupdate"].forEach(ev => a.addEventListener(ev, onTime));
        ["play", "pause", "durationchange"].forEach(ev => a.addEventListener(ev, render));
        a.addEventListener("ended", onEnded);
        a.addEventListener("error", onError);
        root.addEventListener("click", onClick);
        range.addEventListener("input", onInput);
        range.addEventListener("change", onChange);
        document.addEventListener("keydown", onKey);

        let r = 1;
        try { r = parseFloat(localStorage.getItem(rateKey)) || 1; } catch { }
        setRate(r);

        play.focus({ preventScroll: true });
        a.play().catch(() => {});   // a megnyitó kattintás után általában engedélyezett
        render();

        this.cur = {
            off: () => {
                save(true);
                a.pause();
                a.removeEventListener("loadedmetadata", onMeta);
                a.removeEventListener("timeupdate", onTime);
                ["play", "pause", "durationchange"].forEach(ev => a.removeEventListener(ev, render));
                a.removeEventListener("ended", onEnded);
                a.removeEventListener("error", onError);
                root.removeEventListener("click", onClick);
                range.removeEventListener("input", onInput);
                range.removeEventListener("change", onChange);
                document.removeEventListener("keydown", onKey);
                a.removeAttribute("src"); a.load();
            }
        };
    },

    unmount() {
        if (this.cur) { this.cur.off(); this.cur = null; }
        this.undrag();
    },

    // BrainRot mód: null → a mentett beállítás visszaolvasása; true/false → beállítás és mentés.
    brainRot(on) {
        const key = "zv.audio.brainrot";
        try {
            if (on === null || on === undefined) on = localStorage.getItem(key) === "1";
            else localStorage.setItem(key, on ? "1" : "0");
        } catch { on = !!on; }
        return !!on;
    },

    // A BrainRot videó doboza húzható: az alaphelyzethez (a sáv fölött jobbra) képest eltolva,
    // a képernyőn belül tartva. Az eltolást megjegyzi; dupla kattintás visszateszi a helyére.
    drag: null,
    draggable(el) {
        this.undrag();
        if (!el) return;
        const posKey = "zv.audio.brainrot.pos";
        let x = 0, y = 0, start = null;
        try { ({ x = 0, y = 0 } = JSON.parse(localStorage.getItem(posKey)) || {}); } catch { }

        const clamp = () => {
            // az eltolás nélküli (alap) helyzethez mérve maradjon a doboz a látható területen
            const r = el.getBoundingClientRect(), m = 6;
            const bl = r.left - x, bt = r.top - y;
            x = Math.min(Math.max(x, m - bl), window.innerWidth - m - r.width - bl);
            y = Math.min(Math.max(y, m - bt), window.innerHeight - m - r.height - bt);
        };
        const apply = () => { el.style.transform = `translate(${x}px, ${y}px)`; };
        const save = () => { try { localStorage.setItem(posKey, JSON.stringify({ x, y })); } catch { } };

        const onDown = (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            start = { px: e.clientX, py: e.clientY, x, y };
            el.setPointerCapture(e.pointerId);
            el.classList.add("dragging");
        };
        const onMove = (e) => {
            if (!start) return;
            x = start.x + e.clientX - start.px;
            y = start.y + e.clientY - start.py;
            apply(); clamp(); apply();
        };
        const onUp = () => {
            if (!start) return;
            start = null;
            el.classList.remove("dragging");
            save();
        };
        const onDbl = () => { x = 0; y = 0; apply(); save(); };
        const onResize = () => { clamp(); apply(); };

        el.addEventListener("pointerdown", onDown);
        el.addEventListener("pointermove", onMove);
        el.addEventListener("pointerup", onUp);
        el.addEventListener("pointercancel", onUp);
        el.addEventListener("dblclick", onDbl);
        window.addEventListener("resize", onResize);
        apply(); clamp(); apply();

        this.drag = {
            off: () => {
                el.removeEventListener("pointerdown", onDown);
                el.removeEventListener("pointermove", onMove);
                el.removeEventListener("pointerup", onUp);
                el.removeEventListener("pointercancel", onUp);
                el.removeEventListener("dblclick", onDbl);
                window.removeEventListener("resize", onResize);
            }
        };
    },
    undrag() {
        if (this.drag) { this.drag.off(); this.drag = null; }
    },

    // BrainRot videó: a 100 MB alatti részeket sorban letölti, összefűzi egy Blobbá, és azt
    // játssza le. Egy oldalbetöltésen belül csak egyszer tölt le; a többi megnyitás ezt használja.
    video: null,   // { promise, pct }
    loadVideo(box, parts) {
        const label = box.querySelector(".br-load"), vid = box.querySelector("video");
        const show = (t) => { if (box.isConnected && label) label.textContent = t; };

        if (!this.video) {
            const st = this.video = { pct: 0, box };
            st.promise = (async () => {
                const blobs = [];
                for (let i = 0; i < parts.length; i++) {
                    const res = await fetch(parts[i]);
                    if (!res.ok) throw new Error(parts[i] + ": " + res.status);
                    const size = +res.headers.get("Content-Length") || 0;
                    const reader = res.body.getReader(), chunks = [];
                    let got = 0;
                    for (;;) {
                        const { done, value } = await reader.read();
                        if (done) break;
                        chunks.push(value); got += value.length;
                        st.pct = Math.floor(((i + (size ? got / size : 0)) / parts.length) * 100);
                        if (st.box.isConnected) {
                            const l = st.box.querySelector(".br-load");
                            if (l) l.textContent = `Videó betöltése… ${st.pct}%`;
                        }
                    }
                    blobs.push(new Blob(chunks));
                }
                return URL.createObjectURL(new Blob(blobs, { type: "video/mp4" }));
            })();
            st.promise.catch(() => { if (this.video === st) this.video = null; });
        }

        const st = this.video;
        st.box = box;
        show(`Videó betöltése… ${st.pct}%`);
        st.promise.then((url) => {
            if (!box.isConnected) return;
            vid.src = url;
            vid.play().catch(() => { });
            box.classList.add("ready");
        }, () => show("A videó nem tölthető be."));
    }
};
