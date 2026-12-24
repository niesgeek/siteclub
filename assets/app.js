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
  }
  applyAppearance();
  document.addEventListener('click', function (e) {
    var ap = e.target.closest('[data-appearance]');
    if (ap) {
      var a = LS.get('appearance', {}), parts = ap.dataset.appearance.split(':');
      a[parts[0]] = parts[1]; LS.set('appearance', a); applyAppearance(); return;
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
      fetch('/data/works.json').then(function (r) { return r.json(); }).then(function (works) {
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
  function featureCard(w, lead) {
    return '<article class="feature-card' + (lead ? ' feature-lead' : '') + '">' +
      '<a class="cover" href="/explore/works/' + w.id + '/">' + coverHTML(w) + '</a>' +
      '<div class="feature-copy"><p class="card-topline"><span class="card-kind">' + esc(w.typeLabel) + '</span>' +
      '<a class="card-creator" href="/explore/creators/' + w.creatorId + '/">' + esc(w.creatorName) + '</a></p>' +
      '<h3><a href="/explore/works/' + w.id + '/">' + esc(w.title) + '</a></h3>' +
      '<p class="card-intro">' + esc(w.intro) + '</p>' + accessNotes(w) +
      '<div class="card-actions"><a class="outbound" href="' + esc(w.url) + '" target="_blank" rel="noopener noreferrer">' + esc(w.outboundLabel || '打开原站') + ' ↗</a>' +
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

  /* ---------- roam ---------- */
  if (document.body.dataset.page === 'roam') {
    var roamWorks = [], mood = '';
    fetch('/data/works.json').then(function (r) { return r.json(); }).then(function (works) { roamWorks = works; pick(); });
    function pick() {
      var pool = roamWorks.filter(function (w) { return !mood || (w.moods || []).indexOf(mood) >= 0; });
      var w = pool[Math.floor(Math.random() * pool.length)];
      if (!w) return;
      $('[data-roam]').innerHTML = featureCard(w, true);
      paintButtons($('[data-roam]'));
    }
    $$('[data-mood]').forEach(function (b) {
      b.addEventListener('click', function () {
        mood = b.dataset.mood;
        $$('[data-mood]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        pick();
      });
    });
    var again = $('[data-roam-again]');
    if (again) again.addEventListener('click', pick);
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
    if (mForm) mForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = field(mForm, 'q').value.trim().toLowerCase();
      $$('[data-issue-card]').forEach(function (card) {
        card.style.display = !q || card.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none';
      });
    });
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

  /* ---------- home hero scene (头图): valley canvas + kite + gust ---------- */
  var scene = $('[data-hero-scene]');
  if (scene) {
    var ctx = scene.getContext('2d');
    var W = 0, H = 0, wind = 0.25, gust = 0, t0 = performance.now();
    var grass = [], flowers = [], clouds = [], leaves = [];
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function resize() {
      var r = scene.parentElement.getBoundingClientRect();
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      scene.width = W * dpr; scene.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed = 7; grass = []; flowers = []; clouds = [];
      for (var i = 0; i < 260; i++) grass.push({ x: rnd(), y: 0.62 + rnd() * 0.36, h: 12 + rnd() * 30, p: rnd() * 6.28 });
      for (var j = 0; j < 90; j++) flowers.push({ x: rnd(), y: 0.68 + rnd() * 0.3, c: ['#ee835c', '#ffd36c', '#f2a7bb', '#fff3c9'][j % 4], r: 2 + rnd() * 2.4 });
      for (var k = 0; k < 6; k++) clouds.push({ x: rnd(), y: 0.05 + rnd() * 0.2, s: 0.6 + rnd() * 0.9, v: 0.004 + rnd() * 0.006 });
    }
    function hill(base, amp, color, phase) {
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H);
      for (var x = 0; x <= W; x += 24) {
        ctx.lineTo(x, H * base + Math.sin(x / W * 5.2 + phase) * amp + Math.sin(x / W * 11 + phase * 2) * amp * 0.35);
      }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }
    function tree(x, y, s, dark) {
      ctx.strokeStyle = dark; ctx.lineWidth = 4 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 3 * s, y - 26 * s, x + 1 * s, y - 44 * s); ctx.stroke();
      ctx.fillStyle = dark;
      [[0, -58, 26], [-20, -44, 19], [20, -46, 20]].forEach(function (c) {
        ctx.beginPath(); ctx.arc(x + c[0] * s, y + c[1] * s, c[2] * s, 0, 6.29); ctx.fill();
      });
    }
    function draw(now) {
      var t = (now - t0) / 1000;
      var dark = document.documentElement.dataset.theme === 'dark';
      var sky = ctx.createLinearGradient(0, 0, 0, H);
      if (dark) { sky.addColorStop(0, '#132019'); sky.addColorStop(0.62, '#1a2b21'); sky.addColorStop(1, '#22382a'); }
      else { sky.addColorStop(0, '#eef3df'); sky.addColorStop(0.55, '#f6f5ef'); sky.addColorStop(1, '#e9efd8'); }
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      /* sun / moon */
      var sx = W * 0.82, sy = H * 0.2;
      ctx.fillStyle = dark ? '#e8e4c9' : '#ffbc38';
      ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 6.29); ctx.fill();
      ctx.fillStyle = dark ? 'rgba(232,228,201,.16)' : 'rgba(255,188,56,.22)';
      ctx.beginPath(); ctx.arc(sx, sy, 58 + Math.sin(t * 1.4) * 4, 0, 6.29); ctx.fill();
      /* clouds */
      ctx.fillStyle = dark ? 'rgba(220,230,215,.14)' : 'rgba(255,255,250,.85)';
      clouds.forEach(function (c) {
        var cx = ((c.x + t * c.v * (1 + gust * 3)) % 1.25 - 0.12) * W, cy = c.y * H, s = c.s;
        [[0, 0, 30], [28, 4, 22], [-28, 5, 20], [8, -10, 20]].forEach(function (p) {
          ctx.beginPath(); ctx.arc(cx + p[0] * s, cy + p[1] * s, p[2] * s, 0, 6.29); ctx.fill();
        });
      });
      /* birds */
      ctx.strokeStyle = dark ? 'rgba(220,230,215,.5)' : 'rgba(38,62,53,.55)';
      ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (var b = 0; b < 4; b++) {
        var bx = ((0.16 + b * 0.07 + t * 0.008 * (1 + gust)) % 1.1) * W;
        var by = H * (0.16 + b * 0.035) + Math.sin(t * 2 + b * 2) * 5;
        var flap = Math.sin(t * 7 + b * 1.7) * 5;
        ctx.beginPath();
        ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
        ctx.quadraticCurveTo(bx + 4, by - 5, bx + 11, by + flap); ctx.stroke();
      }
      /* hills + meadow */
      hill(0.52, 26, dark ? '#1d3327' : '#cfe0bd', 0.6);
      hill(0.63, 30, dark ? '#24402f' : '#a9c98e', 2.4);
      hill(0.76, 24, dark ? '#2b4c36' : '#7fb069', 4.1);
      /* winding path */
      ctx.strokeStyle = dark ? 'rgba(238,229,208,.35)' : 'rgba(246,238,214,.9)';
      ctx.lineWidth = 20; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W * 0.44, H + 6);
      ctx.bezierCurveTo(W * 0.5, H * 0.9, W * 0.38, H * 0.84, W * 0.47, H * 0.74);
      ctx.stroke();
      ctx.strokeStyle = dark ? 'rgba(238,229,208,.5)' : 'rgba(190,170,130,.8)';
      ctx.lineWidth = 2; ctx.setLineDash([2, 9]);
      ctx.beginPath(); ctx.moveTo(W * 0.44, H + 6);
      ctx.bezierCurveTo(W * 0.5, H * 0.9, W * 0.38, H * 0.84, W * 0.47, H * 0.74);
      ctx.stroke(); ctx.setLineDash([]);
      tree(W * 0.9, H * 0.8, 1.15, dark ? '#17301f' : '#2e6b45');
      tree(W * 0.06, H * 0.86, 0.9, dark ? '#17301f' : '#2e6b45');
      tree(W * 0.72, H * 0.72, 0.62, dark ? '#1d3a28' : '#3d7d50');
      /* grass + flowers sway */
      var sway = (wind + gust) * 14;
      ctx.lineWidth = 2;
      grass.forEach(function (g) {
        var gx = g.x * W, gy = g.y * H;
        var bend = Math.sin(t * 2.2 + g.p + gx / 90) * (3 + sway);
        ctx.strokeStyle = dark ? 'rgba(140,190,140,.55)' : 'rgba(46,107,69,.6)';
        ctx.beginPath(); ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + bend * 0.4, gy - g.h * 0.6, gx + bend, gy - g.h); ctx.stroke();
      });
      flowers.forEach(function (f) {
        var fx = f.x * W + Math.sin(t * 2.2 + f.x * 20) * (2 + sway * 0.5), fy = f.y * H;
        ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(fx, fy, f.r, 0, 6.29); ctx.fill();
      });
      /* gust leaves */
      if (gust > 0.05 && leaves.length < 46 && Math.random() < 0.5) {
        leaves.push({ x: -10, y: H * (0.25 + Math.random() * 0.55), v: 2.4 + Math.random() * 3, p: Math.random() * 6.28 });
      }
      leaves = leaves.filter(function (l) { return l.x < W + 16; });
      ctx.fillStyle = dark ? '#b7d991' : '#688a4e';
      leaves.forEach(function (l) {
        l.x += l.v * (1 + gust * 2.2); l.y += Math.sin(t * 5 + l.p) * 1.6;
        ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(t * 4 + l.p);
        ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, 6.29); ctx.fill(); ctx.restore();
      });
      gust *= 0.992;
      if (document.documentElement.dataset.motion !== 'off') requestAnimationFrame(draw);
    }
    resize();
    window.addEventListener('resize', function () { resize(); if (document.documentElement.dataset.motion === 'off') draw(performance.now()); });
    requestAnimationFrame(draw);

    /* kite: drag + click to fly */
    var kite = $('[data-kite]'), hero = scene.parentElement;
    var kx = 0.68, ky = 0.3, flying = 0;
    function placeKite() {
      var r = hero.getBoundingClientRect();
      kite.style.left = (kx * r.width - 37) + 'px';
      kite.style.top = (ky * r.height - 37) + 'px';
    }
    placeKite(); window.addEventListener('resize', placeKite);
    var drag = null;
    kite.addEventListener('pointerdown', function (e) {
      drag = { x: e.clientX, y: e.clientY, kx: kx, ky: ky, moved: false };
      kite.setPointerCapture(e.pointerId);
    });
    kite.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var r = hero.getBoundingClientRect();
      var dx = (e.clientX - drag.x) / r.width, dy = (e.clientY - drag.y) / r.height;
      if (Math.abs(dx) + Math.abs(dy) > 0.01) drag.moved = true;
      kx = Math.min(0.96, Math.max(0.04, drag.kx + dx));
      ky = Math.min(0.72, Math.max(0.06, drag.ky + dy));
      placeKite();
    });
    kite.addEventListener('pointerup', function () {
      if (drag && !drag.moved) flyKite();
      drag = null;
    });
    function flyKite() {
      gust = Math.min(1.6, gust + 0.9);
      if (flying) return; flying = 1;
      var start = performance.now(), sx0 = kx, sy0 = ky;
      (function step(now) {
        var p = Math.min(1, (now - start) / 2600);
        kx = sx0 + Math.sin(p * 6.28) * 0.09;
        ky = sy0 - Math.sin(p * Math.PI) * 0.2;
        kite.style.transform = 'rotate(' + Math.sin(p * 12.56) * 14 + 'deg)';
        placeKite();
        if (p < 1) requestAnimationFrame(step);
        else { kite.style.transform = ''; flying = 0; }
      })(start);
    }
    var gustBtn = $('[data-gust]');
    if (gustBtn) gustBtn.addEventListener('click', function () { gust = Math.min(1.8, gust + 1.1); flyKite(); });
  }
})();
