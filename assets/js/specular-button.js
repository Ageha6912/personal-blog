/* ============================================================
   SpecularButton（React Bits 组件原生移植，零依赖，原生 WebGL2）——
   全站 mount：在任意 .specular-button / .btn 元素上叠加一道跟随指针的
   镜面高光描边。保留元素自身的样式，只叠加效果层（fx 画布）。
   颜色跟随 CSS 变量 --spec-line / --spec-base，主题切换时自动更新。
   触屏设备 / prefers-reduced-motion / 无 WebGL2 时自动跳过。
   路由换页后新按钮需重新初始化，故注册为 mount。
   ============================================================ */
'use strict';
window.App && App.register('*', function () {
    const PAD = 20;

    const VERT = `#version 300 es
in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

    const FRAG = `#version 300 es
precision highp float;

uniform vec2 uCenter;
uniform vec2 uHalfSize;
uniform float uRadius;
uniform float uAngle;
uniform float uPx;
uniform vec3 uLineColor;
uniform vec3 uBaseColor;
uniform float uIntensity;
uniform float uShineSize;
uniform float uShineFade;
uniform float uThickness;
uniform float uBaseWidth;

out vec4 fragColor;

float sdRoundedRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float shapeSDF(vec2 p) { return sdRoundedRect(p, uHalfSize, uRadius); }

float gaussianLine(float d, float sigma) {
  float x = d / (sigma + 1e-6);
  float k = mix(1.0, 1.6, smoothstep(0.0, 1.5, x));
  return exp(-k * x * x);
}

void main() {
  vec2 p = gl_FragCoord.xy - uCenter;
  float d = shapeSDF(p);
  vec2 L = vec2(cos(uAngle), sin(uAngle));

  float base = (1.0 - smoothstep(0.0, uBaseWidth, abs(d))) * 0.45;

  vec2 nEll = normalize(p / (uHalfSize * uHalfSize) + 1e-6);
  float phi = acos(clamp(abs(dot(nEll, L)), 0.0, 1.0));
  float rim = 1.0 - smoothstep(uShineSize - uShineFade, uShineSize + uShineFade + 1e-4, phi);
  float line = gaussianLine(d, uThickness);
  float edgeClamp = 1.0 - smoothstep(0.5 * uPx, 3.0 * uPx, abs(d));
  float hi = line * rim * edgeClamp * uIntensity;

  vec3 col = uBaseColor * base + uLineColor * hi;
  float a = clamp(base + hi, 0.0, 1.0);
  fragColor = vec4(col, a);
}
`;

    /* 把 "rgb(r, g, b)" / "#rrggbb" / "#rgb" 解析为 0..1 的数组 */
    function colorToArray(str) {
        const s = (str || '').trim();
        const m = s.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
        if (m) return [m[1] / 255, m[2] / 255, m[3] / 255];
        let h = s.replace('#', '');
        if (h.length === 3) h = h.split('').map(c => c + c).join('');
        if (h.length === 6 && /^[0-9a-fA-F]{6}$/.test(h)) {
            const n = parseInt(h, 16);
            return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
        }
        return [1, 1, 1];
    }

    function init(btn) {
        if (btn.__specular) return;
        if (!window.WebGL2RenderingContext) return;
        /* 触屏设备：无悬停概念，指针跟随高光在滚动/点按时会异常显形，直接跳过 */
        if (window.matchMedia && matchMedia('(pointer: coarse)').matches) return;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        /* fx 层需要定位参照：仅在元素自身是 static 时改为 relative，
           保留 back-top 等已有的 fixed / relative 定位 */
        if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative';

        const fx = document.createElement('span');
        fx.className = 'specular-button__fx';
        fx.setAttribute('aria-hidden', 'true');
        btn.appendChild(fx);

        const canvas = document.createElement('canvas');
        fx.appendChild(canvas);

        const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
        if (!gl) { fx.remove(); return; }
        btn.__specular = true;

        gl.clearColor(0, 0, 0, 0);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        function compileShader(type, src) {
            const sh = gl.createShader(type);
            gl.shaderSource(sh, src);
            gl.compileShader(sh);
            if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
            return sh;
        }

        const program = gl.createProgram();
        gl.attachShader(program, compileShader(gl.VERTEX_SHADER, VERT));
        gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const posLoc = gl.getAttribLocation(program, 'position');
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

        const U = {};
        ['uCenter', 'uHalfSize', 'uRadius', 'uAngle', 'uPx', 'uLineColor', 'uBaseColor',
            'uIntensity', 'uShineSize', 'uShineFade', 'uThickness', 'uBaseWidth'
        ].forEach(n => { U[n] = gl.getUniformLocation(program, n); });

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const sizeRef = { w: 0, h: 0 };

        const props = {
            lineColor: [1, 1, 1],
            baseColor: [0.32, 0.32, 0.32],
            intensity: 1,
            shineSize: 10,
            shineFade: 40,
            thickness: 1,
            speed: 0.35,
            followMouse: true,
            proximity: 250,
            autoAnimate: false
        };

        function resolveColors() {
            const cs = getComputedStyle(btn);
            props.lineColor = colorToArray(cs.getPropertyValue('--spec-line')) || [1, 1, 1];
            props.baseColor = colorToArray(cs.getPropertyValue('--spec-base')) || [0.5, 0.5, 0.5];
        }
        resolveColors();

        /* 圆角取按钮真实计算值：百分比（胶囊）取 min(w,h)/2，
           px 值直接使用，避免光源与边框之间出现留白 */
        function getRadius(w, h) {
            const br = getComputedStyle(btn).borderRadius || '0px';
            let r = 18;
            if (br.indexOf('%') !== -1) {
                r = Math.min(w, h) / 2;
            } else {
                const v = parseFloat(br);
                if (Number.isFinite(v)) r = Math.max(v, 0);
            }
            return Math.min(r, Math.min(w, h) / 2);
        }

        function resize() {
            const rect = btn.getBoundingClientRect();
            const w = rect.width, h = rect.height;
            if (w < 1 || h < 1) return;
            sizeRef.w = w;
            sizeRef.h = h;
            canvas.width = Math.max(1, Math.floor((w + PAD * 2) * dpr));
            canvas.height = Math.max(1, Math.floor((h + PAD * 2) * dpr));
            canvas.style.width = (w + PAD * 2) + 'px';
            canvas.style.height = (h + PAD * 2) + 'px';
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.uniform2f(U.uCenter, (PAD + w / 2) * dpr, (PAD + h / 2) * dpr);
            gl.uniform2f(U.uHalfSize, (w / 2) * dpr, (h / 2) * dpr);
            gl.uniform1f(U.uRadius, getRadius(w, h) * dpr);
            gl.uniform1f(U.uPx, dpr);
            gl.uniform1f(U.uBaseWidth, dpr);
            gl.uniform1f(U.uThickness, props.thickness * dpr);
            gl.uniform1f(U.uShineSize, props.shineSize * Math.PI / 180);
            gl.uniform1f(U.uShineFade, props.shineFade * Math.PI / 180);
        }

        let ro = null;
        if (window.ResizeObserver) { ro = new ResizeObserver(resize); ro.observe(btn); }
        resize();

        /* 首帧同步绘制（透明底），避免导航加载瞬间 WebGL 画布以未初始化内容
           闪现为白色方块 */
        gl.uniform1f(U.uAngle, 2.4);
        gl.uniform1f(U.uIntensity, 0);
        gl.uniform3f(U.uLineColor, props.lineColor[0], props.lineColor[1], props.lineColor[2]);
        gl.uniform3f(U.uBaseColor, props.baseColor[0], props.baseColor[1], props.baseColor[2]);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        /* 光源方向：指针在页面上任意位置都能控制，靠近按钮时高光渐显 */
        let pointerAngle = null;
        let proximityT = 0;
        function onPointerMove(e) {
            const rect = btn.getBoundingClientRect();
            if (rect.width < 1) return;
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const dx = Math.max(rect.left - e.clientX, 0, e.clientX - rect.right);
            const dy = Math.max(rect.top - e.clientY, 0, e.clientY - rect.bottom);
            const dist = Math.hypot(dx, dy);
            if (dist === 0) {
                const nx = (e.clientX - cx) / (rect.width / 2);
                const ny = (cy - e.clientY) / (rect.height / 2);
                pointerAngle = Math.atan2(2 / rect.height, -2 / rect.width) + nx * 0.3 + ny * 0.15;
            } else {
                pointerAngle = Math.atan2(cy - e.clientY, e.clientX - cx);
            }
            const t = Math.max(0, 1 - dist / Math.max(props.proximity, 1));
            proximityT = t * t * (3 - 2 * t);
        }
        window.addEventListener('pointermove', onPointerMove);

        let angle = 2.4;
        let idleAngle = 2.4;
        let bright = 0;
        let last = performance.now();
        let raf = 0;

        function update(now) {
            raf = requestAnimationFrame(update);
            if (sizeRef.w < 1) return;
            const dt = Math.min((now - last) / 1000, 0.05);
            last = now;

            idleAngle += props.speed * dt;
            const steer = props.followMouse && pointerAngle != null && (!props.autoAnimate || proximityT > 0);
            const target = steer ? pointerAngle : idleAngle;
            const diff = ((target - angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
            angle += diff * (1 - Math.exp(-dt * 7));

            const brightTarget = props.autoAnimate ? 1 : proximityT;
            bright += (brightTarget - bright) * (1 - Math.exp(-dt * 8));

            gl.uniform1f(U.uAngle, angle);
            gl.uniform3f(U.uLineColor, props.lineColor[0], props.lineColor[1], props.lineColor[2]);
            gl.uniform3f(U.uBaseColor, props.baseColor[0], props.baseColor[1], props.baseColor[2]);
            gl.uniform1f(U.uIntensity, props.intensity * bright);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }

        if (reduced) {
            /* 静态一帧：高光关闭，仅保留细描边 */
            gl.uniform1f(U.uAngle, 2.4);
            gl.uniform1f(U.uIntensity, 0);
            gl.uniform3f(U.uLineColor, props.lineColor[0], props.lineColor[1], props.lineColor[2]);
            gl.uniform3f(U.uBaseColor, props.baseColor[0], props.baseColor[1], props.baseColor[2]);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else {
            raf = requestAnimationFrame(update);
        }

        /* 主题切换时用新色值重新取色 */
        let mo = null;
        if (window.MutationObserver) {
            mo = new MutationObserver(() => resolveColors());
            mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        }

        return () => {
            if (raf) cancelAnimationFrame(raf);
            if (ro) ro.disconnect();
            if (mo) mo.disconnect();
            window.removeEventListener('pointermove', onPointerMove);
            if (fx.parentNode) fx.remove();
            btn.__specular = false;
        };
    }

    const cleanups = [];
    document.querySelectorAll('.specular-button, .btn').forEach((btn) => {
        const c = init(btn);
        if (typeof c === 'function') cleanups.push(c);
    });

    return () => { cleanups.forEach((c) => { try { c(); } catch (e) { /* 忽略 */ } }); };
});
