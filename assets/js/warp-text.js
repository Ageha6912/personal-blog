/* ============================================================
   首页英雄区玻璃扭曲文字（WarpText，three.js）—— 首页 mount：
   1. 把 DOM 里的真实文本转到 SVG foreignObject 再绘到离屏画布
   2. three.js 建片，vertex shader 用意 0.55 按正弦波扭曲 (warpX)
   3. 指针靠近时提升 wave strength，松开渐隐
   每次进入首页时重建，离开时由返回的 cleaner 释放资源。
   ============================================================ */
'use strict';

/* GLSL 着色器源码（内联在 JS 里，避免 Hugo 模板把 `<` 转义成 &lt; 破坏 GLSL） */
const WARP_VERT_SRC = `
uniform float uTime;
uniform float uWave;
uniform vec2  uCursor;
uniform vec2  uSize;

varying vec2 vUv;
varying float vGlow;

const float PI = 3.141592653589793;

void main() {
    vUv = uv;

    float fx = uv.x;
    float fy = uv.y;
    float d = distance(fx, uCursor.x);
    d = clamp(d, 0.0, 1.0);
    d = 1.0 - d;

    /* 基准波浪：0.55 幅度随 uWave 增强 */
    float wave = sin(fx * 4.0 * PI + uTime) * 0.55 * uWave;
    /* 越靠近指针处扭得越明显 */
    float pull = sin(fx * 6.0 * PI + uTime * 1.4) * 0.35 * d * uWave;

    vec3 displaced = position;
    displaced.y += wave + pull;

    /* 轻微放大兜底余量，避免边缘裁切 */
    displaced.x *= 1.02;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);

    vGlow = d * uWave;
}
`;

const WARP_FRAG_SRC = `
uniform sampler2D uMap;
uniform vec3 uAccent;
uniform vec3 uAccent2;
uniform float uTime;
uniform float uWave;

varying vec2 vUv;
varying float vGlow;

void main() {
    vec4 texel = texture2D(uMap, vUv);
    if (texel.a < 0.05) { discard; }

    /* 主体：贴图原色 */
    vec3 color = texel.rgb;

    /* 从贴图中心向外推渐变光晕，随 uWave 渐强 */
    float distFromCenter = distance(vUv, vec2(0.5, 0.5));
    float glow = vGlow * smoothstep(0.8, 0.2, distFromCenter);
    color = mix(color, uAccent, glow * 0.45);
    color = mix(color, uAccent2, glow * 0.18);

    /* 底部一点氛围色 */
    color += uAccent2 * (1.0 - vUv.y) * uWave * 0.06;

    gl_FragColor = vec4(color, texel.a);
}
`;

