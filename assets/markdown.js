/* cdrai.top 零依赖 Markdown 渲染引擎（支持表格/代码高亮/任务列表/目录/安全转义） */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function safeUrl(u) {
    u = String(u || '').trim();
    if (/^(https?:\/\/|mailto:|#|\/|\.\/|\.\.\/)/i.test(u)) return esc(u);
    if (!/^\s*(javascript|vbscript|data:text)/i.test(u) && !/^[a-z]+:/i.test(u)) return esc(u);
    return '#';
  }

  function highlightCode(code, lang) {
    lang = (lang || '').toLowerCase();
    var raw = esc(code);
    var keywords = 'using|namespace|public|private|protected|internal|class|struct|interface|void|string|int|double|float|bool|var|new|return|if|else|for|foreach|in|while|try|catch|finally|throw|dynamic|static|readonly|const|override|virtual|this|null|true|false|import|from|def|print|lambda|async|await|get|set';
    if (/^(xml|xaml|html)$/.test(lang)) {
      return raw
        .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="tok-c">$1</span>')
        .replace(/(&lt;\/?)([\w:.-]+)/g, '$1<span class="tok-k">$2</span>')
        .replace(/([\w:.-]+)=(&quot;.*?&quot;)/g, '<span class="tok-a">$1</span>=<span class="tok-s">$2</span>');
    }
    if (/^(json)$/.test(lang)) {
      return raw
        .replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="tok-a">$1</span>$2')
        .replace(/:\s*(&quot;.*?&quot;)/g, ': <span class="tok-s">$1</span>')
        .replace(/\b(true|false|null)\b/g, '<span class="tok-k">$1</span>')
        .replace(/:\s*(-?\d+(?:\.\d+)?)/g, ': <span class="tok-n">$1</span>');
    }
    var re = new RegExp('(\\/\\/[^\\n]*|#[^\\n]*)|(&quot;(?:\\\\.|[^&])*?&quot;|\\"(?:\\\\.|[^\\"\\\\])*\\")|\\b(' + keywords + ')\\b|\\b(\\d+(?:\\.\\d+)?)\\b', 'g');
    return raw.replace(re, function (m, cm, str, kw, num) {
      if (cm) return '<span class="tok-c">' + cm + '</span>';
      if (str) return '<span class="tok-s">' + str + '</span>';
      if (kw) return '<span class="tok-k">' + kw + '</span>';
      if (num) return '<span class="tok-n">' + num + '</span>';
      return m;
    });
  }

  function inline(text) {
    var codes = [];
    // 先保护行内代码
    var s = String(text).replace(/`([^`]+)`/g, function (_, c) {
      codes.push('<code class="md-inline-code">' + esc(c) + '</code>');
      return '\u0000C' + (codes.length - 1) + '\u0000';
    });
    s = esc(s);
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, function (_, alt, url) {
      return '<img class="md-img" alt="' + alt + '" src="' + safeUrl(url) + '" loading="lazy" />';
    });
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_, t, url) {
      var u = url.replace(/&amp;/g, '&');
      return '<a href="' + safeUrl(u) + '" target="_blank" rel="noopener">' + t + '</a>';
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/\u0000C(\d+)\u0000/g, function (_, i) { return codes[+i]; });
    return s;
  }

  function slugify(s, idx) {
    var t = s.replace(/<[^>]+>/g, '').trim().replace(/\s+/g, '-').replace(/[^\w\u4e00-\u9fa5-]/g, '');
    return 'h-' + (t || ('sec-' + idx));
  }

  function render(md) {
    if (!md) return '<p class="md-empty">（文档内容为空）</p>';
    md = String(md).replace(/\r\n?/g, '\n');
    // 去掉 YAML front matter
    md = md.replace(/^---\n[\s\S]*?\n---\n/, '');
    var lines = md.split('\n');
    var html = [];
    var headings = [];
    var i = 0, hIdx = 0;

    while (i < lines.length) {
      var line = lines[i];

      // 代码块
      var fence = line.match(/^\s*```([\w+-]*)\s*$/);
      if (fence) {
        var lang = fence[1] || 'text';
        var buf = [];
        i++;
        while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
          buf.push(lines[i]);
          i++;
        }
        i++;
        var codeStr = buf.join('\n');
        html.push('<div class="md-code-wrap"><div class="md-code-head"><span>' + esc(lang) + '</span><button type="button" class="md-copy-btn" data-code="' + esc(codeStr).replace(/"/g, '&quot;') + '">复制代码</button></div><pre class="md-pre"><code>' + highlightCode(codeStr, lang) + '</code></pre></div>');
        continue;
      }

      // 空行
      if (!line.trim()) { i++; continue; }

      // 分割线
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { html.push('<hr class="md-hr" />'); i++; continue; }

      // 标题
      var hm = line.match(/^(#{1,6})\s+(.+)$/);
      if (hm) {
        var level = hm[1].length;
        var content = inline(hm[2].replace(/\s*#+\s*$/, ''));
        var id = slugify(content, ++hIdx);
        if (level <= 3) headings.push({ level: level, text: hm[2].trim(), id: id });
        html.push('<h' + level + ' id="' + id + '" class="md-h md-h' + level + '">' + content + '<a class="md-anchor" href="#' + id + '" aria-label="锚点">#</a></h' + level + '>');
        i++;
        continue;
      }

      // 引用块
      if (/^\s*>\s?/.test(line)) {
        var qbuf = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          qbuf.push(lines[i].replace(/^\s*>\s?/, ''));
          i++;
        }
        html.push('<blockquote class="md-quote">' + render(qbuf.join('\n')).html + '</blockquote>');
        continue;
      }

      // 表格
      if (line.indexOf('|') !== -1 && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1]) && lines[i + 1].indexOf('-') !== -1) {
        var parseRow = function (r) {
          return r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
        };
        var headers = parseRow(lines[i]);
        var aligns = parseRow(lines[i + 1]).map(function (c) {
          c = c.trim();
          if (c.indexOf(':') === 0 && c.slice(-1) === ':') return 'center';
          if (c.slice(-1) === ':') return 'right';
          return 'left';
        });
        i += 2;
        var rows = [];
        while (i < lines.length && lines[i].indexOf('|') !== -1 && lines[i].trim()) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        var thtml = '<div class="md-table-wrap"><table class="md-table"><thead><tr>';
        headers.forEach(function (h, idx) {
          thtml += '<th style="text-align:' + (aligns[idx] || 'left') + '">' + inline(h.trim()) + '</th>';
        });
        thtml += '</tr></thead><tbody>';
        rows.forEach(function (r) {
          thtml += '<tr>';
          headers.forEach(function (_, idx) {
            thtml += '<td style="text-align:' + (aligns[idx] || 'left') + '">' + inline((r[idx] || '').trim()) + '</td>';
          });
          thtml += '</tr>';
        });
        thtml += '</tbody></table></div>';
        html.push(thtml);
        continue;
      }

      // 无序 / 有序 / 任务列表
      var ulm = line.match(/^(\s*)[-*+]\s+(.+)$/);
      var olm = line.match(/^(\s*)\d+\.\s+(.+)$/);
      if (ulm || olm) {
        var ordered = !!olm;
        var baseIndent = (ulm || olm)[1].length;
        var items = [];
        while (i < lines.length) {
          var m = ordered ? lines[i].match(/^(\s*)\d+\.\s+(.+)$/) : lines[i].match(/^(\s*)[-*+]\s+(.+)$/);
          if (m && m[1].length >= baseIndent) {
            var body = m[2];
            var task = body.match(/^\[([ xX])\]\s+(.*)$/);
            if (task) {
              items.push('<li class="md-task"><label><input type="checkbox" disabled ' + (task[1].toLowerCase() === 'x' ? 'checked' : '') + ' /> <span>' + inline(task[2]) + '</span></label></li>');
            } else {
              items.push('<li>' + inline(body) + '</li>');
            }
            i++;
          } else if (lines[i].trim() === '') {
            i++; break;
          } else {
            // 续行并入上一项
            if (items.length) items[items.length - 1] = items[items.length - 1].replace(/<\/li>$/, ' ' + inline(lines[i].trim()) + '</li>');
            i++;
          }
        }
        html.push(ordered ? '<ol class="md-list md-ol">' + items.join('') + '</ol>' : '<ul class="md-list md-ul">' + items.join('') + '</ul>');
        continue;
      }

      // 普通段落
      var pbuf = [];
      while (i < lines.length && lines[i].trim() &&
             !/^(#{1,6}\s|```|\s*>|\s*[-*+]\s|\s*\d+\.\s|\s*(-{3,}|\*{3,}|_{3,})\s*$)/.test(lines[i]) &&
             !(lines[i].indexOf('|') !== -1 && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|/.test(lines[i + 1]))) {
        pbuf.push(lines[i].trim());
        i++;
      }
      if (pbuf.length) html.push('<p class="md-p">' + inline(pbuf.join(' ')) + '</p>');
    }

    return { html: html.join('\n'), headings: headings };
  }

  function bindCodeCopy(container) {
    if (!container) return;
    container.querySelectorAll('.md-copy-btn').forEach(function (btn) {
      if (btn.__bound) return;
      btn.__bound = true;
      btn.addEventListener('click', function () {
        var code = btn.getAttribute('data-code') || '';
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(code).then(function () { done(btn); }, function () { fallbackCopy(code); done(btn); });
        } else { fallbackCopy(code); done(btn); }
      });
    });
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  function done(btn) {
    var old = btn.textContent;
    btn.textContent = '已复制 ✓';
    btn.classList.add('copied');
    setTimeout(function () { btn.textContent = old; btn.classList.remove('copied'); }, 1600);
  }

  global.MD = { render: render, esc: esc, highlightCode: highlightCode, inline: inline, bindCodeCopy: bindCodeCopy, copyText: function (t) {
    return new Promise(function (resolve) {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(t).then(resolve, function () { fallbackCopy(t); resolve(); });
      } else { fallbackCopy(t); resolve(); }
    });
  }};
})(window);
