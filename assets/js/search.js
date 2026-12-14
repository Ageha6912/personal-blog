/* ============================================================
   文章列表：搜索 + 标签筛选（两者同时生效，规则见 post-filter.js）
   - 数据源为模板注入的 postsIndex JSON（卡片 data-index 与索引顺序一致）
   - 选中的标签写进地址栏 ?tag=，可以直接分享筛选后的链接
   注册为文章页 mount（路由换页后重新挂载）。
   ============================================================ */
'use strict';

window.App && App.register('posts', function () {
    const searchInput = $('#searchInput');
    const searchClear = $('#searchClear');
    const searchEmpty = $('#searchEmpty');
    const postsGrid = $('#postsGrid');
    if (!searchInput || !searchEmpty || !postsGrid) return;

    let postIndex = null;
    const indexEl = $('#postsIndex');
    if (indexEl) {
        try { postIndex = JSON.parse(indexEl.textContent); }
        catch (e) { postIndex = null; }
    }

    const filter = $('#tagFilter');
    const chips = filter ? Array.from(filter.querySelectorAll('[data-tag]')) : [];
    const known = new Set(chips.map((c) => c.getAttribute('data-tag')));
    let activeTag = '';
    try {
        const t = new URLSearchParams(location.search).get('tag');
        if (t && known.has(t)) activeTag = t;
    } catch (e) { /* 忽略 */ }

    const match = (post, q, tag) => (window.PostFilter ? PostFilter.match(post, q, tag) : true);

    function syncChips() {
        chips.forEach((c) => {
            const on = c.getAttribute('data-tag') === activeTag;
            c.classList.toggle('is-active', on);
            c.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    function syncUrl() {
        try {
            const u = new URL(location.href);
            if (activeTag) u.searchParams.set('tag', activeTag);
            else u.searchParams.delete('tag');
            history.replaceState(history.state, '', u.pathname + u.search + u.hash);
        } catch (e) { /* file:// 等场景改不了地址栏，忽略 */ }
    }

    function apply() {
        const raw = searchInput.value.trim();
        let count = 0;
        postsGrid.querySelectorAll('.post-card').forEach((card) => {
            const i = Number(card.getAttribute('data-index'));
            let hit;
            if (postIndex && postIndex[i]) {
                hit = match(postIndex[i], raw, activeTag);
            } else {
                /* 兜底：用卡片上的文字和标签 */
                const tags = Array.from(card.querySelectorAll('.post-card__tag')).map((t) => t.textContent.trim());
                hit = match({ title: card.textContent, tags: tags }, raw, activeTag);
            }
            card.style.display = hit ? '' : 'none';
            if (hit) count++;
        });

        searchClear.classList.toggle('show', !!raw);
        if (count === 0) {
            searchEmpty.textContent = activeTag && raw
                ? '「' + activeTag + '」标签下没有与「' + raw + '」相关的文章，换个关键词试试 🔍'
                : raw
                    ? '没有找到与「' + raw + '」相关的文章，换个关键词试试 🔍'
                    : '「' + activeTag + '」标签下还没有文章';
            searchEmpty.hidden = false;
        } else {
            searchEmpty.hidden = true;
        }
    }

    const onInput = () => apply();
    const onClear = () => {
        searchInput.value = '';
        apply();
        searchInput.focus();
    };
    const onKeydown = (e) => {
        if (e.key === 'Escape') {
            searchInput.value = '';
            apply();
            searchInput.blur();
        }
    };
    const onDocKeydown = (e) => {
        if (e.key === '/' && !/^(input|textarea|select)$/i.test(document.activeElement.tagName)) {
            e.preventDefault();
            searchInput.focus();
        }
    };
    const onChip = (e) => {
        const chip = e.target.closest('[data-tag]');
        if (!chip || !filter.contains(chip)) return;
        activeTag = chip.getAttribute('data-tag') || '';
        syncChips();
        syncUrl();
        apply();
    };

    searchInput.addEventListener('input', onInput);
    searchClear.addEventListener('click', onClear);
    searchInput.addEventListener('keydown', onKeydown);
    document.addEventListener('keydown', onDocKeydown);
    if (filter) filter.addEventListener('click', onChip);

    syncChips();
    if (activeTag) apply();

    return () => {
        searchInput.removeEventListener('input', onInput);
        searchClear.removeEventListener('click', onClear);
        searchInput.removeEventListener('keydown', onKeydown);
        document.removeEventListener('keydown', onDocKeydown);
        if (filter) filter.removeEventListener('click', onChip);
    };
});
