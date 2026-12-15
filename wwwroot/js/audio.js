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

        // ---- Átirat: az éppen hallott bekezdés kijelölése ----
        // Minden bekezdés elején időbélyeg van: <time datetime="PT1M23S">[01:23]</time> = ekkor kezdődik.
        // Az aktuális bekezdés az utolsó, amelyik már elkezdődött. Ha egy átiratból hiányoznak az
        // időbélyegek, becslésre vált: a lejátszás arányát a kimondott szöveg hosszára vetíti
        // (a beszélő címkéje nélkül, beszélőváltásonként rövid szünettel).
        // A panel görget a kijelöléssel, amíg nem görgetsz kézzel.
        const dock = root.parentElement;
        const PAUSE = 25;               // becslésnél: beszélőváltás ≈ ennyi karakternyi idő
        const LEAD = 0.3;               // mp: ennyivel a bekezdés kezdete előtt már kijelöli
        let tr = null;                  // { body, ps, times[] | null, frac[] }
        let curP = null, userScrollAt = 0;
        const isoSec = (d) => {         // "PT1H2M3.5S" → 3723.5
            const m = /^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(d || "");
            return m && (m[1] || m[2] || m[3]) ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : NaN;
        };
        const trModel = () => {
            const body = dock && dock.querySelector(".tr-body");
            const ps = body ? [...body.querySelectorAll("p")] : [];
            if (!ps.length) return (tr = null);
            if (tr && tr.body === body && tr.ps.length === ps.length && tr.ps[0] === ps[0]) return tr;
            const times = ps.map(p => { const t = p.querySelector("time[datetime]"); return t ? isoSec(t.getAttribute("datetime")) : NaN; });
            const timed = times.every((t, i) => isFinite(t) && (i === 0 || t >= times[i - 1]));
            const frac = []; let total = 0;
            if (!timed) {
                for (const p of ps) {
                    let len = p.textContent.length;
                    p.querySelectorAll("strong, time").forEach(x => len -= x.textContent.length);
                    frac.push(total); total += Math.max(len, 1) + PAUSE;
                }
                for (let i = 0; i < frac.length; i++) frac[i] /= total;
            }
            curP = null;
            return (tr = { body, ps, times: timed ? times : null, frac });
        };
        // a bekezdés kezdete másodpercben (becslésnél a hanganyag hosszából számolva)
        const trStart = (m, i) => m.times ? m.times[i] : m.frac[i] * a.duration;
        const syncTr = (force) => {
            const m = trModel();
            if (!m) return;
            const dur = a.duration;
            const t = dragging && isFinite(dur) ? (range.value / 1000) * dur : a.currentTime;
            let i = 0;
            if (m.times) {
                while (i + 1 < m.times.length && m.times[i + 1] <= t + LEAD) i++;
            } else if (isFinite(dur) && dur > 0) {
                const p = Math.min(t / dur, 0.9999);
                while (i + 1 < m.frac.length && m.frac[i + 1] <= p) i++;
            }
            // ismétlésnél a válasz végén ne villanjon át a kijelölés a következő bekezdésre
            if (loop && m.ps[i - 1] === loop && t < trStart(m, i)) i--;
            const el = m.ps[i];
            if (el === curP && !force) return;
            if (curP) curP.classList.remove("tr-cur");
            el.classList.add("tr-cur");
            curP = el;
            // csak akkor görget, ha a felhasználó nem görgetett kézzel az utóbbi 6 mp-ben
            // (szerkesztés közben nem görget el a szerkesztett bekezdéstől)
            if (force || (!editing && Date.now() - userScrollAt > 6000)) {
                const b = m.body, top = el.offsetTop - b.offsetTop;
                b.scrollTo({ top: Math.max(0, top - b.clientHeight * 0.3), behavior: force ? "auto" : "smooth" });
            }
        };
        const onTrUser = (e) => { if (e.target.closest && e.target.closest(".tr-body")) userScrollAt = Date.now(); };

        // Szakértő válaszai: a nyíllal (.x-tog) egyenként, a fejléc gombjával mind egyszerre csukható.
        let expAll = false;             // a Blazornak utoljára jelentett "mind elrejtve" állapot
        const setExpert = (p, open) => {
            p.classList.toggle("x-closed", !open);
            const b = p.querySelector(".x-tog");
            if (!b) return;
            const label = open ? "Válasz elrejtése" : "Válasz megjelenítése";
            b.setAttribute("aria-expanded", open ? "true" : "false");
            b.setAttribute("aria-label", label);
            b.title = label;
        };
        const expertPs = () => {
            const body = dock && dock.querySelector(".tr-body");
            return body ? [...body.querySelectorAll(".x-tog")].map(b => b.closest("p")).filter(Boolean) : [];
        };
        const setExperts = (hide) => {
            expertPs().forEach(p => setExpert(p, !hide));
            expAll = hide;
        };
        const reportExperts = () => {
            const ps = expertPs();
            const all = ps.length > 0 && ps.every(p => p.classList.contains("x-closed"));
            if (all !== expAll) { expAll = all; dotnetRef.invokeMethodAsync("ExpertsHidden", all).catch(() => {}); }
        };

        // ---- Egy Szakértő-válasz folyamatos ismétlése (.x-loop), egyszerre csak egyé ----
        // A válasz a saját időbélyegétől a következő bekezdés kezdetéig tart (az utolsó a hanganyag végéig).
        // Ha a lejátszás eléri a végét, visszaugrik az elejére. Ha máshová tekersz, az ismétlés kikapcsol.
        let loop = null, loopRaf = 0;   // loop: az ismételt bekezdés (<p>)
        const loopRange = (p) => {
            const m = trModel(), i = m ? m.ps.indexOf(p) : -1;
            if (i < 0) return null;
            const end = i + 1 < m.ps.length ? trStart(m, i + 1) : a.duration;
            return { start: Math.max(0, trStart(m, i)), end };
        };
        const setLoopBtn = (p, on) => {
            p.classList.toggle("x-looping", on);
            const b = p.querySelector(".x-loop");
            if (!b) return;
            const label = on ? "Ismétlés kikapcsolása" : "Válasz folyamatos ismétlése";
            b.classList.toggle("on", on);
            b.setAttribute("aria-pressed", on ? "true" : "false");
            b.setAttribute("aria-label", label);
            b.title = label;
        };
        const stopLoop = () => {
            if (loop) setLoopBtn(loop, false);
            loop = null;
            cancelAnimationFrame(loopRaf); loopRaf = 0;
        };
        const checkLoop = () => {
            if (!loop) return;
            if (!loop.isConnected) return stopLoop();          // bezárták az átiratot
            const r = loopRange(loop);
            if (r && isFinite(r.end) && a.currentTime >= r.end - 0.12) a.currentTime = r.start;
        };
        const tickLoop = () => { checkLoop(); loopRaf = loop ? requestAnimationFrame(tickLoop) : 0; };
        const startLoop = (p) => {
            stopLoop();
            const r = loopRange(p);
            if (!r || !isFinite(r.end) || !isFinite(a.duration)) return;
            loop = p;
            setLoopBtn(p, true);
            a.currentTime = r.start;
            userScrollAt = 0;
            render(); save(true);
            if (a.paused) a.play().catch(() => {});
            loopRaf = requestAnimationFrame(tickLoop);
        };
        // kézi tekerés után: ha a válaszon kívülre került, az ismétlés kikapcsol
        const leaveLoopIfOutside = () => {
            if (!loop) return;
            const r = loopRange(loop);
            if (!r || a.currentTime < r.start - 0.5 || a.currentTime >= r.end) stopLoop();
        };

        // ---- Fontos válaszok: a csillaggal (.x-star) jelölhetők; a bekezdés .x-imp osztályt kap,
        // ami csukott válasznál is látszik. Ebben a böngészőben tárolódik (a <p> id-je szerint).
        const starKey = "zv.tr.star." + key;
        const loadStars = () => { try { return new Set(JSON.parse(localStorage.getItem(starKey)) || []); } catch { return new Set(); } };
        const setStar = (p, on) => {
            p.classList.toggle("x-imp", on);
            const b = p.querySelector(".x-star");
            if (!b) return;
            const label = on ? "Fontos jelölés levétele" : "Megjelölés fontosként";
            b.classList.toggle("on", on);
            b.setAttribute("aria-pressed", on ? "true" : "false");
            b.setAttribute("aria-label", label);
            b.title = label;
        };
        const applyStars = () => {
            const stars = loadStars();
            expertPs().forEach(p => setStar(p, stars.has(p.id)));
        };
        const toggleStar = (p) => {
            if (!p.id) return;
            const stars = loadStars(), on = !stars.has(p.id);
            if (on) stars.add(p.id); else stars.delete(p.id);
            try {
                if (stars.size) localStorage.setItem(starKey, JSON.stringify([...stars]));
                else localStorage.removeItem(starKey);
            } catch { /* tárhely nem elérhető: csak most látszik */ }
            setStar(p, on);
        };

        // ---- Átirat szerkesztése: duplakattintás egy bekezdésre → a szövege (.tr-txt) szerkeszthető,
        // alatta Mentés / Mégse (/ Eredeti visszaállítása). A javítások ebben a böngészőben tárolódnak
        // (localStorage, bekezdésenként a <p> id-je szerint), a hanganyag nem változik.
        // Az átirat minden megjelenésekor (syncTranscript) újra rákerülnek a szövegre.
        const editKey = "zv.tr.edit." + key;
        const loadEdits = () => { try { return JSON.parse(localStorage.getItem(editKey)) || {}; } catch { return {}; } };
        const storeEdits = (o) => {
            try {
                if (Object.keys(o).length) localStorage.setItem(editKey, JSON.stringify(o));
                else localStorage.removeItem(editKey);
                return true;
            } catch { return false; }
        };
        const txtOf = (p) => p.querySelector(".tr-txt");
        const clean = (t) => t.replace(/\s+/g, " ").trim();
        const keepOrig = (s) => { if (s.dataset.orig === undefined) s.dataset.orig = s.textContent; };
        const applyEdits = () => {
            const body = dock && dock.querySelector(".tr-body");
            if (!body) return;
            const edits = loadEdits();
            body.querySelectorAll("p[id]").forEach(p => {
                const s = txtOf(p), t = edits[p.id];
                if (!s || typeof t !== "string" || !t) return;
                keepOrig(s);
                s.textContent = t;
                p.classList.add("tr-edited");
            });
        };
        let editing = null;             // { p, s, before, bar }
        const onEditKey = (e) => {
            if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancelEdit(); }
            else if (e.key === "Enter") { e.preventDefault(); if (e.ctrlKey || e.metaKey) saveEdit(); }  // egy bekezdés: nincs sortörés
        };
        const endEdit = () => {
            if (!editing) return;
            const { p, s, bar } = editing;
            s.removeEventListener("keydown", onEditKey);
            s.removeAttribute("contenteditable");
            s.removeAttribute("spellcheck");
            bar.remove();
            p.classList.remove("tr-editing");
            editing = null;
        };
        const saveEdit = () => {
            if (!editing) return;
            const { p, s, bar } = editing;
            const orig = s.dataset.orig;
            let text = clean(s.textContent);
            const edits = loadEdits();
            if (!text || text === clean(orig)) { text = orig; delete edits[p.id]; }   // üres / változatlan → eredeti
            else edits[p.id] = text;
            if (!storeEdits(edits)) {
                bar.querySelector(".tr-edit-hint").textContent = "Nem sikerült menteni (a böngésző tárhelye nem elérhető).";
                return;
            }
            s.textContent = text;
            p.classList.toggle("tr-edited", p.id in edits);
            endEdit();
        };
        const cancelEdit = () => {
            if (!editing) return;
            editing.s.textContent = editing.before;
            endEdit();
        };
        const restoreEdit = () => {
            if (!editing) return;
            const { p, s } = editing;
            const edits = loadEdits();
            delete edits[p.id];
            storeEdits(edits);
            s.textContent = s.dataset.orig;
            p.classList.remove("tr-edited");
            endEdit();
        };
        const startEdit = (p) => {
            const s = txtOf(p);
            if (!s || !p.id) return;
            if (editing) { if (editing.p === p) return; saveEdit(); if (editing) return; }
            if (p.classList.contains("x-closed")) { setExpert(p, true); reportExperts(); }
            keepOrig(s);
            try { s.contentEditable = "plaintext-only"; } catch { /* régebbi böngésző */ }
            if (s.contentEditable !== "plaintext-only") s.contentEditable = "true";
            s.spellcheck = true;
            const bar = document.createElement("span");
            bar.className = "tr-edit-bar";
            bar.contentEditable = "false";
            bar.innerHTML =
                '<button type="button" class="tr-save" data-ed="save">Mentés</button>' +
                '<button type="button" data-ed="cancel">Mégse</button>' +
                (p.classList.contains("tr-edited") ? '<button type="button" data-ed="orig">Eredeti visszaállítása</button>' : "") +
                '<span class="tr-edit-hint">Ctrl+Enter: mentés · Esc: mégse</span>';
            p.appendChild(bar);
            p.classList.add("tr-editing");
            editing = { p, s, before: s.textContent, bar };
            s.addEventListener("keydown", onEditKey);
            s.focus({ preventScroll: true });
        };

        // bekezdésre kattintva a kezdetére ugrik (kicsit késleltetve, hogy a duplakattintás
        // – szerkesztés – ne tekerjen); szövegkijelölést nem zavar
        let seekTimer = 0;
        const seekToP = (p) => {
            if (!p.isConnected || !isFinite(a.duration)) return;
            const m = trModel(), i = m ? m.ps.indexOf(p) : -1;
            if (i < 0) return;
            a.currentTime = Math.min(Math.max(0, trStart(m, i)), a.duration - 0.25);
            leaveLoopIfOutside();
            userScrollAt = 0;
            render(); save(true);
            if (a.paused) a.play().catch(() => {});
        };
        const onTrDbl = (e) => {
            const p = e.target.closest && e.target.closest(".tr-body p");
            if (!p || e.target.closest("button")) return;
            clearTimeout(seekTimer);
            startEdit(p);
        };
        const onTrClick = (e) => {
            const ed = e.target.closest && e.target.closest(".tr-body [data-ed]");
            if (ed) {
                if (ed.dataset.ed === "save") saveEdit();
                else if (ed.dataset.ed === "cancel") cancelEdit();
                else if (ed.dataset.ed === "orig") restoreEdit();
                return;
            }
            const sb = e.target.closest && e.target.closest(".tr-body .x-star");
            if (sb) {
                const sp = sb.closest("p");
                if (sp) toggleStar(sp);
                return;
            }
            const lb = e.target.closest && e.target.closest(".tr-body .x-loop");
            if (lb) {
                const lp = lb.closest("p");
                if (lp) { if (loop === lp) stopLoop(); else startLoop(lp); }
                return;
            }
            const tog = e.target.closest && e.target.closest(".tr-body .x-tog");
            if (tog) {
                const tp = tog.closest("p");
                if (tp) { setExpert(tp, tp.classList.contains("x-closed")); reportExperts(); }
                return;
            }
            const p = e.target.closest && e.target.closest(".tr-body p");
            if (!p || !isFinite(a.duration)) return;
            clearTimeout(seekTimer);
            if (e.detail > 1 || p.classList.contains("tr-editing")) return;   // duplakattintás / szerkesztés közben
            const sel = window.getSelection && window.getSelection();
            if (sel && !sel.isCollapsed) return;
            seekTimer = setTimeout(() => seekToP(p), 250);
        };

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
            syncTr(false);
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
            leaveLoopIfOutside();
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
        // a hanganyag végén automatikusan elölről indul
        const onEnded = () => {
            try { localStorage.removeItem(posKey); } catch { }
            note.textContent = "";
            const r = loop && loopRange(loop);  // az utolsó válasz ismétlésénél annak elejére
            a.currentTime = r ? r.start : 0;
            a.play().catch(() => {});
            render();
        };
        const onError = () => root.classList.add("error");
        const onTime = () => { checkLoop(); render(); save(false); };

        const onClick = (e) => {
            const b = e.target.closest("[data-act],[data-rate]");
            if (!b || !root.contains(b)) return;
            if (b.dataset.rate) return setRate(parseFloat(b.dataset.rate));
            switch (b.dataset.act) {
                case "toggle": toggle(); break;
                case "seek": seekBy(parseFloat(b.dataset.d)); break;
                case "restart": a.currentTime = 0; leaveLoopIfOutside(); note.textContent = ""; save(true); a.play().catch(() => {}); break;
            }
        };
        const onInput = () => {
            dragging = true;
            const p = range.value / 1000;
            setP(p);
            curEl.textContent = fmt(p * a.duration);
            syncTr(false);
        };
        const onChange = () => {
            if (isFinite(a.duration)) { a.currentTime = (range.value / 1000) * a.duration; leaveLoopIfOutside(); }
            dragging = false; render(); save(true);
        };
        const onKey = (e) => {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            // A lejátszó nem modális: az oldal saját mezőit és gombjait ne zavarjuk.
            const t = e.target;
            if (t && t !== range && t.closest &&
                (t.isContentEditable || t.closest("input, select, textarea") ||
                 (t.closest("button, a[href]") && !root.contains(t)))) return;
            if (e.key === "Escape") {
                // nyitott átiratnál előbb azt zárja be, csak utána a lejátszót
                e.preventDefault();
                const dock = root.closest(".ap-dock");
                dotnetRef.invokeMethodAsync(dock && dock.classList.contains("tr-open") ? "CloseTranscript" : "Close");
                return;
            }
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
        const trUserEvents = ["wheel", "touchmove", "pointerdown", "keydown"];
        if (dock) {
            trUserEvents.forEach(ev => dock.addEventListener(ev, onTrUser, { passive: true }));
            dock.addEventListener("click", onTrClick);
            dock.addEventListener("dblclick", onTrDbl);
        }

        let r = 1;
        try { r = parseFloat(localStorage.getItem(rateKey)) || 1; } catch { }
        setRate(r);

        play.focus({ preventScroll: true });
        a.play().catch(() => {});   // a megnyitó kattintás után általában engedélyezett
        render();

        this.cur = {
            // az átirat panel (újra)megjelenésekor a Blazor hívja: azonnal kijelöl és odagörget
            // hideExperts: a Szakértő válaszai elrejtve induljanak-e
            syncTranscript: (hideExperts) => { stopLoop(); editing = null; applyEdits(); applyStars(); tr = null; curP = null; userScrollAt = 0; setExperts(!!hideExperts); syncTr(true); },
            // a fejléc "mind elrejtése / mutatása" gombja; utána a hallott részhez igazít
            experts: (hide) => { setExperts(!!hide); userScrollAt = 0; syncTr(true); },
            off: () => {
                stopLoop(); endEdit(); clearTimeout(seekTimer);
                if (dock) {
                    trUserEvents.forEach(ev => dock.removeEventListener(ev, onTrUser));
                    dock.removeEventListener("click", onTrClick);
                    dock.removeEventListener("dblclick", onTrDbl);
                }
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

    syncTranscript(hideExperts) {
        if (this.cur) this.cur.syncTranscript(hideExperts);
    },

    experts(hide) {
        if (this.cur) this.cur.experts(hide);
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

    // A BrainRot videó doboza húzható (egy ujj / egér) és két ujjal nagyítható-kicsinyíthető.
    // Az eltolás az alaphelyzethez (a sáv fölött jobbra) képest értendő, a doboz a képernyőn belül marad.
    // A helyet és a méretet megjegyzi; dupla kattintás/koppintás mindkettőt visszaállítja.
    drag: null,
    draggable(el) {
        this.undrag();
        if (!el) return;
        const posKey = "zv.audio.brainrot.pos", MIN_H = 140, m = 6;
        let x = 0, y = 0, h = null;          // h: px-ben, null = a CSS alapmérete
        try { ({ x = 0, y = 0, h = null } = JSON.parse(localStorage.getItem(posKey)) || {}); } catch { }

        const pts = new Map();               // aktív ujjak / egér: pointerId → {x, y}
        let drag = null, pinch = null, tap = null, lastTap = 0;

        const maxH = () => Math.max(MIN_H, window.innerHeight - 2 * m);
        const clamp = () => {
            // az eltolás nélküli (alap) helyzethez mérve maradjon a doboz a látható területen
            const r = el.getBoundingClientRect();
            const bl = r.left - x, bt = r.top - y;
            x = Math.min(Math.max(x, m - bl), window.innerWidth - m - r.width - bl);
            y = Math.min(Math.max(y, m - bt), window.innerHeight - m - r.height - bt);
        };
        const apply = () => {
            el.style.height = h ? h + "px" : "";
            el.style.transform = `translate(${x}px, ${y}px)`;
        };
        const update = () => { apply(); clamp(); apply(); };
        const save = () => { try { localStorage.setItem(posKey, JSON.stringify({ x, y, h })); } catch { } };

        const two = () => { const [a, b] = [...pts.values()]; return [a, b]; };
        const startDrag = () => {
            const [p] = pts.values();
            drag = { px: p.x, py: p.y, x, y };
            pinch = null;
        };
        const startPinch = () => {
            const [a, b] = two(), r = el.getBoundingClientRect();
            const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
            pinch = {
                d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
                h: r.height, w: r.width,
                u: (mx - r.left) / r.width, v: (my - r.top) / r.height,   // az ujjak közepe a dobozban
                baseR: r.right - x, baseB: r.bottom - y                     // alaphelyzet jobb alsó sarka
            };
            drag = null;
        };

        const onDown = (e) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            e.preventDefault();
            pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
            try { el.setPointerCapture(e.pointerId); } catch { }
            el.classList.add("dragging");
            if (pts.size === 1) { startDrag(); tap = { t: e.timeStamp, x: e.clientX, y: e.clientY, touch: e.pointerType !== "mouse" }; }
            else { tap = null; if (pts.size === 2) startPinch(); }
        };
        // a második ujj a dobozon kívül is érhet (kis dobozra nehéz két ujjat tenni)
        const onWinDown = (e) => {
            if (e.pointerType !== "touch" || pts.size !== 1 || el.contains(e.target)) return;
            onDown(e);
        };
        const onMove = (e) => {
            if (!pts.has(e.pointerId)) return;
            pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pinch && pts.size >= 2) {
                const [a, b] = two();
                const s = Math.hypot(a.x - b.x, a.y - b.y) / pinch.d;
                h = Math.round(Math.min(Math.max(pinch.h * s, MIN_H), maxH()));
                const k = h / pinch.h, w = pinch.w * k;
                const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
                // a doboz az ujjak közepe körül nő/zsugorodik, és követi a két ujj mozgását
                x = mx - pinch.u * w + w - pinch.baseR;
                y = my - pinch.v * h + h - pinch.baseB;
                update();
            } else if (drag) {
                x = drag.x + e.clientX - drag.px;
                y = drag.y + e.clientY - drag.py;
                update();
            }
        };
        const onUp = (e) => {
            if (!pts.delete(e.pointerId)) return;
            if (pts.size === 1) startDrag();          // csippentés után egy ujjal tovább húzható
            else if (pts.size === 0) {
                drag = pinch = null;
                el.classList.remove("dragging");
                // érintéses dupla koppintás (a dblclick érintésnél nem megbízható)
                if (tap && tap.touch && e.timeStamp - tap.t < 300 &&
                    Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10) {
                    if (e.timeStamp - lastTap < 350) { lastTap = 0; onDbl(); return; }
                    lastTap = e.timeStamp;
                }
                save();
            }
        };
        const onDbl = () => { x = 0; y = 0; h = null; update(); save(); };        const onResize = () => { if (h) h = Math.min(h, maxH()); update(); };

        el.addEventListener("pointerdown", onDown);
        window.addEventListener("pointerdown", onWinDown);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
        el.addEventListener("dblclick", onDbl);
        window.addEventListener("resize", onResize);
        onResize();

        this.drag = {
            off: () => {
                el.removeEventListener("pointerdown", onDown);
                window.removeEventListener("pointerdown", onWinDown);
                window.removeEventListener("pointermove", onMove);
                window.removeEventListener("pointerup", onUp);
                window.removeEventListener("pointercancel", onUp);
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
