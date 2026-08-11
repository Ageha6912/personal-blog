/* ============================================================
   文章列表页滚动堆积效果（ScrollStack）：
   首屏外的卡片从底部堆叠，向上滚动时逐张释放到原位，
   向下滚动重新叠回；已释放的卡片带轻微纵向错位与亮度衰减。
   依赖 Lenis 平滑滚动（由 scroll-smooth.js 统一初始化）。
   ============================================================ */
'use strict';

(function () {
    const wrapper = $('#postsGrid');
    const endEl = $('#scrollStackEnd');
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
            const afterBottom = endEl
                ? (endEl.getBoundingClientRect().top + window.scrollY)
                : (top + card.getBoundingClientRect().height);
            /* 每张卡片的“激活阈值”按其文档高度 + 1.5 屏推进 */
            const threshold = afterBottom + getVH() * 1.5;
            return { top, threshold };
        });
    }

    /* 进入各自阈值后，按各自节奏拉平到 y=0（卡片原生位置），超时之后淡出至原样 */
    const progress = {};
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
                    pr.current = 0;
                }
                pr.target = p;
                /* 指数平滑，越接近终点越快 */
                const k = 1 - Math.exp(-0.35);
                pr.current += (pr.target - pr.current) * k;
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
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', () => { measureLevels(); update(); }, { passive: true });
    const lenis = window.__lenis;
    if (lenis) lenis.on('scroll', update);

    /* 搜索过滤后移除隐藏卡片参与计算（显示时再恢复） */
    if (window.__searchHooks) window.__searchHooks.push(update);
})();