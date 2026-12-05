import { icon, miniLabel, plus, routes } from './common.js';

export function introView() {
  return `<section class="intro" aria-labelledby="view-title">
    <div class="hero shell">
      <div class="hero-copy">
        ${miniLabel('ЛАБОРАТОРИЯ КАРТОЧНОЙ МАТЕМАТИКИ', '<i class="signal" aria-hidden="true"></i>')}
        <h1 id="view-title" tabindex="-1">Математика <br><em>за столом.</em></h1>
        <p>Рассчитывайте шансы в Texas Hold’em и Blackjack. Сравнивайте решения и разбирайтесь, откуда берутся проценты.</p>
        <div class="hero-actions">
          <a class="btn btn-primary hero-start" href="#holdem" data-action="start">Начать ${icon('arrow', 21)}</a>
          <a href="#holdem" class="skip-intro">Пропустить заставку</a>
        </div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <div class="art-grid"></div>
        ${plus}${plus}<span class="crosshair third"></span><span class="crosshair fourth"></span>
        <span class="art-ref"><i></i> FIG 01 <span>/</span> PROBABILITY FIELD</span>
        <span class="art-ref art-ref-end">MODEL <span>·</span> RVR_01</span>
        <svg viewBox="0 0 660 590" class="art-guide">
          <defs>
            <linearGradient id="guide-ink"><stop stop-color="#a8b9ee" stop-opacity=".08"/><stop offset=".48" stop-color="#97abe7" stop-opacity=".39"/><stop offset="1" stop-color="#a8b9ee" stop-opacity=".08"/></linearGradient>
          </defs>
          <g fill="none" stroke="url(#guide-ink)" stroke-width="1">
            <path d="M46 340h565M330 36v516" stroke-dasharray="3 7"/>
            <circle cx="330" cy="297" r="230" stroke-dasharray="2 6"/>
            <circle cx="330" cy="297" r="195" opacity=".62"/>
            <ellipse cx="330" cy="297" rx="298" ry="133" transform="rotate(-21 330 297)"/>
            <ellipse cx="330" cy="297" rx="298" ry="133" transform="rotate(24 330 297)" stroke-dasharray="4 8" opacity=".46"/>
          </g>
          <g fill="#b6c3fb">
            <circle cx="91" cy="371" r="2.2"/><circle cx="461" cy="126" r="2"/><circle cx="591" cy="237" r="1.6"/>
            <circle cx="280" cy="469" r="2.5" opacity=".7"/><circle cx="180" cy="191" r="1.7" opacity=".65"/>
          </g>
        </svg>
        <div class="hero-object">
          <svg class="art-fallback" viewBox="0 0 600 550">
            <defs>
              <linearGradient id="fallback-shadow" x1="8%" y1="6%" x2="90%" y2="92%">
                <stop stop-color="#293c67"/><stop offset=".3" stop-color="#1a2240"/><stop offset=".65" stop-color="#352851"/><stop offset="1" stop-color="#162441"/>
              </linearGradient>
              <linearGradient id="fallback-gloss" x1="8%" y1="6%" x2="94%" y2="88%">
                <stop stop-color="#a5b9ed"/><stop offset=".23" stop-color="#5f84c5"/><stop offset=".41" stop-color="#354e83"/><stop offset=".57" stop-color="#9d82da"/><stop offset=".73" stop-color="#536eaa"/><stop offset="1" stop-color="#8fa4e0"/>
              </linearGradient>
              <path id="fallback-path" d="M313 109C389 93 491 134 486 211c-4 63-106 27-135 91-28 60 0 127-74 138-80 12-176-40-173-115 2-50 69-65 95-103 38-54 23-93 114-113Z"/>
              <filter id="fallback-blur"><feGaussianBlur stdDeviation="8"/></filter>
            </defs>
            <use href="#fallback-path" stroke="#445b96" stroke-width="104" opacity=".27" filter="url(#fallback-blur)" fill="none"/>
            <use href="#fallback-path" stroke="url(#fallback-shadow)" stroke-width="77" fill="none"/>
            <use href="#fallback-path" stroke="url(#fallback-gloss)" stroke-width="53" fill="none" transform="translate(0 -8)" filter="url(#fallback-blur)"/>
            <use href="#fallback-path" stroke="url(#fallback-gloss)" stroke-width="2" fill="none" transform="translate(0 -22)" opacity=".71"/>
            <use href="#fallback-path" stroke="url(#fallback-gloss)" stroke-width="1" fill="none" transform="translate(-6 -18)" opacity=".55"/>
            <use href="#fallback-path" stroke="url(#fallback-gloss)" stroke-width="1" fill="none" transform="translate(5 23)" opacity=".36"/>
          </svg>
          <canvas id="field-canvas"></canvas>
        </div>
        <div class="floating-card art-card-a"><span>A <small>♠</small></span><b>♠</b><span>A <small>♠</small></span></div>
        <div class="floating-card art-card-q"><span>Q <small>♥</small></span><b>♥</b><span>Q <small>♥</small></span></div>
        <i class="art-particle one"></i><i class="art-particle two"></i><i class="art-particle three"></i>
      </div>
      <p class="hero-index"><span></span> ОЦЕНИВАЙТЕ РЕШЕНИЯ, А НЕ ОДНУ РАЗДАЧУ</p>
    </div>
    <div class="intro-directory shell" aria-label="Разделы платформы">
      ${routes.map(({ id, index, title, desc, icon: graphic }) => `<a class="directory-link" href="#${id}">
        <span class="directory-icon ${id}">${icon(graphic, 22)}</span>
        <span class="directory-text"><span class="directory-index">${index} /</span><strong>${title}</strong><span>${desc}</span></span>
        <span class="directory-arrow">${icon('up-right', 18)}</span>
      </a>`).join('')}
    </div>
  </section>`;
}

