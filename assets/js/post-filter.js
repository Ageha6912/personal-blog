/* ============================================================
   文章筛选规则（纯函数，不碰 DOM）：标签 + 关键词同时生效。
   search.js 调用；test/list.test.mjs 直接加载本文件测试。
   ============================================================ */
'use strict';

window.PostFilter = {
    /* post：postsIndex 里的一项；q：关键词；tag：选中的标签（空 = 全部） */
    match(post, q, tag) {
        const tags = (post && post.tags) || [];
        if (tag && tags.indexOf(tag) === -1) return false;
        const query = String(q || '').trim().toLowerCase();
        if (!query) return true;
        const hay = [post.title, post.summary, tags.join(' '), post.date, post.body].join(' ').toLowerCase();
        return hay.indexOf(query) !== -1;
    }
};
