/* ============================================================
   顶部导航：MioAni 式毛玻璃顶栏
   - 滚动超过 56px 收缩为悬浮胶囊，回到 20px 内恢复全宽（带迟滞）
   - 移动端汉堡菜单（纯 CSS 过渡，无外部依赖）
   ============================================================ */
'use strict';

(function () {
    const nav = document.querySelector('.pill-nav');
    if (!nav) return;

    const COMPACT_AT = 56; /* 滚过此距离收缩为胶囊 */
    const EXPAND_AT = 20;  /* 回到此距离内恢复全宽 */

    let ticking = false;

    function update() {
        ticking = false;
        const y = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
        const compact = nav.classList.contains('is-compact');
        if (!compact && y >= COMPACT_AT) {
            nav.classList.add('is-compact');
            closeMenu();
        } else if (compact && y <= EXPAND_AT) {
            nav.classList.remove('is-compact');
        }
    }

    function onScroll() {
        if (!ticking) {
            ticking = true;
            requestAnimationFrame(update);
        }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    update();

    /* 移动端菜单 */
    const btn = nav.querySelector('.mobile-menu-button');
    const popover = document.querySelector('.mobile-menu-popover');

    function closeMenu() {
        if (!btn || !popover) return;
        btn.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-label', '打开菜单');
        popover.classList.remove('is-open');
        popover.setAttribute('aria-hidden', 'true');
        document.documentElement.classList.remove('mobile-menu-open');
    }

    function openMenu() {
        if (!btn || !popover) return;
        btn.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        btn.setAttribute('aria-label', '关闭菜单');
        popover.classList.add('is-open');
        popover.setAttribute('aria-hidden', 'false');
        document.documentElement.classList.add('mobile-menu-open');
    }

    if (btn && popover) {
        btn.addEventListener('click', function () {
            if (btn.classList.contains('is-open')) {
                closeMenu();
            } else {
                openMenu();
            }
        });
        popover.addEventListener('click', function (e) {
            if (e.target.closest('a')) closeMenu();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') closeMenu();
        });
    }
})();
