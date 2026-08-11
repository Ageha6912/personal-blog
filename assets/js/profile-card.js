/* ============================================================
   ProfileCard（React Bits 组件原生移植）：致谢页人物卡片
   指针跟随 3D 倾斜 + 背后光晕 + 全息反光，CSS 变量驱动；
   触屏设备与 reducedMotion 下自动降级（保留原卡片）。
   ============================================================ */
'use strict';

(function () {
    if (reducedMotion) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    const wrappers = Array.from(document.querySelectorAll('.pc-card-wrapper'));
    if (!wrappers.length) return;

    const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
    const round = (v, precision) => parseFloat(v.toFixed(precision));
    const adjust = (v, fMin, fMax, tMin, tMax) =>
        round(tMin + ((tMax - tMin) * (v - fMin)) / (fMax - fMin), 3);

    const DEFAULT_TAU = 0.14;
    const INITIAL_TAU = 0.6;
    const INITIAL_DURATION = 1200;
    const ENTER_TRANSITION_MS = 180;

    wrappers.forEach((wrap) => {
        const shell = wrap.querySelector('.pc-card-shell');
        if (!shell) return;

        let rafId = null;
        let running = false;
        let lastTs = 0;
        let currentX = 0;
        let currentY = 0;
        let targetX = 0;
        let targetY = 0;
        let initialUntil = 0;
        let enterTimer = null;
        let leaveRaf = null;

        const setVarsFromXY = (x, y) => {
            const width = shell.clientWidth || 1;
            const height = shell.clientHeight || 1;
            const percentX = clamp((100 / width) * x, 0, 100);
            const percentY = clamp((100 / height) * y, 0, 100);
            const centerX = percentX - 50;
            const centerY = percentY - 50;

            const properties = {
                '--pointer-x': percentX + '%',
                '--pointer-y': percentY + '%',
                '--background-x': adjust(percentX, 0, 100, 35, 65) + '%',
                '--background-y': adjust(percentY, 0, 100, 35, 65) + '%',
                '--pointer-from-center': clamp(Math.hypot(percentY - 50, percentX - 50) / 50, 0, 1),
                '--pointer-from-top': percentY / 100,
                '--pointer-from-left': percentX / 100,
                '--rotate-x': round(-(centerX / 5), 3) + 'deg',
                '--rotate-y': round(centerY / 4, 3) + 'deg'
            };
            for (const [k, v] of Object.entries(properties)) wrap.style.setProperty(k, v);
        };

        const step = (ts) => {
            if (!running) return;
            if (lastTs === 0) lastTs = ts;
            const dt = (ts - lastTs) / 1000;
            lastTs = ts;

            const tau = ts < initialUntil ? INITIAL_TAU : DEFAULT_TAU;
            const k = 1 - Math.exp(-dt / tau);
            currentX += (targetX - currentX) * k;
            currentY += (targetY - currentY) * k;
            setVarsFromXY(currentX, currentY);

            const stillFar = Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05;
            if (stillFar) {
                rafId = requestAnimationFrame(step);
            } else {
                running = false;
                lastTs = 0;
                rafId = null;
            }
        };

        const start = () => {
            if (running) return;
            running = true;
            lastTs = 0;
            rafId = requestAnimationFrame(step);
        };
        const setImmediate = (x, y) => { currentX = x; currentY = y; setVarsFromXY(currentX, currentY); };
        const setTarget = (x, y) => { targetX = x; targetY = y; start(); };
        const toCenter = () => setTarget(shell.clientWidth / 2, shell.clientHeight / 2);
        const cancel = () => {
            if (rafId) cancelAnimationFrame(rafId);
            rafId = null;
            running = false;
            lastTs = 0;
        };
        const getOffsets = (evt, el) => {
            const rect = el.getBoundingClientRect();
            return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
        };

        const onEnter = (e) => {
            shell.classList.add('active', 'entering');
            if (enterTimer) window.clearTimeout(enterTimer);
            enterTimer = window.setTimeout(() => shell.classList.remove('entering'), ENTER_TRANSITION_MS);
            const { x, y } = getOffsets(e, shell);
            setTarget(x, y);
        };
        const onMove = (e) => {
            const { x, y } = getOffsets(e, shell);
            setTarget(x, y);
        };
        const onLeave = () => {
            toCenter();
            const checkSettle = () => {
                const settled = Math.hypot(targetX - currentX, targetY - currentY) < 0.6;
                if (settled) {
                    shell.classList.remove('active');
                    leaveRaf = null;
                } else {
                    leaveRaf = requestAnimationFrame(checkSettle);
                }
            };
            if (leaveRaf) cancelAnimationFrame(leaveRaf);
            leaveRaf = requestAnimationFrame(checkSettle);
        };

        shell.addEventListener('pointerenter', onEnter);
        shell.addEventListener('pointermove', onMove);
        shell.addEventListener('pointerleave', onLeave);

        const initialX = (shell.clientWidth || 0) - 70;
        const initialY = 60;
        setImmediate(initialX, initialY);
        toCenter();
        initialUntil = performance.now() + INITIAL_DURATION;
        start();

        window.addEventListener('unload', cancel, { once: true });
    });
})();
