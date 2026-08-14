/* ============================================================
   阅读量统计（localStorage 本地记录）+
   文章搜索（标题/摘要/标签/日期/正文，数据源为模板注入的 postsIndex JSON）
   阅读量刷新注册为全站 mount（路由换页后对新卡片重算）；
   搜索注册为文章页 mount。
   ============================================================ */
'use strict';

/* ---------- 阅读量 ---------- */
const viewCountKey = (key) => 'view-count-' + key;
const readCount = (key) => parseInt(localStorage.getItem(viewCountKey(key)) || 0, 10);

/* 列表页/首页：刷新卡片上的阅读量徽标（每次换页后对新卡片重算） */
window.App && App.register('*', function () {
    $$('.post-views[data-views]').forEach(el => {
        const key = el.getAttribute('data-views');
        el.textContent = '👁 ' + readCount(key) + ' 次阅读';
    });
});

/* 文章详情页：打开一次 +1，并同步徽标。
   单篇正文不走客户端路由，此逻辑只在整页加载时执行一次即可。 */
(function () {
    const viewBadge = $('#postViews');
    if (!viewBadge) return;
    const key = viewBadge.getAttribute('data-views');
    if (!key) return;
    const views = readCount(key) + 1;
    localStorage.setItem(viewCountKey(key), views);
    viewBadge.textContent = '👁 ' + views + ' 次阅读';
})();

/* ---------- 搜索 ---------- */
window.App && App.register('posts', function () {
    const searchInput = $('#searchInput');
    const searchClear = $('#searchClear');
    const searchEmpty = $('#searchEmpty');
    if (!searchInput || !searchEmpty) return;

    /* 由 Hugo 模板生成的文章索引（含正文纯文本） */
    let postIndex = null;
    const indexEl = $('#postsIndex');
    if (indexEl) {
        try { postIndex = JSON.parse(indexEl.textContent); }
        catch (e) { postIndex = null; }
    }

    const postsGrid = $('#postsGrid');

    function applySearch() {
        const q = searchInput.value.trim().toLowerCase();
        let count = 0;

        if (postIndex) {
            /* 按索引过滤：卡片顺序与索引一致（data-index 关联） */
            postIndex.forEach((post, i) => {
                const card = postsGrid ? postsGrid.querySelector('.post-card[data-index="' + i + '"]') : null;
                if (!card) return;
                const hay = (post.title + ' ' + post.summary + ' ' +
                    (post.tags || []).join(' ') + ' ' + post.date + ' ' + post.body).toLowerCase();
                const hit = !q || hay.indexOf(q) !== -1;
                card.style.display = hit ? '' : 'none';
                if (hit) count++;
            });
        } else {
            /* 兜底：只搜卡片上的文本 */
            postsGrid.querySelectorAll('.post-card').forEach(card => {
                const hit = !q || card.textContent.toLowerCase().indexOf(q) !== -1;
                card.style.display = hit ? '' : 'none';
                if (hit) count++;
            });
        }

        searchClear.classList.toggle('show', !!q);
        if (count === 0 && q) {
            searchEmpty.textContent = '没有找到与「' + searchInput.value.trim() + '」相关的文章，换个关键词试试 🔍';
            searchEmpty.hidden = false;
        } else {
            searchEmpty.hidden = true;
        }
    }

    const onInput = () => applySearch();
    const onClear = () => {
        searchInput.value = '';
        applySearch();
        searchInput.focus();
    };
    const onKeydown = (e) => {
        if (e.key === 'Escape') {
            searchInput.value = '';
            applySearch();
            searchInput.blur();
        }
    };
    const onDocKeydown = (e) => {
        if (e.key === '/' && !/^(input|textarea|select)$/i.test(document.activeElement.tagName)) {
            e.preventDefault();
            searchInput.focus();
        }
    };

    searchInput.addEventListener('input', onInput);
    searchClear.addEventListener('click', onClear);
    searchInput.addEventListener('keydown', onKeydown);
    document.addEventListener('keydown', onDocKeydown);

    return () => {
        searchInput.removeEventListener('input', onInput);
        searchClear.removeEventListener('click', onClear);
        searchInput.removeEventListener('keydown', onKeydown);
        document.removeEventListener('keydown', onDocKeydown);
    };
});
