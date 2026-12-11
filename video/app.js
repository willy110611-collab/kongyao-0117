/* 土窯流程 3D（窯寶規格）：three.js r128 程式建模、InstancedMesh 土塊、手繪上色 shader＋粗描邊、sprite 煙、自動降畫質、2D 退路 */
(function (G) {
  'use strict';
  var T = G.THREE, PI = Math.PI;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function sstep(a, b, x) { return ease((x - a) / (b - a)); }
  function back(x) { x = clamp(x, 0, 1); var c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
  function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function V(x, y, z) { return new T.Vector3(x, y, z); }
  function C(h) { return new T.Color(h); }
  var $ = function (id) { return document.getElementById(id); };

  /* ================= 步驟與字幕（數字以總召定案為準） ================= */
  var HOLD = 0.86; /* 每一步動畫在 86% 做完，剩下停著讓人看 */
  var STEPS = [
    { id: 'dig', name: '挖坑', dur: 7.5, img: 'img/w16.jpg', subs: [[0, '挖一個圓坑：直徑約 60 cm、深約 25 cm。'], [0.38, '東北邊挖一條斜坡通到坑底，之後當窯口。'], [0.7, '挖出來的乾土塊留著堆窯，每窯 100 塊以上。']] },
    { id: 'build', name: '堆窯', dur: 9, img: 'img/w16.jpg', subs: [[0, '大塊的放底層，沿坑邊排一圈，每邊約 15 cm 厚。'], [0.28, '一圈一圈往上縮，窯口留在東北邊。'], [0.56, '外徑約 90 cm、高約 60 cm，頂端留拳頭大的出煙孔。'], [0.78, '旁邊備好柴，和一桶只裝水的水桶。']] },
    { id: 'fire', name: '燒窯', dur: 11, img: 'img/w17.jpg', subs: [[0, '從窯口引火，點火 15 分後每 5–10 分加柴 4–6 根。'], [0.34, '看土塊顏色：土褐 → 焦紅 → 局部發白、縫隙透紅。'], [0.64, '<b>領肉</b>約 2/3 燒透：派 3 人去領肉回來包。火繼續燒、照常加柴。', 'warm'], [0.742, '<b class="hot">窯好</b>8 成以上燒透，窯頂倒水 3 秒內乾掉，這時才停止加柴。', 'hot']] },
    { id: 'seal', name: '放食材、封窯', dur: 14, img: 'img/w18.jpg', subs: [[0, '<b>撥柴</b>還在燒的粗柴撥出來，丟進水桶。'], [0.1, '窯頂敲開一個口，食材從上面放進去，5 分內放完。'], [0.19, '① 坑底中央放全雞：雞袋＋3 層濕報紙、綁繩。'], [0.28, '② 旁邊圍一圈地瓜、馬鈴薯，包鋁箔。'], [0.39, '③ 最上層放鹽殼魚、蝦、玉米、杏鮑菇，都包鋁箔。'], [0.52, '<b>封窯</b>鋤頭從窯頂往下打，土塊碎到雞蛋大以下，連窯口一起蓋掉。'], [0.73, '再鋪細土 10 cm 以上。'], [0.86, '<b>踩實</b>用腳踩實，盯 1 分鐘確認不冒煙。']] },
    { id: 'wait', name: '悶窯', dur: 6.5, img: 'img/w18.jpg', subs: [[0, '封窯後至少 120 分才開窯。'], [0.3, '<b>巡窯</b>每 15 分巡一次：看到冒煙就補一鏟細土、踩實。']] },
    { id: 'eat', name: '開窯享用', dur: 12, img: 'img/w18.jpg', subs: [[0, '戴兩層棉紗手套，用鏟子從邊緣撥土。'], [0.15, '先拿上層，再拿地瓜、馬鈴薯，最後是雞。很燙，由大人拿。'], [0.56, '打開來！雞腿 ≥74°C、魚 ≥63°C、蝦殼全紅、地瓜筷子一次戳穿，就可以吃了。'], [0.9, '開動！']] }
  ];
  var IDX = {}; STEPS.forEach(function (s, i) { IDX[s.id] = i; });

  /* ================= 介面（不靠 WebGL 的部分） ================= */
  var st = { step: 0, p: 0, playing: true, single: false, explode: false, section: null, eK: 0, cK: 0 };
  var ui = { title: $('capTitle'), sub: $('sub'), chips: $('chips'), bar: $('barFill'), play: $('btnPlay'), ex: $('btnExplode'), sec: $('btnSection'), num: $('stepNum') };
  STEPS.forEach(function (s, i) {
    var b = document.createElement('button'); b.className = 'chip'; b.innerHTML = '<i>' + (i + 1) + '</i>' + s.name;
    b.addEventListener('click', function () { st.single = false; go(i, true); }); ui.chips.appendChild(b); s.chip = b;
  });
  function Q() { return Math.min(1, st.p / HOLD); }
  function canExplode(i) { return i === 1 || i === 3 || i === 4; }
  function canSection(i) { return i >= 2 && i <= 4; }
  function sectionOn() { return st.section == null ? st.step === 3 : st.section; }
  var subCur = null;
  function setSub() {
    var subs = STEPS[st.step].subs, q = Q(), cur = subs[0]; for (var i = 0; i < subs.length; i++) if (q >= subs[i][0]) cur = subs[i];
    if (cur === subCur) return; subCur = cur; ui.sub.innerHTML = cur[1]; ui.sub.className = 'sub ' + (cur[2] || ''); ui.sub.parentNode.className = cur[2] || '';
  }
  function setCaption() {
    var s = STEPS[st.step];
    ui.title.textContent = s.name; ui.num.textContent = (st.step + 1) + '/' + STEPS.length;
    STEPS.forEach(function (x, i) { x.chip.classList.toggle('on', i === st.step); x.chip.classList.toggle('done', i < st.step); });
    ui.ex.hidden = !canExplode(st.step); ui.sec.hidden = !canSection(st.step);
    ui.ex.classList.toggle('on', st.explode); ui.ex.textContent = st.explode ? '組回去' : '拆解';
    ui.sec.classList.toggle('on', sectionOn()); ui.sec.textContent = sectionOn() ? '關剖面' : '看剖面';
    var act = s.chip; try { ui.chips.scrollTo({ left: act.offsetLeft - ui.chips.clientWidth / 2 + act.clientWidth / 2, behavior: 'smooth' }); } catch (e) { }
    var fb = $('fbImg'); if (fb && !$('fallback').hidden) fb.src = s.img;
    setSub();
  }
  function setPlayIcon() { ui.play.textContent = st.playing ? '❚❚' : (st.p >= 1 ? '↻' : '▶'); ui.play.setAttribute('aria-label', st.playing ? '暫停' : '播放'); }
  function go(i, play) {
    i = clamp(i, 0, STEPS.length - 1);
    st.step = i; st.p = 0; st.playing = play !== false; st.explode = false; st.section = null;
    try { history.replaceState(null, '', '#' + STEPS[i].id); } catch (e) { }
    setCaption(); setPlayIcon(); if (G.__onStep) G.__onStep();
  }
  ui.play.addEventListener('click', function () { if (st.p >= 1) { st.p = 0; st.playing = true; } else st.playing = !st.playing; setPlayIcon(); });
  $('btnPrev').addEventListener('click', function () { st.single = false; go(st.step - 1, true); });
  $('btnNext').addEventListener('click', function () { st.single = false; go(st.step + 1, true); });
  ui.ex.addEventListener('click', function () { st.explode = !st.explode; if (st.explode) { st.section = false; if (st.p < HOLD) st.p = HOLD; if (st.step === 3) { st.p = 1; st.playing = false; } } setCaption(); setPlayIcon(); });
  ui.sec.addEventListener('click', function () { st.section = !sectionOn(); if (st.section) st.explode = false; setCaption(); if (G.__onStep) G.__onStep(true); });
  $('bar').addEventListener('pointerdown', function (e) {
    var el = this; function mv(ev) { var r = el.getBoundingClientRect(); st.p = clamp((ev.clientX - r.left) / r.width, 0, 1); st.playing = false; setPlayIcon(); }
    mv(e); el.setPointerCapture(e.pointerId); el.onpointermove = mv; el.onpointerup = el.onpointercancel = function () { el.onpointermove = null; };
  });
  var backBtn = $('btnBack'); if (history.length > 1 || document.referrer) { backBtn.hidden = false; backBtn.addEventListener('click', function () { history.back(); }); }
  /* 配樂開關：<audio id="bgm"> 有 src 才顯示按鈕；預設靜音 */
  (function () {
    var a = $('bgm'), b = $('btnMusic'); if (!a || !b) return;
    if (!a.getAttribute('src') && !a.querySelector('source')) { b.hidden = true; return; }
    b.hidden = false; a.volume = 0.6;
    /* 有些外框會擋 <audio> 直接讀檔：先把檔案抓成 blob，按下去時同步換上再播；再不行就改用 WebAudio */
    var blobUrl = null, raw = a.getAttribute('src'), ctx = null, node = null, gain = null, buf = null, on = false;
    try { fetch(raw).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (bl) { blobUrl = URL.createObjectURL(new Blob([bl], { type: 'audio/mpeg' })); bl.arrayBuffer().then(function (ab) { buf = ab; }); }).catch(function () { }); } catch (e) { }
    function show() { b.classList.toggle('on', on); b.textContent = on ? '♪ 開' : '♪ 關'; }
    function webAudio() {
      try {
        var AC = G.AudioContext || G.webkitAudioContext; if (!AC || !buf) throw 0; if (!ctx) ctx = new AC(); if (ctx.resume) ctx.resume();
        ctx.decodeAudioData(buf.slice(0), function (d) { if (!on) return; node = ctx.createBufferSource(); node.buffer = d; node.loop = true; gain = ctx.createGain(); gain.gain.value = 0.6; node.connect(gain); gain.connect(ctx.destination); node.start(0); }, function () { on = false; show(); b.textContent = '♪ 播不出來'; });
      } catch (e) { on = false; show(); b.textContent = '♪ 播不出來'; }
    }
    function stopAll() { try { a.pause(); } catch (e) { } if (node) { try { node.stop(0); } catch (e) { } node = null; } }
    b.addEventListener('click', function () {
      if (on) { on = false; stopAll(); show(); return; }
      on = true; show();
      if (blobUrl && a.getAttribute('src') !== blobUrl) a.src = blobUrl;
      var failed = false, fail = function () { if (failed || !on) return; failed = true; try { a.pause(); } catch (e) { } webAudio(); };
      a.onerror = fail;
      try { var pr = a.play(); if (pr && pr.catch) pr.catch(fail); } catch (e) { fail(); }
    });
    G.__bgm = function () { return { on: on, paused: a.paused, t: a.currentTime, web: !!node, blob: !!blobUrl }; };
    document.addEventListener('visibilitychange', function () { if (document.hidden && on) { on = false; stopAll(); show(); } });
  })();
  function fromHash(first) {
    var h = (location.hash || '').replace('#', ''); if (IDX[h] == null) { if (first) go(0, true); return; }
    if (first) st.single = true; if (!first && IDX[h] === st.step) return; go(IDX[h], true);
  }
  G.addEventListener('hashchange', function () { fromHash(false); });

  /* ================= 沒有 WebGL：2D 退路 ================= */
  function fallback(msg) {
    $('fallback').hidden = false; $('loading').style.display = 'none'; $('stage').style.display = 'none'; $('tools').style.display = 'none'; $('labels').style.display = 'none'; $('compass').style.display = 'none';
    if (msg) $('fbNote').textContent = msg;
    fromHash(true); setCaption();
    var last = performance.now();
    (function loop(now) { var dt = Math.min(0.1, (now - last) / 1000); last = now; if (st.playing) { st.p += dt / STEPS[st.step].dur; if (st.p >= 1) { st.p = 1; if (!st.single && st.step < STEPS.length - 1) go(st.step + 1, true); else { st.playing = false; setPlayIcon(); } } } setSub(); ui.bar.style.width = (st.p * 100) + '%'; requestAnimationFrame(loop); })(last);
  }
  var canvas = $('stage'), renderer = null;
  try { if (!T) throw 0; renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
  if (!renderer) { fallback('這支裝置開不了 3D，先用圖解看流程。'); return; }

  /* ================= 手繪上色 shader（沿用窯寶） ================= */
  var LINE = 0x3b2414;
  var GU = { uRes: { value: new T.Vector2(800, 800) }, uDpr: { value: 1 }, uSun: { value: V(-0.62, 0.55, 0.56).normalize() }, uClip: { value: new T.Vector4(1, 0, 0, 1e6) } };
  var VS = [
    '#include <color_pars_vertex>',
    'varying vec3 vN; varying vec3 vP; varying vec3 vL; varying vec3 vW; varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  #include <color_vertex>',
    '  #include <beginnormal_vertex>',
    '  #include <defaultnormal_vertex>',
    '  #include <begin_vertex>',
    '  #include <project_vertex>',
    '  vN = normalize(transformedNormal); vL = position;',
    '  vec4 wp = vec4(transformed, 1.0);',
    '  #ifdef USE_INSTANCING',
    '  vP = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; wp = instanceMatrix * wp;',
    '  #else',
    '  vP = vec3(0.0);',
    '  #endif',
    '  vW = (modelMatrix * wp).xyz;',
    '}'].join('\n');
  var FS = [
    'uniform vec3 uColor; uniform float uDpr; uniform vec3 uSun; uniform vec3 uEmis; uniform float uFlat; uniform float uRimK; uniform float uCapK;',
    'uniform vec3 uGlowPos; uniform float uGlow; uniform vec3 uHole; uniform vec4 uClip; uniform float uTopY; uniform sampler2D uMap; uniform float uTexK; uniform float uTexS;',
    '#include <color_pars_fragment>',
    'varying vec3 vN; varying vec3 vP; varying vec3 vL; varying vec3 vW; varying vec2 vUv;',
    'float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
    'float vnoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),',
    '             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }',
    'void main() {',
    '  #ifdef CLIPPED',
    '  if (dot(vW, uClip.xyz) > uClip.w) discard;',
    '  #endif',
    '  #ifdef HOLE',
    '  if (vL.y > uTopY) discard;',
    '  if (vL.z > 0.0 && abs(vL.x) < uHole.x && vL.y > uHole.z && (vL.y < uHole.y || length(vec2(vL.x, vL.y - uHole.y)) < uHole.x)) discard;',
    '  #endif',
    '  vec3 base = uColor;',
    '  #ifdef USE_COLOR',
    '  base *= vColor;',
    '  #endif',
    '  #ifdef TEX',
    '  vec2 tuv = vUv * uTexS;',
    '  #ifdef PLANAR',
    '  tuv = vL.xz * uTexS;',
    '  #endif',
    '  base *= mix(vec3(1.0), texture2D(uMap, tuv).rgb * 1.26, uTexK);',
    '  #endif',
    '  #ifdef GROUND',
    '  float w1 = vnoise(vW * 0.03 + 3.0), w2 = vnoise(vW * 0.085 + 11.0);',
    '  base *= 0.93 + 0.12 * smoothstep(0.35, 0.65, w1); base *= 0.965 + 0.07 * smoothstep(0.4, 0.6, w2);',
    '  float gc = 1.0 - smoothstep(0.0, 0.02, abs(vnoise(vW * 0.075 + 20.0) - 0.5)); gc *= smoothstep(0.42, 0.66, vnoise(vW * 0.021 + 5.0));',
    '  base *= 1.0 - 0.3 * gc;',
    '  #endif',
    '  float fl = uFlat;',
    '  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;',
    '  float paper = hash(vec3(floor(gl_FragCoord.xy / (uDpr * 1.5)), 3.0));',
    '  #ifdef WORLDNOISE',
    '  vec3 np = vW;',
    '  #else',
    '  vec3 np = vL * 9.0 + vP * 0.37;',
    '  #endif',
    '  float blot = vnoise(np * 0.11) - 0.5;',
    '  #ifdef SMOOTH',
    '  blot *= 0.3;',
    '  #endif',
    '  float t = dot(n, uSun) * 0.5 + 0.42 + 0.2 * n.y + 0.12 * blot;',
    '  t = mix(t, 0.85, fl);',
    '  float k = 0.5 * smoothstep(0.36, 0.44, t) + 0.5 * smoothstep(0.6, 0.68, t);',
    '  vec3 lit = base * vec3(1.03, 1.02, 0.97) + vec3(0.03, 0.025, 0.0);',
    '  vec3 sh = base * vec3(0.74, 0.68, 0.74) + vec3(0.01, 0.0, 0.05);',
    '  vec3 c = mix(sh, lit, k);',
    '  #ifdef CLAY',
    '  vec3 q = np * 0.55;',
    '  float cr = 1.0 - smoothstep(0.0, 0.03, abs(vnoise(q) - 0.5));',
    '  cr *= smoothstep(0.35, 0.6, vnoise(q * 0.5 + 7.0));',
    '  float gr = vnoise(np * 3.6) - 0.5;',
    '  float sp = step(0.86, hash(floor(np * 4.2)));',
    '  #ifndef SMOOTH',
    '  c *= 1.0 - cr * 0.16; c *= 1.0 + gr * 0.08; c *= 1.0 - sp * 0.04;',
    '  #else',
    '  c *= 1.0 + gr * 0.07; c *= 1.0 - sp * 0.04;',
    '  #endif',
    '  float gd = distance(vW, uGlowPos);',
    '  c = mix(c, c * vec3(1.25, 0.72, 0.5) + vec3(0.12, 0.02, 0.0), uGlow * (1.0 - smoothstep(14.0, 46.0, gd)));',
    '  #endif',
    '  float fres = 1.0 - abs(n.z);',
    '  vec2 sd = normalize(uSun.xy); float side = dot(normalize(n.xy + vec2(1e-4)), sd);',
    '  float rim = smoothstep(0.62, 0.84, fres) * smoothstep(0.15, 0.7, side) * (1.0 - fl);',
    '  c = mix(c, c * 0.55 + vec3(1.0, 0.88, 0.66) * 0.5, rim * uRimK);',
    '  #ifdef CLIPPED',
    '  if (!gl_FrontFacing && uCapK > 0.0) { c = base * uCapK; c *= 1.0 + (vnoise(vW * 0.9) - 0.5) * 0.12; }',
    '  #endif',
    '  c *= 1.0 + (paper - 0.5) * 0.05;',
    '  gl_FragColor = vec4(c + uEmis, 1.0);',
    '}'].join('\n');
  var HVS = [
    '#include <color_pars_vertex>',
    'uniform vec2 uRes; uniform float uDpr; uniform float uW; varying vec3 vW;',
    'void main() {',
    '  #include <color_vertex>',
    '  #include <beginnormal_vertex>',
    '  #include <defaultnormal_vertex>',
    '  #include <begin_vertex>',
    '  #include <project_vertex>',
    '  vec4 wp = vec4(transformed, 1.0);',
    '  #ifdef USE_INSTANCING',
    '  wp = instanceMatrix * wp;',
    '  #endif',
    '  vW = (modelMatrix * wp).xyz;',
    '  vec2 dir = transformedNormal.xy;',
    '  #ifdef FLIP_SIDED',
    '  dir = -dir;',
    '  #endif',
    '  vec4 mv = mvPosition; mv.xyz += normalize(mv.xyz) * 0.8;',
    '  gl_Position = projectionMatrix * mv;',
    '  gl_Position.xy += normalize(dir + vec2(1e-6)) * (uW * uDpr * 2.0 / uRes) * gl_Position.w;',
    '}'].join('\n');
  var HFS = ['uniform vec3 uColor; uniform vec4 uClip; varying vec3 vW;', '#include <color_pars_fragment>', 'void main() {',
    '  #ifdef CLIPPED', '  if (dot(vW, uClip.xyz) > uClip.w) discard;', '  #endif',
    '  vec3 c = uColor;', '  #ifdef USE_COLOR', '  c *= vColor;', '  #endif', '  gl_FragColor = vec4(c, 1.0); }'].join('\n');
  var LW = 1.0; /* 描邊粗細倍率（依畫面大小調） */
  var hulls = [];
  function paint(o) {
    o = o || {};
    var m = new T.ShaderMaterial({
      uniforms: { uColor: { value: C(o.color != null ? o.color : 0xffffff) }, uDpr: GU.uDpr, uSun: GU.uSun, uClip: GU.uClip,
        uEmis: { value: C(o.emis || 0) }, uFlat: { value: o.flat || 0 }, uRimK: { value: o.rimK != null ? o.rimK : 0.5 }, uCapK: { value: o.capK != null ? o.capK : 0.85 },
        uMap: { value: o.map || null }, uTexK: { value: o.texK != null ? o.texK : 0.55 }, uTexS: { value: o.planar || o.texS || 1 }, uGlowPos: { value: V(0, -8, 8) }, uGlow: { value: 0 }, uHole: { value: o.hole || V(0, 0, 0) }, uTopY: { value: 1e6 } },
      vertexShader: VS, fragmentShader: FS, vertexColors: !!o.vc, side: o.clip ? T.DoubleSide : (o.side || T.FrontSide)
    });
    m.defines = {};
    if (o.clay) m.defines.CLAY = '';
    if (o.smooth) m.defines.SMOOTH = '';
    if (o.hole) m.defines.HOLE = '';
    if (o.clip) m.defines.CLIPPED = '';
    if (o.world) m.defines.WORLDNOISE = '';
    if (o.map) m.defines.TEX = '';
    if (o.planar) m.defines.PLANAR = '';
    if (o.ground) m.defines.GROUND = '';
    return m;
  }
  function hull(o) {
    o = o || {};
    var m = new T.ShaderMaterial({
      uniforms: { uColor: { value: C(o.color != null ? o.color : LINE) }, uRes: GU.uRes, uDpr: GU.uDpr, uW: { value: 1 }, uClip: GU.uClip },
      vertexShader: HVS, fragmentShader: HFS, side: T.BackSide, vertexColors: !!o.vc
    });
    m.defines = {}; if (o.clip) m.defines.CLIPPED = '';
    m.userData.w = o.w != null ? o.w : 1.6; hulls.push(m); return m;
  }
  function M(geo, mat, line) {
    var g = new T.Group(), m = new T.Mesh(geo, mat); g.add(m);
    if (line !== false) g.add(new T.Mesh(geo, hull(line || {})));
    return g;
  }
  function pm(c, o) { o = o || {}; o.color = c; return paint(o); }

  var TL = new T.TextureLoader();
  function tex(u, rep_) { var t = TL.load(u); if (rep_) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }
  var TX = { clod: tex('tex/clod.jpg', true), yamskin: tex('tex/t_yamskin.jpg', true), yamflesh: tex('tex/t_yamflesh.jpg', true), spudskin: tex('tex/t_spudskin.jpg', true), salt: tex('tex/t_salt.jpg', true) };
  /* ================= 幾何 ================= */
  function blockGeo(seed, rr, amp, cuts) {
    var R = rng(seed), g = new T.BoxGeometry(1, 1, 1, 5, 5, 5), p = g.attributes.position, nrm = g.attributes.normal;
    rr = rr || 0.17; amp = amp || 0.1; var inner = 0.5 - rr, c = V(0, 0, 0), v = V(0, 0, 0), n = V(0, 0, 0);
    var bumps = []; for (var i = 0; i < 7; i++) bumps.push([V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), (R() - 0.4) * amp]);
    /* 幾個斜切面：像掰開的乾土塊，有稜有角 */
    var planes = []; for (i = 0; i < (cuts == null ? 5 : cuts); i++) { var pn = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); planes.push([pn, 0.4 + 0.13 * R()]); }
    for (i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(clamp(v.x, -inner, inner), clamp(v.y, -inner, inner), clamp(v.z, -inner, inner));
      n.copy(v).sub(c); if (n.lengthSq() < 1e-9) n.set(0, 0, 1); n.normalize();
      var d = 0; for (var b = 0; b < bumps.length; b++) d += bumps[b][1] * Math.max(0, n.dot(bumps[b][0]));
      v.copy(c).addScaledVector(n, rr + d);
      for (b = 0; b < planes.length; b++) { var over = v.dot(planes[b][0]) - planes[b][1]; if (over > 0) { v.addScaledVector(planes[b][0], -over); n.addScaledVector(planes[b][0], 1.6).normalize(); } }
      p.setXYZ(i, v.x, v.y, v.z); nrm.setXYZ(i, n.x, n.y, n.z);
    }
    return g;
  }
  function ellip(rx, ry, rz, seg) { var g = new T.SphereGeometry(1, seg || 20, ((seg || 20) * 0.7) | 0); g.scale(rx, ry, rz); return g; }
  function gridGeo(nu, nv, fn, closeU) {
    var pos = [], col = [], idx = [], cu = closeU ? nu : nu + 1, o = { p: V(0, 0, 0), c: null };
    for (var j = 0; j <= nv; j++) for (var i = 0; i < cu; i++) { o.c = null; fn(i / nu, j / nv, o); pos.push(o.p.x, o.p.y, o.p.z); if (o.c) col.push(o.c.r, o.c.g, o.c.b); }
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var a = j * cu + i, b = j * cu + (i + 1) % cu, c = (j + 1) * cu + i, d = (j + 1) * cu + (i + 1) % cu; idx.push(a, d, b, a, c, d); }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    if (col.length) g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function radialTex(stops) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 128; var g = cv.getContext('2d');
    var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(cv);
  }
  function canvasTex(w, h, draw) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); var t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
  /* 一團一團鼓鼓的立體形狀（煙、鹽殼用） */
  function lumpGeo(seed, amp, seg_) {
    var R = rng(seed), g = new T.SphereGeometry(1, seg_ || 16, 12), p = g.attributes.position, v = V(0, 0, 0), bumps = [];
    for (var i = 0; i < 7; i++) bumps.push([V(R() - 0.5, R() - 0.3, R() - 0.5).normalize(), 0.25 + R() * (amp || 0.5)]);
    for (i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); var d = 0; for (var b = 0; b < bumps.length; b++) { var k = Math.max(0, v.dot(bumps[b][0])); d = Math.max(d, bumps[b][1] * Math.pow(k, 5)); } v.multiplyScalar(0.72 + d); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  }
  /* 把每個面的角各自推一點：皺皺的鋁箔（平面著色） */
  function crinkle(g, amp) {
    if (g.index) g = g.toNonIndexed(); var p = g.attributes.position, v = V(0, 0, 0);
    for (var i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); var h = Math.sin(Math.round(v.x * 40) * 12.9898 + Math.round(v.y * 40) * 78.233 + Math.round(v.z * 40) * 37.719) * 43758.5453; h = h - Math.floor(h); v.multiplyScalar(1 + amp * (h - 0.5) * 2); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  }
  /* 煙：一朵一朵立體的雲團，往上飄、變大、最後縮掉；dx/dz 是被風吹的方向 */
  var PUFFS = null;
  function Smoke(parent, n, o) {
    if (!PUFFS) PUFFS = [lumpGeo(301, 0.5), lumpGeo(302, 0.55), lumpGeo(303, 0.45)];
    this.list = []; this.o = o; this.k = 0; this.dark = 0;
    this.mat = paint({ color: 0xf6f3ef, flat: 0.45, rimK: 0 }); this.line = hull({ w: 1.0, color: 0xa39a94 });
    for (var i = 0; i < n; i++) { var s = new T.Group(); s.add(new T.Mesh(PUFFS[i % 3], this.mat)); s.add(new T.Mesh(PUFFS[i % 3], this.line)); s.userData.ph = i / n; s.userData.sd = (i * 2.399) % 6.283; parent.add(s); this.list.push(s); }
  }
  Smoke.prototype.update = function (t) {
    var o = this.o, k = this.k, life = o.life || 4.2, g = 1 - 0.42 * this.dark;
    this.mat.uniforms.uColor.value.setRGB(0.965 * g, 0.953 * g, 0.937 * g);
    this.list.forEach(function (s) {
      if (k <= 0.001) { s.visible = false; return; } s.visible = true;
      var a = (t / life + s.userData.ph) % 1, sd = s.userData.sd;
      var sway = Math.sin(a * 4.5 + sd) * 5 * a * o.sz;
      s.position.set(o.x + sway + o.dx * a * (0.4 + a), o.y + o.rise * a * (0.55 + 0.45 * a), o.z + Math.cos(sd) * 3 * a * o.sz + o.dz * a * (0.4 + a));
      var sc = (4.2 + 9.5 * Math.pow(a, 0.75)) * o.sz * (0.7 + 0.3 * k) * back(seg(a, 0, 0.14)) * (1 - ease(seg(a, 0.62, 1)));
      s.scale.setScalar(Math.max(0.001, sc)); s.rotation.set(sd + a * 0.8, sd * 2 + a * 1.4, 0);
    });
  };

  /* ================= 場景 ================= */
  var scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 20, 2500), world = new T.Group(); scene.add(world);
  renderer.setClearColor(0xffffff, 0);
  var R0 = rng(20270117);

  /* ---- 地面：一塊有起伏的圓形田土（含圓坑＋東北斜坡），上面的土塊、小草都是立體的 ---- */
  var GR = 88, GD = 38, NU = 176, NVT = 54, NVS = 12;
  function rOut(th) { return GR + 5 * Math.sin(3 * th + 1) + 3.5 * Math.sin(5 * th + 0.4) + 2 * Math.sin(9 * th); }
  function bump(x, z) { var r = Math.sqrt(x * x + z * z); return sstep(47, 64, r) * (1.9 * Math.sin(x * 0.075 + 1.3) * Math.cos(z * 0.068 + 0.4) + 1.0 * Math.sin(x * 0.17 + z * 0.13 + 2.0)); }
  function groundH(x, z, k, rk) {
    var r = Math.sqrt(x * x + z * z);
    var pit = -25 * k * (1 - sstep(27.5, 31.5, r));
    var ramp = 0; if (z > 0) ramp = -25 * k * rk * (1 - seg(z, 24, 64)) * (1 - sstep(10.5, 14.5, Math.abs(x)));
    return Math.min(pit, ramp) + bump(x, z);
  }
  var SAND = C(0xe2c79e), SAND2 = C(0xd3b488), DEEP = C(0x8f6844), SIDE = C(0xab7c53), SIDE2 = C(0x83603f), tc = C(0);
  function groundPoint(u, v, k, o, rk) {
    var th = u * 2 * PI, ro = rOut(th), vt = NVT / (NVT + NVS);
    if (v <= vt + 1e-6) {
      var r = ro * Math.pow(v / vt, 0.85), x = r * Math.sin(th), z = r * Math.cos(th), h = groundH(x, z, k, rk == null ? 1 : rk);
      var edge = sstep(0.9, 1, r / ro); o.p.set(x, h - 4 * edge * edge, z);
      var nz = 0.5 + 0.5 * Math.sin(x * 0.09 + 1.3) * Math.cos(z * 0.11 + 0.4);
      tc.copy(SAND).lerp(SAND2, nz * 0.6); tc.lerp(DEEP, clamp(-(h - bump(x, z)) / 25, 0, 1) * 0.85); o.c = tc;
    } else {
      var s = (v - vt) / (1 - vt), a = s * PI / 2, rr = ro * Math.pow(Math.cos(a), 0.55), wob = 1 + 0.03 * Math.sin(th * 7 + s * 5);
      o.p.set(rr * wob * Math.sin(th), -4 - (GD - 4) * Math.sin(a), rr * wob * Math.cos(th)); tc.copy(SIDE).lerp(SIDE2, s); o.c = tc;
    }
  }
  var groundGeo = gridGeo(NU, NVT + NVS, function (u, v, o) { groundPoint(u, v, 0, o); }, true);
  var groundMat = paint({ vc: true, clay: true, smooth: true, clip: true, world: true, rimK: 0.25, capK: 0.92, ground: true });
  var ground = new T.Mesh(groundGeo, groundMat); world.add(ground);
  var groundHull = new T.Mesh(groundGeo, hull({ w: 1.8, clip: true })); world.add(groundHull);
  var curDig = -1, go_ = { p: V(0, 0, 0), c: null };
  function setDig(k, rk) {
    k = Math.round(k * 200) / 200; rk = Math.round(rk * 100) / 100; var key = k + rk * 10; if (key === curDig) return; curDig = key;
    var pos = groundGeo.attributes.position, col = groundGeo.attributes.color, cu = NU, i, j, n = 0;
    for (j = 0; j <= NVT; j++) for (i = 0; i < cu; i++) { n = j * cu + i; groundPoint(i / NU, j / (NVT + NVS), k, go_, rk); pos.setXYZ(n, go_.p.x, go_.p.y, go_.p.z); col.setXYZ(n, go_.c.r, go_.c.g, go_.c.b); }
    pos.needsUpdate = true; col.needsUpdate = true; groundGeo.computeVertexNormals();
  }
  /* 地上散落的小土塊、小石子（立體） */
  var PILE = V(-60, 0, -25), HEAP = V(52, 0, -50), WOOD = V(48, 0, 39), BUCKET = V(-46, 0, 54);
  function makeScatter() {
    var R = rng(4411), list = [], tries = 0;
    while (list.length < 46 && tries++ < 900) {
      var a = R() * 2 * PI, r = 49 + (rOut(a) - 58) * Math.sqrt(R()), x = r * Math.sin(a), z = r * Math.cos(a);
      if (Math.abs(x) < 17 && z > 0) continue;
      if (Math.hypot(x - PILE.x, z - PILE.z) < 22 || Math.hypot(x - HEAP.x, z - HEAP.z) < 22 || Math.hypot(x - WOOD.x, z - WOOD.z) < 19 || Math.hypot(x - BUCKET.x, z - BUCKET.z) < 13) continue;
      var s = R() < 0.2 ? 5 + 3 * R() : 1.6 + 2.6 * R(); list.push([x, z, s, R(), R(), R()]);
    }
    var mat = paint({ clay: true, clip: true, capK: 0.86, map: TX.clod }), geo = blockGeo(61, 0.2, 0.15, 4);
    var im = new T.InstancedMesh(geo, mat, list.length), ih = new T.InstancedMesh(geo, hull({ w: 1.2, clip: true }), list.length), m = new T.Matrix4(), q = new T.Quaternion(), c = C(0);
    list.forEach(function (p, i) { q.setFromEuler(new T.Euler(p[3] * 6, p[4] * 6, p[5] * 6)); m.compose(V(p[0], bump(p[0], p[1]) + p[2] * 0.28, p[1]), q, V(p[2] * 1.2, p[2] * 0.85, p[2])); im.setMatrixAt(i, m); ih.setMatrixAt(i, m); c.copy(PAL[i % PAL.length]).multiplyScalar(0.86 + 0.14 * p[3]); im.setColorAt(i, c); });
    im.frustumCulled = ih.frustumCulled = false; world.add(im); world.add(ih);
    /* 小草：一撮 5 片彎彎的葉子 */
    var blade = new T.ConeGeometry(1.25, 13, 5, 6); blade.translate(0, 6.5, 0); var bp = blade.attributes.position;
    for (var i = 0; i < bp.count; i++) { var y = bp.getY(i) / 13; bp.setX(i, bp.getX(i) + y * y * 4.2); bp.setZ(i, bp.getZ(i) * 0.45); } blade.computeVertexNormals();
    var gm = [paint({ color: 0x7fae4f, rimK: 0.3, clip: true }), paint({ color: 0x9cc05c, rimK: 0.3, clip: true })];
    [[60, 2.25], [74, 2.75], [80, 0.98], [70, 4.2], [80, 5.45], [76, 3.62], [82, 1.72], [57, 5.85], [66, 0.5]].forEach(function (g, i) {
      var tuft = new T.Group(), th = g[1], r = g[0], x = r * Math.sin(th), z = r * Math.cos(th); tuft.position.set(x, bump(x, z) - 0.6, z);
      for (var b = 0; b < 5; b++) { var bl = new T.Group(); bl.add(new T.Mesh(blade, gm[b % 2])); bl.add(new T.Mesh(blade, hull({ w: 1.1, clip: true }))); bl.rotation.set(0, b * 1.257 + i, 0.12 + 0.1 * (b % 3)); bl.scale.setScalar(0.62 + 0.38 * ((b * 7 + i) % 4) / 3); tuft.add(bl); }
      world.add(tuft);
    });
  }
  /* 底下的柔和影子 */
  var shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: radialTex([[0, 'rgba(90,60,40,.34)'], [0.6, 'rgba(90,60,40,.2)'], [1, 'rgba(90,60,40,0)']]), transparent: true, depthWrite: false }));
  shadow.rotation.x = -PI / 2; shadow.scale.set(266, 266, 1); shadow.position.y = -GD - 5; world.add(shadow);
  /* ---- 土塊 ---- */
  var ROW_R = [37.5, 36.6, 34.6, 31.4, 26.8, 20.6, 12.6], ROW_Y = [5, 15, 24, 32, 40, 48, 55.6], ROW_H = [10, 10, 8.2, 8.2, 8.2, 8.2, 7.6], ROW_D = [15, 15, 15, 14.5, 14, 13, 11], NR = 7;
  var PAL = [0xe2bd88, 0xd6ae78, 0xe6c492, 0xcfa46c, 0xdcb47e, 0xcba878].map(C);
  var SCORCH = C(0xb86a42), ASH = C(0xdcd5cc), ASH2 = C(0xc9c0b6), HOTLINE = C(0xcf4a18), LINEC = C(LINE);
  var blocks = [];
  (function () {
        for (var r = 0; r < NR; r++) {
      var rc = ROW_R[r], door = r < 2, a0 = door ? Math.asin(12.5 / rc) + 0.03 : 0, span = 2 * PI - 2 * a0;
      var n = Math.round(span * rc / 11.2), stepA = span / n, w = stepA * rc * 0.99;
      var tilt = Math.atan2((r > 0 ? ROW_R[r - 1] : rc + 0.9) - (r < NR - 1 ? ROW_R[r + 1] : rc - 8), (r > 0 && r < NR - 1) ? ROW_Y[r + 1] - ROW_Y[r - 1] : 9);
      var wts = [], wsum = 0, acc = 0; for (var i = 0; i < n; i++) { wts.push(0.8 + 0.45 * R0()); wsum += wts[i]; }
      for (i = 0; i < n; i++) {
        var aw = wts[i] / wsum * span, th = (door ? a0 : r * 0.37 + (r % 2 ? 0.2 : 0)) + acc + aw / 2; acc += aw; w = aw * rc * 0.99;
        var q = new T.Quaternion().setFromEuler(new T.Euler(-tilt, th, (R0() - 0.5) * 0.12, 'YXZ'));
        var pr = 17 * Math.sqrt(R0()), pa = R0() * 2 * PI;
        blocks.push({
          row: r, th: th, home: V(rc * Math.sin(th), ROW_Y[r], rc * Math.cos(th)), q: q, s: V(w * (0.95 + R0() * 0.06), ROW_H[r] * (0.98 + R0() * 0.08), ROW_D[r]),
          pal: PAL[(R0() * PAL.length) | 0].clone(), pile: V(PILE.x + pr * Math.cos(pa), 4.5 + (1 - pr / 17) * 20 * R0(), PILE.z + pr * Math.sin(pa)),
          pq: new T.Quaternion().setFromEuler(new T.Euler(R0() * 6, R0() * 6, R0() * 6)), rnd: R0(), rnd2: R0()
        });
      }
    }
    var N = blocks.length;
    /* 堆的順序：由下往上；挖出的順序、燒透的順序：打散 */
    blocks.forEach(function (b, i) { b.bo = i / N; });
    var o1 = blocks.map(function (b, i) { return i; }).sort(function (a, b) { return blocks[a].rnd - blocks[b].rnd; }); o1.forEach(function (bi, k) { blocks[bi].po = k / N; });
    var o2 = blocks.map(function (b, i) { return i; }).sort(function (a, b) { return (blocks[a].row * 0.09 + blocks[a].rnd2 * 0.75) - (blocks[b].row * 0.09 + blocks[b].rnd2 * 0.75); }); o2.forEach(function (bi, k) { blocks[bi].ho = k / N; });
  })();
  /* 碎土塊落點（封窯後）與撥開後落點（開窯） */
  function rubbleSpot(R) { var r = 40 * Math.sqrt(R()), a = R() * 2 * PI, top = 4 + 19 * Math.sqrt(Math.max(0, 1 - r * r / 1600)); return V(r * Math.sin(a), 3 + (top - 3) * Math.pow(R(), 0.6), r * Math.cos(a)); }
  function spreadSpot(R) { var a = PI + (R() - 0.5) * 3.3, r = 44 + 22 * R(); return V(r * Math.sin(a), 2.5 + 3 * R(), r * Math.cos(a)); }
  blocks.forEach(function (b) { b.rub = rubbleSpot(R0); b.spr = spreadSpot(R0); if (b.row >= NR - 2) { var a = PI + (b.rnd - 0.5) * 3.0, r = 52 + 13 * b.rnd2; b.spr.set(r * Math.sin(a), 3, r * Math.cos(a)); } });
  var RUB = []; for (var ri = 0; ri < 120; ri++) RUB.push({ rub: rubbleSpot(R0), spr: spreadSpot(R0), q: new T.Quaternion().setFromEuler(new T.Euler(R0() * 6, R0() * 6, R0() * 6)), s: 5.2 + R0() * 2.6, col: R0() < 0.6 ? ASH2.clone().lerp(SCORCH, R0() * 0.5) : PAL[(R0() * 6) | 0].clone(), rnd: R0() });

  var clayMat = paint({ clay: true, clip: true, capK: 0.86, map: TX.clod });
  var geos = [blockGeo(11), blockGeo(23), blockGeo(37)], groups = [[], [], []];
  blocks.forEach(function (b, i) { b.g = i % 3; b.i = groups[b.g].length; groups[b.g].push(b); });
  var IM = groups.map(function (gl, gi) {
    var im = new T.InstancedMesh(geos[gi], clayMat, gl.length), ih = new T.InstancedMesh(geos[gi], hull({ w: 1.5, clip: true, color: 0xffffff }), gl.length);
    im.frustumCulled = ih.frustumCulled = false; gl.forEach(function (b, i) { im.setColorAt(i, b.pal); ih.setColorAt(i, LINEC); });
    world.add(im); world.add(ih); return [im, ih];
  });
  var rubIM = new T.InstancedMesh(blockGeo(51, 0.2, 0.14, 4), clayMat, RUB.length), rubIH = new T.InstancedMesh(rubIM.geometry, hull({ w: 1.2, clip: true }), RUB.length);
  rubIM.frustumCulled = rubIH.frustumCulled = false; RUB.forEach(function (r, i) { rubIM.setColorAt(i, r.col); }); world.add(rubIM); world.add(rubIH);

  /* ---- 窯內暗面（縫隙看進去的顏色；燒窯時透紅） ---- */
  var coreMat = paint({ color: 0x4a2a16, flat: 0.55, rimK: 0, clip: true, capK: 0, hole: V(12.5, 8.5, -40) });
  var core = (function () {
    var pts = []; for (var i = 0; i <= 28; i++) { var y = i / 28 * 57, j = 0; while (j < NR - 2 && ROW_Y[j + 1] < y) j++; var r = lerp(ROW_R[j], ROW_R[j + 1], clamp((y - ROW_Y[j]) / (ROW_Y[j + 1] - ROW_Y[j]), -0.6, 1.25)) - 3.2; pts.push(new T.Vector2(Math.max(6.5, r), y)); }
    return new T.Mesh(new T.LatheGeometry(pts, 48), coreMat);
  })(); world.add(core);

  /* ---- 火、柴、煙 ---- */
  makeScatter();
  var fire = new T.Group(); fire.position.set(0, -24, 0); world.add(fire);
  var flames = [], sparks = [];
  (function () {
    /* 火舌：立體的水滴形，往一邊彎；外橘紅、中橘黃、內亮黃三層 */
    function tongue(sx, sy, bend) {
      var pts = []; for (var i = 0; i <= 18; i++) { var t = i / 18; pts.push(new T.Vector2(Math.max(0.01, Math.sin(Math.pow(t, 0.8) * PI) * Math.pow(1 - t, 0.55) * sx * 1.25), t * sy)); }
      var g = new T.LatheGeometry(pts, 14), p = g.attributes.position; for (i = 0; i < p.count; i++) { var ty = p.getY(i) / sy; p.setX(i, p.getX(i) + bend * sx * Math.sin(ty * PI * 1.15) * ty * 1.6); } g.computeVertexNormals(); return g;
    }
    var mats = [paint({ color: 0xf2661c, flat: 1, emis: 0x220800, rimK: 0 }), paint({ color: 0xfaa22c, flat: 1, emis: 0x1c0a00, rimK: 0 }), paint({ color: 0xffe680, flat: 1, emis: 0x141000, rimK: 0 })];
    var R = rng(77);
    [[5, 8.5, 8.2, 32, 15, 0], [4, 4.6, 6.4, 24, 10, 1], [2, 1.6, 4.6, 16, 6, 2]].forEach(function (L) {
      for (var i = 0; i < L[0]; i++) {
        var a = i / L[0] * 2 * PI + L[5] * 0.7, h = L[3] + L[4] * R(), f = new T.Group(), geo = tongue(L[2], h, (R() - 0.5) * 0.9);
        f.add(new T.Mesh(geo, mats[L[5]])); if (L[5] === 0) f.add(new T.Mesh(geo, hull({ color: 0xb84a12, w: 1.3 })));
        f.position.set(L[1] * Math.sin(a), 0, L[1] * Math.cos(a)); f.userData = { a: a, ph: R() * 6.28, lean: L[5] === 0 ? 0.2 : (L[5] === 1 ? 0.1 : 0.03) }; fire.add(f); flames.push(f);
      }
    });
    var sg = new T.OctahedronGeometry(1, 0);
    for (var i = 0; i < 7; i++) { var s = new T.Mesh(sg, mats[i % 2 + 1]); s.userData.ph = i / 7; fire.add(s); sparks.push(s); }
  })();
  var logMat = pm(0x8a5a34), logEnd = pm(0xe2c08c, { flat: 0.6 }), charMat = pm(0x3a2a22);
  function makeLog(len, r, mat) { var g = M(new T.CylinderGeometry(r, r * 1.08, len, 9), mat || logMat, { w: 1.3 }); var e = new T.Mesh(new T.CircleGeometry(r * 0.82, 9), logEnd); e.rotation.x = -PI / 2; e.position.y = len / 2 + 0.05; g.add(e); var e2 = e.clone(); e2.rotation.x = PI / 2; e2.position.y = -len / 2 - 0.05; g.add(e2); return g; }
  var pitLogs = new T.Group(); world.add(pitLogs);
  [[0, 0.5, -3], [2, -0.6, 3], [-3, 1.4, 6]].forEach(function (L, i) { var l = makeLog(30, 2.6, i === 2 ? logMat : charMat); l.rotation.set(0.08 * (i - 1), L[1], PI / 2, 'YXZ'); l.position.set(L[0], -22.3 + i * 2.1, L[2]); pitLogs.add(l); });
  var woodPile = new T.Group(); woodPile.position.set(48, 0, 39); world.add(woodPile);
  [[0, 3, 0, 0.3], [0, 3, 6.4, 0.36], [0, 3, -6.2, 0.25], [1, 8.4, 3, 0.4], [-1, 8.4, -3.2, 0.2], [0, 13.6, 0, 0.33]].forEach(function (L) { var l = makeLog(30, 3, logMat); l.rotation.set(0, L[3] + 1.0, PI / 2, 'YXZ'); l.position.set(L[0], L[1], L[2]); woodPile.add(l); });
  var feedLog = makeLog(30, 2.8, logMat); world.add(feedLog);
  var outLogs = [makeLog(26, 2.6, charMat), makeLog(24, 2.4, charMat)]; outLogs.forEach(function (l) { world.add(l); });
  var smoke = new Smoke(world, 9, { x: 0, y: 56, z: 0, rise: 82, sz: 1.2, dx: -6, dz: -50, life: 4.6 });
  var wisp = new Smoke(world, 4, { x: 26, y: 23, z: 14, rise: 36, sz: 0.42, dx: -3, dz: -14, life: 2.6 });
  var steam = new Smoke(world, 5, { x: 0, y: 59, z: 0, rise: 40, sz: 0.62, dx: 0, dz: -10, life: 1.5 });
  var bucketSteam = new Smoke(world, 4, { x: BUCKET.x, y: 16, z: BUCKET.z, rise: 34, sz: 0.5, dx: 0, dz: -10, life: 1.8 });
  /* 水桶（只裝水） */
  var bucket = new T.Group(); bucket.position.set(-46, 0, 54); world.add(bucket);
  (function () {
    var pts = [[0.01, 0], [8.2, 0], [10.6, 17], [9.6, 17], [7.6, 1.6], [0.01, 1.6]].map(function (p) { return new T.Vector2(p[0], p[1]); });
    bucket.add(M(new T.LatheGeometry(pts, 22), pm(0x7fb7d6, { rimK: 0.6 }), { w: 1.4 }));
    var wtr = new T.Mesh(new T.CircleGeometry(9.7, 22), pm(0xbfe6f5, { flat: 0.8, rimK: 0 })); wtr.rotation.x = -PI / 2; wtr.position.y = 14.2; bucket.add(wtr);
    var hd = M(new T.TorusGeometry(10.4, 0.7, 6, 22, PI), pm(0x8b8f94), { w: 1.0 }); hd.position.y = 16.6; hd.rotation.x = -0.5; bucket.add(hd);
  })();
  var drop = M(ellip(2.4, 3.2, 2.4, 12), pm(0x8fd0ee, { flat: 0.5 }), { w: 1.1, color: 0x2f6f95 }); world.add(drop);
  /* 鋤頭 */
  var hoe = new T.Group(), hoePivot = new T.Group(); hoe.add(hoePivot); world.add(hoe);
  (function () {
    var h = M(new T.CylinderGeometry(1.6, 1.9, 84, 8), pm(0xc49a62), { w: 1.3 }); h.position.y = -42; hoePivot.add(h);
    var bl = M(blockGeo(5, 0.12, 0.02), pm(0x8b9299, { rimK: 0.8 }), { w: 1.3 }); bl.scale.set(15, 3, 19); bl.position.set(0, -83, 9); bl.rotation.x = 0.22; hoePivot.add(bl);
  })();

  /* ---- 細土土丘 ---- */
  var mound = new T.Group(); world.add(mound);
  var moundMat = paint({ color: 0x9a683f, clay: true, smooth: true, clip: true, world: true, rimK: 0.35, capK: 0.93 });
  (function () {
    var g = gridGeo(72, 22, function (u, v, o) { var th = u * 2 * PI, a = v * PI / 2, lump = 1 + 0.035 * Math.sin(th * 5 + 1) * Math.sin(a * 3) + 0.03 * Math.sin(th * 9 + a * 4); var dth = th > PI ? th - 2 * PI : th, rr = (56 + 15 * Math.exp(-dth * dth / 0.16)) * Math.sin(a) * lump; o.p.set(rr * Math.sin(th), 34 * Math.pow(Math.cos(a), 0.85) * lump, rr * Math.cos(th)); }, true);
    mound.add(new T.Mesh(g, moundMat)); mound.add(new T.Mesh(g, hull({ w: 1.8, clip: true })));
  })();
  var patch = M(ellip(9, 4.5, 9, 14), pm(0xa87548, { clay: true, smooth: true }), { w: 1.3 }); patch.position.set(26, 23.5, 14); world.add(patch);

  /* ---- 挖出來的細土堆（封窯時拿來蓋） ---- */
  var heap = new T.Group(); heap.position.copy(HEAP); world.add(heap);
  (function () {
    var g = gridGeo(40, 12, function (u, v, o) { var th = u * 2 * PI, a = v * PI / 2, lump = 1 + 0.06 * Math.sin(th * 4 + 1) * Math.sin(a * 3) + 0.04 * Math.sin(th * 7 + a * 4); o.p.set(21 * Math.sin(a) * lump * Math.sin(th), 13 * Math.pow(Math.cos(a), 0.9) * lump - 1, 19 * Math.sin(a) * lump * Math.cos(th)); }, true);
    heap.add(new T.Mesh(g, moundMat)); heap.add(new T.Mesh(g, hull({ w: 1.6, clip: true })));
  })();

  /* ---- 食材：全部是立體模型。包好的（坑裡）＋打開的（竹篩上） ---- */
  function add(g, geo, mat, x, y, z, rx, ry, rz, line) { var m = M(geo, mat, line === undefined ? { w: 1.2 } : line); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m; }
  function pmt(c, map, o) { o = o || {}; o.color = c; o.map = map; if (o.texK == null) o.texK = 1; return paint(o); }
  var FM = {
    foil: pm(0xe3e8ec, { rimK: 1.0 }), foilIn: pm(0xcfd6dc, { rimK: 0.6, side: T.DoubleSide }),
    yam: pmt(0xf0d6d2, TX.yamskin, { rimK: 0.5 }), yamIn: pmt(0xffffff, TX.yamflesh, { rimK: 0.2, flat: 0.35, side: T.DoubleSide, texS: 0.09 }), yamFl: pmt(0xffffff, TX.yamflesh, { flat: 0.3 }),
    spud: pmt(0xf2e6cf, TX.spudskin, { rimK: 0.5 }), spudIn: pm(0xf6e3a0, { flat: 0.35, side: T.DoubleSide }),
    corn: pm(0xffd23f, { rimK: 0.5, flat: 0.55 }), cornEnd: pm(0xf3e3b2, { flat: 0.5 }), cornCore: pm(0xd9b56c, { flat: 0.5 }),
    stem: pm(0xf6eedb, { rimK: 0.5 }), cap: pm(0xc08c56, { rimK: 0.6 }),
    salt: pmt(0xffffff, TX.salt, { rimK: 0.3 }), fish: pm(0xaeb9c0, { rimK: 0.9 }), fishBelly: pm(0xe9edee, { rimK: 0.6 }), fishFin: pm(0x7e8c95, { side: T.DoubleSide }), fishMeat: pm(0xfbf5ea, { flat: 0.4 }), dark: pm(0x2c1a10, { flat: 1 }), white: pm(0xffffff, { flat: 1 }),
    shrimpVC: pm(0xffffff, { vc: true, rimK: 0.9 }), shrimp2: pm(0xdd4f28, { rimK: 0.5 }), shrimpFan: pm(0xf4683a, { rimK: 0.6 }), shrimpLeg: pm(0xf58a5c, { flat: 0.4 }),
    fishSkin: pm(0xffffff, { vc: true, rimK: 0.45 }), fishFin2: pm(0x8f9c98, { rimK: 0.6 }), saltIn: pmt(0xffffff, TX.salt, { rimK: 0.3, side: T.DoubleSide }),
    skin: pm(0xdc8d34, { rimK: 0.9 }), skin2: pm(0xc5742a, { rimK: 0.7 }), glaze: pm(0xedae52, { flat: 0.55 }), bone: pm(0xf6ead4),
    news: pmt(0xffffff, canvasTex(128, 128, function (g, w, h) { g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#8d877c'; for (var c = 0; c < 2; c++) for (var y = 8; y < h - 4; y += 6) { if (y % 42 < 7) { g.fillRect(6 + c * 64, y, 40, 3.4); continue; } g.fillRect(6 + c * 64, y, 22 + ((y * 7 + c * 13) % 30), 1.6); } g.fillStyle = '#b9b2a4'; g.fillRect(84, 60, 34, 26); }), { rimK: 0.3, texS: 2 }),
    rope: pm(0xb58a54, { flat: 0.4 }), paper: pm(0xddd2bb, { rimK: 0.3, side: T.DoubleSide }),
    tray: pmt(0xffffff, canvasTex(64, 64, function (g, w, h) { g.fillStyle = '#c9a063'; g.fillRect(0, 0, w, h); for (var j = 0; j < 4; j++) for (var i = 0; i < 4; i++) { var hz = (i + j) % 2; g.fillStyle = hz ? '#e3bf80' : '#d6ad6c'; if (hz) g.fillRect(i * 16, j * 16 + 2, 16, 12); else g.fillRect(i * 16 + 2, j * 16, 12, 16); } }), { planar: 0.11, rimK: 0.3 }), trayRim: pm(0xb5884c, { rimK: 0.5 })
  };
  var LN = { foil: { w: 1.2, color: 0x66707a }, soft: { w: 1.1 } };
  /* 皺鋁箔：整團（包起來）或一個小船（半開） */
  function foilLump(rx, ry, rz, seed) { var g = crinkle(new T.IcosahedronGeometry(1, 2), 0.13); g.rotateY(seed); g.scale(rx, ry, rz); var grp = new T.Group(); grp.add(new T.Mesh(g, FM.foil)); grp.add(new T.Mesh(ellip(rx * 0.97, ry * 0.97, rz * 0.97, 16), hull(LN.foil))); grp.position.y = ry; return grp; }
  function foilBoat(rx, ry, rz, cover, seed) {
    var base = new T.SphereGeometry(1, 13, 7, 0, 2 * PI, PI * (1 - cover), PI * cover), g = crinkle(base.clone(), 0.1); g.rotateY(seed); g.scale(rx, ry, rz); base.rotateY(seed); base.scale(rx, ry, rz);
    var grp = new T.Group(); grp.add(new T.Mesh(g, FM.foilIn)); grp.add(new T.Mesh(base, hull(LN.foil))); grp.position.y = ry; return grp;
  }
  var cornGeo = null, shrimpParts = null;
  var FOOD = {
    /* 地瓜：整條；打開＝掰成兩半露出金黃的肉 */
    yam: function (open) {
      var g = new T.Group(), pts = [], i; for (i = 0; i <= 16; i++) { var t = i / 16; pts.push(new T.Vector2(Math.max(0.01, 4.3 * Math.pow(Math.sin(t * PI), 0.6) * (1 + 0.12 * Math.sin(t * 7))), (t - 0.5) * 17)); }
      if (!open) { add(g, new T.LatheGeometry(pts, 16), FM.yam, 0, 4.3, 0, 0, 0, PI / 2); return g; }
      var sh = new T.Shape(); pts.forEach(function (p, k) { if (k) sh.lineTo(p.x, p.y); else sh.moveTo(p.x, p.y); }); for (i = pts.length - 1; i >= 0; i--) sh.lineTo(-pts[i].x, pts[i].y);
      var face = new T.ShapeGeometry(sh, 6); face.rotateY(PI / 2);
      [-1, 1].forEach(function (sg) {
        var half = new T.Group(); add(half, new T.LatheGeometry(pts, 14, 0, PI), FM.yam); half.add(new T.Mesh(face, FM.yamIn));
        var fl = lumpGeo(40 + sg, 0.35, 14); fl.scale(1.5, 3.2, 7.2); add(half, fl, FM.yamFl, -0.5, 0, 0, 0, 0, 0, { w: 1.0, color: 0xb8691c });
        half.rotation.set(0, 0, -PI / 2); var w = new T.Group(); w.add(half); w.position.set(sg * 0.6, 3.7, sg * 4.1); w.rotation.set(sg * 0.42, sg * 0.16, 0); g.add(w);
      });
      return g;
    },
    /* 馬鈴薯：整顆；打開＝一顆整的＋一顆切半 */
    spud: function (open) {
      var g = new T.Group(), body = lumpGeo(52, 0.12, 18); body.scale(7.2, 5.4, 5.9);
      if (!open) { add(g, body, FM.spud, 0, 4.4, 0); return g; }
      add(g, body, FM.spud, -2.5, 4.4, -1.5, 0, 0.4, 0);
      var half = new T.Group(), hs = new T.SphereGeometry(1, 18, 9, 0, 2 * PI, 0, PI / 2); hs.scale(5.2, 4.2, 4.6); add(half, hs, FM.spud); var cut = new T.Mesh(new T.CircleGeometry(1, 18), FM.spudIn); cut.scale.set(5.05, 4.5, 1); cut.rotation.x = PI / 2; half.add(cut);
      half.position.set(5, 4.2, 4); half.rotation.set(PI * 0.62, 0.3, 0.2); g.add(half); return g;
    },
    /* 玉米（折半）：一粒一粒是真的凸起 */
    corn: function () {
      if (!cornGeo) cornGeo = gridGeo(84, 40, function (u, v, o) { var k = Math.pow(Math.abs(Math.sin(u * 14 * PI)), 0.45) * Math.pow(Math.abs(Math.sin(v * 9 * PI)), 0.45), tip = 1 - 0.42 * sstep(0.62, 1, v) - 0.1 * (1 - sstep(0, 0.06, v)), r = 3.3 * tip * (0.86 + 0.2 * k), a = -u * 2 * PI; o.p.set((v - 0.5) * 12, r * Math.cos(a), r * Math.sin(a)); }, true);
      var g = new T.Group(); add(g, cornGeo, FM.corn, 0, 3.4, 0, 0, 0, 0, { w: 0.9, color: 0x9a6a14 });
      var e = new T.Mesh(new T.CircleGeometry(3.0, 16), FM.cornEnd); e.rotation.y = -PI / 2; e.position.set(-6.02, 3.4, 0); g.add(e); var c = new T.Mesh(new T.CircleGeometry(1.3, 12), FM.cornCore); c.rotation.y = -PI / 2; c.position.set(-6.06, 3.4, 0); g.add(c); return g;
    },
    /* 杏鮑菇：2 支 1 包 */
    shroom: function () {
      var g = new T.Group(), sp = [[0.01, 0], [2.9, 0.15], [3.3, 2.5], [2.7, 7], [2.3, 9.6]].map(function (p) { return new T.Vector2(p[0], p[1]); }), cp = lumpGeo(61, 0.1, 16); cp.scale(4.6, 2.6, 4.6);
      [[-1, 0.2, -2.4], [1, -0.25, 2.4]].forEach(function (q) { var one = new T.Group(); add(one, new T.LatheGeometry(sp, 14), FM.stem, 0, 0, 0); add(one, cp, FM.cap, 0, 10.2, 0); one.rotation.set(0, 0, -PI / 2 + 0.08); one.position.set(-5 + q[0], 3.3, q[2]); var w = new T.Group(); w.add(one); w.rotation.y = q[1]; g.add(w); });
      return g;
    },
    /* 吳郭魚（鹽殼）：側躺的整條魚，身體高、背鰭長、尾巴圓；包著＝鹽殼只露頭尾；打開＝鹽殼掀掉 */
    fish: function (open) {
      var g = new T.Group(), fz = new T.Group(); g.add(fz);
      var LEN = 20, YC = 2.3;
      function prof(s) { var h = 1.25 + 3.9 * Math.pow(Math.sin(PI * Math.pow(s, 0.82)), 0.85); if (s > 0.9) h *= Math.sqrt(Math.max(0, 1 - Math.pow((s - 0.9) / 0.1, 2))) * 0.82 + 0.18 * (1 - (s - 0.9) / 0.1); if (s < 0.04) h *= 0.55 + 0.45 * s / 0.04; return h; }
      function thick(s) { return 0.42 * prof(s) + 0.22; }
      function topY(s, z) { var h = prof(s) * (z < 0 ? 0.86 : 1), q = clamp(z / h, -0.98, 0.98); return YC + thick(s) * Math.sqrt(1 - q * q); }
      var cBack = C(0x566a66), cSide = C(0x93a7a1), cBelly = C(0xefe6d2), cBar = C(0x33423f), cHead = C(0x6f827c), tmpc = C(0);
      var body = gridGeo(26, 44, function (u, v, o) {
        var a = -u * 2 * PI, h = prof(v), t = thick(v), zz = h * Math.cos(a) * (Math.cos(a) > 0 ? 0.86 : 1);
        o.p.set((v - 0.5) * LEN, YC + t * Math.sin(a), -zz);
        var k = Math.cos(a); /* k=1 → z=-h 背；k=-1 → 腹 */
        tmpc.copy(cSide); if (k > 0) tmpc.lerp(cBack, Math.pow(k, 0.8)); else tmpc.lerp(cBelly, Math.pow(-k, 0.6));
        var bar = Math.pow(Math.max(0, Math.sin((v - 0.06) * 2 * PI * 7.5)), 3) * clamp(k * 1.2 + 0.8, 0, 1) * (v > 0.1 && v < 0.74 ? 1 : 0);
        tmpc.lerp(cBar, bar * 0.9); if (v > 0.76) tmpc.lerp(cHead, 0.45 * clamp((v - 0.76) / 0.06, 0, 1) * clamp(k + 0.9, 0, 1));
        o.c = tmpc;
      }, true);
      add(fz, body, FM.fishSkin, 0, 0, 0, 0, 0, 0, { w: 1.25 });
      function fin(pts, depth, mat, x, y, z, line) { var sh = new T.Shape(); pts.forEach(function (p, i) { if (i) sh.lineTo(p[0], p[1]); else sh.moveTo(p[0], p[1]); }); var eg = new T.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 1 }); eg.translate(0, 0, -depth / 2); eg.rotateX(-PI / 2); return add(fz, eg, mat, x, y, z, 0, 0, 0, line || { w: 1.1 }); }
      /* 背鰭：前段一根一根的硬棘，後段圓圓的軟鰭 */
      var dp = [[6.2, 0]], i; for (i = 0; i <= 9; i++) { var fx = 5.6 - i * 0.95; dp.push([fx + 0.1, 2.1 + 0.9 * Math.sin(i / 9 * PI * 0.6) + 0.55]); dp.push([fx - 0.42, 1.7 + 0.9 * Math.sin(i / 9 * PI * 0.6)]); }
      dp.push([-4.6, 3.6]); dp.push([-6.6, 3.9]); dp.push([-7.9, 3.0]); dp.push([-7.6, 1.2]); dp.push([-6.6, 0]);
      var df = fin(dp, 0.34, FM.fishFin, 0, YC, -3.55); df.rotation.z = 0;
      /* 尾鰭：圓圓的扇形 */
      fin([[0, 1.25], [-1.6, 2.6], [-4.0, 3.5], [-5.2, 2.4], [-5.6, 0], [-5.2, -2.4], [-4.0, -3.5], [-1.6, -2.6], [0, -1.25]], 0.3, FM.fishFin, -LEN / 2 + 0.5, YC, 0);
      /* 臀鰭、腹鰭 */
      fin([[-2.0, 0], [-3.0, -1.4], [-5.6, -2.9], [-7.4, -2.2], [-7.2, -0.6], [-6.4, 0]], 0.3, FM.fishFin, 0, YC, 3.25);
      fin([[2.6, 0], [1.4, -1.3], [-0.6, -2.5], [-0.2, -0.9], [0.6, 0]], 0.3, FM.fishFin, 0, YC, 4.15);
      /* 胸鰭：貼在朝上的那一面 */
      var pf = add(fz, ellip(2.5, 0.22, 1.25, 12), FM.fishFin2, 2.5, topY(0.62, 1.4) + 0.12, 1.4, 0, 0.32, 0.06, { w: 0.9 });
      /* 鰓蓋、眼睛、嘴 */
      var gp = []; for (var gi = 0; gi <= 14; gi++) { var th = -1.25 + gi / 14 * 2.5, gx = 5.7 - 2.3 * Math.cos(th), gz = 3.1 * Math.sin(th) - 0.15; gp.push(V(gx, topY(gx / LEN + 0.5, gz) + 0.02, gz)); }
      fz.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(gp), 28, 0.075, 5), FM.dark));
      var ex = (0.885 - 0.5) * LEN, ez = -1.05, ey = topY(0.885, ez);
      add(fz, ellip(0.95, 0.42, 0.95, 12), FM.white, ex, ey, ez, 0, 0, -0.18, { w: 0.95 }); add(fz, ellip(0.5, 0.3, 0.5, 10), FM.dark, ex + 0.08, ey + 0.26, ez, 0, 0, -0.18, false);
      add(fz, ellip(0.16, 0.12, 0.16, 6), FM.white, ex + 0.26, ey + 0.5, ez - 0.2, 0, 0, 0, false);
      var mouth = new T.Mesh(new T.TorusGeometry(0.75, 0.15, 5, 8, PI * 0.8), FM.dark); mouth.rotation.set(-PI / 2, 0, PI * 0.62); mouth.position.set(LEN / 2 - 0.75, topY(0.965, 0.5) + 0.02, 0.5); fz.add(mouth);
      /* 身上劃三刀（烤魚的樣子） */
      [-3.4, -0.6, 2.0].forEach(function (cx2) { var sx = cx2 / LEN + 0.5; var cut = add(fz, ellip(0.2, 0.2, 1.9, 8), FM.fishMeat, cx2, topY(sx, -0.5) - 0.02, -0.5, 0, 0.42, 0, false); cut.scale.set(1, 0.6, 1); });
      fz.rotation.x = -0.1; fz.position.y = 0.2;
      var crust = lumpGeo(71, 0.16, 20);
      if (!open) { var c1 = crust.clone(); c1.scale(10.2, 5.4, 8.6); add(g, c1, FM.salt, -0.9, 3.3, -0.2, 0, 0, 0, { w: 1.2, color: 0x8a7f6c }); return g; }
      /* 打開：下半個鹽殼當底，旁邊幾塊敲掉的鹽殼 */
      var c2 = new T.SphereGeometry(1, 20, 8, 0, 2 * PI, PI * 0.5, PI * 0.5); c2.scale(13.6, 3.2, 8.8); add(g, crinkle(c2, 0.05), FM.saltIn, -0.8, 3.0, -0.2, 0, 0, 0, { w: 1.2, color: 0x8a7f6c });
      fz.position.y = 0.9;
      [[-12.5, 1.6, 6.2, 3.0], [12.2, 1.4, -6, 2.4], [-9.5, 1.3, -7.6, 2.2], [8.5, 1.2, 7.8, 1.9]].forEach(function (q, n) { add(g, blockGeo(90 + n, 0.14, 0.12, 4), FM.salt, q[0], q[1], q[2], n, n * 2, n * 3, { w: 1.0, color: 0x8a7f6c }).scale.set(q[3] * 1.5, q[3] * 0.7, q[3]); });
      return g;
    },
    /* 蝦：彎彎一隻，一節一節的殼、頭胸甲、額角、眼睛、長鬚、腳、尾扇；一包 5 隻 */
    shrimp: function () {
      var g = new T.Group();
      if (!shrimpParts) {
        var cRed = C(0xf0582c), cLight = C(0xffa57a), cBelly = C(0xffd9bf), cHead = C(0xdc3f1e), tc = C(0);
        var cen = function (v) { var ph = -0.35 + v * PI * 1.22, R = 3.9 - 0.9 * v + (v < 0.3 ? (0.3 - v) * 1.6 : 0); return [R * Math.cos(ph), R * Math.sin(ph), ph]; };
        var frame = function (v) { var a = cen(Math.max(0, v - 0.004)), b = cen(Math.min(1, v + 0.004)), c = cen(v), tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty); tx /= l; ty /= l; return { x: c[0], y: c[1], tx: tx, ty: ty, nx: ty, ny: -tx }; };
        var rad = function (v) { var r; if (v < 0.36) { r = 1.62 + 0.14 * Math.sin(v / 0.36 * PI); r *= Math.pow(clamp(v / 0.07, 0, 1), 0.5) * 0.45 + 0.55; } else { var w = (v - 0.36) / 0.64, sg = (w * 6) % 1; r = lerp(1.58, 0.62, Math.pow(w, 1.15)) * (1 + 0.11 * Math.pow(1 - sg, 2.2)); } return r; };
        var body = gridGeo(18, 78, function (u, v, o) {
          var a = u * 2 * PI, f = frame(v), r = rad(v), co = Math.cos(a), si = Math.sin(a), ro = co > 0 ? 1.08 : 0.8;
          o.p.set(f.x + f.nx * r * co * ro, f.y + f.ny * r * co * ro, r * si * 0.82);
          tc.copy(v < 0.36 ? cHead : cRed); if (v >= 0.36) { var sg = (((v - 0.36) / 0.64) * 6) % 1; tc.lerp(cLight, 0.75 * Math.pow(sg, 3)); }
          if (co < -0.2) tc.lerp(cBelly, Math.min(1, (-co - 0.2) * 1.4)); o.c = tc;
        }, true);
        shrimpParts = { body: body, frame: frame, rad: rad };
      }
      var SP = shrimpParts;
      function one() {
        var s = new T.Group(); add(s, SP.body, FM.shrimpVC, 0, 0, 0, 0, 0, 0, { w: 1.0, color: 0x8f2f12 });
        var f0 = SP.frame(0.0), f1 = SP.frame(0.05), fe = SP.frame(1);
        /* 額角：頭頂往前的一根尖刺 */
        var ros = add(s, new T.ConeGeometry(0.42, 3.4, 6), FM.shrimp2, f0.x - f0.tx * 1.5 + f0.nx * 0.9, f0.y - f0.ty * 1.5 + f0.ny * 0.9, 0, 0, 0, Math.atan2(-f0.ty, -f0.tx) - PI / 2 - 0.2, { w: 0.8, color: 0x8f2f12 });
        [-1, 1].forEach(function (sd) {
          /* 眼睛 */
          add(s, ellip(0.42, 0.42, 0.42, 8), FM.dark, f1.x + f1.nx * 0.75 - f1.tx * 0.5, f1.y + f1.ny * 0.75 - f1.ty * 0.5, sd * 1.05, 0, 0, 0, false);
          /* 長鬚：從頭往前再往背後甩 */
          var p0 = V(f0.x - f0.tx * 0.6, f0.y - f0.ty * 0.6, sd * 0.5), cv = new T.CatmullRomCurve3([p0, V(p0.x - f0.tx * 3 + f0.nx * 1.5, p0.y - f0.ty * 3 + f0.ny * 1.5, sd * 1.5), V(p0.x - f0.tx * 3.5 + f0.nx * 5, p0.y - f0.ty * 3.5 + f0.ny * 5, sd * 2.6), V(p0.x + f0.tx * 1 + f0.nx * 7.5, p0.y + f0.ty * 1 + f0.ny * 7.5, sd * 3.2)]);
          s.add(new T.Mesh(new T.TubeGeometry(cv, 14, 0.11, 5), FM.shrimp2));
          /* 腳：頭胸甲下面 4 對 */
          for (var k = 0; k < 4; k++) { var fv = SP.frame(0.1 + k * 0.065), r = SP.rad(0.1 + k * 0.065), leg = new T.Mesh(new T.CylinderGeometry(0.13, 0.07, 2.3, 5), FM.shrimpLeg); leg.position.set(fv.x - fv.nx * (r * 0.8 + 0.85), fv.y - fv.ny * (r * 0.8 + 0.85), sd * 0.55); leg.rotation.set(sd * -0.35, 0, Math.atan2(fv.ny, fv.nx) + PI / 2 + 0.25); s.add(leg); }
        });
        /* 尾扇：四片＋中間尾節，往左右張開 */
        var fan = new T.Group(); fan.position.set(fe.x, fe.y, 0); fan.rotation.z = Math.atan2(fe.ty, fe.tx);
        [-0.78, -0.3, 0.3, 0.78].forEach(function (an) { var lobe = add(fan, ellip(1.55, 0.2, 0.62, 10), FM.shrimpFan, 0, 0, 0, 0, 0, 0, { w: 0.8, color: 0x8f2f12 }); lobe.rotation.y = an; lobe.position.set(1.3 * Math.cos(an), 0, -1.3 * Math.sin(an)); });
        add(fan, new T.ConeGeometry(0.38, 1.9, 6), FM.shrimp2, 1.0, 0, 0, 0, 0, -PI / 2, { w: 0.7, color: 0x8f2f12 });
        s.add(fan); return s;
      }
      [[-5.2, 0, -3.2, 0.25, 0], [3.2, 0, -4.4, 2.5, 0], [-3.4, 0, 3.8, -0.55, 0], [4.8, 0, 2.8, 3.5, 0], [0, 2.7, 0, 1.3, 0.22]].forEach(function (q) {
        var s = one(); s.rotation.set(-PI / 2 + q[4], 0, 0); var w = new T.Group(); w.add(s); w.position.set(q[0], 1.5 + q[1], q[2]); w.rotation.y = q[3]; w.scale.setScalar(0.8); g.add(w);
      });
      return g;
    },
    /* 全雞：包著＝濕報紙＋綁繩的一大包；打開＝金黃的烤雞 */
    chicken: function (open) {
      var g = new T.Group();
      if (!open) {
        var pk = blockGeo(71, 0.34, 0.16, 0); add(g, pk, FM.news, 0, 8.6, 0, 0, 0, 0, { w: 1.4 }).scale.set(25, 17, 21);
        var r1 = new T.Mesh(new T.TorusGeometry(1, 0.05, 6, 30), FM.rope); r1.scale.set(10.6, 8.8, 12); r1.position.y = 8.6; r1.rotation.y = PI / 2; g.add(r1);
        var r2 = new T.Mesh(new T.TorusGeometry(1, 0.05, 6, 30), FM.rope); r2.scale.set(12.6, 8.8, 12); r2.position.y = 8.6; g.add(r2);
        [-1, 1].forEach(function (sg) { var b = new T.Mesh(new T.TorusGeometry(2.6, 0.5, 6, 14), FM.rope); b.position.set(sg * 2.6, 18.4, 0); b.rotation.set(PI / 2 - 0.5, 0, sg * 0.4); b.scale.set(1, 0.6, 1); g.add(b); });
        add(g, ellip(1.1, 0.9, 1.1, 8), FM.rope, 0, 17.6, 0, 0, 0, 0, false); return g;
      }
      var paper = crinkle(new T.CircleGeometry(17, 14), 0.07); paper.rotateX(-PI / 2); var pp = new T.Mesh(paper, FM.paper); pp.position.y = 0.4; g.add(pp);
      var bd = lumpGeo(81, 0.1, 24); bd.scale(12, 10.4, 15); add(g, bd, FM.skin, 0, 7.6, -1);
      [-1, 1].forEach(function (sg) {
        add(g, ellip(4.2, 2.6, 6.4, 14), FM.glaze, sg * 3.6, 12.6, -1.5, 0, 0, sg * -0.3, false);
        var leg = new T.Group(); leg.position.set(sg * 7.4, 7, 6.5); leg.rotation.set(-0.8, sg * 0.4, 0); add(leg, ellip(3.9, 3.9, 6.6, 16), FM.skin2, 0, 0, 3.6); add(leg, new T.CylinderGeometry(0.95, 0.95, 4.6, 8), FM.bone, 0, 0, 11, PI / 2, 0, 0, { w: 1 }); add(leg, ellip(1.6, 1.3, 1.3, 8), FM.bone, 0, 0, 13.4, 0, 0, 0, { w: 1 }); g.add(leg);
        add(g, ellip(2.4, 3.3, 6, 12), FM.skin2, sg * 9.2, 8.2, -5, 0.25, 0, sg * 0.3);
      });
      return g;
    }
  };
  /* 坑裡的樣子：鋁箔包住大半，露出一點看得出是什麼（照 W18 的畫法）；雞是整包報紙 */
  var WRAP = { yam: [10.4, 4.6, 5.6, 0.66], spud: [8, 4.8, 6.6, 0.66], corn: [7.6, 3.9, 4.6, 0.64], shroom: [8.4, 3.6, 6, 0.62], fish: [14, 4.2, 7.6, 0.62], shrimp: [8.4, 3.4, 7.2, 0.56] };
  function packOf(kind, seed) { var g = FOOD[kind](false); if (WRAP[kind]) { var w = WRAP[kind]; g.children.forEach(function (c) { c.position.y += 0.7; }); g.add(foilBoat(w[0], w[1], w[2], w[3], seed)); } return g; }
  function openOf(kind, seed) { var g = FOOD[kind](true); if (kind === 'shrimp' || kind === 'corn' || kind === 'shroom' || kind === 'fish') { var w = WRAP[kind]; g.children.forEach(function (c) { c.position.y += 0.5; }); g.add(foilBoat(w[0] * 1.12, w[1] * 0.8, w[2] * 1.12, 0.36, seed)); } return g; }
  var foods = [];
  function addFood(kind, layer, x, y, z, ry, slotA, slotR) {
    var grp = new T.Group(), n = foods.length, pack = packOf(kind, n * 1.3), open = openOf(kind, n * 1.7); grp.add(pack); grp.add(open); world.add(grp);
    var a = slotA * PI / 180, radial = kind === 'yam' || kind === 'spud';
    foods.push({ kind: kind, layer: layer, grp: grp, pack: pack, open: open, pit: V(x, y, z), ry: ry,
      slot: kind === 'chicken' ? V(0, 2.2, -3) : V(slotR * Math.sin(a), 2.0, slotR * Math.cos(a)), sry: kind === 'chicken' ? 0 : (radial ? a - PI / 2 : a), ss: kind === 'chicken' ? 1.12 : 1,
      hover: V(54 * Math.sin(n * 0.5236 + 0.26), 34 + (n % 3) * 7, 54 * Math.cos(n * 0.5236 + 0.26)), steam: new Smoke(grp, 2, { x: 0, y: kind === 'chicken' ? 20 : 9, z: 0, rise: 30, sz: 0.17, dx: 0, dz: -4, life: 2.8 }) });
  }
  addFood('chicken', 0, 0, -25, 0, 0.3, 0, 0);
  [[0, 'yam', -104], [1, 'spud', 100], [2, 'yam', -131], [3, 'spud', 127], [4, 'yam', -158], [5, 'spud', 154]].forEach(function (q) { var fa = q[0] * PI / 3 + 0.4; addFood(q[1], 1, 19 * Math.sin(fa), -24.6, 19 * Math.cos(fa), fa + PI / 2, q[2], 24.5); });
  addFood('fish', 2, -4, -12.5, 14, 0.2, 0, 23); addFood('shrimp', 2, 14, -13.5, -9, 1.2, -68, 24.5); addFood('corn', 2, 14, -13.5, 9, -0.5, 42, 25); addFood('corn', 2, -15, -13.5, -8, 0.9, 65, 26); addFood('shroom', 2, -3, -7, -3, 2.2, -40, 25);
  /* 出窯順序：上層→地瓜馬鈴薯→雞；上桌順序：雞先放中間，其他圍上去 */
  (function () { var o1 = foods.slice().sort(function (a, b) { return b.layer - a.layer; }); o1.forEach(function (f, i) { f.out = i / o1.length; }); var o2 = foods.slice().sort(function (a, b) { return a.layer - b.layer; }); o2.forEach(function (f, i) { f.land = i / o2.length; }); })();
  /* 竹篩 */
  var tray = new T.Group(); world.add(tray);
  (function () {
    var pts = [[0.01, 0], [33.5, 0], [36.6, 2.4], [37.6, 3.8], [36, 3.8], [33.4, 1.6], [0.01, 1.4]].map(function (p) { return new T.Vector2(p[0], p[1]); });
    tray.add(M(new T.LatheGeometry(pts, 48), FM.tray, { w: 1.5 })); var rim = M(new T.TorusGeometry(37, 1.25, 8, 48), FM.trayRim, { w: 1.3 }); rim.rotation.x = PI / 2; rim.position.y = 3.6; tray.add(rim); tray.position.y = 0.4;
  })();
  /* ================= 鏡頭 ================= */
  var cam = { az: 0.55, el: 0.42, dist: 330, tgt: V(0, 12, 0), tw: null, fit: 1 };
  var VIEWS = [
    { az: 0.62, el: 0.56, dist: 320, tgt: [0, -4, 0] },
    { az: 0.5, el: 0.3, dist: 320, tgt: [0, 18, 0] },
    { az: 0.34, el: 0.24, dist: 320, tgt: [0, 26, 0] },
    { az: PI / 2, el: 0.2, dist: 330, tgt: [0, 4, 0] },
    { az: 0.6, el: 0.32, dist: 310, tgt: [0, 8, 0] },
    { az: 0.0, el: 0.66, dist: 320, tgt: [0, 0, 4] }, { az: 0.22, el: 0.78, dist: 190, tgt: [0, 6, 0] }
  ];
  var VIEW_EX = { 1: { az: 0.5, el: 0.2, dist: 400, tgt: [0, 48, 0] }, 3: { az: 0.6, el: 0.22, dist: 430, tgt: [0, 62, 0] }, 4: { az: 0.6, el: 0.22, dist: 430, tgt: [0, 62, 0] } };
  function viewFor() { if (st.step === 5 && Q() > 0.5) return VIEWS[6]; if (st.explode && VIEW_EX[st.step]) return VIEW_EX[st.step]; if (st.step !== 3 && sectionOn() && canSection(st.step)) return { az: PI / 2, el: 0.2, dist: 330, tgt: st.step === 2 ? [0, 14, 0] : [0, 4, 0] }; if (st.step === 3 && !sectionOn()) return VIEWS[4]; return VIEWS[st.step]; }
  function tweenTo(v, snap) { var d = v.az - cam.az; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; cam.tw = { az: cam.az + d, el: v.el, dist: v.dist, tgt: V(v.tgt[0], v.tgt[1], v.tgt[2]) }; if (snap) { cam.az = cam.tw.az; cam.el = v.el; cam.dist = v.dist; cam.tgt.copy(cam.tw.tgt); cam.tw = null; } }
  var lastView = null;
  G.__onStep = function () { var v = viewFor(); lastView = v; tweenTo(v, false); };
  $('btnReset').addEventListener('click', function () { tweenTo(viewFor(), false); });
  (function () {
    var pts = {}, pd = 0;
    canvas.addEventListener('pointerdown', function (e) { pts[e.pointerId] = [e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch (x) { } cam.tw = null; pd = 0; });
    canvas.addEventListener('pointermove', function (e) {
      var p = pts[e.pointerId]; if (!p) return; var ids = Object.keys(pts);
      if (ids.length === 1) { cam.az -= (e.clientX - p[0]) * 0.0075; cam.el = clamp(cam.el + (e.clientY - p[1]) * 0.006, -0.12, 1.45); }
      p[0] = e.clientX; p[1] = e.clientY;
      if (ids.length >= 2) { var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) cam.dist = clamp(cam.dist * pd / d, 130, 640); pd = d; }
    });
    function up(e) { delete pts[e.pointerId]; pd = 0; }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); cam.tw = null; cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0012), 130, 640); }, { passive: false });
  })();

  /* ================= 標籤 ================= */
  var labelBox = $('labels'), svg = $('leaders'), LBL = {};
  function label(key, text, pos, dx, dy, on) {
    var L = LBL[key]; if (!L) {
      L = LBL[key] = { el: document.createElement('div'), ln: document.createElementNS('http://www.w3.org/2000/svg', 'line'), dot: document.createElementNS('http://www.w3.org/2000/svg', 'circle'), a: 0 };
      L.el.className = 'lbl'; labelBox.appendChild(L.el); svg.appendChild(L.ln); svg.appendChild(L.dot); L.dot.setAttribute('r', 3.2);
    }
    if (L.text !== text) { L.el.innerHTML = text; L.text = text; }
    L.pos = pos; L.dx = dx; L.dy = dy; L.want = on ? 1 : 0; L.used = true;
  }
  var pv = V(0, 0, 0), vw = 1, vh = 1, safeTop = 0, safeBot = 0, safeLeft = 0;
  function placeLabels(dt) {
    for (var k in LBL) {
      var L = LBL[k]; if (!L.used) L.want = 0; L.used = false;
      L.a = clamp(L.a + (L.want ? 1 : -1) * dt * 4, 0, 1);
      if (L.a <= 0 || !L.pos) { L.el.style.display = 'none'; L.ln.style.display = L.dot.style.display = 'none'; continue; }
      pv.copy(L.pos).project(camera); var x = (pv.x * 0.5 + 0.5) * vw, y = (-pv.y * 0.5 + 0.5) * vh;
      L.el.style.display = 'block'; L.ln.style.display = L.dot.style.display = 'block';
      var w = L.el.offsetWidth, h = L.el.offsetHeight, sc = Math.min(1, vw / 430);
      var lx = clamp(x + L.dx * sc * (vw < 600 ? 1 : 1.5) - w / 2, safeLeft + 6, vw - w - 6), ly = clamp(y + L.dy * sc * (vw < 600 ? 1 : 1.4) - h / 2, safeTop + 4, vh - safeBot - h - 4);
      L.el.style.transform = 'translate(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px)'; L.el.style.opacity = L.a;
      var cx = clamp(x, lx, lx + w), cy = clamp(y, ly, ly + h);
      L.ln.setAttribute('x1', x); L.ln.setAttribute('y1', y); L.ln.setAttribute('x2', cx); L.ln.setAttribute('y2', cy); L.dot.setAttribute('cx', x); L.dot.setAttribute('cy', y);
      L.ln.style.opacity = L.dot.style.opacity = L.a;
    }
  }

  /* ================= 每一格的狀態（step, p 的純函式） ================= */
  var mt = new T.Matrix4(), tp = V(0, 0, 0), tq = new T.Quaternion(), ts = V(1, 1, 1), col = C(0), ZERO = V(0, 0, 0);
  var timerEl = $('timer'), timerNum = $('timerNum');
  function moundK0(s, p) { return s === 3 ? ease(seg(p, 0.73, 0.86)) : (s > 3 ? 1 : 0); }
  var VA = V(0, 0, 0), VB = V(0, 0, 0);
  function apply(time, dt) {
    var s = st.step, p = Q(), e = st.eK, i;
    var digK = s === 0 ? ease(seg(p, 0.05, 0.72)) : 1, moundK = moundK0(s, p); setDig(digK, s >= 3 ? 1 - moundK : 1);
    var burn = s === 2 ? 0.9 * seg(p, 0.12, 0.82) : (s > 2 ? 0.9 : 0);
    var hot = s === 2 ? seg(p, 0.1, 0.5) : (s === 3 ? 1 - seg(p, 0.5, 0.95) : 0);         /* 縫隙透紅的程度 */
    var fireK = s === 2 ? ease(seg(p, 0.03, 0.14)) * (1 - 0.25 * seg(p, 0.86, 1)) : (s === 3 ? 0.75 * (1 - ease(seg(p, 0.02, 0.12))) : 0);
    var knock = s === 3 ? seg(p, 0.1, 0.18) : (s > 3 ? 1 : 0);                             /* 窯頂敲開一個口 */
    var smash = s === 3 ? seg(p, 0.52, 0.74) : (s > 3 ? 1 : 0);
    var open = s === 5 ? ease(seg(p, 0.02, 0.14)) : 0;
    var intact = smash <= 0;

    /* 土塊 */
    var N = blocks.length;
    for (i = 0; i < N; i++) {
      var b = blocks[i], sc = 1;
      if (s === 0) { var f0 = seg(p, 0.08 + 0.66 * b.po, 0.08 + 0.66 * b.po + 0.1); tp.set(0, -12, 4).lerp(b.pile, ease(f0)); tp.y += Math.sin(PI * f0) * 34; tq.copy(b.pq); sc = back(f0); }
      else if (s === 1) { var f1 = ease(seg(p, 0.03 + 0.6 * b.bo, 0.03 + 0.6 * b.bo + 0.1)); tp.copy(b.pile).lerp(b.home, f1); tp.y += Math.sin(PI * f1) * 40; tq.copy(b.pq).slerp(b.q, f1); }
      else { tp.copy(b.home); tq.copy(b.q); }
      if (s >= 1 && e > 0 && intact && knock <= 0) { tp.y += e * (b.row * 14 + 4); var rr = 1 + e * (0.1 + b.row * 0.03); tp.x *= rr; tp.z *= rr; }
      if (b.row >= NR - 2) {
        if (knock > 0) { var fk0 = seg(knock, b.rnd * 0.4, b.rnd * 0.4 + 0.6), fke = ease(fk0); tp.lerp(b.spr, fke); tp.y += Math.sin(PI * fk0) * 26; tq.slerp(b.pq, fke); sc = lerp(1, 0.5, fke); }
      } else if (smash > 0) {
        var t0 = (NR - 3 - b.row) / (NR - 2) * 0.72 + b.rnd * 0.1, fs = ease(seg(smash, t0, t0 + 0.2));
        tp.lerp(b.rub, fs); tp.y += Math.sin(PI * fs) * 5; tq.slerp(b.pq, fs); sc = lerp(1, 0.5, fs);
        if (open > 0) tp.lerp(b.spr, open); else if (e > 0) tp.y += e * 62;
      }
      ts.copy(b.s).multiplyScalar(sc); if (sc < 1) ts.set(lerp(b.s.x, 6.4, 1 - (sc - 0.5) * 2), lerp(b.s.y, 5.4, 1 - (sc - 0.5) * 2), lerp(b.s.z, 6, 1 - (sc - 0.5) * 2));
      if (s === 0 && sc < 1) ts.copy(b.s).multiplyScalar(Math.max(0.001, sc));
      mt.compose(tp, tq, ts); IM[b.g][0].setMatrixAt(b.i, mt); IM[b.g][1].setMatrixAt(b.i, mt);
      var h = clamp((burn - b.ho * 0.98) / 0.1, 0, 1);
      col.copy(b.pal); if (h > 0) { if (h < 0.5) col.lerp(SCORCH, h * 2 * 0.8); else col.lerp(SCORCH, 0.8).lerp(b.rnd > 0.5 ? ASH : ASH2, (h - 0.5) * 2 * (0.35 + 0.65 * b.rnd2)); }
      IM[b.g][0].setColorAt(b.i, col);
      col.copy(LINEC).lerp(HOTLINE, intact && sc >= 1 ? hot * (0.25 + 0.75 * h) : 0); IM[b.g][1].setColorAt(b.i, col);
    }
    IM.forEach(function (m) { m[0].instanceMatrix.needsUpdate = m[1].instanceMatrix.needsUpdate = true; m[0].instanceColor.needsUpdate = m[1].instanceColor.needsUpdate = true; });
    /* 碎土塊 */
    for (i = 0; i < RUB.length; i++) {
      var r = RUB[i], fr = back(seg(smash, 0.15 + r.rnd * 0.6, 0.15 + r.rnd * 0.6 + 0.2));
      tp.copy(r.rub); if (open > 0) tp.lerp(r.spr, open); else if (e > 0 && s >= 3) tp.y += e * 62;
      ts.setScalar(Math.max(0.001, r.s * fr)); mt.compose(tp, r.q, ts); rubIM.setMatrixAt(i, mt); rubIH.setMatrixAt(i, mt);
    }
    rubIM.instanceMatrix.needsUpdate = rubIH.instanceMatrix.needsUpdate = true; rubIM.visible = rubIH.visible = smash > 0;
    /* 窯內暗面：只在燒窯之後才有（堆窯時不畫，免得多一個怪圓錐） */
    core.visible = s >= 2 && intact && e < 0.02;
    coreMat.uniforms.uTopY.value = knock > 0.25 ? 43.5 : 1e6;
    coreMat.uniforms.uEmis.value.setRGB(0.62 * hot * fireK + 0.5 * hot, 0.16 * hot, 0.02 * hot);
    clayMat.uniforms.uGlow.value = intact ? fireK * 0.9 : 0; groundMat.uniforms.uGlow.value = fireK * 0.85;

    /* 火與柴（火舌、火星都是立體的） */
    fire.visible = fireK > 0.02; var fk = Math.max(0.001, fireK);
    flames.forEach(function (f, n) { var u = f.userData, k = 1 + 0.16 * Math.sin(time * 8 + u.ph) + 0.08 * Math.sin(time * 15 + u.ph * 2); f.scale.set(fk * (1.04 - 0.1 * (k - 1)), fk * k, fk * (1.04 - 0.1 * (k - 1))); f.rotation.set(u.lean + 0.1 * Math.sin(time * 6 + u.ph), u.a + 0.25 * Math.sin(time * 2.2 + u.ph), 0.08 * Math.sin(time * 7 + u.ph * 3), 'YXZ'); });
    sparks.forEach(function (sp, n) { var a = (time * 0.6 + sp.userData.ph) % 1; sp.position.set(Math.sin(n * 2.4 + a * 5) * (4 + 9 * a), (10 + 58 * a) * fk, Math.cos(n * 1.7 + a * 3) * 7); sp.scale.setScalar(Math.max(0.001, 1.25 * (1 - a) * Math.min(1, fireK * 1.5))); sp.rotation.set(time * 3 + n, time * 2, 0); });
    pitLogs.visible = (s === 2 && p > 0.02) || (s === 3 && p < 0.2);
    var propK = s === 1 ? back(seg(p, 0.66, 0.74)) : 1;
    woodPile.visible = s === 2 || (s === 1 && p > 0.66); woodPile.scale.setScalar(Math.max(0.001, propK));
    bucket.visible = s === 2 || s === 3 || (s === 1 && p > 0.66); bucket.scale.setScalar(s === 3 ? Math.max(0.001, 1 - ease(seg(p, 0.44, 0.5))) : Math.max(0.001, propK));
    /* 加柴：一根一根從柴堆滑進窯口（窯好後就不加） */
    feedLog.visible = false;
    if (s === 2 && p > 0.16 && p < 0.74) { var u = ((p - 0.16) / 0.115) % 1; if (u < 0.75) { var a = ease(u / 0.75); feedLog.visible = true; VA.set(WOOD.x, 16, WOOD.z); VB.set(4, 6, 74); if (a < 0.5) tp.copy(VA).lerp(VB, ease(a * 2)); else tp.copy(VB).lerp(VA.set(0, -19, 10), ease(a * 2 - 1)); tp.y += Math.sin(PI * Math.min(1, a * 2)) * 14; feedLog.position.copy(tp); feedLog.rotation.set(PI / 2 - 0.35 * seg(a, 0.5, 1), 0, lerp(0.9, 0, seg(a, 0, 0.5)), 'YXZ'); } }
    /* 撥柴：還在燒的粗柴撥出來丟進水桶 */
    outLogs.forEach(function (l, n) { var u = s === 3 ? seg(p, 0.01 + n * 0.035, 0.085 + n * 0.035) : -1; l.visible = u > 0 && u < 1; if (l.visible) { VB.set(n * 6 - 3, 4, 70); if (u < 0.5) tp.set(n * 4 - 2, -20, 6).lerp(VB, ease(u * 2)); else { tp.copy(VB).lerp(VA.set(BUCKET.x, 14, BUCKET.z), ease(u * 2 - 1)); tp.y += Math.sin(PI * (u * 2 - 1)) * 26; } l.position.copy(tp); l.rotation.set(PI / 2 - 0.4, 0.2 * n, u > 0.5 ? (u * 2 - 1) * 1.2 : 0, 'YXZ'); } });
    bucketSteam.k = s === 3 ? sstep(0.06, 0.1, p) * (1 - sstep(0.2, 0.3, p)) : 0;
    /* 煙 */
    smoke.k = s === 2 ? ease(seg(p, 0.05, 0.16)) : (s === 3 ? 0.8 * (1 - ease(seg(p, 0.45, 0.8))) : 0); smoke.dark = s === 2 ? 1 - seg(p, 0.18, 0.6) : 0;
    smoke.o.y = s === 3 ? lerp(lerp(56, 46, knock), 24, smash) : 56;
    wisp.k = s === 4 ? sstep(0.3, 0.38, p) * (1 - sstep(0.52, 0.6, p)) : 0;
    patch.visible = s === 4 && p > 0.54 && e < 0.02; if (patch.visible) patch.scale.setScalar(back(seg(p, 0.54, 0.64)));
    /* 窯好：窯頂倒水，3 秒內乾掉 */
    var wd = s === 2 ? seg(p, 0.84, 0.89) : 0; drop.visible = wd > 0 && wd < 1; if (drop.visible) drop.position.set(0, lerp(110, 60, wd * wd), 2);
    steam.k = s === 2 ? sstep(0.885, 0.9, p) * (1 - sstep(0.95, 1, p)) : 0;
    /* 鋤頭 */
    var hv = false, top, ph, sw;
    if (s === 0 && p < 0.8) { hv = true; ph = (p * 9) % 1; sw = ph < 0.35 ? ease(ph / 0.35) : 1 - ease((ph - 0.35) / 0.65); hoe.position.set(60, 40, 2); hoe.rotation.set(0, PI / 2, 0); hoePivot.rotation.x = lerp(2.3, 0.86 - 0.2 * digK, sw); }
    if (s === 3 && ((p > 0.09 && p < 0.185) || (p > 0.5 && p < 0.76))) { hv = true; ph = (p * 22) % 1; sw = ph < 0.35 ? ease(ph / 0.35) : 1 - ease((ph - 0.35) / 0.65); top = lerp(lerp(60, 46, knock), 26, smash); hoe.position.set(0, top + 34, 72); hoe.rotation.set(0, 0, 0); hoePivot.rotation.x = lerp(2.4, 1.12, sw); }
    hoe.visible = hv;
    /* 細土：旁邊的土堆（挖出來的）→ 封窯時蓋到窯上 → 開窯時撥回旁邊 */
    var heapK = s === 0 ? ease(seg(p, 0.1, 0.72)) : (s < 3 ? 1 : (s === 5 ? 0.35 + 0.65 * open : 1 - 0.65 * moundK));
    heap.visible = heapK > 0.01; heap.scale.setScalar(Math.max(0.001, heapK));
    mound.visible = moundK > 0.001 && open < 0.995;
    if (mound.visible) {
      var sq = s === 3 && p > 0.88 && p < 0.985 ? Math.pow(Math.abs(Math.sin(seg(p, 0.88, 0.985) * PI * 3)), 0.7) : 0;
      var my = lerp(0.72, 0.94, seg(s === 3 ? p : 1, 0.88, 0.985)) * (1 - 0.07 * sq) * moundK;
      mound.scale.set(lerp(0.75, 1, moundK) * (1 + 0.03 * sq), Math.max(0.001, my), lerp(0.75, 1, moundK) * (1 + 0.03 * sq)); mound.position.set(0, e * 105, 0);
      if (open > 0) { mound.position.set(HEAP.x * open, 0, HEAP.z * open); var ms = lerp(1, 0.2, open); mound.scale.set(ms, ms * 0.94, ms); }
    }
    /* 食材：從窯頂放進去；開窯後一包一包拿出來，擺到竹篩上打開 */
    var trayK = s === 5 ? back(seg(p, 0.48, 0.56)) : 0; tray.visible = trayK > 0.01; tray.scale.setScalar(Math.max(0.001, trayK));
    foods.forEach(function (f, n) {
      var i0 = 0.19 + f.layer * 0.1 + (n % 6) * 0.012, inRaw = s === 3 ? seg(p, i0, i0 + 0.075) : (s > 3 ? 1 : 0);
      f.grp.visible = inRaw > 0.001; f.steam.k = 0; if (!f.grp.visible) return;
      tp.copy(f.pit); tp.y += (1 - ease(inRaw)) * 95;
      if (e > 0 && s !== 5) tp.y += e * (f.layer === 2 ? 44 : f.layer === 1 ? 26 : 14), tp.x *= 1 + e * 0.7 * (f.layer ? 1 : 0), tp.z *= 1 + e * 0.7 * (f.layer ? 1 : 0);
      var ry = f.ry, scl = Math.min(1, inRaw * 4 + 0.001), rev = 0;
      if (s === 5) {
        var o0 = 0.15 + f.out * 0.27, out = seg(p, o0, o0 + 0.07), l0 = 0.57 + f.land * 0.22, land = seg(p, l0, l0 + 0.06); rev = seg(p, l0 + 0.05, l0 + 0.1);
        tp.lerp(f.hover, ease(out)); tp.y += Math.sin(PI * out) * 14 + (out >= 1 && land <= 0 ? Math.sin(time * 2.4 + n) * 1.6 : 0);
        tp.lerp(f.slot, ease(land)); tp.y += Math.sin(PI * land) * 10; ry = lerp(f.ry, f.sry, ease(land)); scl = lerp(1, f.ss, ease(land));
      }
      f.grp.position.copy(tp); f.grp.rotation.y = ry; f.grp.scale.setScalar(scl);
      var pk = 1 - ease(rev); f.pack.visible = pk > 0.02; f.pack.scale.setScalar(Math.max(0.001, pk));
      f.open.visible = rev > 0.02; f.open.scale.setScalar(Math.max(0.001, back(rev)));
      f.steam.k = rev >= 1 && (f.kind === 'chicken' || f.kind === 'fish' || n === 2 || n === 5) ? 0.8 : 0; f.steam.update(time + n * 0.7);
    });
    /* 剖面 */
    var wantC = sectionOn() && canSection(s) && !st.explode ? 1 : 0; st.cK = clamp(st.cK + (wantC ? 1 : -1) * dt * 1.6, 0, 1);
    GU.uClip.value.set(1, 0, 0, st.cK <= 0 ? 1e6 : lerp(125, 0, ease(st.cK)));

    setSub();
    timerEl.hidden = s !== 4; if (s === 4) timerNum.textContent = Math.round(120 * seg(p, 0.04, 0.95));

    /* 標籤（少而大，跟著窯） */
    var ex = e > 0.5, sec = st.cK > 0.5;
    if (s === 0) { label('pit', '圓坑<br>直徑 60・深 25 cm', V(14, -6, -18), 110, -84, p > 0.5); label('ramp', '斜坡（之後當窯口）', V(0, -6, 52), 60, 80, p > 0.55); label('clod', '乾土塊<br>拳頭到兩個拳頭大', V(PILE.x, 22, PILE.z), -10, -84, p > 0.74); }
    if (s === 1) {
      var done = p > 0.72;
      label('hole', '出煙孔（拳頭大）', V(0, 59 + (ex ? 6 * 14 + 4 : 0), 0), 80, -52, done);
      label('high', '窯高 60 cm', V(-28, 44, 10), -120, -44, done && !ex);
      label('wide', '底座外徑 90 cm', V(-44, 3, 8), -96, 66, done && !ex);
      label('door', '窯口朝東北<br>寬 25・高 20 cm', V(0, 12, 46 * (ex ? 1.12 : 1)), 96, 80, done);
      label('ring', '一圈一圈往上縮<br>每邊約 15 cm 厚', V(-34 * 1.17, 24 + 2 * 14 + 4, 4), -110, -16, done && ex);
      label('pit2', '圓坑 直徑 60・深 25 cm', V(-10, -12, 14), -60, 92, done && ex);
    }
    if (s === 2) { label('vent', '煙往西南飄', V(0, 62, -4), -96, -60, p > 0.2 && p < 0.6 && !sec); label('ne', '窯口朝東北', V(0, 8, 47), 30, 96, p > 0.2 && p < 0.6 && !sec); label('wood', '柴', V(WOOD.x, 18, WOOD.z), 56, -40, p > 0.2 && p < 0.6 && !sec); label('water', '水桶（只裝水）', V(BUCKET.x, 18, BUCKET.z), -50, 70, p > 0.2 && p < 0.6 && !sec); }
    if (s === 3 || s === 4) {
      var Ls = (s === 4 || p >= 0.999) && (sec || ex), ey = ex ? 1 : 0;
      label('fine', '細土 ≥10 cm（踩實）', V(0, 29 + ey * 105, -24), -70, -62, Ls);
      label('rub', '碎土塊（雞蛋大以下）', V(0, 12 + ey * 62, 30), 84, -50, Ls);
      label('topf', '上層：鹽殼魚、蝦、玉米、杏鮑菇', V(0, -6 + ey * 44, -10 - ey * 6), ex ? -110 : -70, ex ? -10 : 100, Ls);
      label('mid', '地瓜、馬鈴薯', V(0, -20 + ey * 26, 20 * (1 + ey * 0.7)), ex ? 112 : 150, ex ? 20 : 36, Ls);
      label('chk', '全雞（坑底中央）', V(0, -19 + ey * 14, 0), ex ? -90 : 30, ex ? 70 : 138, Ls);
    }
  }

  /* ================= 排版、畫質、主迴圈 ================= */
  var dpr = Math.min(G.devicePixelRatio || 1, 2), slow = 0, lost = false, shown = false;
  function layout() {
    vw = canvas.clientWidth || G.innerWidth; vh = canvas.clientHeight || G.innerHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(vw, vh, false);
    GU.uRes.value.set(vw * dpr, vh * dpr); GU.uDpr.value = dpr;
    var top = $('top').getBoundingClientRect(), bot = $('panel').getBoundingClientRect();
    safeTop = Math.max(0, top.bottom); safeBot = Math.max(0, vh - bot.top);
    var land = vw > vh && vh <= 520, freeX0 = 0, freeW = vw;
    if (land) { freeW = Math.max(160, bot.left - 6); safeBot = 0; }
    var freeH = Math.max(120, vh - safeTop - safeBot), cy = safeTop + freeH / 2, cx = freeX0 + freeW / 2;
    camera.aspect = vw / vh; camera.setViewOffset(vw, vh, Math.round(vw / 2 - cx), Math.round(vh / 2 - cy), vw, vh); safeLeft = freeX0;
    /* 自動拉遠：讓直徑約 230 cm 的範圍放得進可視區 */
    var tanH = Math.tan(camera.fov * PI / 360), needW = 86 / (tanH * camera.aspect * freeW / vw), needH = 66 / (tanH * freeH / vh);
    cam.fit = Math.max(needW, needH) / 320; camera.updateProjectionMatrix();
    LW = clamp(Math.min(freeW, freeH * 1.2) / 420, 0.9, 1.9); hulls.forEach(function (m) { m.uniforms.uW.value = m.userData.w * LW; });
  }
  G.addEventListener('resize', layout); if (G.ResizeObserver) new ResizeObserver(layout).observe($('panel'));
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', function () { lost = false; layout(); });
  var northEl = $('north'), compass = $('needle'), last = performance.now(), time = 0, reduce = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!document.hidden && !lost) step(dt);
    requestAnimationFrame(frame);
  }
  function step(dt) {
    time += dt;
    if (st.playing) { st.p += dt / STEPS[st.step].dur; if (st.p >= 1) { st.p = 1; if (!st.single && st.step < STEPS.length - 1 && !st.explode) go(st.step + 1, true); else { st.playing = false; setPlayIcon(); } } }
    st.eK = clamp(st.eK + (st.explode ? 1 : -1) * dt * 1.5, 0, 1);
    var v = viewFor(); if (v !== lastView) { lastView = v; tweenTo(v, false); }
    if (cam.tw) { var k = 1 - Math.exp(-dt * 3.2); cam.az += (cam.tw.az - cam.az) * k; cam.el += (cam.tw.el - cam.el) * k; cam.dist += (cam.tw.dist - cam.dist) * k; cam.tgt.lerp(cam.tw.tgt, k); if (Math.abs(cam.tw.az - cam.az) < 0.002 && Math.abs(cam.tw.dist - cam.dist) < 0.5) cam.tw = null; }
    var d = cam.dist * cam.fit, ce = Math.cos(cam.el);
    camera.position.set(cam.tgt.x + d * Math.sin(cam.az) * ce, cam.tgt.y + d * Math.sin(cam.el), cam.tgt.z + d * Math.cos(cam.az) * ce); camera.lookAt(cam.tgt); camera.updateMatrixWorld();
    apply(time, dt);
    smoke.update(time); wisp.update(time); steam.update(time); bucketSteam.update(time);
    renderer.render(scene, camera);
    if (!shown) { shown = true; var ld = $('loading'); if (ld) ld.style.display = 'none'; }
    placeLabels(dt);
    ui.bar.style.width = (st.p * 100).toFixed(1) + '%';
    /* 指北針：窯口（+z）朝東北，北在 +x+z 之間 */
    var cdeg = (cam.az + PI * 0.75) * 180 / PI; compass.style.transform = 'rotate(' + cdeg.toFixed(1) + 'deg)'; northEl.style.transform = 'rotate(' + (-cdeg).toFixed(1) + 'deg)';
    /* 太慢就降解析度 */
    if (dt > 0.045) slow += dt; else slow = Math.max(0, slow - dt * 0.5);
    if (slow > 2.5 && dpr > 1) { dpr = Math.max(1, dpr - 0.5); slow = 0; layout(); }
  }
  fromHash(true); setCaption(); layout(); tweenTo(viewFor(), true); lastView = viewFor();
  if (reduce && !st.single) { st.playing = false; st.p = 1; setPlayIcon(); }
  /* 測試用：?p=0.5 停在那一格；__kiln.set(step,p) */
  var qp = /[?&]p=([\d.]+)/.exec(location.search); if (qp) { st.p = parseFloat(qp[1]); st.playing = false; setPlayIcon(); }
  if (/[?&]ex=1/.test(location.search)) { st.explode = true; st.eK = 1; setCaption(); tweenTo(viewFor(), true); lastView = viewFor(); }
  var qs = /[?&]sec=([01])/.exec(location.search); if (qs) { st.section = qs[1] === '1'; st.cK = st.section ? 1 : 0; setCaption(); tweenTo(viewFor(), true); lastView = viewFor(); }
  var qa = /[?&]az=([-\d.]+)/.exec(location.search); if (qa) cam.az = parseFloat(qa[1]);
  if (sectionOn() && canSection(st.step) && qp) st.cK = 1;
  G.__kiln = { st: st, cam: cam, step: step };
  requestAnimationFrame(function (t) { last = t; frame(t); document.title = document.title; G.__ready = true; });
})(window);
