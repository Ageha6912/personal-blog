/* ============================================================
   页面生命周期与客户端路由（PageLifecycle + Router）：
   - 页面级特效脚本注册为按页 mount 函数，可被路由重复调用
   - 拦截指向 4 个顶层页（首页/文章/关于/致谢）的站内链接，
     用 fetch 拉取目标页、替换 <main>、pushState，实现免整页刷新切换
   - 切换过程用骨架屏占位（无转圈），内容就绪后按方向滑入
   注意：本文件必须位于 bundle 首位，供其他脚本注册用。
   ============================================================ */
'use strict';

/* ---- 生命周期注册表 ---- */
window.App = {
    registry: {},
    _cleanups: [],
    register(type, fn) {
        (this.registry[type] = this.registry[type] || []).push(fn);
    },
    mount(type) {
        this.teardown();
        const fns = (this.registry['*'] || []).concat(this.registry[type] || []);
        fns.forEach((fn) => {
            let c;
            try { c = fn(); } catch (e) { c = null; }
            if (typeof c === 'function') this._cleanups.push(c);
        });
    },
    teardown() {
        this._cleanups.forEach((c) => { try { c(); } catch (e) { /* 忽略 */ } });
        this._cleanups = [];
        if (window.__lenis) { try { window.__lenis.destroy(); } catch (e) { /* 忽略 */ } window.__lenis = null; }
    }
};

