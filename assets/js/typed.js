/* ============================================================
   打字机效果（英雄区副标题轮播）—— 首页 mount
   ============================================================ */
'use strict';

window.App && App.register('home', function () {
    const phrases = ['大数据专业学生', '前端开发爱好者', '终身学习践行者'];
    const typedEl = document.getElementById('typedText');
    if (!typedEl) return;

    let phraseIdx = 0, charIdx = 0, deleting = false;
    let timer = null;

    function typeTick() {
        const current = phrases[phraseIdx];
        charIdx += deleting ? -1 : 1;
        typedEl.innerHTML = current.slice(0, charIdx) + '<span class="typing-cursor"></span>';

        let delay = deleting ? 40 : 90;
        if (!deleting && charIdx === current.length) {
            delay = 1600;
            deleting = true;
        } else if (deleting && charIdx === 0) {
            deleting = false;
            phraseIdx = (phraseIdx + 1) % phrases.length;
            delay = 350;
        }
        timer = setTimeout(typeTick, delay);
    }
    timer = setTimeout(typeTick, 800);

    return () => { if (timer) clearTimeout(timer); };
});
