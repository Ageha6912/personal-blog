/* ============================================================
   通用基础：工具函数 / 深浅色主题 / 移动端菜单 / 加载动画
   / 滚动进度条 / 回到顶部 / reveal 滚动出现 / 平滑锚点兜底
   ============================================================ */
'use strict';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============================================================
  深浅色主题：复用若依（RuoYi-Vue3）的切换模式
  - 以 <html> 上的 .dark 类切换（无独立的 light 类）
  - 记忆在 localStorage['vueuse-color-scheme']（值为 dark / light）
  - 未记忆时首次加载跟随系统 prefers-color-scheme
  - 点击按钮时用 View Transition 以点击位置为圆心做圆形扩散揭示
  初始主题由 <head> 内联脚本已设好（避免首屏闪烁），这里同步图标与 meta。
  ============================================================ */
const themeToggle = $('#themeToggle');

function syncThemeUI(theme) {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    if (themeToggle) themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#191919' : '#ffffff');
}

/* 初始同步：读取记忆值（或跟随系统），只更新 UI，不写入记忆，
   这样未手动切换时仍会持续跟随系统深浅。 */
(function () {
    let stored = null;
    try { stored = localStorage.getItem('vueuse-color-scheme'); } catch (e) { /* 忽略 */ }
    const dark = stored === 'dark' ||
        (stored === null && window.matchMedia('(prefers-color-scheme: dark)').matches);
    syncThemeUI(dark ? 'dark' : 'light');
})();

function setThemeDark(dark) {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('vueuse-color-scheme', dark ? 'dark' : 'light'); } catch (e) { /* 忽略 */ }
    syncThemeUI(dark ? 'dark' : 'light');
}

/* 若依式切换：以主题按钮为圆心的圆形覆盖扩散。
   用一个固定全屏覆盖层，圆心取主题按钮中心坐标（getBoundingClientRect），
   用 WAAPI 直接驱动该元素的 clip-path 圆形扩散——不依赖 View Transition
   伪元素或自定义属性继承，圆心能精确落在按钮上（深→浅、浅→深统一
   “新主题色圆从按钮向外扩覆盖”，盖满后切主题、再淡出覆盖层）。 */
let themeOverlay = null;

function getThemeOverlay() {
    if (!themeOverlay) {
        themeOverlay = document.createElement('div');
        themeOverlay.className = 'theme-overlay';
        themeOverlay.setAttribute('aria-hidden', 'true');
        document.body.appendChild(themeOverlay);
    }
    return themeOverlay;
}

function themeBg(theme) { return theme === 'dark' ? '#191919' : '#ffffff'; }

function toggleThemeWithTransition() {
    const wasDark = document.documentElement.classList.contains('dark');
    const nextDark = !wasDark;
    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (isReduced) {
        setThemeDark(nextDark);
        return;
    }

    /* 圆心固定在主题按钮中心 */
    let x = window.innerWidth / 2, y = window.innerHeight / 2;
    if (themeToggle) {
        const r = themeToggle.getBoundingClientRect();
        x = Math.round(r.left + r.width / 2);
        y = Math.round(r.top + r.height / 2);
    }

    const ov = getThemeOverlay();
    if (ov._anim) { ov._anim.cancel(); ov._anim = null; }

    const at = (r) => `circle(${r}% at ${x}px ${y}px)`;
    const DURATION = 650;
    const EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';

    /* 新主题色圆从按钮向外扩盖满页面，盖满时切主题（同色无感）、淡出覆盖层 */
    ov.style.background = themeBg(nextDark ? 'dark' : 'light');
    ov.style.opacity = '1';
    ov.style.visibility = 'visible';
    ov._anim = ov.animate([{ clipPath: at(0) }, { clipPath: at(150) }],
        { duration: DURATION, easing: EASE, fill: 'forwards' });
    ov._anim.onfinish = () => {
        setThemeDark(nextDark);
        ov.style.opacity = '0';
        ov.style.visibility = 'hidden';
        ov._anim = null;
    };
}

if (themeToggle) {
    themeToggle.addEventListener('click', toggleThemeWithTransition);
}

/* ============================================================
  动态粒子背景（漂浮的发光小点，颜色自动跟随主题变量）
  ============================================================ */
