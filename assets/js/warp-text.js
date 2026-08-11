/* ============================================================
   首页英雄区玻璃扭曲文字（WarpText，three.js）：
   1. 把 DOM 里的真实文本转到 SVG foreignObject 再绘到离屏画布
   2. three.js 建片，vertex shader 用意 0.55 按正弦波扭曲 (warpX)
   3. 指针靠近时提升 wave strength，松开渐隐
   ============================================================ */
'use strict';

(function () {
    const host = $('#warpText');
    if (!host) return;
    if (!window.THREE || reducedMotion) return;

    const sandbox = $('#warpSandbox');
    if (!sandbox) return;

    /* --- 转离屏 SVG --- */
    function toSVG() {
        const box = $('#warpLabelRect');
        if (!box) return null;
        const svgNS = 'http://www.w3.org/2000/svg';
        const xhtmlNS = 'http://www.w3.org/1999/xhtml';
        const s = 1 + 0.55;
        const w = Math.max(1, Math.round(box.offsetWidth * s));
        const h = Math.max(1, Math.round(box.offsetHeight * s));

        const wrap = document.createElementNS(svgNS, 'svg');
        wrap.setAttribute('width', w);
        wrap.setAttribute('height', h);
        wrap.setAttribute('viewBox', '0 0 ' + w + ' ' + h);

        const fo = document.createElementNS(svgNS, 'foreignObject');
        fo.setAttribute('x', 0);
        fo.setAttribute('y', 0);
        fo.setAttribute('width', w);
        fo.setAttribute('height', h);

        const div = document.createElementNS(xhtmlNS, 'div');
        div.style.cssText = 'width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;';
        Array.from(sandbox.children).forEach((child) => {
            const clone = child.cloneNode(true);
            if (clone.id === 'warpLabelRect') {
                clone.style.position = 'relative';
                clone.style.top = '';
                clone.style.left = '';
                clone.style.transform = '';
            }
            div.appendChild(clone);
        });
        fo.appendChild(div);
        wrap.appendChild(fo);
        return new XMLSerializer().serializeToString(wrap);
    }

    function drawToCanvas(svgText, w, h) {
        return new Promise((resolve) => {
            const img = new Image();
            const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }));
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                URL.revokeObjectURL(url);
                resolve(canvas);
            };
            img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
            img.src = url;
        });
    }

    /* 空白兜底：外网 Google Fonts 被墙时换系统字体重试一次 */
    async function retryTexture(font, strength) {
        const box = $('#warpLabelRect');
        if (!box) return false;
        const prev = box.style.fontFamily;
        box.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
        await new Promise((r) => setTimeout(r, 350));
        const canvas = await paint(font, strength);
        box.style.fontFamily = prev;
        return !!canvas;
    }

    async function paint(font, strength) {
        const svg = toSVG();
        if (!svg) return null;
        const s = 1 + 0.55;
        const box = $('#warpLabelRect');
        const w = Math.max(1, Math.round(box.offsetWidth * s));
        const h = Math.max(1, Math.round(box.offsetHeight * s));
        const canvas = await drawToCanvas(svg, w, h);
        if (!canvas) return null;
        const ctx = canvas.getContext('2d');
        const pts = [[0.5, 0.5], [0.1, 0.5], [0.9, 0.5], [0.2, 0.2], [0.8, 0.8]];
        let opaque = false;
        for (let i = 0; i < pts.length; i++) {
            const d = ctx.getImageData(Math.round(w * pts[i][0]), Math.round(h * pts[i][1]), 1, 1).data;
            if (d[3] !== 0) { opaque = true; break; }
        }
        if (!opaque) {
            if (font) {
                document.fonts.load(font).then(() => {});
                return null;
            }
            return await retryTexture(font, strength) ? canvas : null;
        }
        return canvas;
    }

    /* --- three.js 渲染 --- */
    let scene, camera, renderer, mesh;
    let uniforms;
    let cleaner = null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    /* 从首页 script type="application/json" 读渐变配色，读不到用默认 */
    function readScheme() {
        const el = $('#warpGradientScheme');
        let scheme = { accent: '#3d7dd8', accent2: '#e26fa5', textLight: '#1a1a1a' };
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

        const geo = new THREE.PlaneGeometry(wrapW, wrapH);
        const mat = new THREE.ShaderMaterial({
            uniforms: uniforms,
            vertexShader: $('#warpVert').textContent,
            fragmentShader: $('#warpFrag').textContent,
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
            const font = '700 64px "Noto Sans SC", sans-serif';
            const canvas = await paint(font, uniforms.uWave.value);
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
        mesh.scale.set(wrapW / 640, wrapH / 220, 1);
        renderer.setSize(Math.max(1, wrapW), Math.max(1, wrapH));
    }

    /* 等 SVG 宿主准备好再启动（外部字体加载后重绘一次） */
    const boot = () => {
        if (!sandbox.offsetWidth) { setTimeout(boot, 50); return; }
        init();
    };
    boot();

    addEventListener('beforeunload', () => { if (cleaner) cleaner(); });
})();