const vertex = `
  attribute vec3 point, normal;
  attribute vec2 uv;
  uniform vec3 turn;
  uniform float aspect;
  varying vec3 nrm, position;
  varying vec2 mapUV;
  vec3 rotate(vec3 p) {
    float a=cos(turn.x), b=sin(turn.x);
    p.yz=mat2(a,b,-b,a)*p.yz;
    a=cos(turn.y); b=sin(turn.y);
    p.xz=mat2(a,b,-b,a)*p.xz;
    a=cos(turn.z); b=sin(turn.z);
    p.xy=mat2(a,b,-b,a)*p.xy;
    return p;
  }
  void main(){
    position=rotate(point);
    nrm=rotate(normal);
    mapUV=uv;
    float perspective=0.665*min(1.,aspect/1.12)*4.3/(4.3-position.z);
    gl_Position=vec4(position.x*perspective/aspect,position.y*perspective,-position.z*0.40,1.);
  }
`;

const fragment = `
  precision mediump float;
  varying vec3 nrm, position;
  varying vec2 mapUV;
  void main(){
    vec3 n=normalize(nrm);
    vec3 v=normalize(vec3(0.,0.,4.3)-position);
    vec3 r=reflect(-v,n);
    float facing=max(dot(n,v),0.);
    float wave=sin(mapUV.x*19. + mapUV.y*7. + 0.8*position.y);
    float fre=pow(1.-facing,2.6);
    vec3 a=vec3(.035,.055,.12), b=vec3(.14,.073,.23), c=vec3(.062,.13,.255);
    vec3 color=mix(a,b,smoothstep(-.55,.85,position.y+wave*.25));
    color=mix(color,c,smoothstep(.0,.95,-position.x+n.y*.35)*.76);
    vec3 key=normalize(vec3(-.60,.87,.69));
    vec3 fill=normalize(vec3(.72,-.55,.50));
    vec3 rail=normalize(vec3(.70,.74,-.32));
    color *= .57+.44*max(0.,dot(n,key))+.36*max(0.,dot(n,fill));
    color += vec3(.38,.54,.83)*pow(max(0.,dot(r,key)),7.)*.68;
    color += vec3(.64,.44,.95)*pow(max(0.,dot(r,fill)),13.)*.59;
    color += vec3(.56,.70,.98)*pow(max(0.,dot(r,rail)),14.)*.78;
    color += vec3(.56,.65,.95)*pow(max(0.,1.-abs(r.y-.48+sin(r.x*2.)*.18)),25.)*max(0.,r.x+.42)*.56;
    color += vec3(.34,.24,.63)*pow(max(0.,1.-abs(r.x+.68)),13.)*.3;
    color += fre*mix(vec3(.14,.24,.43),vec3(.43,.32,.68),wave*.5+.5);
    float micro=pow(max(0.,cos(mapUV.y*62.83185+mapUV.x*37.6991)),10.);
    color+= micro * (.019+.052*fre);
    gl_FragColor=vec4(clamp(color,0.,1.),1.);
  }
`;

function surface(t, p) {
  const r = .86 + .17 * Math.cos(3 * t + .25) + .08 * Math.sin(2 * t + .25);
  const w = .27 + .065 * Math.cos(2 * t - .65) + .055 * Math.sin(3 * t + .4)
    + .014 * Math.sin(p * 10 + 6 * t);
  const d = r + w * Math.cos(p);
  return [d * Math.cos(t) * 1.03, d * Math.sin(t) * .98,
    .22 * Math.sin(2 * t + .6) + .10 * Math.cos(3 * t) + w * Math.sin(p) * .98];
}

