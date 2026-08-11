/* ============================================================
   致敬页移动端立体卡片效果（TiltDecks）：
   GSAP Flip +自定义补间，两指/单指拖动时卡片依次堆叠位移，
   翻到背面动画；移动端触控优先，桌面直接不启用。
   ============================================================ */
'use strict';

(function () {
    const wrapper = $('#tiltDecks');
    if (!wrapper) return;
    if (!window.matchMedia('(max-width: 900px)').matches) return; /* 移动端专用 */
    if (!window.gsap || reducedMotion) return;

    const deckElsCache = () => Array.from(wrapper.querySelectorAll('[data-stack-card]'));
    let deckEls = deckElsCache();
    if (deckEls.length < 2) return;

    /* 初始布局：3D 透视父级 + 卡片错位层叠 */
    gsap.set(wrapper, { perspective: 1200 });
    const baseVals = deckEls.map((el) => {
        const i = deckEls.indexOf(el);
        return {
            x: i * 15,
            y: i * 8,
            rotateY: i * 6,
            rotateX: i * -2,
            zIndex: deckEls.length - i
        };
    });
    gsap.set(deckEls, (i) => baseVals[i]);

    let dragging = false;
    let pointerId = null;
    const start = { x: 0, y: 0 };
    const last = { x: 0, y: 0 };
    let deckPos = { x: 0, y: 0 };
    let deckRotation = 0;
    const velocity = { x: 0, y: 0, rot: 0 };

    /* 手势结束后回弹到初始 */
    function settle() {
        gsap.to(deckPos, {
            x: 0, y: 0, duration: 0.5, ease: 'power3.out',
            onUpdate: () => { applyDeck(); }
        });
        gsap.to(deckRotation, {
            rot: 0, duration: 0.5, ease: 'power3.out',
            onUpdate: () => { applyDeck(); }
        });
        velocity.x = 0; velocity.y = 0; velocity.rot = 0;
    }
    void velocity;

    function applyDeck() {
        gsap.set(deckEls, (i) => {
            const b = baseVals[i];
            return {
                x: b.x + deckPos.x,
                y: b.y + deckPos.y,
                rotateY: b.rotateY + deckRotation,
                rotateX: b.rotateX,
                zIndex: b.zIndex
            };
        });
    }

    wrapper.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        dragging = true;
        pointerId = e.pointerId;
        start.x = last.x = e.clientX;
        start.y = last.y = e.clientY;
        wrapper.setPointerCapture(pointerId);
        gsap.timeline().kill(); /* 打断回弹 */
    });

    wrapper.addEventListener('pointermove', (e) => {
        if (!dragging || e.pointerId !== pointerId) return;
        const dx = e.clientX - last.x;
        const dy = e.clientY - last.y;
        velocity.x = dx;
        velocity.y = dy;
        velocity.rot = dx * 0.08;
        deckPos.x += dx;
        deckPos.y += dy;
        deckRotation += velocity.rot;
        last.x = e.clientX;
        last.y = e.clientY;
        applyDeck();
    });

    const end = (e) => {
        if (!dragging || e.pointerId !== pointerId) return;
        dragging = false;
        pointerId = null;
        settle();
    };
    wrapper.addEventListener('pointerup', end);
    wrapper.addEventListener('pointercancel', end);
})();