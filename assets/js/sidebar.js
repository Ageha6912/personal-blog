/* ============================================================
   左侧导航侧边栏（LineSidebar）—— 首页 mount：
   悬浮高亮 + 点击跳转 + 滚动联动（仅 >=1280px 宽屏显示）
   ============================================================ */
'use strict';

window.App && App.register('home', function () {
    const sidebarList = $('#lineSidebarList');
    if (!sidebarList) return;

    const items = ['首页', '文章', '关于', '联系'];
    const sectionMap = ['home', 'posts', 'about', 'contact'];

    /* 服务端已按此顺序渲染好列表项，这里只需建立引用 */
    const itemEls = Array.from(sidebarList.querySelectorAll('.line-sidebar__item'));

    const falloffCurves = {
        linear: p => p,
        smooth: p => p * p * (3 - 2 * p),
        sharp: p => p * p * p
    };
    const ease = falloffCurves.smooth;
    const proximityRadius = reducedMotion ? 0 : 90;
    const smoothing = 100;

    const targets = itemEls.map(() => 0);
    const current = itemEls.map(() => 0);
    let rafId = null;
    let last = 0;
    let activeIdx = 0;

    function syncActive() {
        itemEls.forEach((el, i) => {
            if (activeIdx === i) el.setAttribute('aria-current', 'true');
            else el.removeAttribute('aria-current');
        });
    }

    itemEls.forEach((li, i) => {
        li.addEventListener('click', () => {
            activeIdx = i;
            syncActive();
            startLoop();
            const sec = document.getElementById(sectionMap[i]);
            if (sec) {
                const y = sec.getBoundingClientRect().top + window.scrollY - 96;
                window.scrollTo({ top: Math.max(y, 0), behavior: 'smooth' });
            }
        });
    });
    syncActive();

    /* 单个 rAF 循环：帧率无关的指数平滑把每项的 --effect 推向目标值 */
    function runFrame(now) {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        const tau = Math.max(smoothing, 1) / 1000;
        const k = 1 - Math.exp(-dt / tau);

        let moving = false;
        itemEls.forEach((el, i) => {
            const target = Math.max(targets[i] || 0, activeIdx === i ? 1 : 0);
            const cur = current[i] || 0;
            const next = cur + (target - cur) * k;
            const settled = Math.abs(target - next) < 0.0015;
            const value = settled ? target : next;
            current[i] = value;
            el.style.setProperty('--effect', value.toFixed(4));
            if (!settled) moving = true;
        });
        rafId = moving ? requestAnimationFrame(runFrame) : null;
    }

    function startLoop() {
        if (rafId != null) cancelAnimationFrame(rafId);
        last = performance.now();
        rafId = requestAnimationFrame(runFrame);
    }

    /* 指针悬浮：越靠近某一项，该项越亮、越右移 */
    const onMove = (e) => {
        const listRect = sidebarList.getBoundingClientRect();
        const pointerY = e.clientY - listRect.top;
        itemEls.forEach((el, i) => {
            const rect = el.getBoundingClientRect();
            const center = rect.top - listRect.top + rect.height / 2;
            const distance = Math.abs(pointerY - center);
            targets[i] = ease(Math.max(0, 1 - distance / proximityRadius));
        });
        startLoop();
    };
    const onLeave = () => {
        targets.forEach((_, i) => { targets[i] = 0; });
        startLoop();
    };

    sidebarList.addEventListener('pointermove', onMove);
    sidebarList.addEventListener('pointerleave', onLeave);

    /* 滚动联动：当前所在区块对应的项保持高亮 */
    const onScroll = () => {
        let currentSection = 'home';
        sectionMap.forEach((id, i) => {
            const el = document.getElementById(id);
            if (el && scrollY >= el.offsetTop - 120) currentSection = sectionMap[i];
        });
        const idx = sectionMap.indexOf(currentSection);
        if (idx !== activeIdx) {
            activeIdx = idx;
            syncActive();
            startLoop();
        }
    };
    addEventListener('scroll', onScroll, { passive: true });

    return () => {
        if (rafId != null) cancelAnimationFrame(rafId);
        sidebarList.removeEventListener('pointermove', onMove);
        sidebarList.removeEventListener('pointerleave', onLeave);
        removeEventListener('scroll', onScroll);
    };
});
