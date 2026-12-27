/* cdrai.top 主交互逻辑 */
(function () {
  'use strict';

  var BUNDLE = window.__CDRAI_BUNDLE__ || { site: {}, plugins: [], docsIndex: [], docs: {} };
  var state = {
    site: BUNDLE.site || {},
    plugins: BUNDLE.plugins || [],
    docsIndex: (BUNDLE.docsIndex || []).slice(),
    docsCache: Object.assign({}, BUNDLE.docs || {}),
    activeDoc: null,
    activeDocGroup: '全部',
    docsQuery: '',
    currentDocRaw: '',
    labAi: 'DeepSeek',
    labColor: '#4d6bfe',
    labPresetId: 'circles',
    labJsonObj: null,
    labJsonStr: '',
    labTimer: null,
    genTimers: [],
    pluginCat: '全部',
    pluginQuery: '',
    validatedObj: null
  };

  function $(id) { return document.getElementById(id); }
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /* ---------------- 链接与顶部公告栏工具 ---------------- */
  function normalizeUrl(raw) {
    var u = String(raw == null ? '' : raw).trim();
    if (!u) return '';
    if (/^(https?:)?\/\//i.test(u) || /^(mailto:|tel:|#|\/|\.)/i.test(u)) return u;
    // 形如 example.com/xxx.zip 或 www.example.com 的裸域名自动补 https://
    if (/^[\w-]+(\.[\w-]+)+\//.test(u) || /^www\./i.test(u)) return 'https://' + u;
    return u;
  }
  function applyLink(el, rawUrl, keepDownload) {
    if (!el) return;
    var url = normalizeUrl(rawUrl);
    if (!url) return;
    var isExt = /^(https?:)?\/\//i.test(url) || /^mailto:/i.test(url);
    el.setAttribute('href', url);
    if (isExt) {
      el.removeAttribute('download');
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener');
    } else {
      el.removeAttribute('target');
      el.removeAttribute('rel');
      if (keepDownload) el.setAttribute('download', '');
    }
  }
  function parseAnnouncementItems(raw) {
    return String(raw == null ? '' : raw).split(/\r?\n/).map(function (line) {
      line = line.trim();
      if (!line) return null;
      var parts = line.split(/\s*[|｜]\s*/);
      var text = (parts[0] || '').trim();
      if (!text) return null;
      return { text: text, url: (parts[1] || '').trim(), label: (parts[2] || '').trim() };
    }).filter(Boolean);
  }
  var annTimer = null;
  function applyAnnouncements(raw) {
    var txt = $('announceText');
    if (!txt) return;
    if (annTimer) { clearInterval(annTimer); annTimer = null; }
    var items = parseAnnouncementItems(raw);
    if (!items.length) return;
    var bar = $('announceBar');
    var link = qs('.announce-link', bar || document);
    if (link && link.dataset.defHref == null) {
      link.dataset.defHref = link.getAttribute('href') || '';
      link.dataset.defText = link.textContent || '立即查看 →';
    }
    var idx = 0;
    function paint(i, animate) {
      var it = items[i];
      function put() {
        txt.textContent = it.text;
        if (!link) return;
        if (it.url) {
          applyLink(link, it.url);
          link.textContent = it.label || '立即查看 →';
          link.style.display = '';
        } else if (items.length === 1) {
          link.setAttribute('href', link.dataset.defHref || '#download');
          link.removeAttribute('target');
          link.removeAttribute('rel');
          link.textContent = link.dataset.defText || '立即查看 →';
          link.style.display = '';
        } else {
          link.style.display = 'none';
        }
      }
      if (!animate) { put(); return; }
      txt.classList.remove('ann-in'); txt.classList.add('ann-out');
      if (link) { link.classList.remove('ann-in'); link.classList.add('ann-out'); }
      setTimeout(function () {
        put();
        txt.classList.remove('ann-out'); txt.classList.add('ann-in');
        if (link) { link.classList.remove('ann-out'); link.classList.add('ann-in'); }
        setTimeout(function () { txt.classList.remove('ann-in'); if (link) link.classList.remove('ann-in'); }, 420);
      }, 240);
    }
    paint(0, false);
    if (items.length > 1) {
      annTimer = setInterval(function () {
        if (document.hidden) return;
        if (bar && bar.matches && bar.matches(':hover')) return;
        idx = (idx + 1) % items.length;
        paint(idx, true);
      }, 4200);
    }
  }

  function toast(msg, type) {
    var box = $('toastBox');
    if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(function () { el.remove(); }, 300); }, 3000);
  }

  function downloadBlob(text, filename, mime) {
    var blob = new Blob([text], { type: mime || 'application/octet-stream;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 500);
  }

  function fetchJson(url) {
    if (location.protocol === 'file:') return Promise.reject('file-protocol');
    return fetch(url + (url.indexOf('?') === -1 ? '?' : '&') + 't=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  /* ---------------- 站点配置应用 ---------------- */
  function applySiteConfig() {
    var s = state.site || {};
    if (s.brand) {
      if ($('hero')) document.title = s.brand + ' — 自己的插件自己写 | 99% 代码由 AI 编写的 CorelDRAW 插件生态';
      if ($('brandName')) $('brandName').textContent = s.brand;
      if ($('footerBrand')) $('footerBrand').textContent = s.brand;
    }
    if (s.brandSub && $('brandSub')) $('brandSub').textContent = s.brandSub;
    if (s.announcement) applyAnnouncements(s.announcement);
    if (s.navDlText && $('navDlBtn')) $('navDlBtn').textContent = s.navDlText;
    if (s.navDlUrl && $('navDlBtn')) applyLink($('navDlBtn'), s.navDlUrl, true);
    if (s.githubUrl) {
      ['navGithub', 'btnStar', 'dlGithubBtn', 'footerGithub'].forEach(function (id) { if ($(id)) $(id).href = s.githubUrl; });
      var parts = s.githubUrl.replace(/\/$/, '').split('/');
      if (parts.length >= 2 && $('repoNameLabel')) $('repoNameLabel').textContent = parts[parts.length - 2] + '/' + parts[parts.length - 1];
    }
    if (s.theme) {
      var root = document.documentElement.style;
      if (s.theme.bg) root.setProperty('--bg', s.theme.bg);
      if (s.theme.bg2) root.setProperty('--bg2', s.theme.bg2);
      if (s.theme.primary) root.setProperty('--primary', s.theme.primary);
      if (s.theme.accent) root.setProperty('--accent', s.theme.accent);
      if (s.theme.violet) root.setProperty('--violet', s.theme.violet);
    }
    if (s.nav && s.nav.length) {
      var html = s.nav.map(function (n) { return '<a href="' + MD.esc(n.href) + '">' + MD.esc(n.label) + '</a>'; }).join('');
      if ($('navLinks')) $('navLinks').innerHTML = html;
      if ($('footerLinks')) $('footerLinks').innerHTML = html;
    }
    var h = s.hero || {};
    if (h.badge && $('heroBadgeText')) $('heroBadgeText').textContent = h.badge;
    if (h.titleLine1 && $('heroTitle1')) $('heroTitle1').textContent = h.titleLine1;
    if (h.titleLine2 && $('heroTitle2')) $('heroTitle2').textContent = h.titleLine2;
    if (h.percentLabel && $('percentLabel')) $('percentLabel').textContent = h.percentLabel;
    if (h.subtitle && $('heroSubtitle')) $('heroSubtitle').textContent = h.subtitle;
    if (h.ctaPrimaryText && $('ctaPrimaryText')) $('ctaPrimaryText').textContent = h.ctaPrimaryText;
    if (h.ctaPrimaryUrl && $('ctaPrimary')) applyLink($('ctaPrimary'), h.ctaPrimaryUrl, true);
    if (h.ctaSecondaryText && $('ctaSecondaryText')) $('ctaSecondaryText').textContent = h.ctaSecondaryText;
    if (h.ctaSecondaryUrl && $('ctaSecondary')) applyLink($('ctaSecondary'), h.ctaSecondaryUrl, true);
    if (h.ctaKbText && $('ctaKbText')) $('ctaKbText').textContent = h.ctaKbText;
    if (h.ctaKbUrl && $('ctaKb')) applyLink($('ctaKb'), h.ctaKbUrl, true);
    if (s.footer) {
      if (s.footer.slogan && $('footerSlogan')) $('footerSlogan').textContent = s.footer.slogan;
      if (s.footer.copyright && $('footerCopyright')) $('footerCopyright').textContent = s.footer.copyright;
      if (s.footer.icp && $('footerIcp')) $('footerIcp').textContent = s.footer.icp;
    }
    var stats = s.stats || [];
    if (stats.length && $('statsStrip')) {
      $('statsStrip').innerHTML = stats.map(function (it) {
        return '<div class="stat-item"><div class="stat-val">' + MD.esc(it.value) + '</div><div class="stat-label">' + MD.esc(it.label) + '</div></div>';
      }).join('');
    }
    if (s.lab) {
      if (s.lab.title && $('labTitle')) $('labTitle').textContent = s.lab.title;
      if (s.lab.subtitle && $('labSubtitle')) $('labSubtitle').textContent = s.lab.subtitle;
    }
    renderFaq();
  }

  /* ---------------- 导航 / 滚动 / Reveal ---------------- */
  function initCommon() {
    if ($('announceClose')) $('announceClose').onclick = function () { $('announceBar').style.display = 'none'; };
    if ($('menuToggle')) $('menuToggle').onclick = function () { if ($('navLinks')) $('navLinks').classList.toggle('open'); };
    document.addEventListener('click', function (e) {
      if (e.target.closest('#navLinks a') && $('navLinks')) $('navLinks').classList.remove('open');
    });
    window.addEventListener('scroll', function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      if ($('scrollProgress')) $('scrollProgress').style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
      if ($('backTop')) $('backTop').classList.toggle('show', window.scrollY > 600);
    }, { passive: true });
    if ($('backTop')) $('backTop').onclick = function () { window.scrollTo({ top: 0, behavior: 'smooth' }); };

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('visible');
          if (en.target.querySelector && en.target.querySelector('.code-share-bars')) {
            var bars = en.target.querySelector('.code-share-bars');
            bars.classList.add('animated');
          }
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    qsa('.reveal').forEach(function (el) { io.observe(el); });

    // CSS 里 csb-track 初始宽度过渡优化
    qsa('.csb-track i').forEach(function (i) {
      var w = i.style.width || '99%';
      if (!i.parentNode.parentNode.classList.contains('human')) {
        i.setAttribute('data-w', w);
        i.style.width = '0%';
        var parentIO = new IntersectionObserver(function (ents) {
          ents.forEach(function (en) { if (en.isIntersecting) { setTimeout(function () { i.style.width = w; }, 100); parentIO.disconnect(); } });
        }, { threshold: 0.3 });
        parentIO.observe(i);
      }
    });

    // Modal
    if ($('modalClose')) $('modalClose').onclick = closeModal;
    if ($('modalOverlay')) $('modalOverlay').addEventListener('click', function (e) { if (e.target === $('modalOverlay')) closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

    // 版本路径切换
    qsa('.ver-tab').forEach(function (btn) {
      btn.onclick = function () {
        qsa('.ver-tab').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var v = btn.getAttribute('data-ver');
        $('installPath').textContent = 'C:\\Program Files\\Corel\\CorelDRAW Graphics Suite\\' + v + '\\Programs64\\Addons\\ajie\\orc\\ai\\';
      };
    });
    if ($('btnCopyPath')) $('btnCopyPath').onclick = function () {
      MD.copyText($('installPath').textContent).then(function () { toast('安装目录路径已复制 ✓', 'ok'); });
    };

    if ($('btnLicense')) $('btnLicense').onclick = function () {
      openModal('MIT 开源许可证', '<p>本项目的运行时源码、宿主源码、知识库与插件 JSON 均以 MIT License 开源。</p>' +
        '<pre class="md-pre" style="margin-top:14px;background:#040b1e;border-radius:8px"><code>MIT License\n\nCopyright (c) 2026 晋天杰 (jintianjie)\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.</code></pre>');
    };
    buildRepoTree();
  }

  function openModal(title, html) {
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = html;
    MD.bindCodeCopy($('modalBody'));
    $('modalOverlay').style.display = 'flex';
  }
  function closeModal() { $('modalOverlay').style.display = 'none'; }

  /* ---------------- 99% 互动 ---------------- */
  function initHeroPercent() {
    if (!$('ringArc') || !$('onePercentBtn')) return;
    var pct = 99;
    var target = (state.site.hero && state.site.hero.bigPercent) || 99;
    var start = null;
    var arc = $('ringArc');
    var circumference = 314;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / 1500);
      var ease = 1 - Math.pow(1 - p, 3);
      var val = Math.round(ease * target);
      $('bigPercentNum').textContent = val;
      arc.style.strokeDashoffset = (circumference * (1 - (target * ease) / 100)).toFixed(1);
      if (p < 1) requestAnimationFrame(step);
    }
    setTimeout(function () { requestAnimationFrame(step); }, 250);

    var tip = $('onePercentTip');
    var btn = $('onePercentBtn');
    btn.onclick = function () {
      tip.classList.toggle('show');
      var banner = $('percentBanner');
      banner.classList.add('flash');
      setTimeout(function () { banner.classList.remove('flash'); }, 900);
      if (tip.classList.contains('show')) {
        btn.querySelector('span').textContent = '没错，就差你这一句！';
        $('onePercentTipText').textContent = (state.site.hero && state.site.hero.onePercentText) + '。不用写一行代码，说出需求就够了！';
      } else {
        btn.querySelector('span').textContent = '剩下 1% 是什么？';
      }
    };
  }

  /* ---------------- Hero 粒子网络背景 ---------------- */
  function initHeroParticles() {
    var cv = $('heroCanvas');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var nodes = [], mouse = { x: -999, y: -999 }, running = true;
    var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      var rect = cv.getBoundingClientRect();
      W = rect.width; H = rect.height;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.min(75, Math.floor(W * H / 16000));
      nodes = [];
      for (var i = 0; i < count; i++) {
        nodes.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .42, vy: (Math.random() - .5) * .42, r: Math.random() * 1.6 + .8 });
      }
    }
    resize();
    window.addEventListener('resize', resize);
    var hero = $('hero');
    hero.addEventListener('mousemove', function (e) {
      var r = cv.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    });
    hero.addEventListener('mouseleave', function () { mouse.x = -999; mouse.y = -999; });
    document.addEventListener('visibilitychange', function () { running = !document.hidden; });

    function draw() {
      requestAnimationFrame(draw);
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > W) n.vx *= -1;
        if (n.y < 0 || n.y > H) n.vy *= -1;
        var dxm = n.x - mouse.x, dym = n.y - mouse.y, dm = Math.sqrt(dxm * dxm + dym * dym);
        if (dm < 140 && dm > 1) { n.x += (dxm / dm) * 0.8; n.y += (dym / dm) * 0.8; }
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(96,165,250,.55)'; ctx.fill();
        for (var j = i + 1; j < nodes.length; j++) {
          var m = nodes[j], dx = n.x - m.x, dy = n.y - m.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < 135) {
            ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(m.x, m.y);
            ctx.strokeStyle = 'rgba(56,189,248,' + (0.18 * (1 - d / 135)).toFixed(3) + ')';
            ctx.lineWidth = 1; ctx.stroke();
          }
        }
      }
    }
    draw();
  }

  /* ---------------- Hero 右侧模拟 CDR 画布（CDR 2026 风格） ---------------- */
  var heroShapes = [], heroRAF = null, heroSelected = -1, heroTool = 'pick';
  // 逻辑坐标 600x360：左标尺宽 18，顶标尺高 22；A4 竖版白纸居中偏右
  var A4 = { px: 200, py: 32, pw: 212, ph: 300 };

  function defaultHeroShapes() {
    return [
      { type: 'rect', x: 262, y: 112, tx: 262, ty: 112, w: 62, h: 38, tw: 62, th: 38, color: '#e11d48', text: '标签 A' },
      { type: 'rect', x: 350, y: 228, tx: 350, ty: 228, w: 64, h: 38, tw: 64, th: 38, color: '#2563eb', text: '包装 B' },
      { type: 'ellipse', x: 306, y: 210, tx: 306, ty: 210, w: 50, h: 50, tw: 50, th: 50, color: '#f59e0b', text: '贴纸 C' },
      { type: 'text', x: 306, y: 70, tx: 306, ty: 70, w: 116, h: 24, tw: 116, th: 24, color: '#1e293b', text: 'CDRAI 2026' }
    ];
  }

  function resetHeroShapes() {
    heroShapes = defaultHeroShapes();
    heroSelected = 0;
  }

  function drawHeroCanvas() {
    var cv = $('heroCanvasSim');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    resetHeroShapes();

    function syncSimSize() {
      var r = cv.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var tw = Math.max(1, Math.round(r.width * dpr)), th = Math.max(1, Math.round(r.height * dpr));
      if (cv.width !== tw || cv.height !== th) { cv.width = tw; cv.height = th; }
    }
    syncSimSize();
    if (window.ResizeObserver) { new ResizeObserver(syncSimSize).observe(cv); }
    window.addEventListener('resize', syncSimSize);

    function drawRulers() {
      var W = 600, H = 360;
      // 左标尺与顶标尺
      ctx.fillStyle = '#35373b'; ctx.fillRect(0, 0, W, 22); ctx.fillRect(0, 0, 18, H);
      ctx.fillStyle = '#25272a'; ctx.fillRect(0, 0, 18, 22);
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 22.5); ctx.lineTo(W, 22.5); ctx.moveTo(18.5, 22); ctx.lineTo(18.5, H); ctx.stroke();
      // 刻度与数字
      ctx.fillStyle = '#c7cbd1'; ctx.font = '9px Segoe UI, sans-serif'; ctx.textAlign = 'center';
      var pageLeftX = A4.px, pageCenterX = A4.px + A4.pw / 2;
      for (var i = -3; i <= 8; i++) {
        var gx = pageCenterX + i * 52;
        if (gx < 26 || gx > W - 12) continue;
        ctx.strokeStyle = '#8b9098'; ctx.beginPath(); ctx.moveTo(gx, 22); ctx.lineTo(gx, 14); ctx.stroke();
        ctx.fillText(Math.abs(i) * 40 === 0 ? '0' : String(Math.abs(i) * 40), gx, 10);
        for (var k = 1; k < 4; k++) {
          ctx.beginPath(); ctx.moveTo(gx + k * 13, 22); ctx.lineTo(gx + k * 13, 18); ctx.stroke();
        }
      }
      ctx.textAlign = 'right'; ctx.fillStyle = '#aeb4bc'; ctx.font = '9px "Microsoft YaHei"';
      ctx.fillText('毫米', W - 5, 14);
      // 左竖向刻度
      ctx.textAlign = 'center';
      for (var j = 0; j < 12; j++) {
        var gy = 32 + j * 28;
        ctx.beginPath(); ctx.moveTo(18, gy); ctx.lineTo(10, gy); ctx.stroke();
      }
      ctx.save(); ctx.translate(9, 180); ctx.rotate(-Math.PI / 2); ctx.fillStyle = '#aeb4bc'; ctx.fillText('1', 0, 3); ctx.restore();
    }

    function drawHandles(s) {
      var x = s.x, y = s.y, w = s.w, h = s.h;
      ctx.save();
      ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 1;
      if (s.type === 'ellipse') {
        ctx.beginPath(); ctx.ellipse(x, y, w / 2 + 4, h / 2 + 4, 0, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.strokeRect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8);
      }
      // CDR 标志性 8 个控制小方块
      var pts = [
        [x - w / 2 - 4, y - h / 2 - 4], [x, y - h / 2 - 4], [x + w / 2 + 4, y - h / 2 - 4],
        [x - w / 2 - 4, y], [x + w / 2 + 4, y],
        [x - w / 2 - 4, y + h / 2 + 4], [x, y + h / 2 + 4], [x + w / 2 + 4, y + h / 2 + 4]
      ];
      for (var i = 0; i < pts.length; i++) {
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#111827'; ctx.lineWidth = 1;
        ctx.fillRect(pts[i][0] - 2.5, pts[i][1] - 2.5, 5, 5);
        ctx.strokeRect(pts[i][0] - 2.5, pts[i][1] - 2.5, 5, 5);
      }
      // 中心 ×
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3);
      ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3);
      ctx.stroke();
      ctx.restore();
    }

    function frame(now) {
      syncSimSize();
      ctx.setTransform(cv.width / 600, 0, 0, cv.height / 360, 0, 0);
      var W = 600, H = 360;
      // CDR 深灰工作区背景
      ctx.fillStyle = '#3b3d40'; ctx.fillRect(0, 0, W, H);
      // 轻微环境光
      var g = ctx.createRadialGradient(310, 170, 30, 310, 170, 340);
      g.addColorStop(0, 'rgba(255,255,255,.04)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
      ctx.fillStyle = g; ctx.fillRect(18, 22, W - 18, H - 22);

      // A4 白纸（竖版 210x297）
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(A4.px, A4.py, A4.pw, A4.ph);
      ctx.restore();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 0.8; ctx.strokeRect(A4.px - 0.5, A4.py - 0.5, A4.pw + 1, A4.ph + 1);

      drawRulers();

      // 页内参考细线（视觉装饰）
      ctx.strokeStyle = 'rgba(37,99,235,.08)'; ctx.lineWidth = 1;
      ctx.strokeRect(A4.px + 14, A4.py + 14, A4.pw - 28, A4.ph - 28);

      heroShapes.forEach(function (s) {
        s.x += (s.tx - s.x) * 0.2; s.y += (s.ty - s.y) * 0.2;
        s.w += (s.tw - s.w) * 0.2; s.h += (s.th - s.h) * 0.2;
        ctx.save();
        ctx.fillStyle = s.color;
        ctx.strokeStyle = s.outlineColor || 'transparent';
        ctx.lineWidth = s.outlineW || 0;
        if (s.type === 'ellipse') {
          ctx.beginPath(); ctx.ellipse(s.x, s.y, s.w / 2, s.h / 2, 0, 0, Math.PI * 2); ctx.fill();
          if (s.outlineW) ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 10px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          if (s.w >= 30) ctx.fillText(s.text, s.x, s.y);
        } else if (s.type === 'text') {
          ctx.fillStyle = s.color; ctx.font = 'bold 15px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(s.text, s.x, s.y);
        } else {
          ctx.fillRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h);
          if (s.outlineW) { ctx.strokeRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h); }
          ctx.fillStyle = '#fff'; ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(s.text, s.x, s.y);
        }
        ctx.restore();
      });

      if (heroSelected >= 0 && heroSelected < heroShapes.length) drawHandles(heroShapes[heroSelected]);

      requestAnimationFrame(frame);
    }
    if (!heroRAF) { heroRAF = true; requestAnimationFrame(frame); }

    function log(msg, cls) {
      var term = $('heroTerm');
      if (!term) return;
      var t = new Date();
      var ts = ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) + ':' + ('0' + t.getSeconds()).slice(-2);
      term.innerHTML = '';
      var div = document.createElement('div');
      div.innerHTML = '<span class="t-time">[' + ts + ']</span> <span class="' + (cls === 'ai' ? 't-ai' : 't-ok') + '">' + (cls === 'ai' ? 'AI 执行' : 'CDR') + '</span> ' + msg;
      term.appendChild(div);
    }
    log('就绪：点选或拖动纸上的对象，或用左侧工具在纸上点击创建', 'ok');

    // 鼠标在画布上的交互（逻辑坐标转换）
    function toLogic(e) {
      var r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * 600 / r.width, y: (e.clientY - r.top) * 360 / r.height };
    }
    function hitShape(x, y) {
      for (var i = heroShapes.length - 1; i >= 0; i--) {
        var s = heroShapes[i];
        if (s.type === 'ellipse') {
          var dx = (x - s.x) / (s.w / 2 + 3), dy = (y - s.y) / (s.h / 2 + 3);
          if (dx * dx + dy * dy <= 1) return i;
        } else if (Math.abs(x - s.x) <= Math.max(s.w / 2, s.type === 'text' ? 50 : 0) + 4 && Math.abs(y - s.y) <= s.h / 2 + 5) {
          return i;
        }
      }
      return -1;
    }
    var dragInfo = null;
    cv.addEventListener('mousedown', function (e) {
      var p = toLogic(e);
      var inPage = p.x >= A4.px && p.x <= A4.px + A4.pw && p.y >= A4.py && p.y <= A4.py + A4.ph;
      if (heroTool === 'pick') {
        var idx = hitShape(p.x, p.y);
        heroSelected = idx;
        if (idx >= 0) {
          var s = heroShapes[idx];
          dragInfo = { obj: s, ox: p.x - s.x, oy: p.y - s.y };
          cv.style.cursor = 'grabbing';
          log('已选中对象「' + s.text + '」——可拖动移动，或点击下方色板填充颜色');
        } else {
          log(inPage ? '未选中对象（点击对象可选中；切换左侧工具可在纸上创建）' : '工作区桌面');
        }
      } else if (inPage) {
        var colors = ['#2563eb', '#e11d48', '#16a34a', '#d97706', '#7c3aed', '#0ea5e9'];
        var col = colors[heroShapes.length % colors.length];
        var obj;
        if (heroTool === 'rect') {
          obj = { type: 'rect', x: p.x, y: p.y, tx: p.x, ty: p.y, w: 52, h: 34, tw: 52, th: 34, color: col, text: '矩形' };
        } else if (heroTool === 'ellipse') {
          obj = { type: 'ellipse', x: p.x, y: p.y, tx: p.x, ty: p.y, w: 40, h: 40, tw: 40, th: 40, color: col, text: '' };
        } else {
          obj = { type: 'text', x: p.x, y: p.y, tx: p.x, ty: p.y, w: 70, h: 22, tw: 70, th: 22, color: '#1e293b', text: '新文本' };
        }
        heroShapes.push(obj);
        heroSelected = heroShapes.length - 1;
        log('已创建' + (heroTool === 'rect' ? '矩形' : heroTool === 'ellipse' ? '椭圆' : '美术字') + '对象（app.ActiveLayer.' + (heroTool === 'text' ? 'CreateArtisticText' : heroTool === 'rect' ? 'CreateRectangle' : 'CreateEllipse') + '）', 'ai');
      }
    });
    window.addEventListener('mousemove', function (e) {
      if (!dragInfo) return;
      var p = toLogic(e);
      var nx = Math.max(A4.px + 12, Math.min(A4.px + A4.pw - 12, p.x - dragInfo.ox));
      var ny = Math.max(A4.py + 12, Math.min(A4.py + A4.ph - 12, p.y - dragInfo.oy));
      dragInfo.obj.x = dragInfo.obj.tx = nx;
      dragInfo.obj.y = dragInfo.obj.ty = ny;
    });
    window.addEventListener('mouseup', function () {
      if (dragInfo) { log('对象位置已移动至 x=' + (dragInfo.obj.x - A4.px).toFixed(1) + ', y=' + (dragInfo.obj.y - A4.py).toFixed(1) + '（PositionX / PositionY）'); }
      dragInfo = null;
      cv.style.cursor = heroTool === 'pick' ? 'default' : 'crosshair';
    });

    // 左侧工具箱切换
    qsa('#cdrToolbox [data-cdr-tool]').forEach(function (btn) {
      btn.onclick = function () {
        heroTool = btn.getAttribute('data-cdr-tool');
        qsa('#cdrToolbox .tl-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
        cv.style.cursor = heroTool === 'pick' ? 'default' : 'crosshair';
        var tipMap = { pick: '挑选工具：点击对象选中、按住拖动位置', rect: '矩形工具：在 A4 白纸上单击放置矩形', ellipse: '椭圆工具：在 A4 白纸上单击放置椭圆', text: '文本工具：在 A4 白纸上单击放置文字' };
        log(tipMap[heroTool] || '切换工具', 'ok');
      };
    });

    // 底部调色板填充
    qsa('#cdrPalette [data-color]').forEach(function (sw) {
      sw.onclick = function () {
        if (heroSelected < 0 || !heroShapes[heroSelected]) {
          log('请先点击选中一个对象，再点击色板填充颜色');
          return;
        }
        var c = sw.getAttribute('data-color');
        heroShapes[heroSelected].color = c;
        heroShapes[heroSelected].outlineColor = c === '#ffffff' ? '#334155' : '';
        heroShapes[heroSelected].outlineW = c === '#ffffff' ? 1 : 0;
        qsa('#cdrPalette .cdr-sw').forEach(function (x) { x.classList.toggle('active', x === sw); });
        log('sh.Fill.ApplyUniformFill(...) 填充颜色 ' + c + ' 成功', 'ai');
      };
    });

    qsa('[data-hero-act]').forEach(function (btn) {
      btn.onclick = function () {
        var act = btn.getAttribute('data-hero-act');
        qsa('[data-hero-act]').forEach(function (b) { b.classList.toggle('active', b === btn && act !== 'reset'); });
        if (act === 'align') {
          heroShapes = defaultHeroShapes();
          heroShapes.forEach(function (s, i) {
            s.tx = 260 + (i % 2) * 92; s.ty = 122 + Math.floor(i / 2) * 100;
          });
          heroSelected = 0;
          log('执行「对齐与分布」：选区对象 → 网格均匀分布完成', 'ai');
        } else if (act === 'circle') {
          heroShapes = [];
          heroSelected = -1;
          var n = 0;
          for (var r = 0; r < 4; r++) for (var c = 0; c < 3; c++) {
            heroShapes.push({ type: 'ellipse', x: 306, y: 185, tx: 252 + c * 54, ty: 88 + r * 62, w: 36, h: 36, tw: 36, th: 36, color: '#2563eb', text: String(++n) });
          }
          log('生成编号圆：CreateEllipse + CreateArtisticText × 12 已上 A4 画布', 'ai');
        } else if (act === 'color') {
          heroShapes.forEach(function (s) { s.color = '#2563eb'; });
          log('sh.Fill.ApplyUniformFill(app.CreateRGBColor(37,99,235)) 全部改为科技蓝');
        } else if (act === 'border') {
          heroShapes.forEach(function (s) { s.outlineColor = '#ef4444'; s.outlineW = 2.5; });
          log('Outline.Width = 0.8mm · Outline.Color = 中国红 已应用');
        } else if (act === 'reset') {
          resetHeroShapes();
          heroTool = 'pick';
          qsa('#cdrToolbox .tl-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-cdr-tool') === 'pick'); });
          log('画布已重置为初始 4 个对象');
        }
      };
    });
  }

  /* ---------------- 实验室：模拟生成与真实插件 ---------------- */
  function initLab() {
    if (!$('lab') || !$('ideaInput')) return;
    var presets = window.LAB_PRESETS || [];
    var chipsHtml = presets.map(function (p) {
      return '<button class="idea-chip" data-pid="' + p.id + '">' + p.icon + ' ' + p.short + '</button>';
    }).join('');
    $('ideaChips').innerHTML = chipsHtml;

    function selectPreset(pid, fillPrompt) {
      var p = presets.find(function (x) { return x.id === pid; }) || presets[0];
      if (!p) return;
      state.labPresetId = p.id;
      qsa('.idea-chip').forEach(function (c) { c.classList.toggle('active', c.getAttribute('data-pid') === p.id); });
      if (fillPrompt !== false) {
        $('ideaInput').value = p.prompt;
        updateIdeaCount();
      }
    }
    qsa('.idea-chip').forEach(function (btn) {
      btn.onclick = function () { selectPreset(btn.getAttribute('data-pid'), true); };
    });
    selectPreset('circles', true);

    $('ideaInput').addEventListener('input', updateIdeaCount);
    function updateIdeaCount() { $('ideaCharCount').textContent = $('ideaInput').value.length + '/300'; }
    updateIdeaCount();

    qsa('.ai-chip').forEach(function (btn) {
      btn.onclick = function () {
        qsa('.ai-chip').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        state.labAi = btn.getAttribute('data-ai');
        state.labColor = btn.getAttribute('data-color') || '#2563eb';
        $('labAiName').textContent = state.labAi;
        $('labAiAvatar').textContent = state.labAi.slice(0, 2).toUpperCase();
        $('labAiAvatar').style.background = 'linear-gradient(135deg,' + state.labColor + ',#2563eb)';
        if ($('idleAiName')) $('idleAiName').textContent = state.labAi;
      };
    });

    $('btnGenerate').onclick = runLabGeneration;

    qsa('.code-tab').forEach(function (tab) {
      tab.onclick = function () {
        qsa('.code-tab').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        showLabCodeTab(tab.getAttribute('data-tab'));
      };
    });
    function copyLabCode() {
      if (!state.labJsonObj) return;
      var activeTab = qs('.code-tab.active');
      var tab = activeTab ? activeTab.getAttribute('data-tab') : 'json';
      var content = tab === 'json' ? state.labJsonStr : (tab === 'xaml' ? state.labJsonObj['xaml代码'] : state.labJsonObj['xaml.cs代码']);
      MD.copyText(content).then(function () { toast('已复制标准代码（可直接导入 CDR）✓', 'ok'); });
    }
    function downloadLabJson() {
      if (!state.labJsonStr || !state.labJsonObj) return;
      downloadBlob(state.labJsonStr, state.labJsonObj['名称'] + '.json', 'application/json;charset=utf-8');
      toast('插件 JSON 已下载！去 CDR「插件导入」拖入即可运行', 'ok');
    }
    $('btnCopyLab').onclick = copyLabCode;
    if ($('btnCopyLab2')) $('btnCopyLab2').onclick = function () { MD.copyText(state.labJsonStr || '').then(function () { toast('标准三键 JSON 已复制 ✓', 'ok'); }); };
    $('btnDownloadLab').onclick = downloadLabJson;
    if ($('btnDownloadLab2')) $('btnDownloadLab2').onclick = downloadLabJson;
    $('btnResetSim').onclick = function () {
      if (state.currentSimType) initCdrSimShapes(state.currentSimType);
    };

    // 模拟插件窗口最小化/关闭
    $('mockMinBtn').onclick = function () {
      var body = $('mockPluginBody');
      body.style.display = body.style.display === 'none' ? '' : 'none';
    };
    $('mockCloseBtn').onclick = function () {
      $('mockPluginWindow').style.display = 'none';
      $('mockReopenBtn').style.display = '';
    };
    $('mockReopenBtn').onclick = function () {
      $('mockPluginWindow').style.display = '';
      $('mockReopenBtn').style.display = 'none';
    };
  }

  function buildCustomizedPlugin(preset, rawIdea) {
    var title = preset.title;
    var isCustom = false;
    if (rawIdea && rawIdea.trim() !== preset.prompt.trim()) {
      // 用户自定义输入：给插件起个贴合描述的名字
      var m = rawIdea.match(/[「『"]([^」』"]{2,14})[」』"]/);
      if (m) title = m[1];
      else {
        var clean = rawIdea.replace(/^(帮我|请|给我)?(写|做|生成|开发)一?个?/, '').replace(/插件.*$/, '').trim();
        title = (clean.slice(0, 12) || preset.title);
        if (!/插件|工具|助手|生成器/.test(title)) title += '工具';
      }
      isCustom = true;
    }
    var xaml = preset.xaml.split(preset.title).join(title);
    return { name: title, xaml: xaml, cs: preset.cs, preset: preset, isCustom: isCustom };
  }

  function runLabGeneration() {
    clearInterval(state.labTimer);
    state.genTimers.forEach(clearTimeout); state.genTimers = [];
    var presets = window.LAB_PRESETS || [];
    var idea = $('ideaInput').value.trim() || presets[0].prompt;
    var pid = window.LAB_PICK(idea);
    // 如果用户点选了某预设 chip 且文本包含其 prompt 核心，优先用当前选中 chip 相近者
    var selectedChip = qs('.idea-chip.active');
    if (selectedChip && idea === presets.find(function (x) { return x.id === selectedChip.getAttribute('data-pid'); }).prompt) {
      pid = selectedChip.getAttribute('data-pid');
    }
    var preset = presets.find(function (p) { return p.id === pid; }) || presets[0];
    state.labPresetId = preset.id;
    qsa('.idea-chip').forEach(function (c) { c.classList.toggle('active', c.getAttribute('data-pid') === preset.id); });

    var built = buildCustomizedPlugin(preset, idea);
    state.labJsonObj = { '名称': built.name, 'xaml代码': built.xaml, 'xaml.cs代码': built.cs };
    state.labJsonStr = JSON.stringify(state.labJsonObj, null, 2);

    // 聊天气泡
    var stream = $('chatStream');
    if ($('labIdle')) $('labIdle').style.display = 'none';
    var userMsg = document.createElement('div');
    userMsg.className = 'msg msg-user';
    userMsg.innerHTML = '<div class="msg-bubble"><div class="file-chip"><span class="f-ico">📄</span><div><b>知识库_阿杰JSON专版.md</b><br><small style="opacity:.75">127 KB · 单文件自包含开发规范</small></div></div>' + MD.esc(idea) + '</div>';
    stream.appendChild(userMsg);
    while (stream.children.length > 4) stream.removeChild(stream.firstChild);
    stream.scrollTop = stream.scrollHeight;

    $('labStatus').textContent = '正在编写 ' + built.name + ' ...';
    $('labResult').style.display = 'none';
    $('genProgress').style.display = '';
    $('genProgress').classList.remove('done-collapsed');
    if ($('gpDoneLine')) $('gpDoneLine').style.display = 'none';
    $('codePanel').style.display = 'none';
    $('btnGenerate').disabled = true;
    $('btnGenerate').style.opacity = '.7';

    var stages = qsa('.gp-stage');
    stages.forEach(function (s) { s.className = 'gp-stage'; s.querySelector('.st-ico').textContent = '○'; });
    $('genBarFill').style.width = '5%';

    var stepDelays = [150, 680, 1350, 2050, 2750];
    stepDelays.forEach(function (d, idx) {
      state.genTimers.push(setTimeout(function () {
        stages.forEach(function (s, j) {
          if (j < idx) { s.className = 'gp-stage done'; s.querySelector('.st-ico').textContent = '✓'; }
          else if (j === idx) { s.className = 'gp-stage active'; s.querySelector('.st-ico').textContent = '◌'; }
        });
        $('genBarFill').style.width = ((idx + 1) * 20) + '%';
      }, d));
    });

    state.genTimers.push(setTimeout(function () {
      stages.forEach(function (s) { s.className = 'gp-stage done'; s.querySelector('.st-ico').textContent = '✓'; });
      $('genBarFill').style.width = '100%';
      $('labStatus').textContent = '已完成 · 预检 8/8 通过 · 编译 0 错误';

      var aiMsg = document.createElement('div');
      aiMsg.className = 'msg msg-ai';
      aiMsg.innerHTML = '<div class="msg-bubble">已为你写好 <b>「' + MD.esc(built.name) + '」</b>！共 ' + built.cs.split('\n').length + ' 行 C# 5 + ' + built.xaml.split('\n').length + ' 行 XAML，预检 8/8 一次通过。下方可切换查看源码，再往下就是<b>可直接点按的模拟运行效果</b> 👇</div>';
      stream.appendChild(aiMsg);
      while (stream.children.length > 4) stream.removeChild(stream.firstChild);
      stream.scrollTop = stream.scrollHeight;

      renderMockPlugin(preset, built.name);
      $('resultPluginName').textContent = built.name;
      $('labResult').style.display = '';
      initCdrSimShapes(preset.simType);

      $('codePanel').style.display = '';
      setActiveLabTab('cs');
      showLabCodeTab('cs', true, function () {
        $('btnGenerate').disabled = false;
        $('btnGenerate').style.opacity = '1';
        $('genProgress').classList.add('done-collapsed');
        if ($('gpDoneLine')) $('gpDoneLine').style.display = '';
        setTimeout(function () {
          var r = $('labResult');
          if (r && r.getBoundingClientRect().top > window.innerHeight - 120) {
            r.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 120);
      });
    }, 3200));
  }

  function setActiveLabTab(tabName) {
    qsa('.code-tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-tab') === tabName); });
  }

  // 屏幕展示用的「可读 JSON 结构预览」：内部字符串展开真实换行；复制/下载仍走严格合法 JSON
  function buildJsonPrettyText(obj) {
    return '{\n  "名称": "' + obj['名称'] + '",\n  "xaml代码": "' + obj['xaml代码'] + '",\n  "xaml.cs代码": "' + obj['xaml.cs代码'] + '"\n}';
  }
  function buildJsonPrettyHtml(obj) {
    return '{\n  <span class="tok-a">"名称"</span>: <span class="tok-s">"' + MD.esc(obj['名称']) + '"</span>,\n' +
      '  <span class="tok-a">"xaml代码"</span>: <span class="tok-s">"' + MD.esc(obj['xaml代码']) + '"</span>,\n' +
      '  <span class="tok-a">"xaml.cs代码"</span>: <span class="tok-s">"' + MD.esc(obj['xaml.cs代码']) + '"</span>\n}';
  }

  function showLabCodeTab(tab, streamAnim, doneCb) {
    if (!state.labJsonObj) return;
    var content, lang, html;
    if (tab === 'json') {
      content = buildJsonPrettyText(state.labJsonObj);
      lang = null;
      html = buildJsonPrettyHtml(state.labJsonObj);
    } else if (tab === 'xaml') {
      content = state.labJsonObj['xaml代码'];
      lang = 'xml';
      html = MD.highlightCode(content, lang);
    } else {
      content = state.labJsonObj['xaml.cs代码'];
      lang = 'csharp';
      html = MD.highlightCode(content, lang);
    }
    var el = $('codeStreamContent');
    clearInterval(state.labTimer);
    var metaText = content.split('\n').length + ' 行 · ' + (new Blob([content]).size / 1024).toFixed(1) + ' KB' + (tab === 'json' ? ' · 可读预览（下载为标准 JSON）' : '');
    if (!streamAnim) {
      el.innerHTML = html;
      el.parentNode.scrollTop = 0;
      $('codeMeta').textContent = metaText;
      if (doneCb) doneCb();
      return;
    }
    var total = content.length, pos = 0;
    el.textContent = '';
    $('codeMeta').textContent = 'AI 正在输出代码...';
    state.labTimer = setInterval(function () {
      pos += Math.max(220, Math.floor(total / 32));
      el.textContent = content.slice(0, pos);
      el.parentNode.scrollTop = el.parentNode.scrollHeight;
      if (pos >= total) {
        clearInterval(state.labTimer);
        el.innerHTML = html;
        $('codeMeta').textContent = metaText;
        if (doneCb) doneCb();
      }
    }, 38);
  }

  /* ---- 模拟插件窗口渲染 + 模拟 CDR 画布交互 ---- */
  var simState = { type: 'circles', shapes: [], selected: {} };

  function renderMockPlugin(preset, name) {
    $('mockPluginTitle').textContent = name;
    $('mockPluginBody').style.display = '';
    $('mockPluginWindow').style.display = '';
    $('mockReopenBtn').style.display = 'none';
    var html = '';
    (preset.ui || []).forEach(function (row) {
      if (row.type === 'input') {
        html += '<div class="ti-field"><label>' + MD.esc(row.label) + '</label><input class="ti-input" data-mkey="' + MD.esc(row.label) + '" value="' + MD.esc(row.val) + '" /></div>';
      } else if (row.type === 'row2') {
        html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">' +
          '<div class="ti-field"><label>' + MD.esc(row.a.label) + '</label><input class="ti-input" data-mkey="' + MD.esc(row.a.label) + '" value="' + MD.esc(row.a.val) + '" /></div>' +
          '<div class="ti-field"><label>' + MD.esc(row.b.label) + '</label><input class="ti-input" data-mkey="' + MD.esc(row.b.label) + '" value="' + MD.esc(row.b.val) + '" /></div></div>';
      } else if (row.type === 'row3inputs') {
        html += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px">';
        row.items.forEach(function (it) {
          html += '<div class="ti-field"><label>' + MD.esc(it.label) + '</label><input class="ti-input" data-mkey="' + MD.esc(it.label) + '" value="' + MD.esc(it.val) + '" /></div>';
        });
        html += '</div>';
      } else if (row.type === 'button') {
        html += '<button class="ti-btn-run' + (row.primary ? ' gold' : '') + '" data-mact="' + MD.esc(row.act) + '">' + MD.esc(row.label) + '</button>';
      } else if (row.type === 'row3') {
        html += '<div class="ti-btn-grid" style="grid-template-columns:repeat(3,1fr)">';
        row.buttons.forEach(function (b) {
          html += '<button class="ti-btn-run" style="border-color:' + b.color + '" data-mact="' + b.act + '">' + MD.esc(b.label) + '</button>';
        });
        html += '</div>';
      } else if (row.type === 'grid6') {
        html += '<div class="ti-btn-grid" style="grid-template-columns:repeat(3,1fr)">';
        row.buttons.forEach(function (b) {
          html += '<button class="ti-btn-run" style="height:30px;font-size:11.5px" data-mact="' + b.act + '">' + MD.esc(b.label) + '</button>';
        });
        html += '</div>';
      }
    });
    var body = $('mockPluginBody');
    body.innerHTML = html;

    function readVal(label, def) {
      var inp = body.querySelector('[data-mkey="' + label + '"]');
      return inp ? inp.value : def;
    }
    function setStatus(t) { $('mockStatus').textContent = t; $('mockStatus').style.color = '#86efac'; }

    body.querySelectorAll('[data-mact]').forEach(function (btn) {
      btn.onclick = function () {
        var act = btn.getAttribute('data-mact');
        runSimAction(act, readVal, setStatus);
      };
    });
  }

  function initCdrSimShapes(type) {
    simState.type = type;
    var base = [
      { id: 1, kind: 'rect', x: 115, y: 80, tx: 115, ty: 80, w: 82, h: 54, tw: 82, th: 54, color: '#e11d48', text: '贴纸 A', outline: 0 },
      { id: 2, kind: 'rect', x: 315, y: 195, tx: 315, ty: 195, w: 96, h: 48, tw: 96, th: 48, color: '#f59e0b', text: '卡片 B', outline: 0 },
      { id: 3, kind: 'ellipse', x: 415, y: 78, tx: 415, ty: 78, w: 64, h: 64, tw: 64, th: 64, color: '#10b981', text: '', outline: 0 },
      { id: 4, kind: 'text', x: 225, y: 125, tx: 225, ty: 125, w: 110, h: 32, tw: 110, th: 32, color: '#1e293b', text: '阿杰 AI 插件', outline: 0 }
    ];
    if (type === 'circles') base = base.slice(0, 2);
    simState.shapes = base;
    simState.selected = {};
    simState.shapes.forEach(function (s) { simState.selected[s.id] = true; });
  }

  function initCdrSimCanvas() {
    if (!$('cdrSimCanvas')) return;
    var cv = $('cdrSimCanvas');
    var ctx = cv.getContext('2d');
    cv.addEventListener('click', function (e) {
      var r = cv.getBoundingClientRect();
      var mx = (e.clientX - r.left) * (cv.width / r.width);
      var my = (e.clientY - r.top) * (cv.height / r.height);
      var hit = false;
      simState.shapes.forEach(function (s) {
        if (Math.abs(mx - s.x) < s.w / 2 + 6 && Math.abs(my - s.y) < s.h / 2 + 6) {
          simState.selected[s.id] = !simState.selected[s.id]; hit = true;
        }
      });
      if (hit) $('mockStatus').textContent = '已更新选中对象（点击画布图形可切换选中）';
    });

    function loop() {
      requestAnimationFrame(loop);
      if (!cv.offsetParent) return;
      var W = cv.width, H = cv.height;
      // 桌面底
      ctx.fillStyle = '#16213e'; ctx.fillRect(0, 0, W, H);
      // 纸张
      var px = 45, py = 24, pw = W - 90, ph = H - 48;
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(148,163,184,.3)';
      for (var gx = px + 40; gx < px + pw; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, py); ctx.lineTo(gx, py + ph); ctx.stroke(); }
      for (var gy = py + 40; gy < py + ph; gy += 40) { ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px + pw, gy); ctx.stroke(); }
      ctx.strokeStyle = '#64748b'; ctx.strokeRect(px, py, pw, ph);

      simState.shapes.forEach(function (s) {
        s.x += (s.tx - s.x) * 0.16; s.y += (s.ty - s.y) * 0.16;
        s.w += (s.tw - s.w) * 0.16; s.h += (s.th - s.h) * 0.16;
        ctx.save();
        if (s.kind === 'ellipse') {
          ctx.beginPath(); ctx.ellipse(s.x, s.y, s.w / 2, s.h / 2, 0, 0, Math.PI * 2);
          ctx.fillStyle = s.color; ctx.fill();
        } else if (s.kind === 'rect') {
          ctx.fillStyle = s.color; ctx.fillRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h);
        } else if (s.kind === 'text') {
          ctx.font = 'bold 20px Microsoft YaHei'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          if (s.curved) {
            ctx.fillStyle = 'rgba(37,99,235,.18)'; ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 1.3;
            ctx.fillText(s.text, s.x, s.y); ctx.strokeText(s.text, s.x, s.y);
          } else { ctx.fillStyle = s.color; ctx.fillText(s.text, s.x, s.y); }
        }
        if (s.outline > 0) {
          ctx.strokeStyle = s.outlineColor || '#ef4444'; ctx.lineWidth = s.outline;
          if (s.kind === 'ellipse') { ctx.beginPath(); ctx.ellipse(s.x, s.y, s.w / 2, s.h / 2, 0, 0, Math.PI * 2); ctx.stroke(); }
          else ctx.strokeRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h);
        }
        if (s.kind !== 'text' && s.kind !== 'ellipse' && s.text) {
          ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Microsoft YaHei'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(s.text, s.x, s.y);
        } else if (s.kind === 'ellipse' && s.text) {
          ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.max(10, s.w * 0.42) + 'px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(s.text, s.x, s.y);
        }
        // 选中手柄
        if (simState.selected[s.id]) {
          ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 1.3; ctx.setLineDash([4, 3]);
          ctx.strokeRect(s.x - s.w / 2 - 5, s.y - s.h / 2 - 5, s.w + 10, s.h + 10); ctx.setLineDash([]);
          ctx.fillStyle = '#0284c7'; ctx.fillRect(s.x + s.w / 2 + 2, s.y + s.h / 2 + 2, 5, 5);
        }
        ctx.restore();
      });
    }
    loop();
  }

  function selectedShapes() {
    var arr = simState.shapes.filter(function (s) { return simState.selected[s.id]; });
    return arr.length ? arr : simState.shapes;
  }

  function runSimAction(act, readVal, setStatus) {
    var list = selectedShapes();
    if (act === 'red' || act === 'blue' || act === 'black') {
      var col = act === 'red' ? '#ef4444' : (act === 'blue' ? '#2563eb' : '#111827');
      list.forEach(function (s) { s.outlineColor = col; s.outline = 3.5; });
      setStatus('已为 ' + list.length + ' 个选中对象加粗彩色轮廓（试试先点画布只选 1 个）');
    } else if (act === 'L' || act === 'R' || act === 'C' || act === 'T' || act === 'B' || act === 'V') {
      var minX = 1e5, maxX = -1e5, minY = 1e5, maxY = -1e5;
      list.forEach(function (s) {
        minX = Math.min(minX, s.tx - s.tw / 2); maxX = Math.max(maxX, s.tx + s.tw / 2);
        minY = Math.min(minY, s.ty - s.th / 2); maxY = Math.max(maxY, s.ty + s.th / 2);
      });
      list.forEach(function (s) {
        if (act === 'L') s.tx = minX + s.tw / 2;
        if (act === 'R') s.tx = maxX - s.tw / 2;
        if (act === 'C') s.tx = (minX + maxX) / 2;
        if (act === 'T') s.ty = minY + s.th / 2;
        if (act === 'B') s.ty = maxY - s.th / 2;
        if (act === 'V') s.ty = (minY + maxY) / 2;
      });
      setStatus('已执行「' + act + '」对齐，移动动画由 AI 生成布局驱动');
    } else if (act === 'count') {
      var chars = 0, cnt = 0;
      simState.shapes.forEach(function (s) { if (s.kind === 'text' && !s.curved) { chars += s.text.length; cnt++; } });
      setStatus('统计完成：页面有 ' + cnt + ' 个文本对象，共 ' + chars + ' 个字符');
    } else if (act === 'curve') {
      var cnt2 = 0;
      simState.shapes.forEach(function (s) { if (s.kind === 'text') { s.curved = true; cnt2++; } });
      setStatus('已将 ' + cnt2 + ' 个文本转为曲线（蓝色描边示意轮廓路径）');
    } else if (act === 'run') {
      var t = simState.type;
      if (t === 'circles') {
        var start = parseInt(readVal('起始编号', '1'), 10) || 1;
        var count = Math.min(200, Math.max(1, parseInt(readVal('生成数量', '36'), 10) || 36));
        var cols = Math.max(1, parseInt(readVal('每行个数', '12'), 10) || 12);
        var size = Math.max(4, parseFloat(readVal('圆直径(mm)', '14')) || 14);
        var px = 60, py = 40, pw = 440, ph = 280;
        cols = Math.min(cols, 22);
        var rows = Math.ceil(count / cols);
        var gx = Math.min(size * 1.5, (pw - 30) / cols), gy = Math.min(size * 1.5, (ph - 10) / Math.max(rows, 1));
        var r = Math.min(gx, gy, size * 1.55) / 2;
        simState.shapes = []; simState.selected = {};
        for (var i = 0; i < count; i++) {
          var row = Math.floor(i / cols), col = i % cols;
          var cx = px + pw / 2 + (col - (cols - 1) / 2) * gx;
          var cy = py + 20 + row * gy + (rows === 1 ? ph / 2 - 20 : 0);
          var id = Date.now() + i;
          simState.shapes.push({ id: id, kind: 'ellipse', x: cx, y: cy, tx: cx, ty: cy, w: r * 2, h: r * 2, tw: r * 2, th: r * 2, color: '#1d4ed8', text: String(start + i), outline: 0 });
        }
        setStatus('完成：已生成 ' + count + ' 个编号圆（起始 ' + start + '）');
      } else if (t === 'resize') {
        var w = Math.max(5, parseFloat(readVal('目标宽度(mm)', '50')) || 50) * 2.2;
        var h = Math.max(5, parseFloat(readVal('目标高度(mm)', '30')) || 30) * 2.2;
        list.forEach(function (s) { s.tw = Math.min(w, 460); s.th = Math.min(h, 280); });
        setStatus('已把 ' + list.length + ' 个对象统一为 ' + readVal('目标宽度(mm)', '50') + ' × ' + readVal('目标高度(mm)', '30') + ' mm');
      } else if (t === 'color') {
        var rr = parseInt(readVal('R', '37'), 10) || 0, gg = parseInt(readVal('G', '99'), 10) || 0, bb = parseInt(readVal('B', '235'), 10) || 0;
        var hex = '#' + [rr, gg, bb].map(function (n) { var s = Math.max(0, Math.min(255, n)).toString(16); return s.length < 2 ? '0' + s : s; }).join('');
        list.forEach(function (s) { s.color = hex; });
        setStatus('已通过 CreateRGBColor(' + rr + ',' + gg + ',' + bb + ') 改色 ' + list.length + ' 个对象');
      } else {
        setStatus('执行成功！可切换左侧灵感体验其他插件');
      }
    }
  }

  /* ---------------- 提示词工坊 ---------------- */
  function getRawPrompt() {
    var name = $('wsName').value.trim() || '我的专属效率神器';
    var scene = (qs('.ws-chip.active') || {}).getAttribute ? qs('.ws-chip.active').getAttribute('data-scene') : '';
    var ctrls = qsa('#wsCtrls input:checked').map(function (i) { return i.value; });
    var target = $('wsTarget').value;
    var extra = $('wsExtra').value.trim();
    var raw =
      '请先阅读我上传的《阿杰 JSON 插件开发知识库》，并严格按其中的契约帮我开发一个 CorelDRAW 插件。\n\n' +
      '【插件名称】' + name + '\n' +
      '【核心功能】' + (scene || '按我的描述定制工具') + '。\n' +
      '【作用范围】' + target + '。\n' +
      '【界面控件】使用机械直角暗黑钛金默认皮肤，界面上包含：' + (ctrls.join('、') || '醒目的执行按钮与状态提示') + '。\n' +
      (extra ? '【补充要求】' + extra + '。\n' : '') +
      '\n【硬性输出要求】\n' +
      '1. 直接输出形态 A 的裸 JSON，只包含三个中文键："名称"、"xaml代码"、"xaml.cs代码"，不要多余包装。\n' +
      '2. C# 代码严格使用 C# 5 语法（禁用 $""、?.、nameof），不写 namespace，恰好一个 public 类实现 ajie.IAiPluginBehavior 并带无参构造函数。\n' +
      '3. 窗口使用 Show() 非模态，提示用 ajie.Ui.* 而非 MessageBox，不要在 XAML 写 Topmost，不要写 Click 事件属性（在 Attach 里绑事件）。\n' +
      '4. 写 CDR 对象必须用 BeginCommandGroup/EndCommandGroup 事务并还原 doc.Unit，颜色用 CreateRGBColor/CreateCMYKColor 工厂方法，后台线程更新 UI 用 Dispatcher。\n' +
      '5. 请直接给出完整可运行的 JSON 代码块。';

    return { raw: raw, name: name, scene: scene, ctrls: ctrls, target: target, extra: extra };
  }

  function renderPromptPreview() {
    var p = getRawPrompt();
    var html = '<span class="hl-k">【角色与前置】</span>请先阅读我上传的《阿杰 JSON 插件开发知识库》，严格按契约开发插件。\n\n' +
      '<span class="hl-k">【插件名称】</span><span class="hl-v">' + MD.esc(p.name) + '</span>\n' +
      '<span class="hl-k">【核心功能】</span><span class="hl-v">' + MD.esc(p.scene || '') + '</span>\n' +
      '<span class="hl-k">【作用范围】</span><span class="hl-v">' + MD.esc(p.target) + '</span>\n' +
      '<span class="hl-k">【界面皮肤】</span>机械直角暗黑钛金（知识库默认皮肤）\n' +
      '<span class="hl-k">【界面控件】</span>' + MD.esc(p.ctrls.join('、') || '执行按钮') + '\n' +
      (p.extra ? '<span class="hl-k">【补充要求】</span><span class="hl-v">' + MD.esc(p.extra) + '</span>\n' : '') +
      '\n<span class="hl-k">【硬性约束】</span>形态 A 三键 JSON（名称 / xaml代码 / xaml.cs代码）· C# 5 语法 · IAiPluginBehavior · 非模态 · 事务与单位还原 · 工厂方法配色。\n' +
      '<span class="hl-k">直接给出完整可运行的 JSON 代码块。</span>';
    $('promptPreview').innerHTML = html;
  }

  function initWorkshop() {
    if (!$('workshop')) return;
    qsa('.ws-chip').forEach(function (c) {
      c.onclick = function () {
        qsa('.ws-chip').forEach(function (x) { x.classList.remove('active'); });
        c.classList.add('active');
        renderPromptPreview();
      };
    });
    ['wsName', 'wsTarget', 'wsExtra'].forEach(function (id) { $(id).addEventListener('input', renderPromptPreview); });
    qsa('#wsCtrls input').forEach(function (i) { i.addEventListener('change', renderPromptPreview); });
    renderPromptPreview();

    $('btnCopyPrompt').onclick = function () {
      MD.copyText(getRawPrompt().raw).then(function () { toast('完整投喂指令已复制！打开任意聊天 AI 粘贴发送吧', 'ok'); });
    };
    $('btnDlBrief').onclick = function () {
      downloadBlob(getRawPrompt().raw, ($('wsName').value.trim() || '插件') + '_开发需求单.txt', 'text/plain;charset=utf-8');
    };

    // 验收台
    $('btnFillSample').onclick = function () {
      var p = (window.LAB_PRESETS || [])[0];
      var sample = '当然可以！根据知识库规范，为你编写了批量编号圆插件。请将下面内容保存为 编号圆.json：\n\n```json\n' +
        JSON.stringify({ '名称': '🔢 编号圆生成器', 'xaml代码': p.xaml, 'xaml.cs代码': p.cs }, null, 2) +
        '\n```\n\n直接拖进 CDR 的插件导入器就能用啦！';
      $('aiPasteInput').value = sample;
      runValidation();
    };
    $('btnValidate').onclick = runValidation;
  }

  function tryParseJson(s) {
    try { return JSON.parse(s); } catch (e) { return null; }
  }

  function extractPluginFromText(input) {
    if (!input || !input.trim()) return { err: '请先粘贴 AI 的回复内容。' };
    var txt = input.trim();
    var candidates = [];
    candidates.push(txt);
    var fences = [];
    var re = /```(?:json|JSON)?\s*([\s\S]*?)```/g, m;
    while ((m = re.exec(txt)) !== null) fences.push(m[1].trim());
    candidates = candidates.concat(fences.reverse());
    var firstBrace = txt.indexOf('{'), lastBrace = txt.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) candidates.push(txt.slice(firstBrace, lastBrace + 1));

    var parsed = null;
    for (var i = 0; i < candidates.length; i++) {
      parsed = tryParseJson(candidates[i]);
      if (parsed && typeof parsed === 'object') break;
      parsed = null;
    }
    if (!parsed) return { err: '没有识别到合法的 JSON。请把 AI 输出的完整 JSON（含大括号 {} 部分）完整粘贴进来。' };

    // 解包包装层（json_data / content / json_code / text）
    var guard = 0;
    while (guard++ < 4 && parsed && typeof parsed === 'object') {
      if (parsed.json_data && typeof parsed.json_data === 'object') { parsed = parsed.json_data; continue; }
      if (parsed.json_data && typeof parsed.json_data === 'string' && tryParseJson(parsed.json_data)) { parsed = tryParseJson(parsed.json_data); continue; }
      var s = parsed.content || parsed.json_code || parsed.text;
      if (typeof s === 'string' && s.trim().charAt(0) === '{' && tryParseJson(s)) { parsed = tryParseJson(s); continue; }
      break;
    }

    var name = parsed['名称'] != null ? parsed['名称'] : parsed['name'];
    var xaml = parsed['xaml代码'] != null ? parsed['xaml代码'] : parsed['xaml'];
    var cs = parsed['xaml.cs代码'] != null ? parsed['xaml.cs代码'] : parsed['codeBehind'];
    return { name: name, xaml: xaml, cs: cs, raw: parsed };
  }

  function runValidation() {
    var res = extractPluginFromText($('aiPasteInput').value);
    var box = $('valResult');
    box.style.display = '';
    if (res.err) {
      box.innerHTML = '<div class="val-banner"><strong style="color:#fca5a5">❌ ' + MD.esc(res.err) + '</strong></div>';
      return;
    }
    var checks = [];
    var nameOk = res.name != null && typeof res.name === 'string';
    var xamlOk = typeof res.xaml === 'string' && !!res.xaml.trim();
    var csOk = typeof res.cs === 'string' && !!res.cs.trim();

    checks.push({ ok: nameOk && xamlOk && csOk, rule: '1. 三要素字段完整', tip: nameOk && xamlOk && csOk ? '名称、XAML、C# 代码均已找到' : '缺少名称/XAML/代码字段' });
    checks.push({ ok: !!nameOk, rule: '2. 存在「名称」字段', tip: nameOk ? '识别名称：' + res.name : '需为 名称 或 name' });
    checks.push({ ok: xamlOk, rule: '3. 存在「xaml代码」字段', tip: xamlOk ? (res.xaml.length + ' 字符') : '需为 xaml代码 或 xaml' });
    checks.push({ ok: csOk, rule: '4. 存在「xaml.cs代码」字段', tip: csOk ? (res.cs.split('\n').length + ' 行代码') : '需为 xaml.cs代码 或 codeBehind' });
    var nameStr = nameOk ? String(res.name).trim() : '';
    checks.push({ ok: nameStr.length > 0, rule: '5. 插件名称不能为空', tip: nameStr ? '长度 ' + nameStr.length : '名称为空' });
    checks.push({ ok: nameStr.length <= 80, rule: '6. 名称不超过 80 字符', tip: '当前 ' + nameStr.length + ' 字符' });

    var xamlTagOk = false, xamlErr = '未填写有效 XAML';
    if (xamlOk) {
      var doc = new DOMParser().parseFromString(res.xaml, 'application/xml');
      var perr = doc.querySelector('parsererror');
      if (perr) { xamlTagOk = false; xamlErr = 'XML 语法错误：' + perr.textContent.slice(0, 40); }
      else {
        var tag = doc.documentElement.tagName.replace(/^.*:/, '');
        xamlTagOk = (tag === 'Window' || tag === 'FrameworkElement');
        xamlErr = xamlTagOk ? '根节点 <' + tag + '> 合法' : '根节点是 <' + tag + '>，应为 Window 或 FrameworkElement';
      }
    }
    checks.push({ ok: xamlTagOk, rule: '7. XAML 根节点合法', tip: xamlErr });

    var hasBehavior = csOk && /IAiPluginBehavior/.test(res.cs);
    var hasAttach = csOk && /\bAttach\s*\(\s*ajie\.AiPluginContext\s+\w+\s*\)/.test(res.cs);
    var hasCtor = csOk && /class\s+(\w+)[\s\S]*?public\s+\1\s*\(\s*\)/.test(res.cs) || (csOk && hasAttach);
    checks.push({ ok: !!(hasBehavior && hasAttach && hasCtor), rule: '8. 实现 IAiPluginBehavior + Attach', tip: (hasBehavior ? '接口 ✓' : '接口缺失 ✗') + ' · ' + (hasAttach ? 'Attach ✓' : 'Attach ✗') });

    // 附加避坑检查（警告级或阻断级）
    var extras = [];
    if (csOk) {
      var c6 = [];
      if (res.cs.indexOf('$"') !== -1 || res.cs.indexOf("$@\"") !== -1) c6.push('字符串插值 $"..."');
      if (res.cs.indexOf('?.') !== -1) c6.push('空条件运算符 ?.');
      if (/\bnameof\s*\(/.test(res.cs)) c6.push('nameof 表达式');
      if (c6.length) extras.push({ type: 'err', text: 'C# 5 不支持：' + c6.join('、'), sub: '阿杰框架 CodeDom 只支持 C# 5，请改用 string.Format 或 + 拼接' });
      if (/MessageBox\.Show/.test(res.cs)) extras.push({ type: 'warn', text: '检测到 MessageBox.Show（模态弹窗）', sub: '建议改用 ajie.Ui.Say / ajie.Ui.Error，避免卡死 CDR' });
      if (/\.ShowDialog\s*\(/.test(res.cs)) extras.push({ type: 'err', text: '检测到 ShowDialog() 模态窗口', sub: '会卡死整个 CorelDRAW，必须改成 w.Show() 非模态' });
      if (/\bnamespace\s+\w+/.test(res.cs)) extras.push({ type: 'warn', text: '检测到 namespace 声明', sub: '知识库规范建议不写 namespace，避免命名空间冲突' });
    }
    if (xamlOk) {
      if (/Topmost\s*=/.test(res.xaml)) extras.push({ type: 'warn', text: 'XAML 里写了 Topmost 属性', sub: 'v1.27 运行时统一置顶，建议删除该行避免冲突' });
      if (/x:Class\s*=/.test(res.xaml)) extras.push({ type: 'err', text: 'XAML 包含 x:Class 属性', sub: 'XamlReader 不支持 x:Class，请删除该属性' });
      if (/\bClick\s*=\s*"/.test(res.xaml)) extras.push({ type: 'warn', text: 'XAML 内联了 Click 事件属性', sub: '规范要求在 C# Attach 中绑定事件，XAML 中不要写 Click' });
      if (!/xmlns:x=/.test(res.xaml)) extras.push({ type: 'err', text: 'XAML 缺少 xmlns:x 声明', sub: '使用了 x:Name 却未声明前缀会直接报错' });
    }

    var allPass = checks.every(function (c) { return c.ok; });
    var noBlockers = extras.every(function (e) { return e.type !== 'err'; });
    var pass = allPass && noBlockers;

    var html = '<div class="val-checks">';
    checks.forEach(function (c) {
      html += '<div class="val-item ' + (c.ok ? 'ok' : 'err') + '"><span>' + (c.ok ? '✅' : '❌') + '</span><div><b>' + MD.esc(c.rule) + '</b><small>' + MD.esc(c.tip) + '</small></div></div>';
    });
    extras.forEach(function (e) {
      html += '<div class="val-item ' + e.type + '"><span>' + (e.type === 'warn' ? '⚠️' : '❌') + '</span><div><b>' + MD.esc(e.text) + '</b><small>' + MD.esc(e.sub) + '</small></div></div>';
    });
    html += '</div>';

    if (pass) {
      state.validatedObj = { '名称': nameStr, 'xaml代码': res.xaml, 'xaml.cs代码': res.cs };
      html += '<div class="val-banner ok"><div><strong>🎉 验收通过！</strong><div style="font-size:12.5px;color:#bbf7d0;margin-top:3px">已剥离包装层并规范化为标准三键 JSON，可直接导入阿杰工具箱运行。</div></div>' +
        '<div class="val-banner-actions"><button class="btn btn-sm btn-outline" id="btnValCopy">复制标准 JSON</button><button class="btn btn-sm btn-primary" id="btnValDownload">⬇ 下载插件 .json 文件</button></div></div>';
    } else {
      var fixList = checks.filter(function (c) { return !c.ok; }).map(function (c) { return '- 规则未通过：' + c.rule + '（' + c.tip + '）'; })
        .concat(extras.filter(function (e) { return e.type === 'err'; }).map(function (e) { return '- 代码问题：' + e.text + '，' + e.sub; }));
      if (!fixList.length) fixList = extras.map(function (e) { return '- ' + e.text + '：' + e.sub; });
      var fixPrompt = '这个插件在导入阿杰工具箱前体检发现了以下问题：\n' + fixList.join('\n') + '\n请严格对照《阿杰 JSON 插件开发知识库》修复，并重新输出完整的三键裸 JSON（名称、xaml代码、xaml.cs代码），C# 用 C# 5 语法。';
      html += '<div class="val-banner"><div><strong style="color:#fca5a5">⚠️ 发现 ' + fixList.length + ' 处需要调整的地方</strong><div style="font-size:12.5px;color:#94a3b8;margin-top:3px">别自己改代码！点右边按钮生成修复指令，发回给刚才的 AI 让它重改一遍即可。</div></div>' +
        '<div class="val-banner-actions"><button class="btn btn-sm btn-primary" id="btnCopyFix">📋 复制修复提示词发给 AI</button></div></div>';
      state.__fixPrompt = fixPrompt;
    }
    box.innerHTML = html;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    if ($('btnValDownload')) {
      $('btnValDownload').onclick = function () {
        downloadBlob(JSON.stringify(state.validatedObj, null, 2), state.validatedObj['名称'] + '.json', 'application/json;charset=utf-8');
        toast('已下载规范插件 JSON，可拖进 CDR 运行！', 'ok');
      };
      $('btnValCopy').onclick = function () {
        MD.copyText(JSON.stringify(state.validatedObj, null, 2)).then(function () { toast('标准 JSON 已复制', 'ok'); });
      };
    }
    if ($('btnCopyFix')) {
      $('btnCopyFix').onclick = function () { MD.copyText(state.__fixPrompt).then(function () { toast('修复指令已复制，粘贴给 AI 即可', 'ok'); }); };
    }
  }

  /* ---------------- 插件画廊 ---------------- */
  function renderPlugins() {
    if (!$('pluginGrid')) return;
    var cats = ['全部'];
    var prefOrder = ['排版与效率', '生产与标签', '色彩与图像', '文字与文本', '生态与协作'];
    prefOrder.forEach(function (c) { if (state.plugins.some(function (p) { return p.category === c; })) cats.push(c); });
    state.plugins.forEach(function (p) { if (cats.indexOf(p.category) === -1) cats.push(p.category); });

    $('pluginCats').innerHTML = cats.map(function (c) {
      return '<button class="cat-chip' + (state.pluginCat === c ? ' active' : '') + '" data-cat="' + MD.esc(c) + '">' + MD.esc(c) + '</button>';
    }).join('');
    qsa('.cat-chip').forEach(function (btn) {
      btn.onclick = function () {
        state.pluginCat = btn.getAttribute('data-cat');
        renderPlugins();
      };
    });

    var q = state.pluginQuery.toLowerCase();
    var filtered = state.plugins.filter(function (p) {
      var matchCat = state.pluginCat === '全部' || p.category === state.pluginCat;
      var hay = (p.name + ' ' + p.cleanName + ' ' + p.desc + ' ' + (p.tags || []).join(' ')).toLowerCase();
      return matchCat && (!q || hay.indexOf(q) !== -1);
    });
    $('pluginCount').textContent = '共 ' + filtered.length + ' 款插件（全部 99% 由 AI 编写） · 每款均配套 .md 说明书与可下载的 JSON';
    $('pluginEmpty').style.display = filtered.length ? 'none' : '';

    $('pluginGrid').innerHTML = filtered.map(function (p, idx) {
      var catCol = p.color || '#38bdf8';
      return '<div class="plugin-card tech-card">' +
        '<div class="pc-top"><div class="pc-icon" style="border-color:' + catCol + '44">' + MD.esc(p.icon || '⧉') + '</div>' +
        '<div class="pc-name-wrap"><div class="pc-name" title="' + MD.esc(p.cleanName || p.name) + '">' + MD.esc(p.cleanName || p.name) + '</div>' +
        '<div class="pc-sub"><span class="pc-ver">v' + MD.esc(p.version || '1.0') + '</span><span>·</span><span>' + MD.esc(p.category) + '</span></div></div>' +
        '<span class="pc-ai-tag">AI 99%</span></div>' +
        '<p class="pc-desc">' + MD.esc(p.desc || '') + '</p>' +
        '<div class="pc-tags">' + (p.tags || []).map(function (t) { return '<span class="pc-tag">#' + MD.esc(t) + '</span>'; }).join('') + '</div>' +
        '<div class="pc-btns">' +
        '<a href="' + MD.esc(p.downloadUrl || ('downloads/plugins/' + p.file)) + '" download class="btn btn-sm btn-primary">⬇ 下载 JSON</a>' +
        (p.docFile ? '<button class="btn btn-sm btn-outline" data-doc="' + MD.esc(p.docFile) + '" title="查看 .md 说明书">📄 .md</button>' : '') +
        '<button class="btn btn-sm btn-outline" data-detail="' + idx + '" data-fn="' + MD.esc(p.file) + '">详情</button>' +
        '</div></div>';
    }).join('');

    qsa('#pluginGrid [data-doc]').forEach(function (b) {
      b.onclick = function () { gotoDocCenter(b.getAttribute('data-doc')); };
    });
    qsa('#pluginGrid [data-detail]').forEach(function (b) {
      b.onclick = function () {
        var fn = b.getAttribute('data-fn');
        var p = state.plugins.find(function (x) { return x.file === fn; });
        if (!p) return;
        var mdPromise = p.docFile ? loadDocRaw(p.docFile) : Promise.resolve('# ' + p.name + '\n\n' + p.desc + '\n\n- 用法：' + (p.usage || ''));
        mdPromise.then(function (md) {
          var r = MD.render(md);
          openModal(p.name + ' · 使用说明 (' + p.file + ')',
            '<div style="margin-bottom:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span class="badge-tech">' + MD.esc(p.category) + '</span>' +
            '<a href="' + MD.esc(p.downloadUrl) + '" download class="btn btn-sm btn-primary">⬇ 下载这个插件 JSON（' + (p.sizeKB || '') + ' KB）</a>' +
            '<button class="btn btn-sm btn-outline" id="modalOpenDocBtn">在文档中心打开 .md</button></div>' +
            r.html);
          var btn = $('modalOpenDocBtn');
          if (btn && p.docFile) btn.onclick = function () { closeModal(); gotoDocCenter(p.docFile); };
        });
      };
    });
  }

  function gotoDocCenter(docFile) {
    if ($('docs') && $('docsArticle')) {
      openDoc(docFile);
      $('docs').scrollIntoView({ behavior: 'smooth' });
    } else {
      // 独立子页面（plugins/index.html 等）位于子目录，必须基于 <base> 或文档地址解析，否则会跳到 /plugins/docs/... 404
      var base = document.baseURI || location.href;
      location.href = new URL('docs/index.html?doc=' + encodeURIComponent(docFile), base).href;
    }
  }

  function initPlugins() {
    if (!$('pluginSearch') || !$('pluginGrid')) return;
    $('pluginSearch').addEventListener('input', function (e) { state.pluginQuery = e.target.value.trim(); renderPlugins(); });
    renderPlugins();
  }

  /* ---------------- Markdown 文档中心 ---------------- */
  function loadDocRaw(file) {
    if (file.indexOf('local:') === 0) return Promise.resolve(state.docsCache[file] || '');
    if (location.protocol !== 'file:') {
      return fetch('content/docs/' + encodeURIComponent(file) + '?t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); state.__lastDocSource = 'live'; return r.text(); })
        .catch(function () { state.__lastDocSource = 'cache'; return state.docsCache[file] || BUNDLE.docs[file] || ''; });
    }
    state.__lastDocSource = 'cache';
    return Promise.resolve(state.docsCache[file] || '');
  }

  function renderDocsGroupsAndList() {
    var groups = ['全部'];
    state.docsIndex.forEach(function (d) { if (groups.indexOf(d.group) === -1) groups.push(d.group); });
    $('docsGroups').innerHTML = groups.map(function (g) {
      return '<button class="dg-chip' + (state.activeDocGroup === g ? ' active' : '') + '" data-dg="' + MD.esc(g) + '">' + MD.esc(g) + '</button>';
    }).join('');
    qsa('[data-dg]').forEach(function (b) {
      b.onclick = function () { state.activeDocGroup = b.getAttribute('data-dg'); renderDocsGroupsAndList(); };
    });

    var q = state.docsQuery.toLowerCase();
    var items = state.docsIndex.filter(function (d) {
      var catOk = state.activeDocGroup === '全部' || d.group === state.activeDocGroup;
      var hay = (d.title + ' ' + d.file + ' ' + (state.docsCache[d.file] || '').slice(0, 400)).toLowerCase();
      return catOk && (!q || hay.indexOf(q) !== -1);
    });
    $('docsList').innerHTML = items.map(function (d) {
      return '<button class="doc-item' + (state.activeDoc === d.file ? ' active' : '') + '" data-df="' + MD.esc(d.file) + '">' +
        '<span class="md-mini">MD</span><div><span class="di-title">' + MD.esc(d.title || d.file) + '</span><span class="di-meta">' + MD.esc(d.group) + ' · ' + (d.sizeKB || '') + ' KB</span></div></button>';
    }).join('') || '<div style="padding:18px;color:#5f74a0;font-size:12.5px;text-align:center">没有匹配的 .md 文档</div>';
    qsa('[data-df]').forEach(function (b) {
      b.onclick = function () { openDoc(b.getAttribute('data-df')); };
    });
  }

  function openDoc(file) {
    var meta = state.docsIndex.find(function (d) { return d.file === file; }) || { file: file, group: '', title: file };
    state.activeDoc = file;
    renderDocsGroupsAndList();
    var isLocal = file.indexOf('local:') === 0;
    state.__lastDocSource = isLocal ? 'local' : 'cache';
    loadDocRaw(file).then(function (raw) {
      state.currentDocRaw = raw;
      var res = MD.render(raw);
      $('docsArticle').innerHTML = res.html;
      MD.bindCodeCopy($('docsArticle'));
      $('docsCrumb').textContent = isLocal ? ('本地文件 / ' + (meta.realName || file.slice(6))) : ('content/docs/' + file);
      var badge = $('docsSourceBadge');
      badge.className = 'src-badge';
      if (isLocal) { badge.textContent = '● 本地 .md 已加载'; }
      else if (state.__lastDocSource === 'live') { badge.textContent = '● 实时读取 .md 原文件'; }
      else { badge.textContent = '● 离线内置数据'; badge.className = 'src-badge cache'; }

      var tocHtml = '<div class="toc-title">本页目录</div>';
      (res.headings || []).forEach(function (h) {
        if (h.level <= 3) tocHtml += '<a class="lv' + h.level + '" data-hid="' + h.id + '" href="javascript:void(0)">' + MD.esc(h.text) + '</a>';
      });
      $('docsToc').innerHTML = tocHtml;
      qsa('#docsToc a').forEach(function (a) {
        a.onclick = function () {
          var el = document.getElementById(a.getAttribute('data-hid'));
          var wrap = $('docsBodyWrap');
          if (el && wrap) {
            var top = el.getBoundingClientRect().top - wrap.getBoundingClientRect().top + wrap.scrollTop - 14;
            wrap.scrollTo({ top: top, behavior: 'smooth' });
          }
        };
      });

      var blob = new Blob([raw], { type: 'text/markdown;charset=utf-8' });
      var dlBtn = $('btnDownloadDoc');
      if (state.__docBlobUrl) URL.revokeObjectURL(state.__docBlobUrl);
      state.__docBlobUrl = URL.createObjectURL(blob);
      dlBtn.href = state.__docBlobUrl;
      dlBtn.download = isLocal ? (meta.realName || file.slice(6)) : file;
      $('docsBodyWrap').scrollTop = 0;
    });
  }

  function importLocalMdFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []).filter(function (f) { return /\.(md|markdown|txt)$/i.test(f.name); });
    if (!files.length) { toast('请选择 .md 或 .markdown 文件', 'err'); return; }
    var firstFile = null;
    var pending = files.length;
    files.forEach(function (f) {
      var reader = new FileReader();
      reader.onload = function (ev) {
        var key = 'local:' + f.name;
        var txt = String(ev.target.result || '');
        state.docsCache[key] = txt;
        var m = txt.match(/^#\s+(.+)$/m);
        var entry = state.docsIndex.find(function (d) { return d.file === key; });
        if (!entry) {
          state.docsIndex.unshift({
            file: key, realName: f.name, title: m ? m[1] : f.name,
            group: '本地导入', sizeKB: Math.round((f.size / 1024) * 10) / 10,
            updated: '刚刚拖入'
          });
        } else { entry.title = m ? m[1] : f.name; }
        if (!firstFile) firstFile = key;
        if (--pending === 0) {
          state.activeDocGroup = '全部';
          renderDocsGroupsAndList();
          if (firstFile) openDoc(firstFile);
          toast('已加载 ' + files.length + ' 个本地 .md 文件，点左侧列表切换预览', 'ok');
        }
      };
      reader.readAsText(f, 'UTF-8');
    });
  }

  function initDocsCenter() {
    if (!$('docsSearch') || !$('docsList')) return;
    $('docsSearch').addEventListener('input', function (e) { state.docsQuery = e.target.value.trim(); renderDocsGroupsAndList(); });
    $('mdFileInput').addEventListener('change', function (e) { importLocalMdFiles(e.target.files); e.target.value = ''; });
    $('btnReloadDocs').onclick = function () {
      fetchJson('content/docs/index.json').then(function (list) {
        // 保留本地导入项
        var localItems = state.docsIndex.filter(function (d) { return d.file.indexOf('local:') === 0; });
        state.docsIndex = list.concat(localItems);
        renderDocsGroupsAndList();
        toast('已重新扫描 content/docs/*.md，共 ' + list.length + ' 个文档', 'ok');
      }).catch(function () { toast('当前为直接文件打开模式（file://），已展示内置文档数据', ''); });
    };
    $('btnCopyDoc').onclick = function () { MD.copyText(state.currentDocRaw).then(function () { toast('已复制当前 .md 全文', 'ok'); }); };
    $('btnTocToggle').onclick = function () { $('docsToc').classList.toggle('hide'); };

    // 拖拽支持（阻止浏览器默认打开文件）
    var shell = $('docsShell');
    ['dragover', 'drop'].forEach(function (ev) { document.addEventListener(ev, function (e) { e.preventDefault(); }); });
    shell.addEventListener('dragover', function (e) { e.preventDefault(); shell.classList.add('drag-over'); });
    shell.addEventListener('dragleave', function (e) { if (e.target === shell) shell.classList.remove('drag-over'); });
    shell.addEventListener('drop', function (e) {
      e.preventDefault(); shell.classList.remove('drag-over');
      if (e.dataTransfer && e.dataTransfer.files) importLocalMdFiles(e.dataTransfer.files);
    });

    fetchJson('content/docs/index.json').then(function (list) {
      var localItems = state.docsIndex.filter(function (d) { return d.file.indexOf('local:') === 0; });
      state.docsIndex = list.concat(localItems);
      renderDocsGroupsAndList();
    }).catch(function () {});

    renderDocsGroupsAndList();
    var firstDoc = (state.docsIndex.find(function (d) { return d.group === '新手指南'; }) || state.docsIndex[0]);
    if (firstDoc) openDoc(firstDoc.file);
  }

  function renderFaq() {
    if (!$('faqList')) return;
    var md = (state.docsCache && (state.docsCache['常见问题FAQ.md'] || (BUNDLE.docs || {})['常见问题FAQ.md'])) || '';
    var items = [];
    var re = /^###\s+(.+)\n([\s\S]*?)(?=\n###\s+|$)/gm, m;
    while ((m = re.exec(md)) !== null) {
      items.push({ q: m[1].trim(), a: m[2].replace(/\n+/g, ' ').replace(/^[-\s]+/gm, '').trim() });
    }
    if (!items.length) items = [
      { q: '完全不懂代码也能写插件吗？', a: '完全可以。99% 的 C# 和 XAML 代码由 AI 编写，你只需要用大白话描述需求。' },
      { q: '支持哪些聊天 AI？', a: '任何能聊天的 AI 都支持，包括 DeepSeek、Kimi、豆包、腾讯元宝、ChatGPT、Claude 等。' }
    ];
    $('faqList').innerHTML = '<h3 style="font-size:17px;margin-bottom:8px">💡 常见问题速答</h3>' + items.slice(0, 5).map(function (it, i) {
      return '<div class="faq-item' + (i === 0 ? ' open' : '') + '"><button class="faq-q"><span>' + MD.esc(it.q) + '</span><span>+</span></button><div class="faq-a"><div class="faq-a-inner">' + MD.esc(it.a) + '</div></div></div>';
    }).join('');
    qsa('.faq-q').forEach(function (q) {
      q.onclick = function () { q.parentNode.classList.toggle('open'); };
    });
  }

  /* ---------------- GitHub 目录树 ---------------- */
  function buildRepoTree() {
    if (!$('repoTree')) return;
    var tree = [
      { name: 'knowledge-base', children: [
        { name: '知识库_阿杰JSON专版_v1.22_20261223.md', note: '投喂给 AI 的唯一主文件' },
        { name: '图标提示词_皮肤要点_阿杰JSON插件_20261223.md' }
      ] },
      { name: 'src/runtime', children: [
        { name: 'AjieRuntime.cs', note: '插件契约 / CodeDom 编译 / 预检' },
        { name: 'AjieSdk.cs', note: '薄 SDK：Ui / Cfg / Log / PluginHost' },
        { name: 'AjieProgress.cs', note: '内置进度窗与看门狗' },
        { name: 'build_ajie.py' }
      ] },
      { name: 'src/host', children: [
        { name: 'HostControl.cs', note: '工具栏与插件挂载' },
        { name: 'PluginEditor.cs', note: '内置插件代码编辑器' },
        { name: 'SettingsWindow.cs' },
        { name: 'AjieVersion.cs' },
        { name: 'build_host.py' }
      ] },
      { name: 'plugins', children: [
        { name: '23 款 .json 插件文件（已清洗为规范三键）' },
        { name: 'docs/（23 份 .md 使用说明书）' }
      ] },
      { name: 'tools/deploy_local.py' },
      { name: 'README.md' }, { name: 'LICENSE (MIT)' }
    ];
    function renderNodes(nodes) {
      return nodes.map(function (n) {
        if (n.children) {
          return '<div class="tree-node"><div class="tree-row"><span class="tree-caret">▾</span><span>📁 ' + MD.esc(n.name) + '</span></div><div class="tree-children">' + renderNodes(n.children) + '</div></div>';
        }
        return '<div class="tree-row"><span class="tree-caret"></span><span>📄 ' + MD.esc(n.name) + (n.note ? ' <small style="color:#5f74a0">— ' + MD.esc(n.note) + '</small>' : '') + '</span></div>';
      }).join('');
    }
    $('repoTree').innerHTML = renderNodes(tree);
    qsa('#repoTree .tree-row').forEach(function (row) {
      var caret = row.querySelector('.tree-caret');
      if (!caret || !caret.textContent) return;
      row.onclick = function () {
        var ch = row.parentNode.querySelector('.tree-children');
        if (ch) { ch.classList.toggle('collapsed'); caret.textContent = ch.classList.contains('collapsed') ? '▸' : '▾'; }
      };
    });
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    applySiteConfig();
    initCommon();
    initHeroPercent();
    initHeroParticles();
    drawHeroCanvas();
    initLab();
    initWorkshop();
    initCdrSimCanvas();
    initPlugins();
    initDocsCenter();

    // 在线模式下拉取最新 JSON（管理员后台保存后立即生效）
    Promise.all([
      fetchJson('content/site.json').catch(function () { return null; }),
      fetchJson('content/plugins.json').catch(function () { return null; })
    ]).then(function (arr) {
      if (arr[0]) { state.site = arr[0]; applySiteConfig(); }
      if (arr[1]) { state.plugins = arr[1]; renderPlugins(); }
    });

    // 支持通过 URL 参数 ?doc=xxx.md 直接打开指定 md 文档
    try {
      var params = new URLSearchParams(location.search);
      var docParam = params.get('doc');
      if (docParam) {
        setTimeout(function () {
          if (!$('docsArticle')) { gotoDocCenter(docParam); return; }
          openDoc(docParam);
          if (document.getElementById('docs')) document.getElementById('docs').scrollIntoView();
        }, 500);
      }
    } catch (e) {}

    // 接收管理后台 iframe 实时预览消息
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.type === 'cdrai-preview-site' && d.site) { state.site = d.site; applySiteConfig(); }
      if (d.type === 'cdrai-preview-plugins' && d.plugins) { state.plugins = d.plugins; renderPlugins(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
