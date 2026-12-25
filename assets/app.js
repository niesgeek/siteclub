/* 旷野 · Wilderness — static replica runtime.
   Account / lights / saved / submissions are simulated in localStorage. */
(function () {
  'use strict';
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem('siteclub:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('siteclub:' + k, JSON.stringify(v)); } catch (e) {} }
  };
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function field(form, name) { return form.elements.namedItem(name); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var toastTimer;
  function toast(msg) {
    var t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  /* ---------- appearance ---------- */
  var root = document.documentElement;
  function applyAppearance() {
    var a = LS.get('appearance', {});
    root.dataset.palette = a.palette || 'meadow';
    var theme = a.theme || 'light';
    if (theme === 'auto') theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    root.dataset.theme = theme;
    root.dataset.motion = a.motion || 'on';
    $$('[data-appearance]').forEach(function (btn) {
      var parts = btn.dataset.appearance.split(':');
      btn.setAttribute('aria-pressed', String((a[parts[0]] || (parts[0] === 'palette' ? 'meadow' : parts[0] === 'theme' ? 'light' : 'on')) === parts[1]));
    });
    var sw = $('[data-motion-switch]');
    if (sw) sw.setAttribute('aria-checked', String((a.motion || 'on') === 'on'));
  }
  applyAppearance();
  document.addEventListener('click', function (e) {
    var ap = e.target.closest('[data-appearance]');
    if (ap) {
      var a = LS.get('appearance', {}), parts = ap.dataset.appearance.split(':');
      a[parts[0]] = parts[1]; LS.set('appearance', a); applyAppearance(); return;
    }
    var motionSwitch = e.target.closest('[data-motion-switch]');
    if (motionSwitch) {
      var ma = LS.get('appearance', {});
      ma.motion = (ma.motion || 'on') === 'on' ? 'off' : 'on';
      LS.set('appearance', ma); applyAppearance(); return;
    }
    var toggle = e.target.closest('[data-appearance-toggle]');
    var box = $('.appearance');
    if (toggle && box) { box.classList.toggle('open'); return; }
    if (box && !e.target.closest('.appearance')) box.classList.remove('open');
  });

  /* ---------- account label ---------- */
  function currentUser() { return LS.get('user', null); }
  function paintAccount() {
    var u = currentUser();
    $$('[data-account-label]').forEach(function (el) { el.textContent = u ? u.name : '登录 / 注册'; });
  }
  paintAccount();

  /* ---------- lights & saved ---------- */
  function paintButtons(scope) {
    var lit = LS.get('lit', {}), saved = LS.get('saved', {});
    $$('[data-action="light"]', scope).forEach(function (btn) {
      var id = btn.dataset.id, on = !!lit[id];
      btn.setAttribute('aria-pressed', String(on));
      var count = btn.querySelector('[data-count]');
      if (count) count.textContent = String(Number(btn.dataset.base || 0) + (on ? 1 : 0));
    });
    $$('[data-action="save"]', scope).forEach(function (btn) {
      var on = !!saved[btn.dataset.id];
      btn.setAttribute('aria-pressed', String(on));
      var label = btn.querySelector('[data-label]');
      if (label) label.textContent = on ? '已收藏' : '收藏';
    });
  }
  paintButtons(document);
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action="light"],[data-action="save"],[data-action="share"],[data-action="save-issue"]');
    if (!btn) return;
    var id = btn.dataset.id;
    if (btn.dataset.action === 'light') {
      var lit = LS.get('lit', {}); lit[id] = !lit[id]; if (!lit[id]) delete lit[id];
      LS.set('lit', lit); paintButtons(document);
      toast(lit[id] ? '已点亮 ✦' : '已取消点亮');
    } else if (btn.dataset.action === 'save') {
      var saved = LS.get('saved', {}); saved[id] = !saved[id]; if (!saved[id]) delete saved[id];
      LS.set('saved', saved); paintButtons(document);
      toast(saved[id] ? '已加入收藏夹' : '已移出收藏夹');
      if (document.body.dataset.page === 'saved') renderSaved();
    } else if (btn.dataset.action === 'save-issue') {
      var issues = LS.get('savedIssues', {}); issues[id] = !issues[id]; if (!issues[id]) delete issues[id];
      LS.set('savedIssues', issues);
      btn.setAttribute('aria-pressed', String(!!issues[id]));
      toast(issues[id] ? '已收藏本期' : '已取消收藏本期');
    } else if (btn.dataset.action === 'share') {
      var url = location.href;
      if (navigator.share) navigator.share({ title: document.title, url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('链接已复制'); });
    }
  });
  $$('[data-action="save-issue"]').forEach(function (btn) {
    btn.setAttribute('aria-pressed', String(!!LS.get('savedIssues', {})[btn.dataset.id]));
  });

  /* ---------- shuffle featured (home) ---------- */
  var shuffleBtn = $('[data-shuffle]');
  if (shuffleBtn) {
    shuffleBtn.addEventListener('click', function () {
      Promise.all([
        fetch('/data/works.json').then(function (r) { return r.json(); }),
        fetch('/data/editorial.json').then(function (r) { return r.json(); }).catch(function () { return editorialData; })
      ]).then(function (res) {
        var works = res[0]; editorialData = res[1];
        var pool = works.filter(function (w) { return w.cover; }).sort(function () { return Math.random() - 0.5; }).slice(0, 3);
        var box = $('[data-showcase]');
        if (!box) return;
        box.innerHTML = pool.map(function (w, i) { return featureCard(w, i === 0); }).join('');
        paintButtons(box);
      });
    });
  }
  function accessNotes(w) {
    return '<div class="access-notes">' + ['network', 'mobile', 'login', 'chinese'].map(function (k) {
      var a = (w.access || {})[k]; return a ? '<span data-state="' + esc(a.state) + '">' + esc(a.label) + '</span>' : '';
    }).join('') + '</div>';
  }
  function coverHTML(w) {
    return w.cover ? '<img src="' + esc(w.cover) + '" alt="' + esc(w.coverAlt || w.title) + '" loading="lazy">'
      : '<span class="cover-fallback">✦</span>';
  }
  var editorialData = { notes: {}, overrides: {} };
  function editorialOf(w) {
    var ov = editorialData.overrides[w.id] || {}, note = editorialData.notes[w.id] || {}, g = w.guide || {};
    return {
      title: ov.title || w.title,
      intro: (note.url === w.url ? note.note : null) || g.lead || ov.intro || w.intro,
      action: (g.url ? g.action : null) || ov.action || g.action || w.outboundLabel || '打开原站'
    };
  }
  function featureCard(w, lead) {
    var ed = editorialOf(w);
    return '<article class="feature-card' + (lead ? ' feature-lead' : '') + '" data-work="' + w.id + '">' +
      '<a class="cover" href="/explore/works/' + w.id + '/">' + coverHTML(w) + '</a>' +
      '<div class="feature-copy"><p class="card-topline"><span class="card-kind">' + esc(w.typeLabel) + '</span>' +
      '<a class="card-creator" href="/explore/creators/' + w.creatorId + '/">' + esc(w.creatorName) + '</a></p>' +
      '<h3><a href="/explore/works/' + w.id + '/">' + esc(ed.title) + '</a></h3>' +
      '<p class="card-intro">' + esc(ed.intro) + '</p>' + accessNotes(w) +
      '<div class="card-actions"><a class="outbound" href="' + esc(w.url) + '" target="_blank" rel="noopener noreferrer">' + esc(ed.action) + ' ↗</a>' +
      lightBtn(w) + saveBtn(w) + '</div></div></article>';
  }
  function lightBtn(w) {
    return '<button type="button" class="mini-btn" data-action="light" data-id="' + w.id + '" data-base="' + w.lights + '" aria-pressed="false" title="点亮作品">✦ <span data-count>' + w.lights + '</span></button>';
  }
  function saveBtn(w) {
    return '<button type="button" class="mini-btn" data-action="save" data-id="' + w.id + '" aria-pressed="false"><span data-label>收藏</span></button>';
  }
  function workCard(w) {
    var d = w.addedAt ? w.addedAt.slice(5).replace('-', ' 月 ') + ' 日' : '';
    return '<li class="work-card"><a class="cover" href="/explore/works/' + w.id + '/">' + coverHTML(w) + '</a>' +
      '<div class="card-body"><p class="card-topline"><span class="card-kind">' + esc(w.typeLabel) + '</span>' +
      '<a class="card-creator" href="/explore/creators/' + w.creatorId + '/">' + esc(w.creatorName) + '</a></p>' +
      '<h3><a href="/explore/works/' + w.id + '/">' + esc(w.title) + '</a></h3>' +
      '<p class="card-intro">' + esc(w.intro) + '</p>' + accessNotes(w) +
      '<div class="card-activity"><span>' + esc(d) + '收录</span><span>' + w.views + ' 次浏览</span></div>' +
      '<div class="card-actions"><a class="outbound" href="' + esc(w.url) + '" target="_blank" rel="noopener noreferrer">' + esc(w.outboundLabel || '打开原站') + ' ↗</a>' +
      lightBtn(w) + saveBtn(w) + '</div></div></li>';
  }

  /* ---------- works library ---------- */
  if (document.body.dataset.page === 'works') {
    var params = new URLSearchParams(location.search);
    var state = {
      q: params.get('q') || '', type: params.get('type') || '', lang: params.get('lang') || '',
      mood: params.get('mood') || '', sort: params.get('sort') || 'diverse',
      page: Math.max(1, Number(params.get('page') || 1)),
      network: params.has('filters') ? false : params.get('network') !== 'any',
      mobile: params.get('mobile') === 'yes', login: params.get('login') === 'no',
      chinese: params.get('chinese') === 'yes',
      lit: params.get('lit') === '1', isNew: params.get('new') === '1'
    };
    if (params.has('filters')) { state.network = state.mobile = state.login = state.chinese = false; }
    var form = $('[data-works-form]');
    if (form) {
      field(form, 'q').value = state.q; field(form, 'type').value = state.type; field(form, 'lang').value = state.lang; field(form, 'mood').value = state.mood;
      field(form, 'network').checked = state.network; field(form, 'mobile').checked = state.mobile;
      field(form, 'login').checked = state.login; field(form, 'chinese').checked = state.chinese;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        state.q = field(form, 'q').value.trim(); state.type = field(form, 'type').value; state.lang = field(form, 'lang').value; state.mood = field(form, 'mood').value;
        state.network = field(form, 'network').checked; state.mobile = field(form, 'mobile').checked;
        state.login = field(form, 'login').checked; state.chinese = field(form, 'chinese').checked;
        state.page = 1; render();
      });
      form.addEventListener('change', function () { form.requestSubmit(); });
    }
    $$('[data-sort]').forEach(function (btn) {
      btn.addEventListener('click', function () { state.sort = btn.dataset.sort; state.page = 1; render(); });
    });
    var allWorks = [];
    fetch('/data/works.json').then(function (r) { return r.json(); }).then(function (works) { allWorks = works; render(); });
    function matches(w) {
      var lit = LS.get('lit', {});
      if (state.lit && !lit[w.id]) return false;
      if (state.isNew) {
        var max = allWorks.reduce(function (m, x) { return x.addedAt > m ? x.addedAt : m; }, '');
        var cutoff = new Date(max); cutoff.setDate(cutoff.getDate() - 7);
        if (new Date(w.addedAt) < cutoff) return false;
      }
      if (state.type && w.type !== state.type) return false;
      if (state.lang && w.language !== state.lang) return false;
      if (state.mood && (w.moods || []).indexOf(state.mood) < 0) return false;
      if (state.network && !(w.access.network && w.access.network.label === '无需 VPN')) return false;
      if (state.mobile && !(w.access.mobile && w.access.mobile.label === '手机友好')) return false;
      if (state.login && !(w.access.login && w.access.login.label === '免登录')) return false;
      if (state.chinese && !(w.access.chinese && w.access.chinese.label === '支持中文')) return false;
      if (state.q) {
        var hay = (w.title + ' ' + w.fullTitle + ' ' + w.creatorName + ' ' + w.intro + ' ' + w.url).toLowerCase();
        if (hay.indexOf(state.q.toLowerCase()) < 0) return false;
      }
      return true;
    }
    function render() {
      $$('[data-sort]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.sort === state.sort)); });
      var list = allWorks.filter(matches);
      if (state.sort === 'rank') list.sort(function (a, b) { return b.lights - a.lights; });
      else if (state.sort === 'new') list.sort(function (a, b) { return b.addedAt.localeCompare(a.addedAt); });
      else if (state.sort === 'title') list.sort(function (a, b) { return a.title.localeCompare(b.title, 'zh'); });
      $('[data-result-count]').textContent = list.length + ' 件作品';
      var per = 24, pages = Math.max(1, Math.ceil(list.length / per));
      if (state.page > pages) state.page = pages;
      var slice = list.slice((state.page - 1) * per, state.page * per);
      var grid = $('[data-works-grid]');
      grid.innerHTML = slice.length ? slice.map(workCard).join('') : '<li class="empty" style="grid-column:1/-1">没有找到符合条件的作品，换个筛选试试。</li>';
      paintButtons(grid);
      var pager = $('[data-pagination]');
      var html = '';
      if (state.page > 1) html += '<button data-page="' + (state.page - 1) + '">上一页</button>';
      html += '<span style="align-self:center;color:var(--muted)">' + state.page + ' / ' + pages + ' 页</span>';
      if (state.page < pages) html += '<button data-page="' + (state.page + 1) + '">下一页</button>';
      pager.innerHTML = html;
      $$('button', pager).forEach(function (b) {
        b.addEventListener('click', function () { state.page = Number(b.dataset.page); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      });
    }
  }

  /* ---------- creators ---------- */
  if (document.body.dataset.page === 'creators') {
    var cParams = new URLSearchParams(location.search);
    var cq = cParams.get('q') || '', cpage = Math.max(1, Number(cParams.get('page') || 1));
    var cForm = $('[data-creators-form]');
    if (cForm) {
      field(cForm, 'q').value = cq;
      cForm.addEventListener('submit', function (e) { e.preventDefault(); cq = field(cForm, 'q').value.trim(); cpage = 1; renderCreators(); });
    }
    var creators = [], worksById = {};
    Promise.all([
      fetch('/data/creators.json').then(function (r) { return r.json(); }),
      fetch('/data/works.json').then(function (r) { return r.json(); })
    ]).then(function (res) {
      creators = res[0]; res[1].forEach(function (w) { worksById[w.id] = w; });
      renderCreators();
    });
    function renderCreators() {
      var list = creators.filter(function (c) {
        if (!cq) return true;
        var hay = (c.name + ' ' + c.workIds.map(function (id) { return worksById[id] ? worksById[id].title : ''; }).join(' ')).toLowerCase();
        return hay.indexOf(cq.toLowerCase()) >= 0;
      }).sort(function (a, b) { return a.name.localeCompare(b.name, 'zh'); });
      $('[data-result-count]').textContent = list.length + ' 位作者';
      var per = 24, pages = Math.max(1, Math.ceil(list.length / per));
      if (cpage > pages) cpage = pages;
      $('[data-creators-grid]').innerHTML = list.slice((cpage - 1) * per, cpage * per).map(function (c) {
        return '<li class="creator-card"><div class="avatar">' + esc((c.name || '?').replace(/^@/, '').charAt(0).toUpperCase()) + '</div>' +
          '<h3><a href="/explore/creators/' + c.id + '/">' + esc(c.name) + '</a></h3>' +
          '<span class="count">' + c.workIds.length + ' 件作品</span><ul>' +
          c.workIds.slice(0, 3).map(function (id) { return worksById[id] ? '<li><a href="/explore/works/' + id + '/">' + esc(worksById[id].title) + '</a></li>' : ''; }).join('') +
          '</ul></li>';
      }).join('') || '<li class="empty" style="grid-column:1/-1">没有找到这位作者。</li>';
      var pager = $('[data-pagination]'), html = '';
      if (cpage > 1) html += '<button data-page="' + (cpage - 1) + '">上一页</button>';
      html += '<span style="align-self:center;color:var(--muted)">' + cpage + ' / ' + pages + ' 页</span>';
      if (cpage < pages) html += '<button data-page="' + (cpage + 1) + '">下一页</button>';
      pager.innerHTML = html;
      $$('button', pager).forEach(function (b) { b.addEventListener('click', function () { cpage = Number(b.dataset.page); renderCreators(); }); });
    }
  }

  /* ---------- roam portal (独立页, 按原站结构) ---------- */
  if (document.body.dataset.page === 'roam') {
    var portal = $('[data-portal]'), orb = $('[data-open-door]'),
        status = $('[data-portal-status]'), moodsBox = $('[data-portal-moods]');
    var params = new URLSearchParams(location.search);
    var moodMode = params.has('mood');
    if (moodMode && moodsBox) {
      moodsBox.hidden = false;
      var cur = params.get('mood') || 'relax';
      $$('input[name="mood"]', moodsBox).forEach(function (r) { r.checked = r.value === cur; });
      $$('.roam-mode-links a').forEach(function (a) { a.removeAttribute('aria-current'); });
      var moodLink = $('.roam-mode-links a[href*="mood"]');
      if (moodLink) moodLink.setAttribute('aria-current', 'page');
      status.textContent = '选个心情，再打开任意门';
    }
    var roamWorks = [];
    fetch('/data/works.json').then(function (r) { return r.json(); }).then(function (works) {
      roamWorks = works.filter(function (w) {
        return w.access && w.access.network && w.access.network.state === 'yes' &&
               w.access.mobile && w.access.mobile.state === 'yes' &&
               w.access.login && w.access.login.state === 'yes';
      });
    });
    /* particle vortex around orb (铜/蓝双色, 点击时加速汇聚) */
    var canvas = $('.portal-field'), pctx = canvas && canvas.getContext('2d');
    var crossing = 0, raf = 0;
    function drawPortal(t) {
      if (!pctx) return;
      var r = portal.getBoundingClientRect(), o = orb.getBoundingClientRect();
      var dpr = Math.min(1.7, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(r.width * dpr)) {
        canvas.width = r.width * dpr; canvas.height = r.height * dpr;
      }
      pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pctx.clearRect(0, 0, r.width, r.height);
      var cx = o.left - r.left + o.width / 2, cy = o.top - r.top + o.height / 2;
      var radius = Math.min(o.width, o.height) / 2;
      for (var ring = 0; ring < 9; ring++) {
        var rr = radius * (1.13 + ring * 0.118) * (1 - 0.65 * Math.pow(crossing, 1.6));
        pctx.strokeStyle = ring % 3 === 1 ? '#82c0df' : '#f09b69';
        pctx.lineWidth = ring < 3 ? 1.2 : 0.65;
        pctx.globalAlpha = (0.39 - ring * 0.028) * (1 - crossing * 0.6);
        pctx.beginPath();
        pctx.ellipse(cx, cy, rr * 1.15, rr * 0.84, ring * -0.2 + crossing * 3 + t * 0.00004 * (ring + 1),
                     ring * 0.61, ring * 0.61 + 2.32);
        pctx.stroke();
      }
      for (var i = 0; i < 160; i++) {
        var seed = Math.sin((i + 1) * 78.233) * 43758.5453;
        var frac = seed - Math.floor(seed);
        var angle = (i * 2.399963 + frac * 0.9) % 6.283 + t * 0.00012 * (1 + crossing * 6);
        var dist = 0.77 + Math.pow(frac, 1.65) * 3.4;
        var d = dist * radius * (1 + Math.sin(Math.PI * crossing) * 0.21 - 0.965 * Math.pow(crossing, 1.65));
        var a2 = angle + dist * 0.31 + crossing * (4.6 + 2 / dist);
        var x = cx + Math.cos(a2) * d * 1.13, y = cy + Math.sin(a2) * d * 0.83;
        pctx.fillStyle = i % 10 < 7 ? '#f09b69' : '#82c0df';
        pctx.globalAlpha = (0.16 + Math.pow(frac, 2) * 0.82) *
          (crossing ? Math.sin(Math.PI * crossing) * 0.73 + 0.22 : 0.66);
        pctx.beginPath(); pctx.arc(x, y, 0.44 + frac * 1.42, 0, 6.29); pctx.fill();
      }
      pctx.globalAlpha = 1;
    }
    (function loop(t) { drawPortal(t || 0); raf = requestAnimationFrame(loop); })(0);
    var recent = LS.get('roamRecent', []);
    if (orb) orb.addEventListener('click', function () {
      var mood = '';
      if (moodMode && moodsBox) {
        var checked = $('input[name="mood"]:checked', moodsBox);
        mood = checked ? checked.value : '';
      }
      var pool = roamWorks.filter(function (w) {
        return (!mood || (w.moods || []).indexOf(mood) >= 0) && recent.indexOf(w.id) < 0;
      });
      if (!pool.length) pool = roamWorks;
      var w = pool[Math.floor(Math.random() * pool.length)];
      if (!w) { status.textContent = '暂时没有可以前往的作品。'; return; }
      orb.disabled = true;
      portal.setAttribute('aria-busy', 'true');
      status.textContent = '';
      var start = performance.now(), dur = 930;
      (function step(now) {
        crossing = Math.min(1, (now - start) / dur);
        if (crossing < 1) requestAnimationFrame(step);
        else {
          recent = [w.id].concat(recent.filter(function (id) { return id !== w.id; })).slice(0, 24);
          LS.set('roamRecent', recent);
          status.textContent = '正在打开作品…';
          location.assign('/explore/works/' + w.id + '/');
        }
      })(start);
    });
  }

  /* ---------- saved ---------- */
  function renderSaved() {
    var box = $('[data-saved-grid]'); if (!box) return;
    fetch('/data/works.json').then(function (r) { return r.json(); }).then(function (works) {
      var saved = LS.get('saved', {}), lit = LS.get('lit', {});
      var list = works.filter(function (w) { return saved[w.id]; });
      $('[data-saved-count]').textContent = list.length + ' 件收藏 · ' + Object.keys(lit).length + ' 件已点亮';
      box.innerHTML = list.length ? list.map(workCard).join('')
        : '<li class="empty" style="grid-column:1/-1">收藏夹还是空的。去<a class="text-link" href="/explore/works/">作品库</a>逛逛，看到喜欢的点「收藏」。</li>';
      paintButtons(box);
    });
  }
  if (document.body.dataset.page === 'saved') renderSaved();

  /* ---------- magazine search ---------- */
  if (document.body.dataset.page === 'magazine') {
    var mForm = $('[data-magazine-form]');
    if (mForm) {
      var applyMag = function () {
        var q = field(mForm, 'q').value.trim().toLowerCase();
        var year = field(mForm, 'year').value;
        var shown = 0;
        $$('[data-issue-card]').forEach(function (card) {
          var ok = (!q || card.textContent.toLowerCase().indexOf(q) >= 0) &&
                   (!year || card.dataset.year === year);
          card.style.display = ok ? '' : 'none';
          if (ok) shown++;
        });
        var empty = $('[data-magazine-empty]');
        if (empty) empty.hidden = shown > 0;
      };
      mForm.addEventListener('submit', function (e) { e.preventDefault(); applyMag(); });
      field(mForm, 'q').addEventListener('input', applyMag);
      field(mForm, 'year').addEventListener('change', applyMag);
    }
  }

  /* ---------- rankings tabs ---------- */
  $$('[data-rank-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      $$('[data-rank-tab]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      $$('[data-rank-panel]').forEach(function (p) { p.hidden = p.dataset.rankPanel !== btn.dataset.rankTab; });
    });
  });

  /* ---------- account (local mock) ---------- */
  if (document.body.dataset.page === 'account') {
    var tabs = $$('[data-account-tab]'), panels = $$('[data-account-panel]');
    function showTab(name) {
      tabs.forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.accountTab === name)); });
      panels.forEach(function (p) { p.hidden = p.dataset.accountPanel !== name; });
    }
    tabs.forEach(function (t) { t.addEventListener('click', function () { showTab(t.dataset.accountTab); }); });
    function paintProfile() {
      var u = currentUser(), box = $('[data-profile]');
      if (!box) return;
      if (!u) { box.hidden = true; return; }
      box.hidden = false;
      var subs = LS.get('submissions', []);
      box.innerHTML = '<h2>' + esc(u.name) + '</h2><p>' + esc(u.email || '') + '</p>' +
        '<p>已收藏 ' + Object.keys(LS.get('saved', {})).length + ' 件 · 已点亮 ' + Object.keys(LS.get('lit', {})).length +
        ' 件 · 本地投稿 ' + subs.length + ' 件</p>' +
        '<p><a class="btn ghost" href="/explore/saved/">看收藏夹</a> <button class="btn ghost" data-logout>退出登录</button></p>' +
        '<p><small>这是静态复刻版的本地账号，只保存在这台设备的浏览器里。</small></p>';
      var out = $('[data-logout]', box);
      if (out) out.addEventListener('click', function () { LS.set('user', null); paintAccount(); paintProfile(); toast('已退出登录'); });
    }
    paintProfile();
    var loginForm = $('[data-login-form]'), regForm = $('[data-register-form]'), resetForm = $('[data-reset-form]');
    if (loginForm) loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var users = LS.get('users', {}), key = field(loginForm, 'account').value.trim().toLowerCase();
      var u = users[key];
      if (!u || u.password !== field(loginForm, 'password').value) { toast('账号或密码不对（本地模拟账号需先注册）'); return; }
      LS.set('user', { name: u.name, email: u.email }); paintAccount(); paintProfile(); toast('欢迎回来，' + u.name);
    });
    if (regForm) regForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (field(regForm, 'password').value.length < 10) { toast('密码至少 10 个字符'); return; }
      var users = LS.get('users', {});
      var u = { name: field(regForm, 'name').value.trim(), email: field(regForm, 'email').value.trim(), password: field(regForm, 'password').value };
      users[u.name.toLowerCase()] = u; users[u.email.toLowerCase()] = u;
      LS.set('users', users); LS.set('user', { name: u.name, email: u.email });
      paintAccount(); paintProfile(); toast('注册成功，已进入旷野');
    });
    if (resetForm) resetForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var users = LS.get('users', {}), key = field(resetForm, 'email').value.trim().toLowerCase();
      if (!users[key]) { toast('这个邮箱还没有本地账号'); return; }
      if (field(resetForm, 'password').value.length < 10) { toast('新密码至少 10 个字符'); return; }
      users[key].password = field(resetForm, 'password').value;
      LS.set('users', users); toast('密码已重置，请登录'); showTab('login');
    });
  }

  /* ---------- submit / feedback / status (local mock) ---------- */
  function receipt() { return 'WS-' + Math.random().toString(36).slice(2, 8).toUpperCase(); }
  if (document.body.dataset.page === 'submit') {
    var sForm = $('[data-submit-form]'), step = 1;
    function showStep(n) {
      step = n;
      $$('[data-step]').forEach(function (p) { p.hidden = Number(p.dataset.step) !== n; });
      $$('[data-step-dot]').forEach(function (d) { d.classList.toggle('on', Number(d.dataset.stepDot) === n); });
      if (n === 3) {
        $('[data-submit-summary]').innerHTML =
          '<p><b>' + esc(field(sForm, 'title').value) + '</b></p><p>' + esc(field(sForm, 'url').value) + '</p><p>' + esc(field(sForm, 'intro').value) + '</p>';
      }
    }
    $$('[data-next]').forEach(function (b) { b.addEventListener('click', function () {
      if (step === 1 && (!field(sForm, 'url').value || !field(sForm, 'title').value || !field(sForm, 'type').value)) { toast('先把网址、名称和类型填好'); return; }
      if (step === 2 && field(sForm, 'intro').value.trim().length < 20) { toast('介绍至少写 20 个字'); return; }
      showStep(step + 1);
    }); });
    $$('[data-prev]').forEach(function (b) { b.addEventListener('click', function () { showStep(step - 1); }); });
    sForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!field(sForm, 'agree').checked) { toast('请先确认收录原则与隐私说明'); return; }
      var code = receipt();
      var subs = LS.get('submissions', []);
      subs.push({ code: code, kind: '投稿', title: field(sForm, 'title').value, url: field(sForm, 'url').value, type: field(sForm, 'type').value, intro: field(sForm, 'intro').value, status: '待审核（本地模拟）', at: new Date().toISOString() });
      LS.set('submissions', subs);
      sForm.innerHTML = '<div class="notice"><h2>投稿已收到</h2><p>回执码：<b>' + code + '</b></p>' +
        '<p>这是静态复刻版，投稿只保存在本地浏览器。可用回执码在<a class="text-link" href="/explore/status/">处理进度</a>页查询。</p></div>';
    });
    showStep(1);
  }
  if (document.body.dataset.page === 'feedback') {
    var fForm = $('[data-feedback-form]');
    var kind = new URLSearchParams(location.search).get('kind');
    if (kind && field(fForm, 'kind')) field(fForm, 'kind').value = kind;
    fForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var code = receipt(), subs = LS.get('submissions', []);
      subs.push({ code: code, kind: '反馈', title: field(fForm, 'kind').value, url: field(fForm, 'url').value, intro: field(fForm, 'detail').value, status: '待处理（本地模拟）', at: new Date().toISOString() });
      LS.set('submissions', subs);
      fForm.innerHTML = '<div class="notice"><h2>反馈已收到</h2><p>回执码：<b>' + code + '</b>，可在处理进度页查询（本地模拟）。</p></div>';
    });
  }
  if (document.body.dataset.page === 'status') {
    var stForm = $('[data-status-form]');
    stForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var code = field(stForm, 'code').value.trim().toUpperCase();
      var found = LS.get('submissions', []).filter(function (s) { return s.code === code; })[0];
      $('[data-status-result]').innerHTML = found
        ? '<div class="notice"><p><b>' + esc(found.kind) + ' · ' + esc(found.title) + '</b></p><p>状态：' + esc(found.status) + '</p><p><small>' + esc(found.at.slice(0, 10)) + ' 提交</small></p></div>'
        : '<div class="notice error">没有找到这个回执码。静态复刻版只保存本机提交的记录。</div>';
    });
  }

  /* ---------- home hero 头图动效 (按原站源码结构) ----------
     背景图 meadow.webp / starlight.webp 在 CSS; canvas 只画动效层:
     种子/花瓣粒子、飞鸟(亮) / 星星萤火流星(暗)、水面闪光、前景草、
     风筝物理(弹簧跟随+拖拽甩出)、风线、起风涟漪与粒子爆发 */
  var scene = $('[data-hero-scene]');
  if (scene) {
    var ctx = scene.getContext('2d');
    var hero = scene.parentElement, kiteBtn = $('[data-kite]'), gustBtn = $('[data-gust]');
    var W = 0, H = 0, small = false, q = 0, gustAt = -9, last = performance.now();
    var pointer = { x: -1000, y: -1000, vx: 0, vy: 0, drag: null };
    var kite = { x: 0, y: 0, vx: 0, vy: 0, r: 28, angle: -0.3 };
    var anchor = { x: 0, y: 0 }, home = { x: 0, y: 0 };
    var parts = [], burst = [], rings = [], sparks = [], stars = [], grass = [];
    var tones = ['#fffbe1', '#f9bf33', '#f8d752', '#fffef0', '#ff9056', '#96be38'];
    function R(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function resize() {
      W = hero.clientWidth; H = hero.clientHeight; small = W <= 620;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      scene.width = W * dpr; scene.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = ctx.lineJoin = 'round';
      anchor = { x: W * 0.705, y: H * 0.625 };
      home = { x: W * (small ? 0.654 : W < 960 ? 0.643 : 0.564), y: small ? Math.min(87, H * 0.29) : Math.min(125, H * 0.279) };
      kite.r = small ? clamp(W * 0.046, 15, 23) : clamp(W * 0.0215, 21, 36);
      kite.x = home.x; kite.y = home.y; kite.vx = kite.vy = 0;
      parts = []; sparks = []; stars = []; grass = [];
      for (var i = 0; i < clamp(W * 0.05, 25, 85); i++)
        parts.push({ x: Math.random() * W, y: Math.random() * H, phase: Math.random() * 6.28, r: R(0.32, 1.16), speed: R(12, 42) * (small ? 0.68 : 1), vx: 0, vy: 0, kind: i % 11, color: tones[i % tones.length] });
      for (var j = 0; j < 70; j++)
        sparks.push({ x: W * R(0.56, 0.72), y: H * R(0.61, 0.74), phase: Math.random() * 6.28, len: R(2, 9), speed: R(1, 3) });
      for (var k = 0; k < (small ? 36 : 94); k++)
        stars.push({ x: W * R(0.26, 1), y: R(0, H * 0.4), phase: Math.random() * 6.28, r: R(0.6, 2.7) });
      for (var g = 0; !small && g < 84; g++) {
        var u = Math.pow(Math.random(), 2) * 0.226;
        grass.push({ u: u, len: R(16, 60) * (1 - u * 3.4), phase: Math.random() * 6.28, flower: Math.random() > 0.82 ? 1 + g % 2 : 0 });
      }
    }
    function glow(x, y, r, color) {
      var gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
    }
    function petal(x, y, r, ang, color) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 2.2, r * 1.1, 0, 0, 6.29); ctx.fill(); ctx.restore();
    }
    function bird(x, y, s, t, flip) {
      ctx.save(); ctx.translate(x, y); ctx.scale(flip * s, s);
      ctx.strokeStyle = 'rgba(38,62,53,.6)'; ctx.lineWidth = 2.2 / s; ctx.lineCap = 'round';
      var flap = Math.sin(t * 7) * 5;
      ctx.beginPath();
      ctx.moveTo(-12, flap); ctx.quadraticCurveTo(-5, -6, 0, 0);
      ctx.quadraticCurveTo(5, -6, 12, flap); ctx.stroke(); ctx.restore();
    }
    function spawnBurst(x, y, n, power) {
      for (var i = 0; i < n; i++) {
        var a = Math.random() * 6.28, v = R(0.2, 1.1) * power;
        burst.push({ x: x, y: y, vx: v * Math.cos(a) - power * 0.39, vy: v * Math.sin(a) - power * 0.65, life: 0, span: R(0.55, 1.85), angle: a, r: R(0.6, 1.44), tone: tones[i % tones.length] });
      }
      if (burst.length > 125) burst.splice(0, burst.length - 125);
    }
    function gust(x, y) {
      gustAt = q;
      var gx = x == null ? anchor.x : x, gy = y == null ? anchor.y : y;
      kite.vy -= Math.min(200, H * 0.46); kite.vx -= Math.min(235, W * 0.23);
      spawnBurst(gx, gy, small ? 18 : 32, small ? 98 : 158);
      rings.push({ x: gx, y: gy, birth: q });
      if (rings.length > 3) rings.shift();
    }
    function windStreak(p, x, y, len, rise, alpha, dark) {
      for (var i = 0; i <= 24; i++) {
        var t = i / 24, jt = (t - 0.43) * 15, yi = Math.exp(-jt * jt * 0.084);
        var px = x - len * (t - 0.14 * Math.sin(jt) * yi);
        var py = y + rise * (0.48 * Math.sin(7 * t) - 0.82 * yi * Math.cos(jt) - 0.27 * t);
        if (i) {
          ctx.globalAlpha = alpha * Math.sin(p * 3.14) * Math.sin(t * 3.14);
          ctx.strokeStyle = dark ? '#ffedac' : '#fffeef';
          ctx.lineWidth = (small ? 1.4 : 2.05) * Math.sin(t * 3.14);
          ctx.beginPath(); ctx.moveTo(windStreak.px, windStreak.py); ctx.lineTo(px, py); ctx.stroke();
        }
        windStreak.px = px; windStreak.py = py;
      }
      ctx.globalAlpha = 1;
    }
    function drawKite(dark, wind) {
      /* string to anchor */
      ctx.strokeStyle = dark ? 'rgba(255,245,207,.65)' : 'rgba(35,79,81,.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y);
      ctx.quadraticCurveTo((anchor.x + kite.x) / 2 + 26 + wind * 30, (anchor.y + kite.y) / 2 + 34, kite.x, kite.y + kite.r * 0.5);
      ctx.stroke();
      /* tail with bows */
      var tx = kite.x, ty = kite.y + kite.r * 0.95;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      for (var i = 1; i <= 6; i++) {
        var px = tx + Math.sin(q * 3.2 + i * 0.9) * (4 + i * 2.4) - wind * i * 5;
        var py = ty + i * kite.r * 0.42;
        ctx.lineTo(px, py);
        if (i % 2 === 0) {
          ctx.save(); ctx.translate(px, py); ctx.rotate(Math.sin(q * 3 + i) * 0.5);
          ctx.fillStyle = i % 4 === 0 ? '#ffd36c' : '#ee835c';
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-7, -4); ctx.lineTo(-7, 4); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(7, -4); ctx.lineTo(7, 4); ctx.closePath(); ctx.fill();
          ctx.restore(); ctx.beginPath(); ctx.moveTo(px, py);
        }
      }
      ctx.strokeStyle = dark ? 'rgba(255,245,207,.7)' : 'rgba(35,79,81,.6)'; ctx.stroke();
      /* kite body */
      ctx.save(); ctx.translate(kite.x, kite.y); ctx.rotate(kite.angle);
      var r = kite.r;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.78, -r * 0.08); ctx.lineTo(0, r); ctx.lineTo(-r * 0.78, -r * 0.08); ctx.closePath();
      ctx.fillStyle = '#ee835c'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.78, -r * 0.08); ctx.lineTo(0, -r * 0.08); ctx.closePath();
      ctx.fillStyle = '#f6a05c'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -r * 0.08); ctx.lineTo(-r * 0.78, -r * 0.08); ctx.lineTo(0, r); ctx.closePath();
      ctx.fillStyle = '#e26d45'; ctx.fill();
      ctx.strokeStyle = '#263e35'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.78, -r * 0.08); ctx.lineTo(0, r); ctx.lineTo(-r * 0.78, -r * 0.08); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.moveTo(-r * 0.78, -r * 0.08); ctx.lineTo(r * 0.78, -r * 0.08); ctx.lineWidth = 1.3; ctx.stroke();
      ctx.restore();
    }
    function frame(now) {
      var dt = Math.min(0.058, (now - last) / 1000 || 0.016); last = now; q += dt;
      var dark = document.documentElement.dataset.theme === 'dark';
      var wind = clamp((q - gustAt) * 6, 0, 1) * Math.exp(-1.45 * (q - gustAt));
      ctx.clearRect(0, 0, W, H);
      /* water sparkles */
      sparks.forEach(function (s) {
        var a = Math.pow(Math.max(0, Math.sin(q * s.speed + s.phase)), 4);
        if (a < 0.035) return;
        var x = s.x + Math.sin(q * 0.95 + s.phase) * 4, y = s.y + Math.sin(q * 2 + s.phase) * 1.5;
        ctx.globalAlpha = a * 0.94; ctx.fillStyle = dark ? '#ffe8a5' : '#fffdec';
        ctx.fillRect(x - s.len / 2, y, s.len, 0.7 + a);
        if (a > 0.75) glow(x, y, a * 10, dark ? 'rgba(255,232,165,.5)' : 'rgba(255,253,236,.5)');
      });
      ctx.globalAlpha = 1;
      if (dark) {
        stars.forEach(function (s) {
          var e = 0.5 + 0.5 * Math.cos(s.phase * 2 + q * (0.8 + s.r * 0.53));
          ctx.globalAlpha = e * (s.y < H * 0.29 ? 0.86 : 0.45);
          if (s.r > 2.45) glow(s.x, s.y, s.r + 2 * e + 6, 'rgba(255,244,190,.55)');
          ctx.fillStyle = '#e0ffff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.52, 0, 6.29); ctx.fill();
        });
        ctx.globalAlpha = 1;
        var mt = (q + 4.1) % 6.8;
        if (mt < 1.65) {
          var p = mt / 1.65, mx = W * (0.918 - 0.38 * p), my = H * (0.026 + 0.35 * p), ml = Math.min(W * 0.18, 142);
          var gr = ctx.createLinearGradient(mx, my, mx + ml, my - ml * 0.34);
          gr.addColorStop(0, '#fffad7'); gr.addColorStop(1, 'rgba(182,233,255,0)');
          ctx.globalAlpha = Math.sin(p * 3.14); ctx.strokeStyle = gr; ctx.lineWidth = 1.55;
          ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + ml, my - ml * 0.34); ctx.stroke();
          glow(mx, my, 12, 'rgba(255,250,215,.8)'); ctx.globalAlpha = 1;
        }
      } else {
        for (var b = 0; b < 4; b++) {
          var bp = (q * 0.046 + b * 0.036 + 0.2) % 1;
          var bx = W * (1.09 - bp * 1.26);
          var by = H * (0.241 + 0.085 * Math.sin(bp * 6.3 + 0.4) + 0.024 * b + 0.014 * Math.sin(q * 1.55 + b * 4));
          if (bx < 0 || bx > W) continue;
          ctx.globalAlpha = clamp(Math.min(bp, 0.525 - bp) * 12, 0, 0.82);
          if (ctx.globalAlpha > 0.02) bird(bx, by, (small ? 0.52 : 0.94) * (1 - b * 0.125), q + b * 1.31, -1);
        }
        ctx.globalAlpha = 1;
      }
      /* drifting seeds / fireflies, repelled by pointer */
      parts.forEach(function (pt) {
        var dx = pt.x - pointer.x, dy = pt.y - pointer.y, dist = Math.hypot(dx, dy);
        if (dist < 134) {
          var f = dt * 4 * (1 - dist / 134);
          pt.vx += (pointer.vx * 0.66 + dx - dy) * f;
          pt.vy += (pointer.vy * 0.66 + dy + dx) * f;
        }
        pt.vx *= Math.exp(-2.3 * dt); pt.vy *= Math.exp(-2.3 * dt);
        var ph = pt.phase + q * (0.75 + pt.r * 0.5);
        pt.x += dt * (pt.vx - pt.speed * (dark ? 0.49 : 1) * (1 + wind * 5) + Math.cos(ph) * 10);
        pt.y += dt * (pt.vy + pt.speed * (Math.sin(ph) * 0.38 + 0.052 - wind * 1.45));
        if (pt.x < -18) { pt.x = W + 14; pt.y = Math.random() * H; }
        if (pt.x > W + 18) pt.x = -12;
        if (pt.y < -12) pt.y = H + 4;
        if (pt.y > H + 12) pt.y = -8;
        ctx.globalAlpha = clamp((pt.x / W - (small ? 0.38 : 0.25)) * 3, 0.09, 1) * clamp((pt.y - 34) / 44, 0.06, 1);
        if (dark) {
          var cr = pt.r * (1.46 + 0.68 * Math.sin(ph * 2));
          ctx.globalAlpha *= 0.55 + 0.45 * Math.cos(ph);
          glow(pt.x, pt.y, 10 * cr, pt.kind % 3 ? 'rgba(255,207,72,.45)' : 'rgba(142,246,239,.45)');
          ctx.fillStyle = pt.kind % 3 ? '#fff5a8' : '#c5ffff';
          ctx.beginPath(); ctx.arc(pt.x, pt.y, cr, 0, 6.29); ctx.fill();
        } else if (pt.kind < 2) {
          petal(pt.x, pt.y, pt.r * 1.18, -0.43 + Math.sin(ph) * 0.51, '#fffce8');
        } else if (pt.kind < 7) {
          petal(pt.x, pt.y, pt.r * 1.3, ph * 1.72, pt.color);
        } else {
          ctx.fillStyle = '#fffce8'; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * 2.2, 0, 6.29); ctx.fill();
        }
      });
      ctx.globalAlpha = 1;
      pointer.vx *= Math.exp(-12 * dt); pointer.vy *= Math.exp(-12 * dt);
      /* foreground grass */
      grass.forEach(function (g) {
        var gx = g.u * W + W * 0.74, gy = H - 6;
        var bend = Math.sin(q * 2.2 + g.phase + gx / 90) * (3 + wind * 16);
        ctx.strokeStyle = dark ? 'rgba(120,180,140,.5)' : 'rgba(46,107,69,.55)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + bend * 0.4, gy - g.len * 0.6, gx + bend, gy - g.len); ctx.stroke();
        if (g.flower) {
          ctx.fillStyle = g.flower === 1 ? '#ffbd26' : '#f2a7bb';
          for (var i = 0; i < 5; i++) {
            var a = i / 5 * 6.28;
            ctx.beginPath(); ctx.arc(gx + bend + Math.cos(a) * 3.4, gy - g.len + Math.sin(a) * 3.4, 2.6, 0, 6.29); ctx.fill();
          }
          ctx.fillStyle = '#d4691d'; ctx.beginPath(); ctx.arc(gx + bend, gy - g.len, 2.2, 0, 6.29); ctx.fill();
        }
      });
      /* kite spring physics */
      var tx = pointer.drag != null ? pointer.x : home.x + Math.sin(q * 1.12) * Math.min(32, W * 0.027) + Math.sin(q * 0.51) * W * 0.013 - wind * W * 0.062;
      var ty = pointer.drag != null ? pointer.y : home.y + Math.sin(q * 1.62) * H * 0.026 + Math.cos(q * 0.77) * H * 0.012 - wind * H * 0.089;
      var stiff = pointer.drag != null ? 480 : 29, damp = pointer.drag != null ? 39 : 6.2;
      var steps = Math.ceil(dt * 110);
      for (var si = 0; si < steps; si++) {
        var sdt = dt / steps;
        kite.vx += ((tx - kite.x) * stiff - kite.vx * damp) * sdt;
        kite.vy += ((ty - kite.y) * stiff - kite.vy * damp) * sdt;
        kite.x = clamp(kite.x + kite.vx * sdt, 28, W - 28);
        kite.y = clamp(kite.y + kite.vy * sdt, 84 + kite.r * 0.55, H - (small ? 74 : 45));
      }
      var targetAngle = -0.31 + 0.14 * Math.sin(q * 2.42) + clamp(kite.vx * 0.0011, -0.49, 0.58) - wind * 0.34;
      kite.angle += (targetAngle - kite.angle) * (1 - Math.exp(-10 * dt));
      drawKite(dark, wind);
      kiteBtn.style.transform = 'translate3d(' + kite.x.toFixed(1) + 'px,' + kite.y.toFixed(1) + 'px,0) translate(-50%,-50%)';
      /* ambient + gust wind streaks, rings, burst */
      var wt = (q + 1.2) % 8;
      if (wt < 4.6) windStreak(wt / 4.6, W * 0.971, H * 0.52, W * 0.56, H * 0.081, 0.76, dark);
      if (wind > 0.005) for (var wi = 0; wi < 3; wi++) {
        var wp = (q - gustAt - 0.17 * wi) / 2.08;
        if (wp > 0 && wp < 1) windStreak(wp, anchor.x + W * 0.31, anchor.y + 18 - wi * 23, W * 0.8, H * (0.14 - wi * 0.024), 0.92 - wi * 0.25, dark);
      }
      rings = rings.filter(function (r) { return (q - r.birth) / 1.36 < 1; });
      rings.forEach(function (r) {
        var p = (q - r.birth) / 1.36;
        ctx.globalAlpha = Math.pow(1 - p, 2) * 0.75; ctx.lineWidth = 1.36;
        ctx.strokeStyle = dark ? '#ffe993' : '#fff';
        ctx.beginPath(); ctx.ellipse(r.x, r.y, 6 + p * 107, 4 + p * 28, -0.08, 0, 6.29); ctx.stroke();
      });
      ctx.globalAlpha = 1;
      burst = burst.filter(function (pt) { return pt.life < pt.span; });
      burst.forEach(function (pt) {
        pt.life += dt;
        var p = pt.life / pt.span;
        pt.vx += (Math.sin(pt.angle + p * 6) * 32 - 35 * wind) * dt;
        pt.vy += 74 * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        ctx.globalAlpha = Math.min(1, 2 - 2 * p);
        var r = pt.r * (1 - p * 0.68);
        if (dark || pt.kind !== 1) { glow(pt.x, pt.y, 10 * r, 'rgba(255,207,72,.5)'); ctx.fillStyle = dark ? '#fffac1' : '#fffde9'; ctx.beginPath(); ctx.arc(pt.x, pt.y, r * 2, 0, 6.29); ctx.fill(); }
        else petal(pt.x, pt.y, r, pt.angle + 7 * p, pt.tone);
      });
      ctx.globalAlpha = 1;
      if (document.documentElement.dataset.motion !== 'off' && !document.hidden) requestAnimationFrame(frame);
      else setTimeout(function () { last = performance.now(); requestAnimationFrame(frame); }, 400);
    }
    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(frame);
    var lastBurst = 0;
    hero.addEventListener('pointermove', function (e) {
      if (!e.isPrimary) return;
      var r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      var dx = x - pointer.x, dy = y - pointer.y;
      if (pointer.x >= 0 && Math.hypot(dx, dy) < 180) {
        pointer.vx = clamp(dx * 26, -450, 450); pointer.vy = clamp(dy * 26, -380, 380);
        if (q - lastBurst > 0.045 && Math.abs(dx) + Math.abs(dy) > 3 && pointer.drag == null && e.pointerType !== 'touch') {
          spawnBurst(x, y, 2, 34); lastBurst = q;
        }
      }
      pointer.x = x; pointer.y = y;
    }, { passive: true });
    hero.addEventListener('pointerleave', function () { if (pointer.drag == null) pointer.x = -1000; });
    var dragDist = 0, dragFrom = [0, 0];
    kiteBtn.addEventListener('pointerdown', function (e) {
      if (!e.isPrimary || e.button !== 0) return;
      dragDist = 0; dragFrom = [e.clientX, e.clientY];
      kiteBtn.dataset.flown = '';
      kiteBtn.setPointerCapture(e.pointerId);
      pointer.drag = e.pointerId;
      var r = hero.getBoundingClientRect();
      pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    });
    kiteBtn.addEventListener('pointermove', function (e) {
      if (pointer.drag === e.pointerId)
        dragDist = Math.max(dragDist, Math.hypot(e.clientX - dragFrom[0], e.clientY - dragFrom[1]));
    });
    function endDrag(e) {
      if (pointer.drag !== e.pointerId) return;
      pointer.drag = null; pointer.x = -1000;
      if (e.type === 'pointerup') {
        if (dragDist > 6) { kite.vx = clamp(pointer.vx, -340, 340); kite.vy = clamp(pointer.vy, -220, 220); }
        gust(kite.x, kite.y);
      }
    }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { kiteBtn.addEventListener(ev, endDrag); });
    kiteBtn.addEventListener('click', function (e) {
      if (!e.detail) { kiteBtn.dataset.flown = ''; gust(kite.x, kite.y); }
    });
    hero.addEventListener('click', function (e) {
      if (e.target.closest('[data-gust]')) gust();
      else if (e.target === hero || e.target === scene) {
        var r = hero.getBoundingClientRect();
        gust(e.clientX - r.left, e.clientY - r.top);
      }
    });
  }
})();
