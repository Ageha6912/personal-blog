/* ============================================================
   BorderGlow（React Bits 组件原生移植的轻量版）—— 全站 mount：
   指针靠近 .post-card 时，卡片边缘渐变描边 + 光锥随指针位置亮起。
   由 JS 写入 --edge-proximity / --cursor-x / --cursor-y 变量，
   CSS 负责两层的样式与透明度过渡。
   路由换页后新卡片需重新注入 edge 层并挂载监听，故注册为 mount。
   ============================================================ */
'use strict';

window.App && App.register('*', function () {
    if (reducedMotion) return;
    const cards = Array.from(document.querySelectorAll('.post-card'));
    if (!cards.length) return;

    const EDGE_RANGE = 100;

    /* 渐变描边层由 JS 注入，避免改模板 */
    cards.forEach((card) => {
        const edge = document.createElement('span');
        edge.className = 'border-glow__edge';
        edge.setAttribute('aria-hidden', 'true');
        card.appendChild(edge);
    });

    function apply(e) {
        const x = e.clientX;
        const y = e.clientY;
        for (const card of cards) {
            const r = card.getBoundingClientRect();
            if (r.width < 1) continue;
            const dx = Math.max(r.left - x, 0, x - r.right);
            const dy = Math.max(r.top - y, 0, y - r.bottom);
            const dist = Math.hypot(dx, dy);
            const p = Math.max(0, 1 - dist / EDGE_RANGE);
            const eased = p * p * (3 - 2 * p);
            card.style.setProperty('--edge-proximity', eased.toFixed(3));
            if (p > 0) {
                card.style.setProperty('--cursor-x', ((x - r.left) / r.width * 100).toFixed(2) + '%');
                card.style.setProperty('--cursor-y', ((y - r.top) / r.height * 100).toFixed(2) + '%');
            }
        }
    }

    const onLeave = () => {
        cards.forEach((card) => card.style.setProperty('--edge-proximity', '0'));
    };

    window.addEventListener('pointermove', apply, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    return () => {
        window.removeEventListener('pointermove', apply);
        document.removeEventListener('pointerleave', onLeave);
    };
});
