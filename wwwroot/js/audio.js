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
        document.body.classList.remove("brainrot");
    },

    // BrainRot mód: null → a mentett beállítás visszaolvasása; true/false → beállítás és mentés.
    // A body osztálya helyet hagy a tartalom jobb oldalán a videónak.
    brainRot(on) {
        const key = "zv.audio.brainrot";
        try {
            if (on === null || on === undefined) on = localStorage.getItem(key) === "1";
            else localStorage.setItem(key, on ? "1" : "0");
        } catch { on = !!on; }
        document.body.classList.toggle("brainrot", on);
        return on;
    }
};
