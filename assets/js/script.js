/* =============================================================================
   EMALUNGO.DEV — Apple Watch Timer & Purple Payment Modal (Simple Pure JS)
   Entidade: 10116 | Referência: 952699046 | Express: 975446726 | EMANUEL MALUNGO
   ============================================================================= */

(() => {
    "use strict";

    // Tarifa proporcional: 100 Kz / min (5 min = 500 Kz, 10 min = 1.000 Kz, 15 min = 1.500 Kz)
    const RATE_PER_MINUTE_KZ = 100;
    const MIN_PAYMENT_KZ = 100;
    const PRESETS = [5, 10, 15];
    const OFFER_WINDOW_MS = 15 * 60 * 1000;

    const PAYMENT_INFO = {
        beneficiary: "EMANUEL MALUNGO",
        entity: "10116",
        reference: "952699046",
        express: "975446726"
    };

    const dom = {
        // Watch Timer & Hardware
        hwActionBtn: document.getElementById("hwActionBtn"),
        hwCrownBtn: document.getElementById("hwCrownBtn"),
        hwSideBtn: document.getElementById("hwSideBtn"),
        timerToggleBtn: document.getElementById("timerToggleBtn"),
        timerProgressPath: document.getElementById("timerProgressPath"),
        timerRingIcon: document.getElementById("timerRingIcon"),
        timerDigits: document.getElementById("timerDigits"),
        timerStopBtn: document.getElementById("timerStopBtn"),
        presetPills: document.querySelectorAll(".preset-pill"),

        // Purple Payment Modal
        paymentModal: document.getElementById("paymentModal"),
        modalCloseBtn: document.getElementById("modalCloseBtn"),
        closeModalLinkBtn: document.getElementById("closeModalLinkBtn"),
        modalElapsedBadge: document.getElementById("modalElapsedBadge"),
        modalAmount: document.getElementById("modalAmount"),
        modalPriceSub: document.getElementById("modalPriceSub"),
        modalElapsedInline: document.getElementById("modalElapsedInline"),
        modalPresetInline: document.getElementById("modalPresetInline"),
        copyRows: document.querySelectorAll("[data-copy]"),
        copyAllPaymentBtn: document.getElementById("copyAllPaymentBtn"),
        resumeTimerBtn: document.getElementById("resumeTimerBtn"),
        resetTimerBtn: document.getElementById("resetTimerBtn"),

        // Validity Countdown inside Modal
        cdHours: document.getElementById("cdHours"),
        cdMins: document.getElementById("cdMins"),
        cdSecs: document.getElementById("cdSecs"),
        cdCentis: document.getElementById("cdCentis"),

        // Toast
        toast: document.getElementById("toast")
    };

    const ICON_PAUSE = `
        <svg viewBox="0 0 36 36" fill="currentColor">
            <rect x="8" y="6" width="7" height="24" rx="2.5"></rect>
            <rect x="21" y="6" width="7" height="24" rx="2.5"></rect>
        </svg>
    `;

    const ICON_PLAY = `
        <svg viewBox="0 0 36 36" fill="currentColor">
            <path d="M11 7.2c0-1.6 1.7-2.6 3.1-1.8l16.2 9.8c1.3.8 1.3 2.8 0 3.6L14.1 28.6c-1.4.8-3.1-.2-3.1-1.8V7.2z"></path>
        </svg>
    `;

    const state = {
        presetMinutes: 5,
        timerTotalMs: 5 * 60 * 1000,
        timerRemainingMs: (2 * 60 + 25) * 1000,
        timerRunning: true,
        timerLastTick: performance.now(),
        ringLength: 479.36,
        modalOpen: false,
        offerRemainingMs: OFFER_WINDOW_MS,
        offerLastTick: performance.now(),
        currentBill: { elapsedStr: "02:35", amountKz: 260 },
        toastTimer: null
    };

    // =========================================================================
    // FORMATTERS & PROPORTIONAL TIME BILLING
    // =========================================================================
    function formatMinSec(ms) {
        const totalSec = Math.max(0, Math.round(ms / 1000));
        const mins = Math.floor(totalSec / 60);
        const secs = totalSec % 60;
        return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }

    function formatRemaining(ms) {
        const totalSec = Math.ceil(Math.max(0, ms) / 1000);
        const mins = Math.floor(totalSec / 60);
        const secs = totalSec % 60;
        return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }

    function formatKwanzas(amount) {
        return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    }

    function calculateTimeBill() {
        const elapsedMs = Math.max(0, state.timerTotalMs - state.timerRemainingMs);
        const elapsedSec = Math.round(elapsedMs / 1000);
        const proportional = Math.round(((elapsedSec / 60) * RATE_PER_MINUTE_KZ) / 10) * 10;
        const amountKz = Math.max(MIN_PAYMENT_KZ, proportional);
        return {
            elapsedMs,
            elapsedSec,
            elapsedStr: formatMinSec(elapsedMs),
            amountKz
        };
    }

    function showToast(msg) {
        clearTimeout(state.toastTimer);
        dom.toast.textContent = msg;
        dom.toast.hidden = false;

        state.toastTimer = setTimeout(() => {
            dom.toast.hidden = true;
        }, 2400);
    }

    // =========================================================================
    // WATCH TIMER ENGINE
    // =========================================================================
    function initTimerRing() {
        if (dom.timerProgressPath && typeof dom.timerProgressPath.getTotalLength === "function") {
            const len = dom.timerProgressPath.getTotalLength();
            if (len > 0) state.ringLength = len;
        }
        dom.timerProgressPath.style.strokeDasharray = `${state.ringLength}`;
        renderTimer();
    }

    function renderTimer() {
        dom.timerDigits.textContent = formatRemaining(state.timerRemainingMs);
        dom.timerRingIcon.innerHTML = state.timerRunning ? ICON_PAUSE : ICON_PLAY;
        dom.timerToggleBtn.setAttribute(
            "aria-label",
            state.timerRunning ? "Pausar temporizador" : "Iniciar temporizador"
        );

        const ratio = state.timerTotalMs > 0
            ? Math.max(0, Math.min(1, state.timerRemainingMs / state.timerTotalMs))
            : 0;
        dom.timerProgressPath.style.strokeDashoffset = `${state.ringLength * (1 - ratio)}`;
    }

    function toggleTimer() {
        if (state.timerRemainingMs <= 0) {
            state.timerRemainingMs = state.timerTotalMs;
            state.timerRunning = true;
            state.timerLastTick = performance.now();
        } else {
            state.timerRunning = !state.timerRunning;
            if (state.timerRunning) {
                state.timerLastTick = performance.now();
            }
        }
        renderTimer();
    }

    function selectPreset(minutes) {
        const mins = Number(minutes) || 5;
        state.presetMinutes = mins;
        state.timerTotalMs = mins * 60 * 1000;
        state.timerRemainingMs = state.timerTotalMs;
        state.timerRunning = true;
        state.timerLastTick = performance.now();

        dom.presetPills.forEach((pill) => {
            pill.classList.toggle("is-active", Number(pill.dataset.minutes) === mins);
        });

        renderTimer();
    }

    function cyclePreset() {
        const idx = PRESETS.indexOf(state.presetMinutes);
        selectPreset(PRESETS[(idx + 1) % PRESETS.length]);
    }

    function stopAndOpenPayment() {
        state.timerRunning = false;
        renderTimer();
        openPaymentModal();
    }

    function resetTimer() {
        state.timerTotalMs = state.presetMinutes * 60 * 1000;
        state.timerRemainingMs = state.timerTotalMs;
        state.timerRunning = true;
        state.timerLastTick = performance.now();
        renderTimer();
    }

    // =========================================================================
    // PURPLE PAYMENT MODAL
    // =========================================================================
    function renderModalCountdown() {
        const ms = Math.max(0, state.offerRemainingMs);
        const totalSec = Math.floor(ms / 1000);
        const hours = Math.floor(totalSec / 3600);
        const mins = Math.floor((totalSec % 3600) / 60);
        const secs = totalSec % 60;
        const centis = Math.floor((ms % 1000) / 10);

        dom.cdHours.textContent = String(hours).padStart(2, "0");
        dom.cdMins.textContent = String(mins).padStart(2, "0");
        dom.cdSecs.textContent = String(secs).padStart(2, "0");
        dom.cdCentis.textContent = String(centis).padStart(2, "0");
    }

    function openPaymentModal() {
        const bill = calculateTimeBill();
        state.currentBill = bill;
        state.modalOpen = true;
        state.offerRemainingMs = OFFER_WINDOW_MS;
        state.offerLastTick = performance.now();

        const amountFormatted = `${formatKwanzas(bill.amountKz)} Kz`;

        dom.modalElapsedBadge.textContent = `${bill.elapsedStr} UTILIZADOS`;
        dom.modalAmount.textContent = amountFormatted;
        dom.modalPriceSub.innerHTML = `Plano ${state.presetMinutes} min · <span class="sub-muted">${PAYMENT_INFO.beneficiary}</span>`;
        dom.modalElapsedInline.textContent = bill.elapsedStr;
        dom.modalPresetInline.textContent = `${state.presetMinutes} min`;
        dom.copyAllPaymentBtn.textContent = "COPIAR DADOS DE PAGAMENTO";

        renderModalCountdown();
        dom.paymentModal.hidden = false;
    }

    function closePaymentModal({ resume = false, reset = false } = {}) {
        state.modalOpen = false;
        dom.paymentModal.hidden = true;

        if (reset) {
            resetTimer();
            showToast("Temporizador reiniciado.");
        } else if (resume && state.timerRemainingMs > 0) {
            state.timerRunning = true;
            state.timerLastTick = performance.now();
            renderTimer();
        }
    }

    async function copyToClipboard(text, label) {
        try {
            await navigator.clipboard.writeText(text);
            showToast(`${label} copiado.`);
        } catch {
            showToast(`${label}: ${text}`);
        }
    }

    // =========================================================================
    // MAIN REAL-TIME CLOCK LOOP
    // =========================================================================
    function loop(now) {
        if (state.timerRunning) {
            const delta = now - state.timerLastTick;
            state.timerLastTick = now;
            state.timerRemainingMs = Math.max(0, state.timerRemainingMs - delta);
            renderTimer();

            if (state.timerRemainingMs === 0) {
                state.timerRunning = false;
                renderTimer();
                openPaymentModal();
            }
        }

        if (state.modalOpen) {
            const delta = now - state.offerLastTick;
            state.offerLastTick = now;
            state.offerRemainingMs = Math.max(0, state.offerRemainingMs - delta);
            renderModalCountdown();
        }

        requestAnimationFrame(loop);
    }

    // =========================================================================
    // EVENT BINDINGS
    // =========================================================================
    function bindEvents() {
        dom.timerToggleBtn.addEventListener("click", toggleTimer);
        dom.timerStopBtn.addEventListener("click", stopAndOpenPayment);

        dom.presetPills.forEach((pill) => {
            pill.addEventListener("click", () => selectPreset(pill.dataset.minutes));
        });

        dom.hwActionBtn.addEventListener("click", toggleTimer);
        dom.hwCrownBtn.addEventListener("click", cyclePreset);
        dom.hwSideBtn.addEventListener("click", stopAndOpenPayment);

        dom.copyRows.forEach((row) => {
            const triggerCopy = () => {
                copyToClipboard(row.dataset.copy, row.dataset.copyLabel || "Dado");
            };
            row.addEventListener("click", triggerCopy);
            row.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    triggerCopy();
                }
            });
        });

        dom.copyAllPaymentBtn.addEventListener("click", () => {
            const bill = state.currentBill;
            const amount = `${formatKwanzas(bill.amountKz)} Kz`;
            const summary =
                `Pagamento EMALUNGO.DEV | Beneficiário: ${PAYMENT_INFO.beneficiary} | ` +
                `Entidade: ${PAYMENT_INFO.entity} | Referência: ${PAYMENT_INFO.reference} | ` +
                `Express: ${PAYMENT_INFO.express} | Tempo: ${bill.elapsedStr} | Valor: ${amount}`;

            copyToClipboard(summary, "Todos os dados de pagamento");
            dom.copyAllPaymentBtn.textContent = "DADOS COPIADOS COM SUCESSO";

            setTimeout(() => {
                if (state.modalOpen) {
                    dom.copyAllPaymentBtn.textContent = "COPIAR DADOS DE PAGAMENTO";
                }
            }, 2200);
        });

        dom.resumeTimerBtn.addEventListener("click", () => closePaymentModal({ resume: true }));
        dom.resetTimerBtn.addEventListener("click", () => closePaymentModal({ reset: true }));
        dom.modalCloseBtn.addEventListener("click", () => closePaymentModal());
        dom.closeModalLinkBtn.addEventListener("click", () => closePaymentModal());

        dom.paymentModal.addEventListener("click", (e) => {
            if (e.target === dom.paymentModal) closePaymentModal();
        });

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && state.modalOpen) {
                closePaymentModal();
            }
        });
    }

    function init() {
        initTimerRing();
        bindEvents();
        requestAnimationFrame(loop);
    }

    init();
})();
