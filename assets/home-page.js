/* cdrai.top 首页专属交互：整页翻屏 + 开场加载动画（知识库→提要求→发送→写代码→写好→缩放进 CDR） */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOutBack(x) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }

  /* =====================================================================
   * 一、整页翻屏（桌面端：滚轮一格 / 方向键 / 右侧页点 = 一屏一屏往上滑）
   * ===================================================================== */
  var paging = {
    enabled: false,
    stops: [],
    mains: [],
    lockUntil: 0,
    activeMain: 0
  };
  var introActive = false;

  function navHeight() {
    var nav = $('siteNav');
    return nav ? Math.round(nav.getBoundingClientRect().height) : 72;
  }
  function maxScrollY() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }
  function isModalOpen() {
    var mo = $('modalOverlay');
    if (mo && mo.style.display && mo.style.display !== 'none') return true;
    var qs = $('qsLoader');
    return !!(qs && !qs.hidden);
  }

  function computeStops() {
    var navH = navHeight();
    var availH = Math.max(420, window.innerHeight - navH);
    var mx = maxScrollY();

    function posOf(id, fallbackId) {
      var el = $(id) || (fallbackId && $(fallbackId));
      if (!el) return 0;
      var y = el.getBoundingClientRect().top + window.scrollY - navH;
      if (id === 'hero') y = 0;
      return Math.round(clamp(y, 0, mx));
    }

    var defs = [
      { key: 'hero', label: '首屏', pos: 0 },
      { key: 'lab', label: '一句话实验室', pos: posOf('lab') },
      { key: 'workshop', label: '不懂代码也能写', pos: posOf('workshop') },
      { key: 'opensource', label: '快捷入口与开源', pos: posOf('quickHub', 'opensource') },
      { key: 'download', label: '免费下载', pos: posOf('download') }
    ];

    var raw = defs.map(function (d) { return d.pos; });
    raw.push(mx);

    // 过高的板块把底部也作为停靠点，避免一屏跳太多漏掉底部内容
    defs.forEach(function (d) {
      var el = $(d.key);
      if (!el || d.key === 'quickHub') return;
      var r = el.getBoundingClientRect();
      var h = r.height;
      if (h > availH + 60) {
        var bPos = Math.round(clamp(r.bottom + window.scrollY - window.innerHeight, 0, mx));
        if (bPos > d.pos + 60) raw.push(bPos);
      }
    });

    raw.sort(function (a, b) { return a - b; });
    var dedup = [];
    raw.forEach(function (v) {
      if (!dedup.length || v - dedup[dedup.length - 1] > 12) dedup.push(v);
    });

    // 相邻停靠点间隔过大时自动按视口高度补全中间页
    var full = [];
    for (var i = 0; i < dedup.length; i++) {
      if (i === 0) { full.push(dedup[i]); continue; }
      var prev = full[full.length - 1], cur = dedup[i];
      var gap = cur - prev;
      if (gap > availH * 1.2) {
        var steps = Math.ceil(gap / availH);
        for (var s = 1; s < steps; s++) {
          var p = Math.round(prev + (gap * s) / steps);
          if (p - full[full.length - 1] > 40 && cur - p > 40) full.push(p);
        }
      }
      if (cur - full[full.length - 1] > 12) full.push(cur);
    }
    paging.stops = full;
    paging.mains = defs.map(function (d) {
      var best = 0, dist = Infinity;
      full.forEach(function (p, idx) {
        var dd = Math.abs(p - d.pos);
        if (dd < dist) { dist = dd; best = idx; }
      });
      return { key: d.key, label: d.label, stopIdx: best, pos: d.pos };
    });
    updateActiveUI();
  }

  function scrollToY(top, smooth) {
    window.scrollTo({ top: clamp(top, 0, maxScrollY()), behavior: smooth ? 'smooth' : 'instant' });
  }

  function goToStop(idx, lockMs) {
    if (!paging.stops.length) computeStops();
    var targetIdx = clamp(idx, 0, paging.stops.length - 1);
    paging.lockUntil = performance.now() + (lockMs || 760);
    scrollToY(paging.stops[targetIdx], true);
    setTimeout(updateActiveUI, 80);
  }

  function goStep(dir) {
    var y = window.scrollY;
    var target = null;
    if (dir > 0) {
      for (var i = 0; i < paging.stops.length; i++) {
        if (paging.stops[i] > y + 16) { target = i; break; }
      }
      if (target === null) return;
    } else {
      for (var j = paging.stops.length - 1; j >= 0; j--) {
        if (paging.stops[j] < y - 16) { target = j; break; }
      }
      if (target === null) return;
    }
    goToStop(target);
  }

  function nearestStopIdx() {
    var y = window.scrollY, best = 0, bd = Infinity;
    paging.stops.forEach(function (p, i) {
      var d = Math.abs(p - y);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  function updateActiveUI() {
    if (!paging.mains.length) return;
    var y = window.scrollY + window.innerHeight * 0.38;
    var active = 0;
    paging.mains.forEach(function (m, i) { if (m.pos <= y) active = i; });
    paging.activeMain = active;
    var items = document.querySelectorAll('#pageDots .pd-item');
    items.forEach(function (el, i) { el.classList.toggle('active', i === active); });
    var cue = $('heroScrollCue');
    if (cue) {
      var nextMain = paging.mains[active + 1];
      cue.innerHTML = nextMain
        ? '<span class="sc-mouse"></span><span>整页翻屏 · 下一屏：' + nextMain.label + ' ↓</span>'
        : '<span>已到最后一屏 · 回到顶部 ↑</span>';
    }
  }

  function syncPagingMode() {
    if (!$('hero') || !$('heroGridAnchor') && !document.querySelector('.hero-grid')) return;
    var want = window.innerWidth >= 1080 && window.innerHeight >= 600 && window.matchMedia('(pointer: fine)').matches;
    paging.enabled = want;
    document.body.classList.toggle('home-paging', want);
    requestAnimationFrame(computeStops);
  }

  function initPaging() {
    if (!$('hero') || !document.querySelector('.hero-grid')) return;

    var dots = document.createElement('div');
    dots.className = 'page-dots';
    dots.id = 'pageDots';
    dots.setAttribute('aria-label', '整页翻屏导航');
    document.body.appendChild(dots);

    var cue = document.createElement('button');
    cue.type = 'button';
    cue.className = 'hero-scroll-cue';
    cue.id = 'heroScrollCue';
    $('hero').appendChild(cue);
    cue.addEventListener('click', function () {
      if (!paging.mains.length) return;
      if (paging.activeMain >= paging.mains.length - 1) {
        scrollToY(0, true);
      } else {
        goToStop(paging.mains[paging.activeMain + 1].stopIdx);
      }
    });

    window.addEventListener('wheel', function (e) {
      if (!paging.enabled || introActive || isModalOpen()) return;
      var t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
      // 内部可滚动面板优先滚内部，滚到底/顶后再整页翻屏
      var sc = t && t.closest ? t.closest('.repo-tree, .chat-stream, .docs-article, pre') : null;
      if (sc && ((e.deltaY > 0 && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 3) || (e.deltaY < 0 && sc.scrollTop > 3))) return;
      if (Math.abs(e.deltaY) < 6) return;

      e.preventDefault();
      if (performance.now() < paging.lockUntil) return;
      goStep(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });

    window.addEventListener('keydown', function (e) {
      if (!paging.enabled || introActive || isModalOpen()) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;

      if (e.key === 'PageDown' || e.key === 'ArrowDown' || (e.key === ' ' && document.activeElement === document.body)) {
        e.preventDefault();
        if (performance.now() >= paging.lockUntil) goStep(1);
      } else if (e.key === 'PageUp' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (performance.now() >= paging.lockUntil) goStep(-1);
      } else if (e.key === 'Home') {
        e.preventDefault(); scrollToY(0, true);
      } else if (e.key === 'End') {
        e.preventDefault(); scrollToY(maxScrollY(), true);
      }
    });

    var scrollTick = false;
    window.addEventListener('scroll', function () {
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(function () { scrollTick = false; updateActiveUI(); });
    }, { passive: true });

    var rzTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(rzTimer);
      rzTimer = setTimeout(syncPagingMode, 180);
    });

    syncPagingMode();
    computeStops();
    // 异步内容加载完毕后重新校准停靠位置
    setTimeout(computeStops, 1200);
    setTimeout(computeStops, 3000);
  }

  function renderDots() {
    var box = $('pageDots');
    if (!box) return;
    box.innerHTML = '';
    var mainDefs = [
      { label: '首屏' },
      { label: '一句话实验室' },
      { label: '不懂代码也能写' },
      { label: '快捷入口与开源' },
      { label: '免费下载' }
    ];
    mainDefs.forEach(function (d, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pd-item' + (i === 0 ? ' active' : '');
      b.setAttribute('aria-label', '跳转到：' + d.label);
      b.innerHTML = '<span class="pd-tip">' + d.label + '</span>';
      b.addEventListener('click', function () {
        if (!paging.mains[i]) computeStops();
        if (paging.mains[i]) goToStop(paging.mains[i].stopIdx);
      });
      box.appendChild(b);
    });
  }

  /* =====================================================================
   * 二、开场加载动画页（5 步流程互动 + 缩放飞入右侧 CDR 模拟器）
   * ===================================================================== */
  var ORDER = { idle: 0, kb: 1, req: 2, send: 3, code: 4, done: 5, fly: 6, over: 7 };
  var phase = 'idle';
  var timers = [], intervals = [];
  var fxRaf = null, particles = [], ambient = [];
  var prog = { from: 0, to: 0, t0: 0, dur: 1 };
  var circlesBorn = []; // 12 个圆出现时间戳（用于弹性弹出）
  var promptText = '帮我写一个编号圆插件：3 列 4 行，自动排到 A4 纸上';

  var CODE_LINES = [
    '<span class="tok-c">// AI 阅读知识库后编写 · 阿杰 C# 内存编译插件</span>',
    '<span class="tok-k">var</span> app = host.Application;',
    '<span class="tok-k">var</span> layer = app.ActiveLayer;',
    '<span class="tok-k">double</span> gapX = <span class="tok-n">54.0</span>, gapY = <span class="tok-n">62.0</span>;',
    '<span class="tok-k">int</span> num = <span class="tok-n">1</span>;',
    '<span class="tok-c">// 在 A4 纸上按 3 列 × 4 行创建编号圆</span>',
    '<span class="tok-k">for</span> (<span class="tok-k">int</span> r = <span class="tok-n">0</span>; r &lt; <span class="tok-n">4</span>; r++) {',
    '  <span class="tok-k">for</span> (<span class="tok-k">int</span> c = <span class="tok-n">0</span>; c &lt; <span class="tok-n">3</span>; c++) {',
    '    <span class="tok-k">var</span> sh = layer.CreateEllipse(x, y, x+<span class="tok-n">36</span>, y+<span class="tok-n">36</span>);',
    '    sh.Fill.ApplyUniformFill(CreateRGB(37, 99, 235));',
    '    <span class="tok-k">var</span> tx = layer.CreateArtisticText(num.ToString());',
    '    tx.Fill.ApplyUniformFill(CreateRGB(255, 255, 255));',
    '    num++;',
    '  }',
    '}',
    '<span class="tok-c">// 打包为「名称 / xaml / xaml.cs」3 键 JSON</span>',
    '{ <span class="tok-a">"name"</span>: <span class="tok-s">"A4 批量编号圆"</span>, <span class="tok-a">"ready"</span>: <span class="tok-n">true</span> }'
  ];

  function clearTimers() {
    timers.forEach(clearTimeout);
    intervals.forEach(clearInterval);
    timers = [];
    intervals = [];
  }
  function later(fn, ms) {
    var id = setTimeout(function () {
      timers = timers.filter(function (x) { return x !== id; });
      fn();
    }, ms);
    timers.push(id);
    return id;
  }
  function every(fn, ms) { var id = setInterval(fn, ms); intervals.push(id); return id; }

  function setProgress(from, to, dur) {
    prog = { from: from, to: to, t0: performance.now(), dur: Math.max(1, dur || 300) };
  }

  function setStepUI(stepNum, caption) {
    var steps = document.querySelectorAll('#inSteps .in-step');
    var links = document.querySelectorAll('#inSteps .in-link');
    steps.forEach(function (el, i) {
      var n = i + 1;
      el.classList.toggle('active', n === stepNum);
      el.classList.toggle('done', n < stepNum);
      var ic = el.querySelector('.in-st-ic');
      if (ic) ic.textContent = n < stepNum ? '✓' : String(n);
    });
    links.forEach(function (lk, i) { lk.classList.toggle('done', i < stepNum - 1); });
    if (caption) $('inCaption').textContent = caption;
  }

  function initAmbient() {
    ambient = [];
    for (var i = 0; i < 48; i++) {
      ambient.push({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 1.8, s: 0.0004 + Math.random() * 0.0009, a: 0.15 + Math.random() * 0.4 });
    }
  }

  function burst(clientX, clientY, count, colors, spread) {
    var canvas = $('inFxCanvas');
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    var lx = clientX - rect.left, ly = clientY - rect.top;
    var pal = colors || ['#38bdf8', '#2563eb', '#7dd3fc', '#a5b4fc', '#34d399'];
    for (var i = 0; i < (count || 28); i++) {
      var ang = Math.random() * Math.PI * 2;
      var sp = (1.5 + Math.random() * 5) * (spread || 1);
      particles.push({ x: lx, y: ly, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 1, decay: 0.014 + Math.random() * 0.018, color: pal[i % pal.length], size: 2 + Math.random() * 3 });
    }
  }

  function drawCircleGridOnCanvas(ctx, logicalW, logicalH, a4, count, radiusScaleFn) {
    ctx.fillStyle = '#3b3d40';
    ctx.fillRect(0, 0, logicalW, logicalH);
    var g = ctx.createRadialGradient(306, 180, 30, 306, 180, 340);
    g.addColorStop(0, 'rgba(255,255,255,.04)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, logicalW, logicalH);

    // 标尺
    ctx.fillStyle = '#35373b';
    ctx.fillRect(0, 0, logicalW, 22); ctx.fillRect(0, 0, 18, logicalH);
    ctx.fillStyle = '#25272a'; ctx.fillRect(0, 0, 18, 22);
    ctx.strokeStyle = '#8b9098'; ctx.lineWidth = 1;
    ctx.fillStyle = '#c7cbd1'; ctx.font = '9px Segoe UI, sans-serif'; ctx.textAlign = 'center';
    var cxCenter = a4.px + a4.pw / 2;
    for (var i = -3; i <= 8; i++) {
      var gx = cxCenter + i * 52;
      if (gx < 26 || gx > logicalW - 12) continue;
      ctx.beginPath(); ctx.moveTo(gx, 22); ctx.lineTo(gx, 14); ctx.stroke();
      ctx.fillText(i === 0 ? '0' : String(Math.abs(i) * 40), gx, 10);
    }

    // A4 白纸
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(a4.px, a4.py, a4.pw, a4.ph);
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.strokeRect(a4.px - 0.5, a4.py - 0.5, a4.pw + 1, a4.ph + 1);

    // 编号圆（与真实 heroCanvasSim circle 动作坐标完全一致）
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var n = 0; n < count; n++) {
      var r = Math.floor(n / 3), c = n % 3;
      var scale = radiusScaleFn ? radiusScaleFn(n) : 1;
      if (scale <= 0.01) continue;
      var rad = 18 * scale;
      ctx.fillStyle = '#2563eb';
      ctx.beginPath(); ctx.arc(252 + c * 54, 88 + r * 62, rad, 0, Math.PI * 2); ctx.fill();
      if (scale > 0.55) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
        ctx.fillText(String(n + 1), 252 + c * 54, 88 + r * 62 + 0.5);
      }
    }
  }

  function drawMiniA4(now) {
    var cv = $('inMiniA4');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = 'rgba(37,99,235,.12)'; ctx.lineWidth = 1;
    ctx.strokeRect(12, 12, cv.width - 24, cv.height - 24);

    for (var n = 0; n < 12; n++) {
      if (!circlesBorn[n]) continue;
      var age = now - circlesBorn[n];
      var sc = age < 220 ? Math.max(0.05, easeOutBack(age / 220)) : 1;
      var r = Math.floor(n / 3), c = n % 3;
      var x = 52 + c * 68, y = 58 + r * 72;
      ctx.save();
      ctx.translate(x, y); ctx.scale(sc, sc);
      ctx.fillStyle = '#2563eb';
      ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(n + 1), 0, 1);
      ctx.restore();
    }
  }

  function fxLoop() {
    if (!introActive) return;
    var canvas = $('inFxCanvas');
    if (canvas) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
      var ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var cw = canvas.clientWidth, ch = canvas.clientHeight;
      ctx.clearRect(0, 0, cw, ch);

      // 背景漂浮微粒
      ctx.fillStyle = '#38bdf8';
      ambient.forEach(function (p) {
        p.y -= p.s; if (p.y < 0) p.y = 1;
        ctx.globalAlpha = p.a;
        ctx.beginPath(); ctx.arc(p.x * cw, p.y * ch, p.r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;

      // 爆裂火花
      particles = particles.filter(function (p) { return p.life > 0.02; });
      particles.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.08;
        p.life -= p.decay;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * p.life + 0.6, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    // 总进度条
    var now = performance.now();
    var k = clamp((now - prog.t0) / prog.dur, 0, 1);
    var val = prog.from + (prog.to - prog.from) * (1 - Math.pow(1 - k, 3));
    if ($('inTotalBar')) $('inTotalBar').style.width = val.toFixed(1) + '%';
    if ($('inTotalPct')) $('inTotalPct').textContent = Math.round(val) + '%';

    // 阶段 4：同步驱动小 A4 圆点出现
    if (phase === 'code' || phase === 'done') {
      var showN = circlesBorn.filter(function (b) { return !!b; }).length;
      drawMiniA4(now);
      if ($('inPrevStatus') && phase === 'code') $('inPrevStatus').textContent = 'CreateEllipse × ' + showN + ' / 12';
    }

    fxRaf = requestAnimationFrame(fxLoop);
  }

  function drawFlyCanvas() {
    var cv = $('inFlyCanvas');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawCircleGridOnCanvas(ctx, 600, 360, { px: 200, py: 32, pw: 212, ph: 300 }, 12, null);
  }

  function resetIntroDOM() {
    var loader = $('introLoader');
    if (!loader) return;
    loader.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
    loader.style.opacity = '';
    loader.style.pointerEvents = '';
    loader.hidden = false;

    ['inBgLayer', 'inStage', 'inStageHolder'].forEach(function (id) { $(id).style.opacity = ''; });
    document.querySelectorAll('.in-top, .in-steps-wrap, .in-bottom').forEach(function (el) { el.style.opacity = ''; });

    var st = $('inStage');
    st.classList.remove('is-done');
    st.style.transform = '';
    st.style.opacity = '';
    st.style.setProperty('--rx', '0deg');
    st.style.setProperty('--ry', '0deg');

    $('inPaneChat').style.display = 'flex';
    $('inPaneChat').style.opacity = '';
    $('inPaneCode').style.display = 'none';
    $('inPaneCode').style.opacity = '';
    $('inDoneBanner').style.display = 'none';
    $('inLandingFace').style.display = 'none';
    $('inSysMsg').style.display = 'none';
    $('inUserMsg').style.display = 'none';
    $('inThinking').style.display = 'none';
    $('inFlyFile').style.display = 'none';
    $('inShockwave').style.opacity = '0';

    $('inDropzone').classList.remove('hit');
    $('inKbBar').style.width = '0%';
    $('inKbPct').textContent = '0%';
    $('inKbPill').classList.remove('loaded');
    $('inKbPill').textContent = '知识库 · 127 KB';
    document.querySelectorAll('#inSpecChips span').forEach(function (s) { s.classList.remove('lit'); });
    $('inAiStatus').textContent = '等待投喂知识库…';

    $('inInputBox').classList.remove('focus');
    $('inTypeText').textContent = '';
    $('inInputHint').textContent = '输入你的插件需求…';
    $('inInputHint').style.opacity = '1';
    $('inUserText').textContent = '';
    $('inSendBtn').classList.remove('armed', 'fired');
    $('inSendBtn').querySelector('span').textContent = '发送';

    $('inCodeEditor').innerHTML = '';
    $('inPctNum').textContent = '0';
    $('inCompileLabel').textContent = '正在生成代码';
    $('inPrevStatus').textContent = '等待对象生成…';
    circlesBorn = new Array(12).fill(0);
    drawMiniA4(performance.now());
    setProgress(0, 0, 1);
    initAmbient();
  }

  /* ---------- 阶段 1：把知识库丢给 AI ---------- */
  function runKB() {
    setStepUI(1, '第 1 步 / 共 5 步：先把阿杰知识库丢给 AI…');
    setProgress(0, 22, 900);
    $('inActionBtn').textContent = '跳过投喂 »';

    var file = $('inFlyFile');
    file.style.display = 'flex';
    var sr = $('inStage').getBoundingClientRect();
    var dz = $('inDropzone').getBoundingClientRect();
    var targetX = (dz.left - sr.left) + dz.width * 0.28 - 80;
    var targetY = (dz.top - sr.top) + dz.height / 2 - 30;

    var anim = file.animate([
      { transform: 'translate(-260px, -40px) rotate(-14deg) scale(.85)', opacity: 0 },
      { transform: 'translate(-90px, -10px) rotate(-8deg) scale(1)', opacity: 1, offset: 0.28 },
      { transform: 'translate(' + targetX + 'px, ' + targetY + 'px) rotate(0deg) scale(.45)', opacity: 0.9 }
    ], { duration: 620, easing: 'cubic-bezier(.25,.85,.3,1)', fill: 'forwards' });

    anim.onfinish = function () {
      if (phase !== 'kb') return;
      file.style.display = 'none';
      $('inDropzone').classList.add('hit');
      $('inKbPill').classList.add('loaded');
      $('inKbPill').textContent = '✔ 知识库已注入';
      $('inAiStatus').textContent = '正在读取 127 KB 规范…';
      document.querySelectorAll('#inSpecChips span').forEach(function (s, i) {
        later(function () { if (phase === 'kb' || ORDER[phase] >= ORDER.req) s.classList.add('lit'); }, 60 + i * 85);
      });

      // 冲击波光环
      var sw = $('inShockwave');
      var dzl = (dz.left - sr.left) + dz.width / 2 - 15;
      var dzt = (dz.top - sr.top) + dz.height / 2 - 15;
      sw.style.left = dzl + 'px'; sw.style.top = dzt + 'px';
      sw.animate([{ transform: 'scale(.4)', opacity: 0.95 }, { transform: 'scale(16)', opacity: 0 }], { duration: 650, easing: 'ease-out' });
      burst(dz.left + dz.width * 0.45, dz.top + dz.height / 2, 34, null, 1.2);

      // 知识库百分比快速读条
      var t0 = performance.now();
      var iv = every(function () {
        var p = clamp((performance.now() - t0) / 420, 0, 1);
        $('inKbBar').style.width = (p * 100) + '%';
        $('inKbPct').textContent = Math.round(p * 100) + '%';
        if (p >= 1) {
          clearInterval(iv);
          intervals = intervals.filter(function (x) { return x !== iv; });
          $('inSysMsg').style.display = 'flex';
          $('inAiStatus').textContent = '知识库已消化 · 等待你的需求';
        }
      }, 30);
    };

    later(function () { runReq(); }, 1020);
  }

  /* ---------- 阶段 2：提出要求 ---------- */
  function runReq() {
    if (ORDER[phase] >= ORDER.req) return;
    clearTimers();
    phase = 'req';
    $('inKbBar').style.width = '100%';
    $('inKbPct').textContent = '100%';
    $('inDropzone').classList.add('hit');
    document.querySelectorAll('#inSpecChips span').forEach(function (s) { s.classList.add('lit'); });
    if ($('inFlyFile')) $('inFlyFile').style.display = 'none';
    setStepUI(2, '第 2 步 / 共 5 步：用大白话提出要求，不懂代码也能说…');
    setProgress(22, 38, 900);
    $('inInputBox').classList.add('focus');
    $('inInputHint').style.opacity = '0';
    $('inSendBtn').classList.add('armed');
    $('inAiStatus').textContent = '知识库已就绪 · 倾听你的需求中';
    $('inActionBtn').textContent = '立即发送 ↵';

    var idx = 0;
    var iv = every(function () {
      idx++;
      $('inTypeText').textContent = promptText.slice(0, idx);
      if (idx >= promptText.length) {
        clearInterval(iv);
        intervals = intervals.filter(function (x) { return x !== iv; });
      }
    }, 30);

    later(function () { runSend(); }, 880);
  }

  /* ---------- 阶段 3：发送 ---------- */
  function runSend() {
    if (ORDER[phase] >= ORDER.send) return;
    clearTimers();
    phase = 'send';
    setStepUI(3, '第 3 步 / 共 5 步：一键发送给 AI，需求开始变成代码！');
    setProgress(38, 48, 480);

    $('inTypeText').textContent = promptText;
    $('inInputHint').style.opacity = '0';
    var btn = $('inSendBtn');
    btn.classList.remove('armed');
    btn.classList.add('fired');
    btn.querySelector('span').textContent = '已发送 ✓';

    // 发送按钮烟花
    var br = btn.getBoundingClientRect();
    burst(br.left + br.width / 2, br.top + br.height / 2, 24, ['#38bdf8', '#60a5fa', '#ffffff', '#34d399'], 0.9);

    $('inUserText').textContent = promptText;
    var um = $('inUserMsg');
    um.style.display = 'flex';
    um.animate([
      { opacity: 0, transform: 'translateY(120px) scale(.88)' },
      { opacity: 1, transform: 'translateY(0) scale(1)' }
    ], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.15)' });

    // 清空输入框，模拟消息真正发出
    later(function () {
      $('inTypeText').textContent = '';
      $('inInputHint').textContent = '消息已发送，AI 正在接单…';
      $('inInputHint').style.opacity = '1';
      $('inThinking').style.display = 'flex';
      $('inAiStatus').textContent = '已收到需求 · 正在构思排版与代码';
      $('inInputBox').classList.remove('focus');
    }, 300);

    $('inActionBtn').textContent = '立即开始写代码 »';
    later(function () { runCode(); }, 620);
  }

  /* ---------- 阶段 4：AI 开始写代码 ---------- */
  var codeShown = 0;
  function renderCodeUpTo(n) {
    var box = $('inCodeEditor');
    if (!box) return;
    n = Math.min(CODE_LINES.length, n);
    while (codeShown < n) {
      var div = document.createElement('div');
      div.className = 'cl';
      div.innerHTML = CODE_LINES[codeShown];
      box.appendChild(div);
      codeShown++;
    }
    box.scrollTop = box.scrollHeight;
  }

  function spawnNextCircle() {
    var born = circlesBorn.filter(function (b) { return !!b; }).length;
    if (born < 12) {
      circlesBorn[born] = performance.now();
      // 在右侧小 A4 圆点处爆一点光粒
      var cv = $('inMiniA4');
      if (cv) {
        var r = cv.getBoundingClientRect();
        var col = born % 3, row = Math.floor(born / 3);
        burst(r.left + r.width * ((52 + col * 68) / 240), r.top + r.height * ((58 + row * 72) / 330), 8, ['#38bdf8', '#2563eb', '#ffffff'], 0.45);
      }
    }
  }

  function runCode() {
    if (ORDER[phase] >= ORDER.code) return;
    clearTimers();
    phase = 'code';
    codeShown = 0;
    circlesBorn = new Array(12).fill(0);
    $('inCodeEditor').innerHTML = '';

    setStepUI(4, '第 4 步 / 共 5 步：AI 开始写代码——左侧写代码，右侧 A4 同步长出来！');
    setProgress(48, 94, 1650);
    $('inPaneChat').style.display = 'none';
    var pc = $('inPaneCode');
    pc.style.display = 'flex';
    pc.animate([{ opacity: 0, transform: 'translateY(18px) scale(.98)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 320, easing: 'ease-out' });
    $('inCompileLabel').textContent = 'AI 正在编写 C# / JSON';
    $('inActionBtn').textContent = '加速编译 »';

    // 代码逐行倾泻 + 百分比 + A4 圆点同步生成
    var t0 = performance.now();
    var dur = 1520;
    var iv = every(function () {
      var p = clamp((performance.now() - t0) / dur, 0, 1);
      renderCodeUpTo(Math.ceil(p * CODE_LINES.length));
      var targetCircles = Math.floor(p * 12.99);
      var cur = circlesBorn.filter(function (b) { return !!b; }).length;
      while (cur < targetCircles) { spawnNextCircle(); cur++; }
      $('inPctNum').textContent = String(Math.min(99, Math.round(p * 99)));
      if (p >= 1) {
        clearInterval(iv);
        intervals = intervals.filter(function (x) { return x !== iv; });
      }
    }, 40);

    later(function () { runDone(); }, 1700);
  }

  /* ---------- 阶段 5：写好 ---------- */
  function runDone() {
    if (ORDER[phase] >= ORDER.done) return;
    clearTimers();
    phase = 'done';
    renderCodeUpTo(CODE_LINES.length);
    circlesBorn = circlesBorn.map(function (b) { return b || (performance.now() - 500); });
    $('inPctNum').textContent = '100';
    $('inCompileLabel').textContent = '编译通过 ✔';
    $('inPrevStatus').textContent = '✔ 12 个编号圆全部就位';
    drawMiniA4(performance.now());

    setStepUI(5, '第 5 步 / 共 5 步：插件写好啦！马上把它装进右侧 CorelDRAW 模拟器…');
    setProgress(94, 100, 420);
    $('inStage').classList.add('is-done');
    $('inDoneBanner').style.display = 'flex';
    $('inActionBtn').textContent = '立即查看画布 »';

    var sr = $('inStage').getBoundingClientRect();
    burst(sr.left + sr.width * 0.5, sr.top + 40, 52, ['#34d399', '#38bdf8', '#6ee7b7', '#fde68a'], 1.35);

    later(function () { runFly(); }, 820);
  }

  /* ---------- 终章：缩放飞入右侧 heroCanvasSim ---------- */
  function runFly() {
    if (ORDER[phase] >= ORDER.fly) return;
    clearTimers();
    phase = 'fly';

    var loader = $('introLoader');
    var stage = $('inStage');
    var targetCv = $('heroCanvasSim') || document.querySelector('.cdr-window');
    if (!targetCv) { cleanupIntro(); return; }

    // 让真实窗口已在视口内且 reveal 动画完成
    var demoWrap = document.querySelector('.hero-demo-wrap');
    if (demoWrap) demoWrap.classList.add('visible');
    scrollToY(0, false);

    var rt = targetCv.getBoundingClientRect();
    if (rt.top < 76 || rt.bottom > window.innerHeight - 16) {
      scrollToY(rt.top + window.scrollY - 88, false);
      rt = targetCv.getBoundingClientRect();
    }

    // 先把真实模拟器切成同样的 12 个编号圆，隐藏在飞行卡片底下待命
    var circleBtn = document.querySelector('[data-hero-act="circle"]');
    if (circleBtn) circleBtn.click();

    stage.style.setProperty('--rx', '0deg');
    stage.style.setProperty('--ry', '0deg');
    stage.style.transform = '';
    stage.getAnimations().forEach(function (a) { a.cancel(); });

    $('inPaneCode').style.display = 'none';
    $('inDoneBanner').style.display = 'none';
    $('inLandingFace').style.display = 'flex';
    drawFlyCanvas();

    // 背景、顶部步骤条、底部进度条淡出，露出底层真实首页
    ['inBgLayer'].forEach(function (id) {
      $(id).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-in-out', fill: 'forwards' });
    });
    document.querySelectorAll('.in-top, .in-steps-wrap, .in-bottom').forEach(function (el) {
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
    });
    loader.style.pointerEvents = 'none';

    var r0 = stage.getBoundingClientRect();
    var dx = rt.left - r0.left;
    var dy = rt.top - r0.top;
    var sx = rt.width / r0.width;
    var sy = rt.height / r0.height;

    var flyAnim = stage.animate([
      { transform: 'translate(0px, 0px) scale(1, 1)', borderRadius: '20px', boxShadow: '0 30px 90px rgba(0,0,0,.62), 0 0 80px rgba(56,189,248,.45)' },
      { transform: 'translate(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px) scale(' + sx.toFixed(4) + ', ' + sy.toFixed(4) + ')', borderRadius: '0px', boxShadow: '0 0 40px rgba(56,189,248,.35)' }
    ], { duration: 1050, easing: 'cubic-bezier(.42, 0, .58, 1)', fill: 'forwards' });

    flyAnim.onfinish = function () {
      if (phase !== 'fly') return;
      var fade = stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' });
      fade.onfinish = function () { if (phase === 'fly') cleanupIntro(true); };
      setTimeout(function () { if (phase === 'fly') cleanupIntro(true); }, 450);
    };
    // 兜底（极端情况下动画被打断也能收尾）
    later(function () { if (phase === 'fly') cleanupIntro(true); }, 1550);
  }

  function cleanupIntro(flash) {
    clearTimers();
    phase = 'over';
    introActive = false;
    document.body.dataset.introState = 'done';
    window.__introDone = true;
    if (fxRaf) { cancelAnimationFrame(fxRaf); fxRaf = null; }

    var loader = $('introLoader');
    if (loader) {
      loader.hidden = true;
      loader.style.pointerEvents = 'none';
    }

    var win = document.querySelector('.cdr-window');
    if (flash && win) {
      win.classList.remove('cdr-arrive-flash');
      void win.offsetWidth;
      win.classList.add('cdr-arrive-flash');
      setTimeout(function () { win.classList.remove('cdr-arrive-flash'); }, 1500);
      var term = $('heroTerm');
      if (term) {
        term.innerHTML = '';
        var div = document.createElement('div');
        div.innerHTML = '<span class="t-ai">AI 执行</span> 插件写好啦！编号圆 × 12 已装入 A4 画布 —— 试试直接拖动、左侧工具新建或点击下方色板改色';
        term.appendChild(div);
      }
    }
    setTimeout(computeStops, 150);
  }

  function playIntro() {
    var loader = $('introLoader');
    if (!loader) return;
    clearTimers();
    if (fxRaf) { cancelAnimationFrame(fxRaf); fxRaf = null; }
    phase = 'idle';
    introActive = true;
    document.body.dataset.introState = 'playing';
    window.__introDone = false;
    particles = [];

    scrollToY(0, false);
    resetIntroDOM();
    fxLoop();
    runKB();
    // 标记 phase 为 kb（runKB 在 idle 之后调用，这里统一设置）
  }

  // runKB 入口统一包装，确保 phase 单调推进
  var _runKB = runKB;
  runKB = function () {
    if (ORDER[phase] >= ORDER.kb) return;
    clearTimers();
    phase = 'kb';
    _runKB();
  };

  function bindIntroEvents() {
    if (!$('introLoader')) return;
    // 默认 html 平滑滚动会影响 instant 兜底，这里包一层原生行为
    $('inSkipBtn').addEventListener('click', function (e) { e.stopPropagation(); cleanupIntro(false); });
    $('inActionBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      advanceByPhase();
    });
    $('inSendBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      if (phase === 'kb') { runKBToEndAndReq(); }
      else if (phase === 'req') { runSend(); }
    });
    // 点击步骤胶囊可直接跳到后续阶段预览
    document.querySelectorAll('#inSteps .in-step').forEach(function (el) {
      el.addEventListener('click', function () {
        var n = parseInt(el.getAttribute('data-step'), 10);
        jumpToStep(n);
      });
      el.style.cursor = 'pointer';
    });

    // 3D 鼠标视差互动（只作用在内部 pane，不影响飞行位移）
    var holder = $('inStageHolder');
    holder.addEventListener('mousemove', function (e) {
      if (!introActive || phase === 'fly') return;
      var r = holder.getBoundingClientRect();
      var nx = (e.clientX - r.left) / r.width - 0.5;
      var ny = (e.clientY - r.top) / r.height - 0.5;
      $('inStage').style.setProperty('--ry', (nx * 7).toFixed(2) + 'deg');
      $('inStage').style.setProperty('--rx', (-ny * 7).toFixed(2) + 'deg');
    });
    holder.addEventListener('mouseleave', function () {
      $('inStage').style.setProperty('--rx', '0deg');
      $('inStage').style.setProperty('--ry', '0deg');
    });

    window.addEventListener('keydown', function (e) {
      if (!introActive) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cleanupIntro(false); }
      else if (e.key === 'Enter' || (e.key === ' ' && !e.repeat)) {
        e.preventDefault(); e.stopPropagation();
        if (performance.now() - (lastKeyAdvance || 0) > 240) { lastKeyAdvance = performance.now(); advanceByPhase(); }
      }
    }, true);

    // 开场期间阻止底层滚轮滚动
    $('introLoader').addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false });

    var replay = $('btnReplayIntro');
    if (replay) replay.addEventListener('click', function () { playIntro(); });

    window.CDRIntro = { play: playIntro, skip: function () { cleanupIntro(false); }, state: function () { return phase; } };
  }

  var lastKeyAdvance = 0;
  function runKBToEndAndReq() {
    // 在 kb 阶段点发送：知识库立即载入完毕并进入提要求（再点即发送）
    $('inFlyFile').style.display = 'none';
    $('inDropzone').classList.add('hit');
    $('inKbBar').style.width = '100%';
    $('inKbPct').textContent = '100%';
    $('inKbPill').classList.add('loaded');
    $('inKbPill').textContent = '✔ 知识库已注入';
    $('inSysMsg').style.display = 'flex';
    document.querySelectorAll('#inSpecChips span').forEach(function (s) { s.classList.add('lit'); });
    runReq();
  }

  function advanceByPhase() {
    if (phase === 'kb') runKBToEndAndReq();
    else if (phase === 'req') runSend();
    else if (phase === 'send') runCode();
    else if (phase === 'code') runDone();
    else if (phase === 'done') runFly();
  }

  function jumpToStep(n) {
    if (!introActive || n <= 1) {
      if (n === 1 && phase !== 'kb') { phase = 'idle'; resetIntroDOM(); introActive = true; fxLoop(); runKB(); }
      return;
    }
    if (n === 2) {
      if (phase === 'kb') runKBToEndAndReq();
    } else if (n === 3) {
      if (phase === 'kb') { runKBToEndAndReq(); runSend(); }
      else if (phase === 'req') runSend();
    } else if (n === 4) {
      if (phase === 'kb') { phase = 'req'; runSend(); }
      if (phase === 'req') runSend();
      if (phase === 'send') runCode();
    } else if (n === 5) {
      if (phase === 'kb') { phase = 'req'; runSend(); }
      if (phase === 'req') runSend();
      if (phase === 'send') runCode();
      if (phase === 'code') runDone();
    }
  }

  function initIntro() {
    if (!$('introLoader')) return;
    bindIntroEvents();
    var params = new URLSearchParams(location.search);
    var noIntro = params.get('nointro') === '1' || params.get('intro') === '0';
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (noIntro || reduced) {
      $('introLoader').hidden = true;
      introActive = false;
      document.body.dataset.introState = 'done';
      window.__introDone = true;
      return;
    }
    playIntro();
  }

  /* =====================================================================
   * 三、「快速入门」入口 + 慢节奏加载动画 + 完成后显示「阅读全文」
   * ===================================================================== */
  var QS_STAGES = [
    {
      title: '正在检查安装包与运行环境…',
      sub: '核对 CorelDRAW 2025 / 2026 与阿杰运行时 v1.27，支持一键安装器与绿色包',
      icon: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>'
    },
    {
      title: '正在为你准备阿杰知识库…',
      sub: '整理 ajie-knowledge-base.md（127 KB 规范），喂给 DeepSeek / Kimi / 豆包即可',
      icon: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-2.5-2-6.5-2-9-1v13c2.5-1 6.5-1 9 1 2.5-2 6.5-2 9-1V5c-2.5-1-6.5-1-9 1z"/><path d="M12 6v13"/></svg>'
    },
    {
      title: '正在整理「一句话造插件」步骤…',
      sub: '从大白话描述需求，到 AI 输出「名称 / xaml / xaml.cs」3 键 JSON 的完整链路',
      icon: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="14" y1="4" x2="10" y2="20"/></svg>'
    },
    {
      title: '正在生成图文快速入门指南…',
      sub: '汇总 3 种安装方式、插件存放目录与安全说明，马上为你打开全文入口',
      icon: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/></svg>'
    }
  ];
  var qsRaf = null;
  var qsDoneFlag = false;

  function resetQsUI() {
    if (qsRaf) { cancelAnimationFrame(qsRaf); qsRaf = null; }
    qsDoneFlag = false;
    $('qsCard').classList.remove('is-done');
    $('qsLoadingView').style.display = '';
    $('qsFlowBar').style.display = '';
    $('qsDoneView').hidden = true;
    $('qsBadge').className = 'qs-badge';
    $('qsBadge').innerHTML = '<i></i>快速入门 · 正在加载';
    $('btnQsCancel').textContent = '取消加载 ✕';
    $('qsBarFill').classList.remove('done');
    $('qsBarFill').style.width = '0%';
    $('qsArc').style.strokeDashoffset = '427.26';
    $('qsPctNum').textContent = '0';
    $('qsBarTip').textContent = '请稍候，正在为你整理快速入门内容（约 9 秒，不着急）…';
    setQsStage(0);
  }

  function setQsStage(idx) {
    var st = QS_STAGES[idx];
    if (!st) return;
    var iconEl = $('qsRingIcon');
    if (iconEl.getAttribute('data-si') !== String(idx)) {
      iconEl.setAttribute('data-si', String(idx));
      iconEl.innerHTML = st.icon;
      iconEl.style.animation = 'none';
      void iconEl.offsetWidth;
      iconEl.style.animation = '';
    }
    $('qsStageTitle').textContent = st.title;
    $('qsStageSub').textContent = st.sub;
    document.querySelectorAll('#qsStepList li').forEach(function (li, i) {
      li.classList.toggle('active', i === idx);
      li.classList.toggle('done', i < idx);
    });
    document.querySelectorAll('#qsFlowBar .qmf-node').forEach(function (n, i) {
      n.classList.toggle('on', i <= idx);
    });
  }

  function showQsDone() {
    if (qsDoneFlag) return;
    qsDoneFlag = true;
    if (qsRaf) { cancelAnimationFrame(qsRaf); qsRaf = null; }
    $('qsArc').style.strokeDashoffset = '0';
    $('qsPctNum').textContent = '100';
    $('qsBarFill').style.width = '100%';
    $('qsBarFill').classList.add('done');
    $('qsBarTip').textContent = '加载完成！点击下方「阅读全文」按钮查看完整图文指南';
    $('qsBadge').className = 'qs-badge done';
    $('qsBadge').innerHTML = '<i></i>快速入门 · 100% 加载完成';
    $('btnQsCancel').textContent = '关闭 ✕';
    $('qsLoadingView').style.display = 'none';
    $('qsFlowBar').style.display = 'none';
    $('qsDoneView').hidden = false;
    $('qsCard').classList.add('is-done');
  }

  function closeQsLoader() {
    if (qsRaf) { cancelAnimationFrame(qsRaf); qsRaf = null; }
    var l = $('qsLoader');
    if (l) l.hidden = true;
  }

  function openQsLoader() {
    var l = $('qsLoader');
    if (!l) return;
    resetQsUI();
    l.hidden = false;
    var t0 = performance.now();
    var stageSpan = 2100;      // 每个阶段 2.1 秒，从容可读
    var totalDur = 8400;       // 主体加载 8.4 秒，随后收尾到完成页

    function tick(now) {
      if (l.hidden || qsDoneFlag) return;
      var elapsed = now - t0;
      var raw = clamp(elapsed / totalDur, 0, 1);
      // 连续平滑进度（单调递增，不卡顿、不跳跃）
      var smooth = 0.35 * raw + 0.65 * (raw * raw * (3 - 2 * raw));
      if (elapsed >= totalDur) {
        showQsDone();
        return;
      }
      var pct = Math.min(99, Math.floor(smooth * 100));
      $('qsPctNum').textContent = String(pct);
      $('qsArc').style.strokeDashoffset = String((427.26 * (1 - smooth)).toFixed(2));
      $('qsBarFill').style.width = (smooth * 100).toFixed(2) + '%';
      setQsStage(Math.min(3, Math.floor(elapsed / stageSpan)));
      qsRaf = requestAnimationFrame(tick);
    }
    qsRaf = requestAnimationFrame(tick);
  }

  function initQuickEntry() {
    if (!$('btnQuickEntry') || !$('qsLoader')) return;
    $('btnQuickEntry').addEventListener('click', openQsLoader);
    $('btnQsCancel').addEventListener('click', closeQsLoader);
    $('btnQsCloseDone').addEventListener('click', closeQsLoader);
    window.addEventListener('keydown', function (e) {
      if ($('qsLoader').hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); closeQsLoader(); }
    });
    window.QSLoader = { open: openQsLoader, close: closeQsLoader, finish: showQsDone };
  }

  function init() {
    initPaging();
    renderDots();
    updateActiveUI();
    initIntro();
    initQuickEntry();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