function geometry(lod) {
  const length = lod ? 128 : 84, breadth = lod ? 54 : 36;
  const vertices = new Float32Array((length + 1) * (breadth + 1) * 8);
  const indices = new Uint16Array(length * breadth * 6);
  const tau = Math.PI * 2;
  for (let i = 0; i <= length; i++) for (let j = 0; j <= breadth; j++) {
    const t = i / length * tau, p = j / breadth * tau, v = (i * (breadth + 1) + j);
    const pos = surface(t, p);
    const u1 = surface(t + .002, p).map((n, k) => n - pos[k]);
    const v1 = surface(t, p + .002).map((n, k) => n - pos[k]);
    const normal = [u1[1] * v1[2] - u1[2] * v1[1], u1[2] * v1[0] - u1[0] * v1[2], u1[0] * v1[1] - u1[1] * v1[0]];
    const scale = Math.hypot(...normal);
    vertices.set([...pos, ...normal.map(n => n / scale), i / length, j / breadth], v * 8);
    if (i < length && j < breadth) {
      const other = v + breadth + 1;
      indices.set([v, other, v + 1, v + 1, other, other + 1], (i * breadth + j) * 6);
    }
  }
  return { vertices, indices };
}

export function mountScene(intro) {
  const canvas = intro.querySelector('canvas');
  const section = intro.querySelector('.hero');
  const object = canvas.parentElement;
  const compact = matchMedia('(max-width: 760px)').matches || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let gl;
  try {
    gl = canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch { return () => {}; }
  if (!gl) return () => {};
  const shaders = [];
  let shaderProgram = null, buffers = [];
  function release() {
    for (const shader of shaders) gl.deleteShader(shader);
    for (const buffer of buffers) gl.deleteBuffer(buffer);
    if (shaderProgram) gl.deleteProgram(shaderProgram);
  }
  function compile(type, code) {
    const shader = gl.createShader(type);
    shaders.push(shader);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  }
  const vs = compile(gl.VERTEX_SHADER, vertex), fs = compile(gl.FRAGMENT_SHADER, fragment);
  if (!vs || !fs) { release(); return () => {}; }
  shaderProgram = gl.createProgram();
  gl.attachShader(shaderProgram, vs);
  gl.attachShader(shaderProgram, fs);
  gl.linkProgram(shaderProgram);
  if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) { release(); return () => {}; }
  gl.useProgram(shaderProgram);
  const { vertices, indices } = geometry(!compact);
  const buffer = gl.createBuffer(), index = gl.createBuffer();
  buffers = [buffer, index];
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  for (const [name, size, offset] of [['point', 3, 0], ['normal', 3, 12], ['uv', 2, 24]]) {
    const location = gl.getAttribLocation(shaderProgram, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 32, offset);
  }
  const turn = gl.getUniformLocation(shaderProgram, 'turn');
  const aspect = gl.getUniformLocation(shaderProgram, 'aspect');
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);
  let raf, last = -Infinity, positionX = 0, positionY = 0, x = 0, y = 0;
  let visible = true, closed = false, lost = false, elapsed = 0;

  function render(t) {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    x += (positionX - x) * .11; y += (positionY - y) * .11;
    gl.uniform3f(turn, .27 + Math.sin(t * .25) * .25 + y * .24, -.23 + Math.sin(t * .28 + .2) * .36 + x * .31,
      -.32 + t * .094);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  }
  function adjust() {
    if (lost) return;
    const width = Math.max(1, object.clientWidth), height = Math.max(1, object.clientHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.18 : 1.55, Math.sqrt((compact ? 460_000 : 980_000) / (width * height)));
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(aspect, canvas.width / canvas.height);
    render(motion.matches ? 0 : elapsed);
  }
  function frame(now) {
    if (closed || lost || motion.matches || !visible || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (now - last < (compact ? 32 : 21)) return;
    elapsed += Math.min(55, now - last) / 1000;
    last = now;
    render(elapsed);
  }
  function sync() {
    cancelAnimationFrame(raf);
    if (!closed && !lost && !motion.matches && visible && !document.hidden) raf = requestAnimationFrame(frame);
    else if (!closed && !lost && motion.matches) { x = y = positionX = positionY = 0; render(0); }
  }
  const resize = new ResizeObserver(adjust);
  const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  const respond = (event) => {
    if (event.pointerType === 'touch' || motion.matches) return;
    const rect = section.getBoundingClientRect();
    positionX = (event.clientX - rect.left) / rect.width - .5;
    positionY = (event.clientY - rect.top) / rect.height - .5;
  };
  const center = () => { positionX = positionY = 0; };
  const fallBack = () => { lost = true; object.classList.remove('gl-active'); sync(); };
  canvas.addEventListener('webglcontextlost', fallBack);
  section.addEventListener('pointermove', respond, { passive: true });
  section.addEventListener('pointerleave', center);
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  resize.observe(object);
  intersection.observe(object);
  adjust();
  object.classList.add('gl-active');
  sync();
  return () => {
    closed = true;
    cancelAnimationFrame(raf);
    resize.disconnect(); intersection.disconnect();
    section.removeEventListener('pointermove', respond);
    section.removeEventListener('pointerleave', center);
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
    release();
  };
}
