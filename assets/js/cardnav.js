/* ============================================================
   卡片导航（CardNav，首页悬浮菜单）：
   点击左上角汉堡展开/收起抽屉卡片菜单，GSAP 驱动高度展开与卡片错峰入场
   ============================================================ */
'use strict';

(function () {
    const navEl = document.getElementById('cardNav');
    if (!navEl) return;
    const hamburger = navEl.querySelector('.hamburger-menu');
    const contentEl = navEl.querySelector('.card-nav-content');
    const cards = Array.from(navEl.querySelectorAll('.nav-card'));
    /* 无 GSAP 或用户偏好减少动态效果时，退化为无动画的直接展开 */
    const simple = !window.gsap || reducedMotion;

    let isExpanded = false;
    let tl = null;

    const isMobile = () => window.matchMedia('(max-width: 640px)').matches;

    /* 移动端实际内容高度：临时取消定位 / 隐藏属性测出真实滚动高度 */
    function calculateHeight() {
        if (!isMobile()) return 260;
        const wasVisible = contentEl.style.visibility;
        const wasPointerEvents = contentEl.style.pointerEvents;
        const wasPosition = contentEl.style.position;
        const wasHeight = contentEl.style.height;
        contentEl.style.visibility = 'visible';
        contentEl.style.pointerEvents = 'auto';
        contentEl.style.position = 'static';
        contentEl.style.height = 'auto';
        contentEl.offsetHeight;
        const h = 60 + contentEl.scrollHeight + 16;
        contentEl.style.visibility = wasVisible;
        contentEl.style.pointerEvents = wasPointerEvents;
        contentEl.style.position = wasPosition;
        contentEl.style.height = wasHeight;
        return h;
    }

    function createTimeline() {
        gsap.set(navEl, { height: 60, overflow: 'hidden' });
        gsap.set(cards, { y: 50, opacity: 0 });
        const t = gsap.timeline({ paused: true });
        t.to(navEl, { height: calculateHeight, duration: 0.4, ease: 'power3.out' });
        t.to(cards, { y: 0, opacity: 1, duration: 0.4, ease: 'power3.out', stagger: 0.08 }, '-=0.1');
        return t;
    }

    function applyState(open) {
        isExpanded = open;
        hamburger.classList.toggle('open', open);
        navEl.classList.toggle('open', open);
        contentEl.setAttribute('aria-hidden', String(!open));
        hamburger.setAttribute('aria-expanded', String(open));
        hamburger.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
        document.documentElement.classList.toggle('card-nav-locked', open && isMobile());
    }

    function toggleMenu() {
        if (!isExpanded) {
            applyState(true);
            if (simple) {
                navEl.style.height = calculateHeight() + 'px';
            } else {
                tl.play(0);
            }
        } else {
            if (simple) {
                navEl.style.height = '60px';
                applyState(false);
            } else {
                tl.eventCallback('onReverseComplete', () => {
                    tl.eventCallback('onReverseComplete', null);
                    applyState(false);
                });
                tl.reverse();
            }
        }
    }

    if (!simple) tl = createTimeline();

    hamburger.addEventListener('click', toggleMenu);
    hamburger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleMenu();
        }
    });

    /* 点菜单内的链接后收起 */
    contentEl.addEventListener('click', (e) => {
        if (isExpanded && e.target.closest('a')) toggleMenu();
    });

    /* 按 Esc 或点菜单外区域收起 */
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isExpanded) toggleMenu();
    });
    document.addEventListener('pointerdown', (e) => {
        if (isExpanded && !navEl.contains(e.target)) toggleMenu();
    });

    /* 窗口尺寸变化时按当前状态重建高度 */
    window.addEventListener('resize', () => {
        if (simple) {
            if (isExpanded) navEl.style.height = calculateHeight() + 'px';
            return;
        }
        if (!tl) return;
        if (isExpanded) {
            gsap.set(navEl, { height: calculateHeight() });
            tl.kill();
            tl = createTimeline();
            tl.progress(1);
        } else {
            tl.kill();
            tl = createTimeline();
        }
    });
})();