(function () {
    const canvas = document.getElementById('particleBg');
    if (!canvas || !canvas.getContext) return;
    if (reducedMotion) return;
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, DPR = 1;
    let particles = [];
    let colorCache = { p1: [61, 125, 216], p2: [226, 111, 165] };
    let color = colorCache;
    const pointer = { x: -9999, y: -9999 };

    addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; });
    addEventListener('pointerdown', e => { pointer.x = e.clientX; pointer.y = e.clientY; });
    addEventListener('pointerleave', () => { pointer.x = -9999; pointer.y = -9999; });

    const LINK_RANGE = 130;
    const MOUSE_RANGE = 170;
    const MOUSE_STRENGTH = 0.5;

    function readColors() {
        const cs = getComputedStyle(document.documentElement);
        const p1 = cs.getPropertyValue('--particle-1').trim().split(',').map(Number);
        const p2 = cs.getPropertyValue('--particle-2').trim().split(',').map(Number);
        if (p1.length === 3 && p2.length === 3 && p1.every(n => !isNaN(n)) && p2.every(n => !isNaN(n))) {
            color = { p1: p1, p2: p2 };
        }
    }

    function resize() {
        DPR = Math.min(window.devicePixelRatio || 1, 2);
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = W * DPR;
        canvas.height = H * DPR;
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        spawn();
    }

    function spawn() {
        const count = Math.round(Math.min(90, Math.max(36, W * H / 16000)));
        particles = [];
        for (let i = 0; i < count; i++) particles.push(makeParticle(true));
    }

    function makeParticle(anywhere) {
        return {
            x: anywhere ? Math.random() * W : W / 2,
            y: anywhere ? Math.random() * H : H / 2,
            r: 1 + Math.random() * 2.2,
            vx: (Math.random() - 0.5) * 0.45,
            vy: -(0.12 + Math.random() * 0.35),
            alpha: 0.12 + Math.random() * 0.45,
            pulse: Math.random() * Math.PI * 2,
            pulseSpeed: 0.008 + Math.random() * 0.02,
            chunk: Math.random() < 0.5 ? 'p1' : 'p2',
            sway: 0.0015 + Math.random() * 0.003
        };
    }

    function tick() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 1;

        const px = pointer.x, py = pointer.y;

        for (const p of particles) {
            p.y += p.vy;
            p.x += p.vx + Math.sin(p.y * 0.005 + p.sway * 10000) * p.sway * 60 * 0.5;

            const ddx = px - p.x, ddy = py - p.y;
            const dist = Math.sqrt(ddx * ddx + ddy * ddy);
            if (dist < MOUSE_RANGE && dist > 0.1) {
                const pull = (1 - dist / MOUSE_RANGE) * MOUSE_STRENGTH;
                p.x += ddx / dist * pull * 2;
                p.y += ddy / dist * pull * 2;
            }

            if (p.y < -20) { p.y = H + 20; p.x = Math.random() * W; }
            if (p.x < -20) p.x = W + 20;
            if (p.x > W + 20) p.x = -20;

            p.pulse += p.pulseSpeed;
            p.a = p.alpha * (0.65 + 0.35 * Math.sin(p.pulse));
            const [cr, cg, cb] = color[p.chunk];

            ctx.globalAlpha = p.a * 0.35;
            ctx.beginPath();
            ctx.arc(p.x * DPR, p.y * DPR, p.r * DPR * 2.6, 0, Math.PI * 2);
            ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
            ctx.fill();
            ctx.globalAlpha = p.a;
            ctx.beginPath();
            ctx.arc(p.x * DPR, p.y * DPR, p.r * DPR, 0, Math.PI * 2);
            ctx.fillStyle = `rgb(${cr}, ${cg}, ${cb})`;
            ctx.fill();

            p.cr = cr; p.cg = cg; p.cb = cb;
        }

        ctx.lineWidth = 1;
        for (let i = 0; i < particles.length; i++) {
            const a = particles[i];
            for (let j = i + 1; j < particles.length; j++) {
                const b = particles[j];
                const dx = a.x - b.x, dy = a.y - b.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < LINK_RANGE * LINK_RANGE) {
                    const alpha = (1 - Math.sqrt(d2) / LINK_RANGE) * 0.22;
                    ctx.strokeStyle = `rgba(${a.cr}, ${a.cg}, ${a.cb}, ${alpha})`;
                    ctx.beginPath();
                    ctx.moveTo(a.x * DPR, a.y * DPR);
                    ctx.lineTo(b.x * DPR, b.y * DPR);
                    ctx.stroke();
                }
            }
            const dxm = a.x - px, dym = a.y - py;
            const dm2 = dxm * dxm + dym * dym;
            if (dm2 < MOUSE_RANGE * MOUSE_RANGE) {
                const alpha = (1 - Math.sqrt(dm2) / MOUSE_RANGE) * 0.55;
                ctx.strokeStyle = `rgba(120, 119, 116, ${alpha})`;
                ctx.beginPath();
                ctx.moveTo(px * DPR, py * DPR);
                ctx.lineTo(a.x * DPR, a.y * DPR);
                ctx.stroke();
            }
        }
        requestAnimationFrame(tick);
    }

    addEventListener('resize', resize);
    readColors();
    resize();
    tick();
})();

