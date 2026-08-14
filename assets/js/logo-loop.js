/* ============================================================
   技术栈 Logo 循环（LogoLoop）—— 首页 mount：
   多条列表副本无缝滚动，速度指数平滑趋近目标值、
   悬停暂停、缩放悬停、两端淡出（条目已由 Hugo 服务端渲染）
   ============================================================ */
'use strict';

window.App && App.register('home', function () {
    const loop = $('#logoLoop');
    const track = $('#logoLoopTrack');
    if (!loop || !track) return;

    const SMOOTH_TAU = 0.25;
    const MIN_COPIES = 2;
    const COPY_HEADROOM = 2;
    const SPEED = 120;
    const HOVER_SPEED = 0;

    let seqWidth = 0;
    let offset = 0;
    let velocity = 0;
    let hovered = false;
    let rafId = null;
    let lastTs = null;
    let resizeObserver = null;

    function cloneLists(copies) {
        const lists = track.querySelectorAll('.logoloop__list');
        const src = lists[0];
        if (!src) return;
        for (let c = 1; c < copies; c++) {
            const ul = src.cloneNode(true);
            if (c > 0) ul.setAttribute('aria-hidden', 'true');
            track.appendChild(ul);
        }
    }

    /* 先测单份列表宽度，再按容器宽度决定副本数 */
    function build() {
        const lists = track.querySelectorAll('.logoloop__list');
        for (let i = lists.length - 1; i > 0; i--) lists[i].remove();
        seqWidth = Math.ceil(track.firstElementChild.getBoundingClientRect().width);
        const containerWidth = loop.clientWidth;
        const copies = Math.max(MIN_COPIES, Math.ceil(containerWidth / seqWidth) + COPY_HEADROOM);
        cloneLists(copies);
        offset = ((offset % seqWidth) + seqWidth) % seqWidth;
        if (!reducedMotion) applyTransform();
    }

    function applyTransform() {
        track.style.transform = 'translate3d(' + (-offset) + 'px, 0, 0)';
    }

    function tick(ts) {
        if (lastTs === null) lastTs = ts;
        const dt = Math.min(Math.max(0, (ts - lastTs) / 1000), 0.1);
        lastTs = ts;
        const target = hovered ? HOVER_SPEED : SPEED;
        const k = 1 - Math.exp(-dt / SMOOTH_TAU);
        velocity += (target - velocity) * k;
        if (seqWidth > 0) {
            offset = ((offset + velocity * dt) % seqWidth + seqWidth) % seqWidth;
            applyTransform();
        }
        rafId = requestAnimationFrame(tick);
    }

    /* 容器尺寸变化时重建副本数 */
    if (window.ResizeObserver) {
        resizeObserver = new ResizeObserver(() => { build(); });
        resizeObserver.observe(loop);
    } else {
        addEventListener('resize', build, { passive: true });
    }

    const onEnter = () => { hovered = true; };
    const onLeave = () => { hovered = false; };
    track.addEventListener('pointerenter', onEnter);
    track.addEventListener('pointerleave', onLeave);

    build();
    if (!reducedMotion) rafId = requestAnimationFrame(tick);

    return () => {
        if (rafId) cancelAnimationFrame(rafId);
        if (resizeObserver) resizeObserver.disconnect();
        removeEventListener('resize', build);
        track.removeEventListener('pointerenter', onEnter);
        track.removeEventListener('pointerleave', onLeave);
    };
});
