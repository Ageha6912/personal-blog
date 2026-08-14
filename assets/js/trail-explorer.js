/* ============================================================
   关于页时光轴（Trail Explorer）—— 关于页 mount：
   基于列表滚动的渐进线系统 —— 中心竖线随滚动生长，
   交互元素（指针跟随、渐变卡片）由 CSS 变量驱动。
   服务端已渲染节点，这里只做入场与生长动画。
   ============================================================ */
'use strict';

window.App && App.register('about', function () {
    const trail = $('#trailWrap');
    if (!trail || reducedMotion) return;
    const nodes = Array.from(trail.querySelectorAll('[data-timeline-node]'));

    const centerX = () => trail.offsetWidth * 0.5;
    const trailTop = () => trail.getBoundingClientRect().top + window.scrollY;
    const trailHeight = () => trail.offsetHeight;

    /* 生长进度 0..1：trail 底部滚入视口一半时开始，完全滚入结束 */
    function growthProgress() {
        const vh = window.innerHeight || document.documentElement.clientHeight;
        const start = trailTop() - vh * 0.5;
        const end = start + trailHeight();
        return Math.min(Math.max((window.scrollY - start) / Math.max(1, end - start), 0), 1);
    }

    function applyGrowth() {
        const p = growthProgress();
        trail.style.setProperty('--trail-grow', p.toFixed(4));
        /* 竖线高度 */
        trail.style.setProperty('--trail-line', (p * 100) + '%');
    }

    /* 边缘羽化遮罩位置随 line 高度移动 */
    function applyEdges() {
        const p = growthProgress();
        const edges = trail.querySelectorAll('.trail-edge');
        edges.forEach((el) => {
            el.style.opacity = p > 0 && p < 1 ? String(Math.min(1, p * 3)) : '0';
        });
    }

    function applyNodes() {
        const containerRect = trail.getBoundingClientRect();
        nodes.forEach((node, i) => {
            const r = node.getBoundingClientRect();
            const cy = r.top + r.height / 2 - containerRect.top;
            const dist = Math.abs(cy - centerX());
            const range = 220;
            const f = Math.max(0, 1 - dist / range);
            const grow = Math.min(1, f * 1.6);
            node.style.setProperty('--node-progress', grow.toFixed(4));
            node.style.setProperty('--node-rotate', ((0.5 - f) * 14).toFixed(2) + 'deg');
        });
    }

    function render() {
        applyGrowth();
        applyEdges();
        applyNodes();
    }

    render();
    const onScroll = () => render();
    const onResize = () => render();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onResize, { passive: true });
    const lenis = window.__lenis;
    if (lenis) lenis.on('scroll', onScroll);

    return () => {
        removeEventListener('scroll', onScroll);
        removeEventListener('resize', onResize);
        const l2 = window.__lenis;
        if (l2 && l2.off) l2.off('scroll', onScroll);
    };
});
