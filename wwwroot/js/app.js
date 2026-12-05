// Billentyűzetes vezérlés a kvízhez (a, b, c, d választás; Enter / → következő)
window.zvQuizKeys = {
    handler: null,
    attach(dotnetRef) {
        this.detach();
        this.handler = (e) => {
            const tag = (e.target && e.target.tagName) || "";
            if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            const k = e.key;
            if (/^[a-dA-D]$/.test(k) || k === "Enter" || k === "ArrowRight" || k === " ") {
                if (k === " ") e.preventDefault();
                dotnetRef.invokeMethodAsync("OnKey", k);
            }
        };
        document.addEventListener("keydown", this.handler);
    },
    detach() {
        if (this.handler) document.removeEventListener("keydown", this.handler);
        this.handler = null;
    }
};