/* ---- 路由 ---- */
(function () {
    if (window.__routerActive) return;
    window.__routerActive = true;

    const AXIS = { home: 0, posts: 1, about: 2, thanks: 3 };
    const BODY_CLASS = { home: 'is-home', posts: 'is-list', about: 'is-about', thanks: 'is-thanks' };

    const skeleton = document.getElementById('skeleton');
    const skeletonBody = document.getElementById('skeletonBody');
    const mainEl = document.getElementById('main');

    let currentKey = null;
    let currentIdx = (history.state && typeof history.state.idx === 'number') ? history.state.idx : 0;

    /* ---- 把链接地址规整成页面 key；非顶层页返回 null ---- */
    function resolveKey(href) {
        let u = href;
        if (/^https?:\/\//i.test(u)) { try { u = new URL(u).pathname; } catch (e) { u = href; } }
        u = u.split('#')[0].split('?')[0].replace(/\\/g, '/');
        u = u.replace(/\/?index\.html$/, '') || '/';
        const parts = [];
        for (const seg of u.split('/')) {
            if (!seg || seg === '.') continue;
            if (seg === '..') { parts.pop(); continue; }
            parts.push(seg);
        }
        const path = '/' + parts.join('/');
        if (path === '/') return 'home';
        if (path === '/posts') return 'posts';
        if (path === '/about') return 'about';
        if (path === '/acknowledgements') return 'thanks';
        return null;
    }

    /* 当前页面 key：优先用 URL 路径解析（对单篇正文等深链页返回 null），
       避免用 body 类推断导致深链页误判为 home。 */
    function getCurrentKey() {
        return resolveKey(location.pathname + location.search);
    }
    currentKey = getCurrentKey();

    /* ---- 骨架屏占位（按目标页类型） ---- */
    const SKELETON = {
        /* 首页：英雄区 + 最近文章（两列卡片）+ 技能栈（标签）+ 关于预览 */
        home: `
            <div class="skeleton__hero">
                <div class="sk skeleton__hero-title"></div>
                <div class="sk skeleton__hero-title skeleton__hero-title--short"></div>
                <div class="skeleton__hero-cta">
                    <div class="sk skeleton__btn"></div>
                    <div class="sk skeleton__btn"></div>
                </div>
            </div>
            <div class="skeleton__section">
                <div class="sk skeleton__section-title"></div>
                <div class="skeleton__row">
                    <div class="sk skeleton__hcard"></div>
                    <div class="sk skeleton__hcard"></div>
                    <div class="sk skeleton__hcard"></div>
                    <div class="sk skeleton__hcard"></div>
                </div>
            </div>
            <div class="skeleton__section">
                <div class="sk skeleton__section-title"></div>
                <div class="skeleton__tags">
                    <div class="sk skeleton__tag"></div>
                    <div class="sk skeleton__tag"></div>
                    <div class="sk skeleton__tag"></div>
                    <div class="sk skeleton__tag"></div>
                    <div class="sk skeleton__tag"></div>
                    <div class="sk skeleton__tag"></div>
                </div>
            </div>
            <div class="skeleton__section">
                <div class="sk skeleton__section-title"></div>
                <div class="skeleton__line"></div>
                <div class="skeleton__line skeleton__line--short"></div>
                <div class="skeleton__btns">
                    <div class="sk skeleton__btn skeleton__btn--sm"></div>
                    <div class="sk skeleton__btn skeleton__btn--sm"></div>
                </div>
            </div>`,
        /* 文章列表：页头 + 搜索栏 + 堆叠卡片 */
        posts: `
            <div class="skeleton__head"><div class="sk skeleton__title"></div></div>
            <div class="skeleton__line skeleton__line--short"></div>
            <div class="sk skeleton__search"></div>
            <div class="skeleton__stack">
                <div class="sk skeleton__card"></div>
                <div class="sk skeleton__card"></div>
                <div class="sk skeleton__card"></div>
            </div>`,
        /* 关于：头像 + 标题副标题 + 正文行 + 联系按钮 */
        about: `
            <div class="skeleton__head">
                <div class="sk"></div>
                <div class="skeleton__lines"><div class="sk skeleton__title"></div><div class="sk skeleton__sub"></div></div>
            </div>
            <div class="skeleton__line"></div>
            <div class="skeleton__line"></div>
            <div class="skeleton__line skeleton__line--short"></div>
            <div class="skeleton__line skeleton__line--sm"></div>
            <div class="skeleton__btns">
                <div class="sk skeleton__btn skeleton__btn--sm"></div>
                <div class="sk skeleton__btn skeleton__btn--sm"></div>
            </div>`,
        /* 致谢：标题 + 两条好友链接卡 */
        thanks: `
            <div class="skeleton__head"><div class="sk skeleton__title"></div></div>
            <div class="skeleton__line skeleton__line--short"></div>
            <div class="skeleton__stack">
                <div class="sk skeleton__linkcard"></div>
                <div class="sk skeleton__linkcard"></div>
            </div>`
    };

    /* 骨架最少停留时长：避免快速加载时骨架一闪而过、看不到模块占位 */
    const MIN_SKELETON_MS = 350;
    let skeletonShownAt = 0;
    let skeletonHideTimer = null;

    function showSkeleton(key) {
        if (!skeleton) return;
        skeletonBody.innerHTML = SKELETON[key] || SKELETON.home;
        skeleton.classList.add('show');
        skeletonShownAt = performance.now();
    }
    function hideSkeleton() {
        if (!skeleton) return;
        clearTimeout(skeletonHideTimer);
        const wait = Math.max(0, MIN_SKELETON_MS - (performance.now() - skeletonShownAt));
        skeletonHideTimer = setTimeout(() => skeleton.classList.remove('show'), wait);
    }

    /* ---- 新内容按方向滑入 ----
       先把主区设为偏移起始态，强制回流提交该状态，再移除类，
       让 #main 上的 transition 驱动它从偏移处滑回原位（即进入动画）。 */
    function animateIn(fromSide) {
        if (!mainEl) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const cls = fromSide === 'left' ? 'sk-enter-left' : 'sk-enter-right';
        mainEl.classList.add(cls);
        void mainEl.offsetWidth; /* 强制回流，确保偏移起始态先被渲染 */
        mainEl.classList.remove(cls);
    }

    function applyBodyClass(key) {
        document.body.classList.remove('is-home', 'is-list', 'is-about', 'is-thanks');
        document.body.classList.add(BODY_CLASS[key]);
    }

    function applyNavActive(key) {
        document.querySelectorAll('[data-nav]').forEach((a) => {
            const active = a.getAttribute('data-nav') === key;
            a.classList.toggle('is-active', active);
            if (active) a.setAttribute('aria-current', 'page');
            else a.removeAttribute('aria-current');
        });
    }

    /* 顶栏/页脚/卡片导航的相对 href 是随页面深度烘焙的（relativeURLs=true）。
       SPA 切换时它们留在 DOM 里不会重渲染，若不刷新就会用旧深度解析错位。
       这里按当前页面重写为正确的相对路径。 */
    function refreshNavHrefs(key) {
        const depth = key === 'home' ? 0 : 1;
        const up = '../'.repeat(depth);
        const map = { home: 'index.html', posts: 'posts/index.html', about: 'about/index.html', thanks: 'acknowledgements/index.html' };
        document.querySelectorAll('[data-nav]').forEach((a) => {
            const k = a.getAttribute('data-nav');
            if (k && map[k] != null) a.setAttribute('href', up + map[k]);
        });
    }

    function closeMobileMenu() {
        const btn = document.querySelector('.mobile-menu-button');
        const popover = document.querySelector('.mobile-menu-popover');
        if (btn) btn.classList.remove('is-open');
        if (popover) popover.classList.remove('is-open');
        document.documentElement.classList.remove('mobile-menu-open');
        const cardNav = document.getElementById('cardNav');
        if (cardNav && cardNav.classList.contains('open')) {
            document.documentElement.classList.remove('card-nav-locked');
        }
    }

    /* ---- 拉取并替换目标页 ---- */
    async function loadPage(href, key, fromSide) {
        showSkeleton(key);
        let html;
        try {
            const res = await fetch(href, { headers: { 'X-Requested-With': 'fetch' } });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            html = await res.text();
        } catch (e) {
            /* fetch 失败（含 file:// 直开）：退化为整页跳转 */
            location.href = href;
            return;
        }
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const newMain = doc.getElementById('main');
        if (!newMain) { location.href = href; return; }
        const t = doc.querySelector('title');
        if (t) document.title = t.textContent;

        App.teardown();
        mainEl.innerHTML = newMain.innerHTML;
        applyBodyClass(key);
        applyNavActive(key);
        refreshNavHrefs(key);
        closeMobileMenu();
        window.scrollTo(0, 0);
        App.mount(key);
        animateIn(fromSide);
        setTimeout(hideSkeleton, 60);
    }

    function navigate(href, key) {
        const prev = currentKey;
        const fromSide = AXIS[key] >= AXIS[prev] ? 'right' : 'left';
        currentKey = key;
        const idx = ++currentIdx;
        /* 在 pushState 改变基准 URL 之前，先把相对 href 解析成绝对地址用于 fetch，
           否则 pushState 后相对路径会以新基准二次解析（如 posts/index.html → posts/posts/index.html）。 */
        const abs = new URL(href, location.href).href;
        history.pushState({ idx, page: key }, '', href);
        loadPage(abs, key, fromSide);
    }

    /* ---- 拦截站内链接（指向 4 个顶层页的，无论出现在哪） ---- */
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a');
        if (!a) return;
        if (a.target === '_blank' || a.hasAttribute('download')) return;
        const href = a.getAttribute('href');
        if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || /^https?:/i.test(href)) return;
        const key = resolveKey(href);
        if (!key) return;
        e.preventDefault();
        if (key === currentKey) { window.scrollTo(0, 0); closeMobileMenu(); return; }
        navigate(href, key);
    });

    /* ---- 浏览器前进/后退 ---- */
    window.addEventListener('popstate', (e) => {
        const state = e.state || {};
        const key = state.page || resolveKey(location.pathname + location.search);
        if (!key) return;
        const back = (typeof state.idx === 'number' && state.idx < currentIdx) ||
                     (typeof state.idx !== 'number' && currentIdx > 0);
        const fromSide = back ? 'left' : 'right';
        if (typeof state.idx === 'number') currentIdx = state.idx;
        currentKey = key;
        loadPage(location.pathname + location.search, key, fromSide);
    });

    /* ---- 首屏：以骨架屏占位（替代旧转圈），就绪后淡出 ---- */
    showSkeleton(currentKey);
    window.addEventListener('load', () => hideSkeleton());
    setTimeout(hideSkeleton, 2500); /* 兜底：CDN 卡死也不永久遮住 */

    /* 首屏 mount 需放在宏任务里执行：本文件位于 bundle 首位，若在此处同步
       调用 App.mount，此时其他脚本（common/typed/warp-text 等）尚未注册，
       registry 为空导致页面级特效不生效。延迟到当前脚本执行完再挂载。 */
    setTimeout(() => App.mount(getCurrentKey()), 0);
})();