window.App && App.register('home', function () {
    const host = $('#warpText');
    if (!host) return;
    if (reducedMotion) return;

    const sandbox = $('#warpSandbox');
    if (!sandbox) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let cleaner = null;

    /* --- 离屏贴图：直接用 canvas 2D 绘制文字 ---
       旧实现把 DOM 文字转成 SVG foreignObject 再画到画布，Chrome/Edge
       会把这类画布视为跨域污染（SecurityError），导致 getImageData 抛错、
       贴图永远为空。改为 fillText 直接绘制，稳定且可读回像素。
       画布与宿主同比例、字号沿用 fallback 样式，保证字形不被拉伸。 */
    function makeTexture() {
        const box = $('#warpLabelRect');
        if (!box) return null;
        const fallback = host.querySelector('.warp-fallback');
        const ref = fallback || box;
        const cs = getComputedStyle(ref);
        const w = Math.max(1, Math.round(host.offsetWidth * dpr));
        const h = Math.max(1, Math.round(host.offsetHeight * dpr));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        ctx.font = (cs.fontWeight || '800') + ' ' + (cs.fontSize || '64px') + ' ' + (cs.fontFamily || 'sans-serif');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing || '-0.02em';
        const scheme = readScheme();
        const grad = ctx.createLinearGradient(0, 0, host.offsetWidth, 0);
        grad.addColorStop(0, scheme.accent);
        grad.addColorStop(1, scheme.accent2);
        ctx.fillStyle = grad;
        ctx.fillText((box.textContent || '').trim(), host.offsetWidth / 2, host.offsetHeight / 2);
        return canvas;
    }

    function paint() {
        const canvas = makeTexture();
        if (!canvas) return null;
        const ctx = canvas.getContext('2d');
        const pts = [[0.5, 0.5], [0.1, 0.5], [0.9, 0.5], [0.2, 0.2], [0.8, 0.8]];
        for (let i = 0; i < pts.length; i++) {
            const d = ctx.getImageData(Math.round(canvas.width * pts[i][0]), Math.round(canvas.height * pts[i][1]), 1, 1).data;
            if (d[3] !== 0) return canvas;
        }
        return null;
    }

    /* --- three.js 渲染 --- */
    let scene, camera, renderer, mesh;
    let uniforms;
    let repaint = null;

    /* 从首页 script type="application/json" 读渐变配色，读不到用默认 */
    function readScheme() {
        const el = $('#warpGradientScheme');
        let scheme = { accent: '#37352f', accent2: '#6b6a67', textLight: '#1a1a1a' };
        if (el) {
            try { const parsed = JSON.parse(el.textContent); if (parsed) scheme = Object.assign(scheme, parsed); }
            catch (e) { /* 忽略 */ }
        }
        return scheme;
    }

    function init() {
        const box = $('#warpLabelRect');
        const wrapW = host.offsetWidth || 640;
        const wrapH = host.offsetHeight || 220;
        const vw = Math.max(1, Math.round(wrapW * dpr));
        const vh = Math.max(1, Math.round(wrapH * dpr));

        scene = new THREE.Scene();
        camera = new THREE.OrthographicCamera(-wrapW / 2, wrapW / 2, wrapH / 2, -wrapH / 2, 0.1, 100);
        camera.position.z = 5;

        uniforms = {
            uMap: { value: null },
            uAccent: { value: new THREE.Color() },
            uAccent2: { value: new THREE.Color() },
            uWave: { value: 0 },
            uCursor: { value: new THREE.Vector2(0, 0) },
            uTime: { value: 0 }
        };
        const scheme = readScheme();
        uniforms.uAccent.value.set(scheme.accent);
        uniforms.uAccent2.value.set(scheme.accent2);

        const geo = new THREE.PlaneGeometry(1, 1);
        const mat = new THREE.ShaderMaterial({
            uniforms: uniforms,
            vertexShader: WARP_VERT_SRC,
            fragmentShader: WARP_FRAG_SRC,
            transparent: true
        });
        mesh = new THREE.Mesh(geo, mat);
        scene.add(mesh);

        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
        renderer.setPixelRatio(dpr);
        renderer.setSize(wrapW, wrapH);
        host.appendChild(renderer.domElement);

        /* 指针测 distanceToPointer 用，存到 uCursor */
        host.addEventListener('pointermove', (e) => {
            const rect = host.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width;
            const y = 1 - (e.clientY - rect.top) / rect.height;
            uniforms.uCursor.value.set(x, y);
        });

        const paintOnce = async () => {
            const canvas = paint();
            if (!canvas) return;
            const tex = new THREE.CanvasTexture(canvas);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            uniforms.uMap.value = tex;
            const fallback = host.querySelector('.warp-fallback');
            if (fallback) fallback.style.display = 'none';
            /* 首帧绘制过一次后正常显示，之后仅主题切换时需要重绘 */
        };
        repaint = paintOnce;

        paintOnce();
        const mo = new MutationObserver(() => {
            if (document.documentElement.hasAttribute('data-theme')) paintOnce();
        });
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

        resizeHandler();
        addEventListener('resize', resizeHandler);
        cleaner = () => {
            mo.disconnect();
            removeEventListener('resize', resizeHandler);
            renderer.dispose();
            if (host.contains(renderer.domElement)) host.removeChild(renderer.domElement);
        };

        /* --- 动画循环 --- */
        let perFrame = 0;
        let lastTs = null;
        const tick = (ts) => {
            if (lastTs !== null) {
                const dt = Math.min((ts - lastTs) / 1000, 0.05);
                uniforms.uTime.value += dt;
                perFrame += 0.025;
                uniforms.uWave.value = Math.max(0, uniforms.uWave.value - perFrame * 0.12);
                uniforms.uWave.value = Math.min(1, uniforms.uWave.value);
            }
            lastTs = ts;
            renderer.render(scene, camera);
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    function resizeHandler() {
        if (!renderer) return;
        const wrapW = host.offsetWidth || 640;
        const wrapH = host.offsetHeight || 220;
        camera.left = -wrapW / 2;
        camera.right = wrapW / 2;
        camera.top = wrapH / 2;
        camera.bottom = -wrapH / 2;
        camera.updateProjectionMatrix();
        mesh.scale.set(wrapW, wrapH, 1);
        renderer.setSize(Math.max(1, wrapW), Math.max(1, wrapH));
        if (repaint) repaint();
    }

    /* 等 SVG 宿主与 three.js 都准备好再启动（three.js 是 async 脚本，
       可能晚于本 bundle 执行；外部字体加载后也会重绘一次） */
    const boot = () => {
        if (!window.THREE) { setTimeout(boot, 100); return; }
        if (!sandbox.offsetWidth) { setTimeout(boot, 50); return; }
        init();
    };
    boot();

    return () => { if (cleaner) cleaner(); };
});
