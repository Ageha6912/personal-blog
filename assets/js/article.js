/* ============================================================
   文章页：标题锚点 + 目录高亮 —— 全站 mount，只在正文页生效
   - 点击标题后的 #：地址栏换成本节链接，滚到该标题，并复制链接
   - 右侧目录（≥1280px 才显示）：滚动时高亮当前所在章节
   单篇正文不走客户端路由，整页加载时挂载一次。
   ============================================================ */
'use strict';

window.App && App.register('*', function () {
    const prose = document.querySelector('.single-page .prose');
    if (!prose) return;
    const cleanups = [];

    /* ---------- 标题锚点 ---------- */
    let copiedTimer = 0;
    function flashCopied(a) {
        clearTimeout(copiedTimer);
        prose.querySelectorAll('.heading-anchor.is-copied').forEach((el) => el.classList.remove('is-copied'));
        a.classList.add('is-copied');
        copiedTimer = setTimeout(() => a.classList.remove('is-copied'), 1500);
    }

    function onAnchorClick(e) {
        const a = e.target.closest('a.heading-anchor');
        if (!a || !prose.contains(a)) return;
        const heading = a.parentElement;
        if (!heading || !heading.id) return;
        e.preventDefault();
        history.replaceState(history.state, '', '#' + encodeURIComponent(heading.id));
        heading.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
        /* 剪贴板只在 https / localhost 可用；不可用时地址栏已是本节链接 */
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(location.href).then(() => flashCopied(a), () => { /* 忽略 */ });
        }
    }
    prose.addEventListener('click', onAnchorClick);
    cleanups.push(() => { prose.removeEventListener('click', onAnchorClick); clearTimeout(copiedTimer); });

    /* ---------- 目录高亮 ---------- */
    const toc = document.querySelector('nav.toc');
    if (toc) {
        const links = new Map();
        toc.querySelectorAll('a[href^="#"]').forEach((a) => {
            links.set(decodeURIComponent(a.getAttribute('href').slice(1)), a);
        });
        const heads = Array.from(prose.querySelectorAll('h2[id], h3[id]')).filter((h) => links.has(h.id));
        const LINE = 96; /* 顶栏 56px + 余量：标题越过这条线就算进入该节 */
        let current = null;

        const setActive = (id) => {
            if (id === current) return;
            current = id;
            links.forEach((a, key) => {
                const on = key === id;
                a.classList.toggle('is-active', on);
                if (on) a.setAttribute('aria-current', 'location');
                else a.removeAttribute('aria-current');
            });
        };

        const update = () => {
            if (!heads.length) return;
            let id = heads[0].id;
            for (const h of heads) {
                if (h.getBoundingClientRect().top - LINE <= 0) id = h.id;
                else break;
            }
            /* 滚到页面底部时最后一节可能到不了线上，直接高亮最后一节 */
            if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) id = heads[heads.length - 1].id;
            setActive(id);
        };

        let raf = 0;
        const onScroll = () => {
            if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); });
        };
        addEventListener('scroll', onScroll, { passive: true });
        addEventListener('resize', onScroll, { passive: true });
        update();
        cleanups.push(() => {
            removeEventListener('scroll', onScroll);
            removeEventListener('resize', onScroll);
            if (raf) cancelAnimationFrame(raf);
        });
    }

    return () => cleanups.forEach((c) => c());
});