/* ============================================================
  移动端菜单（子页面顶栏汉堡）
  ============================================================ */
const menuBtn = $('#menuBtn');
const navLinks = $('#navLinks');

if (menuBtn && navLinks) {
    function closeMenu() {
        navLinks.classList.remove('open');
        menuBtn.classList.remove('active');
        document.body.style.overflow = '';
    }
    function openMenu() {
        navLinks.classList.add('open');
        menuBtn.classList.add('active');
        if (window.innerWidth <= 640) document.body.style.overflow = 'hidden';
    }
    menuBtn.addEventListener('click', () => {
        navLinks.classList.contains('open') ? closeMenu() : openMenu();
    });
    navLinks.addEventListener('click', (e) => {
        if (e.target.tagName === 'A') closeMenu();
    });
    document.addEventListener('click', (e) => {
        if (!navLinks.classList.contains('open')) return;
        if (!navLinks.contains(e.target) && !menuBtn.contains(e.target)) closeMenu();
    });
}

/* ============================================================
  滚动联动：进度条 + 回到顶部 + reveal 滚动出现 + 加载动画
  ============================================================ */
const progressBar = $('#scrollProgress');
const backTop = $('#backTop');

function onScroll() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - innerHeight;
    if (progressBar) progressBar.style.width = (max > 0 ? scrollY / max : 0) * 100 + '%';
    if (backTop) backTop.classList.toggle('show', scrollY > 400);
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

if (backTop) {
    backTop.addEventListener('click', () => {
        launchBackTopRocket();
        const lenis = window.__lenis;
        if (lenis) lenis.scrollTo(0);
        else scrollTo({ top: 0, behavior: 'smooth' });
    });
}

const backTopRocket = $('#backTopRocket');

function launchBackTopRocket() {
    if (reducedMotion || !backTopRocket) return;
    const rect = backTop.getBoundingClientRect();
    backTopRocket.style.left = rect.left + rect.width / 2 + 'px';
    backTopRocket.style.top = rect.top + rect.height / 2 + 'px';
    backTopRocket.classList.remove('launching');
    void backTopRocket.offsetWidth;
    backTopRocket.classList.add('launching');
}

if (backTopRocket) {
    backTopRocket.addEventListener('animationend', (e) => {
        if (e.animationName === 'backtop-rocket-launch') {
            backTopRocket.classList.remove('launching');
        }
    });
}

function initReveal() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(en => {
            if (en.isIntersecting) {
                en.target.classList.add('visible');
                if (en.target.classList.contains('border-glow-card') && !reducedMotion) sweepCard(en.target);
                en.target.addEventListener('transitionend', () => {
                    en.target.style.transitionDelay = '';
                }, { once: true });
                observer.unobserve(en.target);
            }
        });
    }, { threshold: 0.12 });
    $$('.reveal').forEach(el => observer.observe(el));
    return () => observer.disconnect();
}
window.App && App.register('*', initReveal);

/* ============================================================
  BorderGlow 交互：指针靠近卡片边缘时写入
  --edge-proximity / --cursor-angle，CSS 驱动发光；
  首次进入视口时播放入场扫光动画
  ============================================================ */
