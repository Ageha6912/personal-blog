/* ============================================================
   文章列表页滚动堆积效果（ScrollStack）—— 文章页 mount：
   首屏外的卡片从底部堆叠，向上滚动时逐张释放到原位，
   向下滚动重新叠回；已释放的卡片带轻微纵向错位与亮度衰减。
   依赖 Lenis 平滑滚动（由 scroll-smooth.js 统一初始化）。
   ============================================================ */
'use strict';

window.App && App.register('posts', function () {
    const wrapper = $('#postsGrid');
    if (!wrapper || reducedMotion) return;

    /* 筛选：只处理当前有尺寸的卡片（避免隐藏的搜索空态干扰） */
    let cards = Array.from(wrapper.querySelectorAll('.scroll-stack-card'))
        .filter((card) => {
            const r = card.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
        });
    if (cards.length < 2) return;

    /* 取当前浏览器视口高度 */
    function getVH() { return Math.max(window.innerHeight || document.documentElement.clientHeight, 1); }

    /* 计算每张卡片在全文中对应的“关卡”：按卡片文档位置（叠加 1.5 屏高的推进） */
    let levels = [];
    function measureLevels() {
        levels = cards.map((card, i) => {
            const top = card.getBoundingClientRect().top + window.scrollY;
            const vh = getVH();
            const h = card.getBoundingClientRect().height;
            let threshold;
            if (top + h <= vh) {
                /* 整卡都在首屏内：初始即归位 */
                threshold = -1;
            } else if (top < vh) {
                /* 跨越首屏底边的卡片：初始停在“露出半张”的位置，顶部时正好看到 2.5 张 */
                const ty0 = Math.max(0, vh - h / 2 - top);
                threshold = 0.375 * ty0;
            } else {
                /* 首屏下方：进入视口下半部开始释放，到视口中部完全归位 */
                threshold = top - vh * 0.6;
            }
            return { top, threshold };
        });
    }

    /* 进入各自阈值后，按各自节奏拉平到 y=0（卡片原生位置），超时之后淡出至原样 */
    const progress = {};
    let initialized = false;
    const resetCard = (card, i) => {
        card.style.willChange = 'auto';
        card.style.opacity = '';
        card.style.transform = '';
        card.style.filter = '';
        progress[i] = { current: 0, target: 0, active: false };
    };

    /* 更新所有卡片到当前滚动位置的状态 */
    function update() {
        const vh = getVH();
        const limit = Math.max(1, vh * 0.6);
        const firstRun = !initialized;

        cards.forEach((card, i) => {
            const lv = levels[i];
            const start = lv.threshold - vh * 0.45;
            const end = lv.threshold;
            const current = window.scrollY;
            const p = Math.min(Math.max((current - start) / Math.max(1, end - start), 0), 1);
            progress[i] = progress[i] || { current: 0, target: 0, active: false };
            const pr = progress[i];

            if (p >= 1) {
                /* 已完全释放：归位 */
                if (pr.active) { resetCard(card, i); }
            } else {
                if (!pr.active) {
                    pr.active = true;
                    card.style.willChange = 'transform';
                    /* 初始：堆在底部，负 z 越深越远（淡出） */
                    card.style.opacity = '0';
                    card.style.transform = 'translateY(' + (vh * 1.2) + 'px) scale(0.9)';
                    card.style.filter = 'brightness(0.7)';
                    pr.current = firstRun ? p : 0;
                }
                pr.target = p;
                /* 指数平滑，越接近终点越快 */
                if (firstRun) {
                    pr.current = p;
                } else {
                    const k = 1 - Math.exp(-0.35);
                    pr.current += (pr.target - pr.current) * k;
                }
                const v = Math.max(0, Math.min(1, pr.current));

                /* 位移：堆叠时悬停空中约 1.2 屏，逐渐下落到 0 */
                const ty = (1 - v) * vh * 1.2;
                const scale = 0.9 + 0.1 * v;
                card.style.transform = 'translateY(' + ty.toFixed(1) + 'px) scale(' + scale.toFixed(3) + ')';
                card.style.opacity = String(0.25 + 0.75 * v);
                card.style.filter = 'brightness(' + (0.7 + 0.3 * v).toFixed(3) + ')';
            }
        });
    }

    /* 滚动由 Lenis 驱动时也同步 */
    measureLevels();
    update();
    initialized = true;
    const onScroll = () => update();
    const onResize = () => { measureLevels(); update(); };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onResize, { passive: true });
    const lenis = window.__lenis;
    if (lenis) lenis.on('scroll', onScroll);

    /* 搜索过滤后移除隐藏卡片参与计算（显示时再恢复） */
    const searchHook = () => update();
    if (window.__searchHooks) window.__searchHooks.push(searchHook);

    return () => {
        removeEventListener('scroll', onScroll);
        removeEventListener('resize', onResize);
        const l2 = window.__lenis;
        if (l2 && l2.off) l2.off('scroll', onScroll);
        if (window.__searchHooks) {
            const i = window.__searchHooks.indexOf(searchHook);
            if (i >= 0) window.__searchHooks.splice(i, 1);
        }
    };
});