function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function easeInCubic(x) { return x * x * x; }

function animateValue({ start = 0, end = 100, duration = 1000, delay = 0, ease = easeOutCubic, onUpdate, onEnd }) {
    const t0 = performance.now() + delay;
    function tick() {
        const elapsed = performance.now() - t0;
        const t = Math.min(elapsed / duration, 1);
        onUpdate(start + (end - start) * ease(t));
        if (t < 1) requestAnimationFrame(tick);
        else if (onEnd) onEnd();
    }
    setTimeout(() => requestAnimationFrame(tick), delay);
}

function sweepCard(card) {
    if (card.classList.contains('sweep-active')) return;
    card.classList.add('sweep-active');
    card.style.setProperty('--edge-proximity', 0);
    card.style.setProperty('--cursor-angle', '110deg');

    const angleStart = 110, angleEnd = 465;
    animateValue({ duration: 500, onUpdate: v => card.style.setProperty('--edge-proximity', v) });
    animateValue({ ease: easeInCubic, duration: 1500, end: 50, onUpdate: v => {
        card.style.setProperty('--cursor-angle', `${(angleEnd - angleStart) * (v / 100) + angleStart}deg`);
    }});
    animateValue({ ease: easeOutCubic, delay: 1500, duration: 2250, start: 50, end: 100, onUpdate: v => {
        card.style.setProperty('--cursor-angle', `${(angleEnd - angleStart) * (v / 100) + angleStart}deg`);
    }});
    animateValue({ ease: easeInCubic, delay: 2500, duration: 1500, start: 100, end: 0,
        onUpdate: v => card.style.setProperty('--edge-proximity', v),
        onEnd: () => card.classList.remove('sweep-active')
    });
}

/* 卡片/按钮的指针高光（BorderGlow 描边 + postsGrid 光锥）是页面级效果，
   每次路由切换后需对新的 .post-card 重新挂载，因此注册为 mount 函数。
   BorderGlow 的 edge 注入由 border-glow.js 负责，这里只做 pointermove 光锥。 */
function initPostsGridGlow() {
    const grid = $('#postsGrid');
    if (!grid) return;
    grid.addEventListener('pointermove', (e) => {
        const card = e.target.closest('.border-glow-card');
        if (!card) return;

        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const w = rect.width, h = rect.height;

        const dx = x - w / 2, dy = y - h / 2;
        let kx = Infinity, ky = Infinity;
        if (dx !== 0) kx = (w / 2) / Math.abs(dx);
        if (dy !== 0) ky = (h / 2) / Math.abs(dy);
        const edge = Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);

        let angle = dx === 0 && dy === 0 ? 0 : Math.atan2(dy, dx) * (180 / Math.PI) + 90;
        if (angle < 0) angle += 360;

        card.style.setProperty('--edge-proximity', (edge * 100).toFixed(3));
        card.style.setProperty('--cursor-angle', angle.toFixed(3) + 'deg');
    });
}
window.App && App.register('*', initPostsGridGlow);

/* 图片懒加载：对 data-src 占位的 <img> 用 IntersectionObserver 滚动到才加载。
   原生 loading="lazy" 已覆盖多数场景；此观察器负责路由换页后注入的图片，
   确保滚动到视口附近才真正请求资源。 */
function initLazyImages() {
    const imgs = Array.from(document.querySelectorAll('img[data-src]'));
    if (!imgs.length) return;
    let observer;
    if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver((entries) => {
            entries.forEach(en => {
                if (!en.isIntersecting) return;
                const img = en.target;
                img.src = img.getAttribute('data-src');
                img.removeAttribute('data-src');
                observer.unobserve(img);
            });
        }, { rootMargin: '200px' });
        imgs.forEach(img => observer.observe(img));
    } else {
        imgs.forEach(img => { img.src = img.getAttribute('data-src'); });
    }
    return () => { if (observer) observer.disconnect(); };
}
window.App && App.register('*', initLazyImages);

/* ============================================================
  其余平滑滚动兜底（对没有 scroll-behavior 的旧浏览器）
  ============================================================ */
$$('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        const target = document.querySelector(this.getAttribute('href'));
        if (target && !('scrollBehavior' in document.documentElement.style)) {
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});
