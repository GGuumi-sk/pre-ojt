/* PRE-OJT app — 홈 / 플레이 / 피드백 / 리포트 */
(function () {
  'use strict';

  var KEY = 'pre-ojt-v3';
  var OLD_KEYS = ['pre-ojt-v2', 'pre-ojt-v1'];
  var RN = 6;                                  /* 6일차 OJT (6일차 = 실전 워크숍) */
  var WS_DAY = 6;                              /* 핸즈온 워크숍 날짜 */
  var DAY_LABEL = ['기초·우선순위', '핵심 실무 처리', '문서·데이터·규정', '협업·고객·소통', '돌발·위기 대응', '손으로 직접 해 보기'];
  var PASS = 0.7;

  /* ───────── 접속 시점 날짜 ───────── */
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var NOW = new Date();
  function dateAt(off) { return new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + off); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtMD(d) { return (d.getMonth() + 1) + '/' + d.getDate(); }
  function fmtYMD(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function fillDates(s) {
    return s.replace(/\{(M|D|WD|Y|MD|YMD)([+-]\d+)?\}/g, function (m, tok, off) {
      var d = dateAt(off ? parseInt(off, 10) : 0);
      if (tok === 'M') return String(d.getMonth() + 1);
      if (tok === 'D') return String(d.getDate());
      if (tok === 'WD') return WD[d.getDay()];
      if (tok === 'Y') return String(d.getFullYear());
      if (tok === 'MD') return fmtMD(d);
      if (tok === 'YMD') return fmtYMD(d);
      return m;
    });
  }
  function deepDates(v) {
    if (typeof v === 'string') return fillDates(v);
    if (Array.isArray(v)) { for (var i = 0; i < v.length; i++) v[i] = deepDates(v[i]); return v; }
    if (v && typeof v === 'object') { for (var k in v) v[k] = deepDates(v[k]); return v; }
    return v;
  }
  function todayLabel() { return (NOW.getMonth() + 1) + '월 ' + NOW.getDate() + '일 (' + WD[NOW.getDay()] + ')'; }

  /* 4~5일차 확장 미션 + 6일차 실전 워크숍 병합 + 날짜 토큰 치환 */
  JOBS.forEach(function (job) {
    if (typeof EXTRA_ROUNDS !== 'undefined' && EXTRA_ROUNDS[job.id]) {
      job.rounds = job.rounds.concat(EXTRA_ROUNDS[job.id]);
    }
    if (typeof WORKSHOP_ROUNDS !== 'undefined' && WORKSHOP_ROUNDS[job.id]) {
      job.rounds = job.rounds.concat(WORKSHOP_ROUNDS[job.id]);
    }
    job.rounds.forEach(function (m) { deepDates(m); });
  });
  var TOTAL = JOBS.reduce(function (a, j) { return a + j.rounds.length; }, 0);

  var S = load();
  if (MIGRATED) save();
  var cur = null;
  var timers = [];

  var main = document.getElementById('view');
  var modal = document.getElementById('theory-modal');
  var modalBody = document.getElementById('theory-body');

  /* ───────── analytics (실패해도 동작에 영향 없음) ───────── */
  function track(name, params) {
    try {
      if (typeof gtag === 'function') gtag('event', name, params || {});
    } catch (e) { /* 측정 실패가 게임 동작을 막지 않게 */ }
  }

  /* ───────── state ───────── */
  var MIGRATED = false;
  function load() {
    var o = null;
    try {
      var raw = localStorage.getItem(KEY);
      for (var i = 0; !raw && i < OLD_KEYS.length; i++) raw = localStorage.getItem(OLD_KEYS[i]);
      if (raw) o = JSON.parse(raw);
      if (raw && !localStorage.getItem(KEY)) MIGRATED = true;
    } catch (e) { o = null; }
    if (!o || !o.jobs) o = { v: 3, jobs: {} };
    o.v = 3;
    /* v2(5칸) → v3(6칸): 기존 1~5일차 기록은 그대로 두고 6일차 칸만 채웁니다 */
    Object.keys(o.jobs).forEach(function (k) { pad(o.jobs[k]); });
    return o;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }
  function pad(j) {
    if (!j) return j;
    if (!Array.isArray(j.best)) j.best = [];
    if (!Array.isArray(j.attempts)) j.attempts = [];
    if (!Array.isArray(j.checks)) j.checks = [];
    while (j.best.length < RN) j.best.push(null);
    while (j.attempts.length < RN) j.attempts.push(0);
    return j;
  }
  function dayName(ri) { return ri + 1 === WS_DAY ? '워크숍' : (ri + 1) + '일차'; }
  function js(jobId) {
    if (!S.jobs[jobId]) S.jobs[jobId] = { best: [], attempts: [], checks: [] };
    return pad(S.jobs[jobId]);
  }
  function jobById(id) {
    for (var i = 0; i < JOBS.length; i++) if (JOBS[i].id === id) return JOBS[i];
    return null;
  }
  function doneCount(job) {
    var j = js(job.id), n = 0;
    for (var i = 0; i < job.rounds.length; i++) if (j.best[i] != null && j.best[i] >= PASS) n++;
    return n;
  }
  function jobScore(job) {
    var j = js(job.id), sum = 0, n = 0;
    for (var i = 0; i < job.rounds.length; i++) if (j.best[i] != null) { sum += j.best[i]; n++; }
    return n ? Math.round(sum / n * 100) : null;
  }
  function overall() {
    var r = 0, score = 0, scoreN = 0, jobsDone = 0;
    JOBS.forEach(function (job) {
      var j = js(job.id);
      for (var i = 0; i < job.rounds.length; i++) {
        if (j.best[i] != null && j.best[i] >= PASS) r++;
        if (j.best[i] != null) { score += j.best[i]; scoreN++; }
      }
      if (doneCount(job) === job.rounds.length) jobsDone++;
    });
    return { rounds: r, jobs: jobsDone, score: scoreN ? Math.round(score / scoreN * 100) : null };
  }

  /* ───────── utils ───────── */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(tag, cls, html) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html != null) d.innerHTML = html;
    return d;
  }
  function clearTimers() { timers.forEach(clearInterval); timers = []; }
  function scrollTop() { window.scrollTo({ top: 0, behavior: 'auto' }); }

  /* ───────── articles data ───────── */
  var ARTS = (typeof ARTICLES !== 'undefined' && ARTICLES) ? ARTICLES : [];
  var AKINDS = (typeof ARTICLE_KINDS !== 'undefined') ? ARTICLE_KINDS : {
    attitude: { label: '첫 주 태도', short: '태도', icon: '🌱' },
    tips: { label: '실무 꿀팁', short: '꿀팁', icon: '⚡' },
    mistakes: { label: '실수 방지', short: '실수', icon: '🛟' }
  };
  var A_BY_ID = {}, A_BY_JOB = {};
  ARTS.forEach(function (a) {
    A_BY_ID[a.id] = a;
    (A_BY_JOB[a.job] = A_BY_JOB[a.job] || []).push(a);
  });
  function artRead(a) {
    var n = 0;
    (a.sections || []).forEach(function (s) {
      n += (s.p || []).join('').length + (s.list || []).join('').length;
    });
    return Math.max(2, Math.round(n / 450));
  }
  function artKind(a) { return AKINDS[a.kind] || { label: a.kind, short: a.kind, icon: '📝' }; }

  /* ───────── routing (실무 아티클 딥링크) ───────── */
  function route() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    var p = h.split('/').filter(Boolean);
    if (p[0] === 'articles') {
      var jid = p[1] && p[1] !== 'all' && jobById(p[1]) ? p[1] : null;
      var kd = p[2] && AKINDS[p[2]] ? p[2] : null;
      renderArticles(jid, kd);
    } else if (p[0] === 'article' && A_BY_ID[p[1]]) {
      renderArticle(p[1]);
    } else if (p[0] === 'articles' || p[0] === 'article') {
      renderArticles(null, null);
    } else {
      renderHome();
    }
  }
  function nav(h) {
    var base = location.pathname + location.search;
    var url = base + (h ? '#' + h : '');
    if (url !== base + (location.hash || '')) {
      try { history.pushState(null, '', url); } catch (e) { location.hash = h || ''; }
    }
    route();
  }
  function cleanHash() {
    if (location.hash) {
      try { history.replaceState(null, '', location.pathname + location.search); }
      catch (e) { /* 주소 정리 실패는 화면에 영향 없음 */ }
    }
  }
  function setTitle(t) { document.title = t; }
  var SITE_TITLE = 'PRE-OJT · 11개 직무 온라인 OJT 체험관';

  /* ───────── article hub ───────── */
  var ART_KIND_DESC = {
    attitude: '첫 주에 신뢰를 만드는 질문·메모·보고 습관',
    tips: '작업 속도와 정확도를 올리는 실무 노하우',
    mistakes: '초보가 가장 자주 겪는 실수와 미리 막는 법'
  };

  function renderArticles(jobId, kind) {
    clearTimers();
    cur = null;
    jobId = jobId || null;
    kind = kind || null;
    track('article_hub_view', { job_id: jobId || 'all', kind: kind || 'all' });
    setTitle('실무 아티클 ' + ARTS.length + '편 · PRE-OJT');

    var list = ARTS.filter(function (a) {
      return (!jobId || a.job === jobId) && (!kind || a.kind === kind);
    });

    var jobChips = '<button class="fchip" data-ajob="" aria-pressed="' + (!jobId) + '">전체 <small>' + ARTS.length + '</small></button>' +
      JOBS.map(function (job) {
        var n = (A_BY_JOB[job.id] || []).length;
        return '<button class="fchip" data-ajob="' + job.id + '" aria-pressed="' + (jobId === job.id) + '"><span>' + job.icon + '</span>' + esc(job.name) + ' <small>' + n + '</small></button>';
      }).join('');

    var kindChips = '<button class="fchip" data-akind="" aria-pressed="' + (!kind) + '">전체 <small>' + ARTS.length + '</small></button>' +
      Object.keys(AKINDS).map(function (k) {
        var n = ARTS.filter(function (a) { return a.kind === k; }).length;
        return '<button class="fchip" data-akind="' + k + '" aria-pressed="' + (kind === k) + '"><span>' + AKINDS[k].icon + '</span>' + esc(AKINDS[k].label) + ' <small>' + n + '</small></button>';
      }).join('');

    var cards = list.length ? list.map(function (a) {
      var job = jobById(a.job), k = artKind(a);
      return '<a class="art-card" href="#article/' + a.id + '" data-art="' + a.id + '" style="--jc:' + (job ? job.color : '#2F5BE8') + '">' +
        '<div class="art-top"><span class="art-job">' + (job ? job.icon + ' ' + esc(job.name) : '') + '</span>' +
        '<span class="art-kind k-' + a.kind + '">' + k.icon + ' ' + esc(k.label) + '</span></div>' +
        '<h3>' + esc(a.title) + '</h3>' +
        '<p>' + esc(a.summary) + '</p>' +
        '<div class="art-meta"><span>읽기 ' + artRead(a) + '분</span><span class="dot">·</span><span>' + esc((a.tags || []).join(' · ')) + '</span></div>' +
        '</a>';
    }).join('') : '<p class="art-empty">이 조건에 맞는 아티클이 없습니다. 필터를 바꿔 보세요.</p>';

    main.innerHTML =
      '<section class="arts wrap">' +
        '<header class="arts-head">' +
          '<p class="kicker">WORK NOTES · 실무 아티클</p>' +
          '<h1>출근 전에 읽는 <em>' + ARTS.length + '편</em></h1>' +
          '<p class="arts-lead">11개 직무마다 <b>첫 주 태도</b>, <b>실무 꿀팁</b>, <b>초보 실수 방지</b> 세 편씩. 미션을 하기 전에 읽어도 좋고, 미션을 끝낸 뒤 리포트에서 이어 읽어도 좋습니다. 현장에서 바로 쓸 수 있는 문구와 체크포인트로 정리했습니다.</p>' +
          '<div class="arts-stats"><div><strong>' + JOBS.length + '</strong><span>직무</span></div>' +
            '<div><strong>' + ARTS.length + '</strong><span>아티클</span></div>' +
            '<div><strong>3</strong><span>종류</span></div>' +
            '<div><strong>2~3분</strong><span>한 편</span></div></div>' +
        '</header>' +
        '<div class="art-filters">' +
          '<p class="filter-label">직무로 고르기</p><div class="chip-row">' + jobChips + '</div>' +
          '<p class="filter-label">종류로 고르기</p><div class="chip-row">' + kindChips + '</div>' +
        '</div>' +
        '<p class="art-count">' + list.length + '편' + (jobId ? ' · ' + esc(jobById(jobId).name) : '') + (kind ? ' · ' + esc(AKINDS[kind].label) : '') + '</p>' +
        '<div class="art-grid">' + cards + '</div>' +
        '<div class="arts-foot"><button class="btn ghost" id="arts-home">← 직무 체험관으로</button></div>' +
      '</section>';

    Array.prototype.forEach.call(main.querySelectorAll('[data-ajob]'), function (b) {
      b.addEventListener('click', function () {
        var j = b.dataset.ajob || null;
        nav('articles' + '/' + (j || 'all') + (kind ? '/' + kind : ''));
      });
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-akind]'), function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.akind || null;
        nav('articles' + '/' + (jobId || 'all') + (k ? '/' + k : ''));
      });
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-art]'), function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        nav('article/' + a.dataset.art);
      });
    });
    document.getElementById('arts-home').addEventListener('click', function () { nav(''); });
    scrollTop();
  }

  /* ───────── article reader ───────── */
  function renderArticle(id) {
    clearTimers();
    cur = null;
    var a = A_BY_ID[id];
    if (!a) return renderArticles(null, null);
    var job = jobById(a.job), k = artKind(a);
    track('article_view', { job_id: a.job, article_id: a.id });
    setTitle(a.title + ' · PRE-OJT 실무 아티클');

    var body = (a.sections || []).map(function (s) {
      return '<h2>' + esc(s.h) + '</h2>' +
        (s.p || []).map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') +
        (s.list && s.list.length ? '<ul>' + s.list.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '');
    }).join('');

    var others = (A_BY_JOB[a.job] || []).filter(function (x) { return x.id !== a.id; });
    var otherHtml = others.map(function (o) {
      var ok = artKind(o);
      return '<a class="art-link" href="#article/' + o.id + '" data-art="' + o.id + '"><span class="art-kind k-' + o.kind + '">' + ok.icon + ' ' + esc(ok.label) + '</span>' +
        '<b>' + esc(o.title) + '</b><small>읽기 ' + artRead(o) + '분</small></a>';
    }).join('');

    main.innerHTML =
      '<section class="art-read wrap">' +
        '<button class="link back" id="art-back" style="--jc:' + (job ? job.color : '#2F5BE8') + '">← ' + (job ? esc(job.name) : '실무') + ' 아티클</button>' +
        '<article class="art-hero">' +
          '<div class="art-top"><span class="art-job">' + (job ? job.icon + ' ' + esc(job.name) + ' · ' + esc(job.tagline) : '') + '</span>' +
          '<span class="art-kind k-' + a.kind + '">' + k.icon + ' ' + esc(k.label) + '</span></div>' +
          '<h1>' + esc(a.title) + '</h1>' +
          '<p class="art-summary">' + esc(a.summary) + '</p>' +
          '<div class="art-metarow"><span class="art-time">읽기 ' + artRead(a) + '분</span>' +
            (a.tags || []).map(function (t) { return '<span class="art-tag">#' + esc(t) + '</span>'; }).join('') + '</div>' +
        '</article>' +
        '<div class="art-body">' + body +
          '<aside class="art-memo"><span>현장 메모 · 한 줄</span><p>' + esc(a.memo) + '</p></aside>' +
        '</div>' +
        (job ? '<div class="art-cta"><div><b>' + job.icon + ' ' + esc(job.name) + ' 6일 과정 미션</b><p>읽은 내용을 실제 업무 화면에서 판단하고, 6일차에서는 직접 써 보세요.</p></div>' +
          '<button class="btn primary" id="art-play">미션 해 보기 →</button></div>' : '') +
        (otherHtml ? '<section class="art-more"><h2>' + esc(job ? job.name : '이 직무') + '의 다른 아티클</h2>' + otherHtml + '</section>' : '') +
        '<div class="arts-foot"><button class="btn ghost" id="art-all">실무 아티클 ' + ARTS.length + '편 전체 보기</button></div>' +
        '<p class="disclaimer">이 아티클은 일반적인 실무 경험을 정리한 학습 자료입니다. 회사·기관마다 규정과 절차가 다르므로, 입사 후에는 반드시 사내 규정과 작업표준을 확인하세요.</p>' +
      '</section>';

    document.getElementById('art-back').addEventListener('click', function () { nav('articles/' + a.job); });
    document.getElementById('art-all').addEventListener('click', function () { nav('articles'); });
    var playBtn = document.getElementById('art-play');
    if (playBtn) playBtn.addEventListener('click', function () { nav(''); openJob(a.job); });
    Array.prototype.forEach.call(main.querySelectorAll('[data-art]'), function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        nav('article/' + el.dataset.art);
      });
    });
    scrollTop();
  }

  /* ───────── home ───────── */
  function renderHome() {
    clearTimers();
    cur = null;
    cleanHash();
    setTitle(SITE_TITLE);
    var o = overall();
    var badges = THEORIES.map(function (t, i) {
      return '<button class="pr-badge" data-th="' + t.id + '"><span>' + (i + 1) + '</span>' + esc(t.name) + '</button>';
    }).join('');

    var cards = JOBS.map(function (job) {
      var j = js(job.id), done = doneCount(job), sc = jobScore(job);
      var dots = j.best.slice(0, job.rounds.length).map(function (b, i) {
        var cls = b == null ? '' : (b >= PASS ? 'ok' : 'no');
        return '<span class="pip ' + cls + '" title="' + ((i + 1) === WS_DAY ? '워크숍' : (i + 1) + '일차') + '"></span>';
      }).join('');
      var btn = done === job.rounds.length ? '리포트·복습' : (done > 0 || j.best.some(function (b) { return b != null; }) ? '이어서 하기' : '시작하기');
      return '<article class="job-card" data-job="' + job.id + '" style="--jc:' + job.color + '">' +
        '<div class="job-head"><span class="job-icon">' + job.icon + '</span>' +
        '<div class="job-name"><h3>' + esc(job.name) + '</h3><p>' + esc(job.tagline) + '</p></div>' +
        (sc != null ? '<span class="job-score">' + sc + '<small>점</small></span>' : '') + '</div>' +
        '<p class="job-intro">' + esc(job.intro) + '</p>' +
        '<div class="ksao">' +
          '<span><b>K</b>' + esc(job.ksao.k) + '</span>' +
          '<span><b>S</b>' + esc(job.ksao.s) + '</span>' +
          '<span><b>A</b>' + esc(job.ksao.a) + '</span>' +
          '<span><b>O</b>' + esc(job.ksao.o) + '</span>' +
        '</div>' +
        '<div class="job-art"><button class="art-mini" data-arts="' + job.id + '" title="' + esc(job.name) + ' 실무 아티클">' +
          '<span>📝 실무 아티클 ' + (A_BY_JOB[job.id] || []).length + '편</span><i>읽기 →</i></button></div>' +
        '<div class="job-ws"><span>🎯</span> ' + WS_DAY + '일차 실전 워크숍 — 예시를 분해하고 직접 씁니다</div>' +
        '<div class="job-foot"><div class="pips">' + dots + '<span class="pip-label">' + done + '/' + job.rounds.length + ' 라운드</span></div>' +
        '<span class="job-btn">' + btn + ' →</span></div>' +
        '</article>';
    }).join('');

    main.innerHTML =
      '<section class="hero">' +
        '<div class="wrap">' +
          '<p class="kicker">PRE-OJT · 취업 전 실전 연습관</p>' +
          '<h1>출근하기 전에,<br>11개 직무를 <em>실제 화면</em>으로 미리 일해 봅니다.</h1>' +
          '<p class="hero-lead">상식 퀴즈가 아닙니다. 수신함, 작업표준서, 민원 창구, POS, 견적서를 그대로 마주하고 판단합니다. 5일차까지는 현장 판단을, 6일차는 잘 된 예시를 뜯고 내 손으로 광고·메일·보고서·일지를 만들어 보는 <b>실전 워크숍</b>입니다.</p>' +
          '<p class="hero-note">입사 후 실제 <b>OJT(직장 내 교육)</b>에 들어가기 전, 미리 겪어 보는 온라인 직무 시뮬레이션입니다. 학술·실무 분류로는 <b>Off‑JT</b>(직장 밖 훈련)와 <b>RJP</b>(현실적 직무 안내)에 해당합니다.</p>' +
          '<div class="hero-cta"><button class="btn primary" id="cta-start">직무 고르기</button>' +
          '<button class="btn ghost" data-open-theory>이론 가이드 보기</button></div>' +
          '<section class="ahb" id="ahbBanner" aria-label="홈 화면에 추가 안내" hidden>' +
            '<div class="ahb-top">' +
              '<span class="ahb-ico" aria-hidden="true"><img src="icons/apple-touch-icon.png" alt="" width="40" height="40"></span>' +
              '<div class="ahb-txt"><b id="ahbTitle">PRE·OJT를 홈 화면에 두기</b><small id="ahbSub">주소를 찾지 않고 한 번에 열기</small></div>' +
              '<button class="ahb-x" id="ahbClose" type="button" aria-label="오늘은 안 볼게요" title="오늘은 안 볼게요">✕</button>' +
            '</div>' +
            '<div class="ahb-steps" id="ahbSteps"></div>' +
            '<div class="ahb-actions">' +
              '<button class="ahb-go" id="ahbGo" type="button" hidden>홈 화면에 추가</button>' +
              '<div class="ahb-dismiss"><button type="button" id="ahbToday">오늘은 그만 보기</button><span aria-hidden="true">·</span><button type="button" id="ahbNever">다시 보지 않기</button></div>' +
            '</div>' +
          '</section>' +
          '<div class="hero-stats">' +
            '<div><strong>11</strong><span>직무</span></div>' +
            '<div><strong>' + TOTAL + '</strong><span>실전 미션</span></div>' +
            '<div><strong>8</strong><span>과학 원리</span></div>' +
            '<div><strong>' + o.rounds + '/' + TOTAL + '</strong><span>내 완료</span></div>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<section class="principles wrap">' +
        '<div class="sec-head"><h2>어떤 과학으로 설계했나</h2><p>배우는 방식 4 + 일하는 과학 4. 각 직무의 코칭과 리포트에 그대로 연결됩니다.</p></div>' +
        '<div class="pr-grid">' + badges + '</div>' +
      '</section>' +
      '<section class="arts-teaser wrap">' +
        '<div class="sec-head"><h2>일하는 법도 미리 읽어 두세요</h2><p>11개 직무 × 3편. 첫 주 태도, 실무 꿀팁, 초보 실수 방지.</p></div>' +
        '<div class="teaser-grid">' +
          Object.keys(AKINDS).map(function (k) {
            var n = ARTS.filter(function (a) { return a.kind === k; }).length;
            return '<button class="teaser-card" data-teaser="' + k + '"><span class="tc-icon">' + AKINDS[k].icon + '</span>' +
              '<div><b>' + esc(AKINDS[k].label) + ' <small>' + n + '편</small></b><p>' + esc(ART_KIND_DESC[k] || '') + '</p></div><i>→</i></button>';
          }).join('') +
          '<button class="teaser-card all" data-teaser=""><span class="tc-icon">📚</span>' +
            '<div><b>실무 아티클 전체 <small>' + ARTS.length + '편</small></b><p>직무별로 골라 읽고, 미션과 이어서 보기</p></div><i>→</i></button>' +
        '</div>' +
      '</section>' +
      '<section class="jobs wrap" id="jobs">' +
        '<div class="sec-head"><h2>직무를 고르세요</h2><p>직무마다 6일 과정 — 5일간 판단 훈련 + 마지막 날 실전 워크숍. 점수는 이 기기에 저장되고, 틀린 일차는 다시 도전할 수 있습니다.</p></div>' +
        '<div class="job-grid">' + cards + '</div>' +
      '</section>';

    document.getElementById('cta-start').addEventListener('click', function () {
      document.getElementById('jobs').scrollIntoView({ behavior: 'smooth' });
    });
    Array.prototype.forEach.call(main.querySelectorAll('.job-card'), function (card) {
      card.addEventListener('click', function () { openJob(card.dataset.job); });
    });
    Array.prototype.forEach.call(main.querySelectorAll('.art-mini'), function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); nav('articles/' + b.dataset.arts); });
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-teaser]'), function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.teaser;
        nav('articles' + (k ? '/all/' + k : ''));
      });
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-th]'), function (b) {
      b.addEventListener('click', function () { openTheory(b.dataset.th); });
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-open-theory]'), function (b) {
      b.addEventListener('click', function () { openTheory(); });
    });
    if (window.AHBInit) window.AHBInit();
  }

  /* ───────── job / round ───────── */
  function openJob(jobId) {
    var job = jobById(jobId);
    if (!job) return renderHome();
    if (doneCount(job) === job.rounds.length) return renderReport(jobId);
    track('job_start', { job_id: job.id, job_name: job.name });
    var j = js(jobId), next = 0;
    for (var i = 0; i < job.rounds.length; i++) {
      if (j.best[i] == null || j.best[i] < PASS) { next = i; break; }
      next = job.rounds.length;
    }
    if (next >= job.rounds.length) next = 0;
    renderPlay(jobId, next);
  }

  function renderPlay(jobId, ri) {
    clearTimers();
    cleanHash();
    var job = jobById(jobId);
    var mission = job.rounds[ri];
    var j = js(jobId);
    cur = { job: job, ri: ri, mission: mission, answer: {}, submitted: false, cleanup: null };

    var N = job.rounds.length;
    var pips = job.rounds.map(function (m, i) {
      var cls = i === ri ? 'now' : (j.best[i] != null && j.best[i] >= PASS ? 'ok' : '');
      if (i + 1 === WS_DAY) cls += ' wsd';
      return '<span class="rpip ' + cls + '" title="' + esc(m.kind) + '"><i>' + (i + 1) + '</i>' + dayName(i) + '</span>';
    }).join('');

    var setupHtml = esc(mission.setup).split('\n').map(function (line) {
      return line.trim() ? '<p>' + line + '</p>' : '';
    }).join('');
    var tableHtml = '';
    if (mission.table) {
      tableHtml = '<div class="mini-table"><table><thead><tr>' +
        mission.table.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
        '</tr></thead><tbody>' +
        mission.table.rows.map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
        }).join('') +
        '</tbody></table></div>';
    }

    var modelHtml = '';
    if (ri + 1 === WS_DAY) {
      modelHtml = '<p class="fade-note ws-note-line">🎯 <b>실전 워크숍</b> — 예시를 뜯어 보고, 내 손으로 직접 써 보거나 조립합니다. 정답이 하나가 아니라 “요소가 들어갔는가”로 점검합니다.</p>';
    } else if (ri === 0) {
      modelHtml = '<details class="model" open><summary>👤 선배의 예시 (모델링)</summary><p>' + esc((mission.model || '').replace(/^선배 예시: /, '')) + '</p></details>';
    } else if (ri === 1) {
      modelHtml = '<details class="model"><summary>👤 선배의 예시 다시 보기</summary><p>' + esc((mission.model || '').replace(/^선배 예시: /, '')) + '</p></details>';
    } else if (ri === 2) {
      modelHtml = '<p class="fade-note">3일차 — 선배 예시 없이, 힌트만 보며 판단합니다. (스캐폴딩)</p>';
    } else {
      modelHtml = '<p class="fade-note">실전 모드 — 예시와 힌트 없이 판단합니다. (페이딩)</p>';
    }

    var hintHtml = '';
    if (mission.hints && mission.hints.length && ri < 3) {
      hintHtml = '<div class="hints"><button class="link" id="hint-btn">💡 힌트 보기 (스캐폴딩)</button><ul id="hint-list"></ul></div>';
    } else if (mission.hints && mission.hints.length) {
      hintHtml = '<div class="hints"><button class="link" id="hint-btn">💡 선배의 작업 팁 보기</button><ul id="hint-list"></ul></div>';
    }

    main.innerHTML =
      '<section class="play wrap">' +
        '<div class="play-top">' +
          '<button class="link back" id="back">← 직무 목록</button>' +
          '<div class="play-id"><span class="job-chip" style="--jc:' + job.color + '">' + job.icon + ' ' + esc(job.name) + '</span>' +
          '<span class="round-count">' + dayName(ri) + ' / ' + N + '</span></div>' +
        '</div>' +
        '<div class="round-bar"><div class="round-progress"><i style="width:' + ((ri) / N * 100) + '%"></i></div>' +
        '<div class="rpips">' + pips + '</div></div>' +
        '<header class="mission-head">' +
          '<div class="mission-tags"><span class="tag kind">' + esc(mission.kind) + '</span><span class="tag pr">' + esc(mission.principle) + '</span></div>' +
          '<h1>' + esc(mission.title) + '</h1>' +
          '<p class="fit">' + esc(mission.fit) + '</p>' +
        '</header>' +
        '<div class="sim-bar"><span class="sim-day">' + dayName(ri) + ' <em>· ' + DAY_LABEL[ri] + '</em></span>' +
        '<span class="sim-date">시뮬레이션 기준일 <b>오늘 ' + todayLabel() + '</b></span></div>' +
        '<div class="scene">' +
          '<div class="scene-bar"><span class="sdot"></span><span class="sdot"></span><span class="sdot"></span>' +
          '<span class="scene-where">' + esc(mission.where) + '</span></div>' +
          '<div class="scene-body">' + setupHtml + tableHtml + '</div>' +
        '</div>' +
        '<div class="task"><p class="task-label">YOUR TASK</p><p class="task-text">' + esc(mission.task) + '</p></div>' +
        modelHtml + hintHtml +
        '<div id="stage" class="stage"></div>' +
        '<div class="actions" id="actions"><button class="btn primary" id="submit" disabled>판정 받기</button>' +
        '<span class="action-note" id="action-note">답을 고르면 활성화됩니다.</span></div>' +
        '<div id="feedback"></div>' +
      '</section>';

    document.getElementById('back').addEventListener('click', renderHome);
    scrollTop();
    if (mission.hints && mission.hints.length) {
      var hi = 0;
      document.getElementById('hint-btn').addEventListener('click', function () {
        var list = document.getElementById('hint-list');
        var li = el('li', null, esc(mission.hints[hi]));
        list.appendChild(li);
        hi++;
        if (hi >= mission.hints.length) {
          this.disabled = true;
          this.textContent = '힌트를 모두 확인했습니다';
        }
      });
    }
    mount(mission, document.getElementById('stage'), cur.answer, function ready() {
      var b = document.getElementById('submit');
      if (b) { b.disabled = false; document.getElementById('action-note').textContent = '판정을 누르면 1분 코칭이 나옵니다.'; }
    }, function lock(v) {
      cur.locked = v;
      var b = document.getElementById('submit');
      if (b) b.disabled = v;
    });
    document.getElementById('submit').addEventListener('click', submit);
  }

  /* ───────── renderers ───────── */
  function mount(mission, stage, answer, ready, lock) {
    var t = mission.type, p = mission.payload;
    stage.className = 'stage st-' + t;

    if (t === 'decompose_write') { mountWsWrite(mission, stage, answer, ready); return; }
    if (t === 'builder_lab') { mountWsBuild(mission, stage, answer, ready); return; }

    if (t === 'triage') {
      stage.innerHTML = p.items.map(function (it) {
        return '<article class="mail" data-item="' + it.id + '">' +
          '<div class="mail-top"><span class="mail-from">' + esc(it.from) + '</span><span class="mail-time">' + esc(it.time) + '</span></div>' +
          '<h4 class="mail-subject">' + esc(it.subject) + '</h4>' +
          '<p class="mail-body">' + esc(it.body) + '</p>' +
          '<div class="buckets">' + p.buckets.map(function (b) {
            return '<button class="bucket-btn" data-item="' + it.id + '" data-bucket="' + b.id + '">' + esc(b.label) + '</button>';
          }).join('') + '</div>' +
        '</article>';
      }).join('');
      Array.prototype.forEach.call(stage.querySelectorAll('.bucket-btn'), function (btn) {
        btn.addEventListener('click', function () {
          if (cur.locked) return;
          var id = btn.dataset.item;
          answer[id] = btn.dataset.bucket;
          Array.prototype.forEach.call(stage.querySelectorAll('.bucket-btn[data-item="' + id + '"]'), function (b) {
            b.classList.toggle('on', b.dataset.bucket === btn.dataset.bucket);
          });
          check();
        });
      });
      function check() {
        if (p.items.every(function (it) { return answer[it.id]; })) ready();
      }
    }

    if (t === 'choice') {
      stage.innerHTML = '<div class="options">' + p.options.map(function (o) {
        return '<button class="option" data-opt="' + o.id + '"><span class="opt-mark"></span><span class="opt-text">' + esc(o.label) + '</span></button>';
      }).join('') + '</div>';
      Array.prototype.forEach.call(stage.querySelectorAll('.option'), function (btn) {
        btn.addEventListener('click', function () {
          if (cur.locked) return;
          answer.opt = btn.dataset.opt;
          Array.prototype.forEach.call(stage.querySelectorAll('.option'), function (b) { b.classList.toggle('on', b === btn); });
          ready();
        });
      });
    }

    if (t === 'multi') {
      stage.innerHTML = '<div class="options multi">' + p.items.map(function (it) {
        return '<button class="option" data-opt="' + it.id + '"><span class="opt-mark box"></span><span class="opt-text">' + esc(it.label) + '</span></button>';
      }).join('') + '</div>';
      Array.prototype.forEach.call(stage.querySelectorAll('.option'), function (btn) {
        btn.addEventListener('click', function () {
          if (cur.locked) return;
          var id = btn.dataset.opt;
          answer[id] = !answer[id];
          btn.classList.toggle('on', answer[id]);
          var any = Object.keys(answer).some(function (k) { return answer[k]; });
          document.getElementById('action-note').textContent = any ? '선택을 마쳤으면 판정 받기.' : '답을 고르면 활성화됩니다.';
          var b = document.getElementById('submit');
          if (any) b.disabled = false;
        });
      });
    }

    if (t === 'order') {
      var pool = p.items.slice();
      for (var i = pool.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
      }
      stage.innerHTML = '<p class="mini-label">고를 수 있는 단계</p><div class="pool" id="pool"></div>' +
        '<p class="mini-label">내 순서 <button class="link tiny" id="clear-order">초기화</button></p><ol class="seq" id="seq"></ol>';
      function paint() {
        var poolEl = stage.querySelector('#pool'), seqEl = stage.querySelector('#seq');
        poolEl.innerHTML = pool.map(function (it) {
          return '<button class="chip-btn" data-item="' + it.id + '">' + esc(it.label) + '</button>';
        }).join('');
        seqEl.innerHTML = answer.order.map(function (id, idx) {
          var it = p.items.filter(function (x) { return x.id === id; })[0];
          return '<li data-item="' + id + '"><span class="num">' + (idx + 1) + '</span>' + esc(it.label) + '</li>';
        }).join('');
        Array.prototype.forEach.call(poolEl.querySelectorAll('[data-item]'), function (b) {
          b.addEventListener('click', function () {
            if (cur.locked) return;
            answer.order.push(b.dataset.item);
            paint();
            check();
          });
        });
        Array.prototype.forEach.call(seqEl.querySelectorAll('li'), function (li) {
          li.addEventListener('click', function () {
            if (cur.locked) return;
            answer.order = answer.order.filter(function (x) { return x !== li.dataset.item; });
            paint();
            check();
          });
        });
      }
      answer.order = [];
      function check() {
        var b = document.getElementById('submit');
        b.disabled = answer.order.length !== p.items.length;
        document.getElementById('action-note').textContent = answer.order.length === p.items.length ? '순서를 다 정했습니다.' : '단계를 모두 골라 순서를 만드세요.';
      }
      stage.querySelector('#clear-order').addEventListener('click', function () {
        if (cur.locked) return;
        answer.order = [];
        paint(); check();
      });
      paint(); check();
    }

    if (t === 'pickrow') {
      stage.innerHTML = '<div class="funnel"><table><thead><tr>' +
        p.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
        '</tr></thead><tbody>' + p.rows.map(function (r) {
          return '<tr class="pick" data-row="' + r.id + '" tabindex="0" role="button">' +
            r.cells.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="pick-note" id="pick-note">표에서 해당하는 행을 눌러 고르세요.</p>';
      Array.prototype.forEach.call(stage.querySelectorAll('.pick'), function (tr) {
        function choose() {
          if (cur.locked) return;
          answer.row = tr.dataset.row;
          Array.prototype.forEach.call(stage.querySelectorAll('.pick'), function (r) { r.classList.toggle('on', r === tr); });
          document.getElementById('pick-note').textContent = '선택: ' + tr.children[0].textContent + ' — 판정 받기를 누르세요.';
          ready();
        }
        tr.addEventListener('click', choose);
        tr.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
      });
    }

    if (t === 'calc') {
      stage.innerHTML = '<div class="calc"><label for="calc-input">' + esc(mission.task) + '</label>' +
        '<div class="calc-row"><input id="calc-input" type="number" step="any" inputmode="decimal" placeholder="' + esc(p.placeholder || '') + '">' +
        '<span class="unit">' + esc(p.unit) + '</span></div></div>';
      var inp = stage.querySelector('#calc-input');
      inp.addEventListener('input', function () {
        var ok = inp.value !== '' && !isNaN(Number(inp.value));
        answer.value = ok ? Number(inp.value) : null;
        var b = document.getElementById('submit');
        b.disabled = !ok;
        document.getElementById('action-note').textContent = ok ? '계산 결과를 확인하고 판정하세요.' : '답을 고르면 활성화됩니다.';
      });
      inp.focus();
    }

    if (t === 'match') {
      stage.innerHTML = '<div class="matches">' + p.left.map(function (l) {
        return '<div class="match-row"><div class="match-left"><b>' + esc(l.label) + '</b><small>' + esc(l.detail || '') + '</small></div>' +
          '<select data-left="' + l.id + '" aria-label="' + esc(l.label) + ' 조치 선택"><option value="">조치 선택</option>' +
          p.right.map(function (r) { return '<option value="' + r.id + '">' + esc(r.label) + '</option>'; }).join('') +
          '</select></div>';
      }).join('') + '</div>';
      Array.prototype.forEach.call(stage.querySelectorAll('select'), function (sel) {
        sel.addEventListener('change', function () {
          answer[sel.dataset.left] = sel.value;
          var all = p.left.every(function (l) { return answer[l.id]; });
          var b = document.getElementById('submit');
          b.disabled = !all;
          document.getElementById('action-note').textContent = all ? '모두 연결했습니다.' : '네 가지를 모두 연결하세요.';
        });
      });
    }

    if (t === 'dialog') {
      var steps = p.steps, si = 0, log = [];
      answer.dialog = {};
      stage.innerHTML = '<div class="dialog"><div class="dlg-log" id="dlg-log"></div>' +
        '<div class="dlg-now"><span class="dlg-spk" id="dlg-spk"></span><p class="dlg-line" id="dlg-line"></p></div>' +
        '<div class="dlg-choices" id="dlg-choices"></div></div>';

      function paintLog() {
        stage.querySelector('#dlg-log').innerHTML = log.map(function (m) {
          return '<div class="dlg-bubble ' + (m.me ? 'me' : 'them') + '"><small>' + esc(m.spk) + '</small>' + esc(m.line) + '</div>';
        }).join('');
      }
      function showStep() {
        if (si >= steps.length) {
          stage.querySelector('#dlg-spk').textContent = '응대 완료';
          stage.querySelector('#dlg-line').textContent = '세 번의 응대를 마쳤습니다. 판정 받기를 눌러 코칭을 확인하세요.';
          stage.querySelector('#dlg-choices').innerHTML = '';
          ready();
          return;
        }
        var st = steps[si];
        stage.querySelector('#dlg-spk').textContent = st.spk || '상대방';
        stage.querySelector('#dlg-line').textContent = st.line;
        var chWrap = stage.querySelector('#dlg-choices');
        chWrap.innerHTML = st.choices.map(function (c) {
          return '<button class="dlg-choice" data-ch="' + c.id + '">' + esc(c.label) + '</button>';
        }).join('');
        Array.prototype.forEach.call(chWrap.querySelectorAll('.dlg-choice'), function (b) {
          b.addEventListener('click', function () {
            if (cur.locked) return;
            var c = st.choices.filter(function (x) { return x.id === b.dataset.ch; })[0];
            answer.dialog[st.id] = c.id;
            b.classList.add('on');
            log.push({ spk: st.spk || '상대방', line: st.line });
            log.push({ spk: '나', line: c.label, me: true });
            if (c.after) log.push({ spk: st.spk || '상대방', line: c.after });
            si++;
            paintLog();
            showStep();
            document.getElementById('action-note').textContent = (si < steps.length)
              ? '응대 ' + si + '/' + steps.length + ' — 다음 대화를 고르세요.'
              : '응대를 마쳤습니다. 판정을 눌러 코칭을 확인하세요.';
          });
        });
      }
      paintLog();
      showStep();
    }

    if (t === 'hotspot') {
      var spanIdx = 0, issues = [];
      var html = '';
      p.blocks.forEach(function (blk) {
        if (blk.h) { html += '<h4 class="doc-h">' + esc(blk.h) + '</h4>'; return; }
        html += '<p class="doc-p">' + blk.p.map(function (sp) {
          var i = spanIdx++;
          if (sp.issue) issues.push(i);
          return '<span class="hz" data-span="' + i + '" role="button" tabindex="0">' + esc(sp.t) + '</span>';
        }).join('') + '</p>';
      });
      cur.issueSet = issues;
      stage.innerHTML = '<div class="doc">' + html + '</div>' +
        '<div class="hz-count"><span id="hz-n">0</span>곳 표시됨 · <button class="link tiny" id="hz-clear">표시 지우기</button></div>';
      answer.spans = {};
      Array.prototype.forEach.call(stage.querySelectorAll('.hz'), function (sp) {
        function toggle() {
          if (cur.locked) return;
          var i = sp.dataset.span;
          answer.spans[i] = !answer.spans[i];
          sp.classList.toggle('on', answer.spans[i]);
          var n = Object.keys(answer.spans).filter(function (k) { return answer.spans[k]; }).length;
          stage.querySelector('#hz-n').textContent = n;
          var b = document.getElementById('submit');
          b.disabled = n === 0;
          document.getElementById('action-note').textContent = n ? '표시한 곳을 다시 확인한 뒤 판정하세요.' : '답을 고르면 활성화됩니다.';
        }
        sp.addEventListener('click', toggle);
        sp.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      });
      stage.querySelector('#hz-clear').addEventListener('click', function () {
        if (cur.locked) return;
        answer.spans = {};
        Array.prototype.forEach.call(stage.querySelectorAll('.hz'), function (s) { s.classList.remove('on'); });
        stage.querySelector('#hz-n').textContent = 0;
        document.getElementById('submit').disabled = true;
      });
    }

    if (t === 'timed') {
      var idx = 0, deadline = 0, tick = null;
      answer.judged = [];
      stage.innerHTML = '<div class="timed"><div class="timed-top"><span class="timed-rule">' + esc(p.rule || '') + '</span>' +
        '<span class="timed-count"><b id="t-idx">1</b>/' + p.items.length + '</span></div>' +
        '<div class="timer"><i id="t-bar"></i></div>' +
        '<div class="timed-card" id="t-card"></div>' +
        '<div class="timed-btns"><button class="judge ok" data-judge="ok">정상</button><button class="judge no" data-judge="defect">불량</button></div>' +
        '<p class="timed-note" id="t-note">제품이 지나갑니다. 8초 안에 판정하세요.</p></div>';

      function show() {
        var card = stage.querySelector('#t-card');
        if (idx >= p.items.length) { finish(); return; }
        var it = p.items[idx];
        card.className = 'timed-card in';
        card.innerHTML = '<span class="part">제품 #' + (idx + 1) + '</span><strong>' + esc(it.text) + '</strong>';
        stage.querySelector('#t-idx').textContent = idx + 1;
        deadline = Date.now() + p.seconds * 1000;
        var bar = stage.querySelector('#t-bar');
        bar.style.width = '100%';
        if (tick) clearInterval(tick);
        tick = setInterval(function () {
          var left = deadline - Date.now();
          bar.style.width = Math.max(0, left / (p.seconds * 1000) * 100) + '%';
          if (left <= 0) { judge('timeout'); }
        }, 100);
        timers.push(tick);
      }
      function judge(v) {
        if (cur.locked) return;
        if (tick) clearInterval(tick);
        answer.judged[idx] = v;
        idx++;
        show();
      }
      Array.prototype.forEach.call(stage.querySelectorAll('[data-judge]'), function (b) {
        b.addEventListener('click', function () { judge(b.dataset.judge); });
      });
      function finish() {
        stage.querySelector('#t-card').innerHTML = '<span class="part">판정 완료</span><strong>' + p.items.length + '개 제품을 모두 판정했습니다.</strong>';
        stage.querySelector('.timed-btns').style.display = 'none';
        stage.querySelector('#t-note').textContent = '판정을 눌러 결과와 코칭을 확인하세요.';
        stage.querySelector('#t-bar').style.width = '0%';
        ready();
      }
      show();
      cur.cleanup = function () { if (tick) clearInterval(tick); };
    }
  }

  /* ═════════════ 실전 워크숍(6일차) — 핸즈온 엔진 ═════════════
     A) decompose_write : 예시 분해 → 직접 작성 → 실시간 요소 점검 → 결과 카드 미리보기
     B) builder_lab     : 실무 산출물 항목·수치 조립 → 자동 진단 → 산출물 미리보기
     두 엔진 모두 cur.locked를 지키고, 판정 전에는 정답을 알려 주지 않습니다. */

  function wsText(obj, id) {
    var v = obj && obj[id];
    return typeof v === 'string' ? v : '';
  }
  function wsAll(fields, mission) {
    return (mission.payload.fields || []).map(function (f) { return wsText(fields, f.id); }).join('\n');
  }
  function wsSentences(t) {
    return String(t).replace(/\s+/g, ' ').split(/[.!?。！？\n]+/).map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length > 1; });
  }
  function wsCheckPass(c, fields, mission) {
    var t = (c.field ? wsText(fields, c.field) : wsAll(fields, mission)).replace(/\r/g, '');
    var low = t.toLowerCase(), n = t.trim().length, i, ss;
    switch (c.kind) {
      case 'hasAny':
        return (c.value || []).some(function (v) { return low.indexOf(String(v).toLowerCase()) > -1; });
      case 'noneOf':
        return !(c.value || []).some(function (v) { return low.indexOf(String(v).toLowerCase()) > -1; });
      case 'hasNumber':
        return /[0-9]/.test(t);
      case 'regex':
        try { return new RegExp(c.value).test(t); } catch (e) { return false; }
      case 'minLen':
        return n >= c.n;
      case 'maxLen':
        return n > 0 && n <= c.n;
      case 'sentenceMax':
        ss = wsSentences(t);
        return ss.length > 0 && (ss.reduce(function (a, s) { return a + s.length; }, 0) / ss.length) <= c.n;
      case 'firstSentenceMax':
        ss = wsSentences(t);
        return ss.length > 0 && ss[0].length <= c.n;
      case 'qmark':
        return /[?？]/.test(t);
      case 'maxCount':
        return t.split(c.value).length - 1 <= c.n;
      case 'notStartWith':
        for (i = 0; i < (c.value || []).length; i++) {
          if (low.trim().indexOf(String(c.value[i]).toLowerCase()) === 0) return false;
        }
        return n > 0;
    }
    return false;
  }
  function wsCheckHint(c) {
    switch (c.kind) {
      case 'maxLen': return c.n + '자 이내로 줄여 보세요. 짧을수록 읽힙니다.';
      case 'minLen': return c.n + '자 이상 채워야 합니다. 지금은 짧습니다.';
      case 'hasAny': return '‘' + (c.value || []).slice(0, 3).join(' · ') + '’ 중 하나가 들어가야 합니다.';
      case 'noneOf': return '빼야 할 표현: ' + (c.value || []).slice(0, 4).join(', ');
      case 'hasNumber': return '숫자를 하나 넣어 보세요. 숫자는 기억에 남고 신뢰를 만듭니다.';
      case 'regex': return '날짜(예: ' + fillDates('{MD}') + ')나 요일을 넣어 보세요.';
      case 'sentenceMax': return '문장을 짧게 끊어 보세요. 한 문장에 한 가지 일만.';
      case 'firstSentenceMax': return '첫 문장을 ' + c.n + '자 이내로 줄이세요. 결론부터.';
      case 'qmark': return '물음표로 묻는 문장이 필요합니다.';
      case 'maxCount': return '‘' + c.value + '’는 ' + c.n + '개 이하로 줄이세요.';
      case 'notStartWith': return '인사 대신 결론으로 시작하세요.';
    }
    return '다시 확인해 보세요.';
  }
  function wsRulePass(r, b) {
    if (r.kind === 'exactlyOne') {
      return r.fields.filter(function (f) { return b[f] === r.value; }).length === 1;
    }
    if (r.kind === 'noneOf') {
      var t = String(b[r.field] || '').toLowerCase();
      return t.trim().length > 0 && !(r.value || []).some(function (v) { return t.indexOf(String(v).toLowerCase()) > -1; });
    }
    return false;
  }

  /* 결과 카드 미리보기 — 내가 쓴 글이 실제 화면에서 어떻게 보이는지 */
  function wsPreview(pv, fields) {
    function v(id) {
      var s = wsText(fields, id).trim();
      return s ? esc(s).replace(/\n/g, '<br>') : '<i class="pv-empty">아직 쓰지 않았습니다</i>';
    }
    if (pv.kind === 'email') {
      return '<div class="pv pv-mail"><div class="pv-top"><span class="pv-ic">✉</span><b>메일 미리보기</b><span class="pv-live">수신자 화면</span></div>' +
        '<div class="pv-rows"><div><span>받는 사람</span><b>' + esc(pv.to || '') + '</b></div>' +
        '<div><span>보낸 사람</span><b>' + esc(pv.from || '') + '</b></div>' +
        '<div class="pv-subj"><span>제목</span><b>' + v(pv.subject) + '</b></div></div>' +
        '<div class="pv-body">' + v(pv.body) + '</div></div>';
    }
    if (pv.kind === 'sns') {
      return '<div class="pv pv-sns"><div class="pv-acct"><span class="pv-av">P</span><div><b>' + esc(pv.name) + '</b><small>' + esc(pv.handle) + '</small></div><span class="pv-live">광고</span></div>' +
        '<div class="pv-img"><span>이미지 자리</span></div>' +
        '<div class="pv-cap"><b>' + v(pv.hook) + '</b><div>' + v(pv.body) + '</div></div>' +
        '<div class="pv-cta">' + esc(pv.cta || '자세히 보기') + '</div></div>';
    }
    if (pv.kind === 'dm') {
      return '<div class="pv pv-dm"><div class="pv-top"><span class="pv-ic">✉</span><b>첫 메일 미리보기</b><span class="pv-live">' + esc(pv.to || '') + '</span></div>' +
        '<div class="pv-dm-head"><span class="pv-av sm">B</span><div><b>' + esc(pv.to || '') + '</b><small>본문 첫 3줄</small></div></div>' +
        (pv.lines || []).map(function (id) { return '<div class="pv-bubble">' + v(id) + '</div>'; }).join('') + '</div>';
    }
    if (pv.kind === 'review') {
      var st = Math.max(0, Math.min(5, pv.stars || 1));
      return '<div class="pv pv-rv"><div class="pv-rv-head"><span class="pv-av sm">손</span><div><b>' + esc(pv.reviewer) + '</b><small>' + new Array(st + 1).join('★') + new Array(6 - st).join('☆') + '</small></div></div>' +
        '<p class="pv-rv-text">' + esc(pv.review) + '</p>' +
        '<div class="pv-reply"><span>' + esc(pv.owner || '매장 답변') + '</span><div>' + v(pv.reply) + '</div></div></div>';
    }
    if (pv.kind === 'press') {
      return '<div class="pv pv-press"><div class="pv-press-top"><b>' + esc(pv.org) + '</b><span>' + esc(pv.date) + '</span></div>' +
        '<p class="pv-press-kicker">보도자료 · 즉시 배포</p>' +
        '<h4>' + v(pv.title) + '</h4>' +
        '<p class="pv-lead">' + v(pv.lead) + '</p>' +
        '<div class="pv-body">' + v(pv.body) + '</div></div>';
    }
    if (pv.kind === 'lesson') {
      return '<div class="pv pv-lesson"><div class="pv-lesson-top"><span>' + esc(pv.grade) + '</span><span class="pv-live">수업 자료</span></div>' +
        '<h4>' + esc(pv.title) + '</h4>' +
        '<div class="pv-body">' + v(pv.body) + '</div>' +
        '<div class="pv-q"><b>확인 질문</b><div>' + v(pv.question) + '</div></div></div>';
    }
    return '';
  }

  /* A) 분해 → 직접 작성 */
  function mountWsWrite(mission, stage, answer, ready) {
    var p = mission.payload;
    answer.match = {};
    answer.fields = {};
    var step = p.step || ['예시 분해', '직접 작성'];
    var seq = p.seq || p.segments.map(function (_, i) { return i; });

    var legend = p.tags.map(function (t) {
      return '<span class="ws-lg"><b>' + esc(t.label) + '</b>' + esc(t.desc || '') + '</span>';
    }).join('');

    var sampleBody = p.segments.map(function (s) { return '<p>' + esc(s.text) + '</p>'; }).join('');

    var segHtml = seq.map(function (k) {
      var s = p.segments[k];
      return '<div class="ws-seg" data-seg="' + s.id + '">' +
        '<p class="seg-t">' + esc(s.text) + '</p>' +
        '<div class="seg-tags">' + p.tags.map(function (t) {
          return '<button type="button" class="tagbtn" data-seg="' + s.id + '" data-tag="' + t.id + '">' + esc(t.label) + '</button>';
        }).join('') + '</div></div>';
    }).join('');

    var fieldsHtml = p.fields.map(function (f) {
      return '<label class="ws-field"><span class="wf-label">' + esc(f.label) + '</span>' +
        '<textarea class="ws-input" data-f="' + f.id + '" rows="' + (f.rows || 3) + '" maxlength="' + (f.max || 800) + '" placeholder="' + esc(f.placeholder || '') + '"></textarea>' +
        '<small class="wf-count" data-c="' + f.id + '">0 / ' + (f.max || 800) + '</small></label>';
    }).join('');

    var checksHtml = p.checks.map(function (c) {
      return '<span class="ws-ck" data-ck="' + c.id + '">○ ' + esc(c.label) + '</span>';
    }).join('');

    stage.innerHTML =
      '<div class="ws">' +
        '<div class="ws-bar"><span class="ws-step-no">STEP 1</span><b>' + esc(step[0]) + '</b><span class="ws-prog" id="ws-prog">0/' + p.segments.length + '</span></div>' +
        '<div class="ws-legend">' + legend + '</div>' +
        '<div class="ws-sample ws-sample-' + p.preview.kind + '">' +
          '<div class="ws-sample-top"><span>' + esc(p.sample.channel) + '</span><span class="ws-badge">예시</span></div>' +
          (p.sample.title ? '<div class="ws-sample-title">' + esc(p.sample.title) + '</div>' : '') +
          '<div class="ws-sample-body">' + sampleBody + '</div>' +
        '</div>' +
        '<p class="ws-help">아래 문장마다 <b>어떤 역할</b>인지 골라 보세요. 순서는 예시와 다릅니다.</p>' +
        '<div class="ws-segs">' + segHtml + '</div>' +
        '<div class="ws-bar"><span class="ws-step-no">STEP 2</span><b>' + esc(step[1]) + '</b></div>' +
        '<div class="ws-brief"><b>' + esc(p.brief.title) + '</b><ul>' + p.brief.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="ws-fields">' + fieldsHtml + '</div>' +
        '<div class="ws-check-head">자동 점검 <span id="ws-ok">0/' + p.checks.length + '</span><small>글자수·필수 요소를 실시간으로 봅니다. 판정 후 항목별 해설이 나옵니다.</small></div>' +
        '<div class="ws-checks" id="ws-checks">' + checksHtml + '</div>' +
        '<div class="ws-pv-head">결과 카드 미리보기 <span>내가 쓴 글이 실제 화면에서 어떻게 보이는지</span></div>' +
        '<div class="ws-preview" id="ws-preview"></div>' +
      '</div>';

    function paintChecks() {
      var ok = 0;
      p.checks.forEach(function (c) {
        var pass = wsCheckPass(c, answer.fields, mission);
        if (pass) ok++;
        var node = stage.querySelector('[data-ck="' + c.id + '"]');
        if (node) {
          node.className = 'ws-ck' + (pass ? ' on' : '');
          node.innerHTML = (pass ? '✓ ' : '○ ') + esc(c.label);
        }
      });
      var t = stage.querySelector('#ws-ok');
      if (t) t.textContent = ok + '/' + p.checks.length;
    }
    function paintPreview() {
      var box = stage.querySelector('#ws-preview');
      if (box) box.innerHTML = wsPreview(p.preview, answer.fields);
    }
    function sync() {
      var matched = p.segments.every(function (s) { return !!answer.match[s.id]; });
      var filled = p.fields.every(function (f) { return wsText(answer.fields, f.id).trim().length >= (f.min || 1); });
      var b = document.getElementById('submit');
      if (b) b.disabled = !(matched && filled);
      var note = document.getElementById('action-note');
      if (note) {
        note.textContent = !matched ? '문장 ' + p.segments.length + '개의 역할을 모두 고르세요.'
          : (!filled ? '모든 칸을 채우면 판정할 수 있습니다.' : '판정을 누르면 요소 점검 결과와 1분 코칭이 나옵니다.');
      }
    }

    Array.prototype.forEach.call(stage.querySelectorAll('.tagbtn'), function (btn) {
      btn.addEventListener('click', function () {
        if (cur.locked) return;
        var sid = btn.dataset.seg;
        answer.match[sid] = btn.dataset.tag;
        Array.prototype.forEach.call(stage.querySelectorAll('.tagbtn[data-seg="' + sid + '"]'), function (b2) {
          b2.classList.toggle('on', b2 === btn);
        });
        var row = stage.querySelector('.ws-seg[data-seg="' + sid + '"]');
        if (row) row.classList.add('done');
        var n = 0;
        p.segments.forEach(function (s) { if (answer.match[s.id]) n++; });
        var prog = stage.querySelector('#ws-prog');
        if (prog) prog.textContent = n + '/' + p.segments.length;
        sync();
      });
    });

    Array.prototype.forEach.call(stage.querySelectorAll('.ws-input'), function (inp) {
      inp.addEventListener('input', function () {
        if (cur.locked) return;
        var id = inp.dataset.f;
        answer.fields[id] = inp.value;
        var f = p.fields.filter(function (x) { return x.id === id; })[0];
        var c = stage.querySelector('[data-c="' + id + '"]');
        if (c && f) c.textContent = inp.value.length + ' / ' + (f.max || 800);
        paintChecks();
        paintPreview();
        sync();
      });
    });

    paintChecks();
    paintPreview();
    sync();
  }

  /* B) 실무 산출물 조립 */
  function mountWsBuild(mission, stage, answer, ready) {
    var p = mission.payload;
    answer.b = {};
    var step = p.step || ['자료 읽기', '산출물 조립'];

    var buildHtml = p.build.map(function (it) {
      var head = '<span class="wf-label">' + esc(it.label) + '</span>';
      if (it.kind === 'text') {
        return '<label class="ws-field">' + head +
          '<textarea class="ws-input" data-b="' + it.id + '" rows="' + (it.rows || 3) + '" maxlength="' + (it.max || 900) + '" placeholder="' + esc(it.placeholder || '') + '"></textarea>' +
          '<small class="wf-count" data-bc="' + it.id + '">0자</small></label>';
      }
      if (it.kind === 'number') {
        return '<div class="ws-field">' + head + '<div class="wb-num">' +
          '<input class="ws-input" type="number" inputmode="decimal" data-b="' + it.id + '" placeholder="0">' +
          '<span class="wb-unit">' + esc(it.unit || '') + '</span></div></div>';
      }
      if (it.kind === 'select') {
        return '<label class="ws-field">' + head +
          '<select class="ws-input" data-b="' + it.id + '"><option value="">선택하세요</option>' +
          it.options.map(function (o) { return '<option value="' + o.v + '">' + esc(o.label) + '</option>'; }).join('') +
          '</select></label>';
      }
      if (it.kind === 'multi') {
        return '<div class="ws-field">' + head + '<div class="ws-multi" data-bm="' + it.id + '">' +
          it.options.map(function (o) {
            return '<button type="button" class="ws-multi-btn" data-b="' + it.id + '" data-o="' + o.id + '">' + esc(o.label) + '</button>';
          }).join('') + '</div></div>';
      }
      return '';
    }).join('');

    var ruleHtml = (p.rules && p.rules.length)
      ? '<div class="ws-rule-head">자동 진단</div><div class="ws-rules" id="ws-rules"></div>'
      : '';

    stage.innerHTML =
      '<div class="ws">' +
        '<div class="ws-bar"><span class="ws-step-no">STEP 1</span><b>' + esc(step[0]) + '</b></div>' +
        '<div class="ws-brief"><b>' + esc(p.brief.title) + '</b><ul>' + p.brief.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></div>' +
        '<div class="ws-bar"><span class="ws-step-no">STEP 2</span><b>' + esc(step[1]) + '</b><span class="ws-prog" id="ws-prog">0/' + p.build.length + '</span></div>' +
        '<div class="ws-build">' + buildHtml + '</div>' +
        ruleHtml +
        '<div class="ws-pv-head">' + esc(p.deliverable.title) + ' 미리보기 <span>빈 항목은 판정 전에 모두 채워야 합니다</span></div>' +
        '<div class="ws-preview" id="ws-preview"></div>' +
      '</div>';

    function val(id) { return answer.b[id]; }
    function filledCount() {
      var n = 0;
      p.build.forEach(function (it) {
        var v2 = val(it.id);
        if (it.kind === 'multi') {
          var any = false;
          Object.keys(v2 || {}).forEach(function (k) { if (v2[k]) any = true; });
          if (any) n++;
        } else if (it.kind === 'number') {
          if (v2 !== undefined && v2 !== '') n++;
        } else if (v2 && String(v2).trim()) n++;
      });
      return n;
    }
    function paintRules() {
      var box = stage.querySelector('#ws-rules');
      if (!box) return;
      box.innerHTML = (p.rules || []).map(function (r) {
        var pass = wsRulePass(r, answer.b);
        return '<div class="ws-rule ' + (pass ? 'on' : '') + '"><span>' + (pass ? '✓' : '!') + '</span><div><b>' + esc(r.label) + '</b>' +
          (pass ? '' : '<small>' + esc(r.note || '') + '</small>') + '</div></div>';
      }).join('');
    }
    function paintPreview() {
      var box = stage.querySelector('#ws-preview');
      if (!box) return;
      var rows = p.build.map(function (it) {
        var html = '';
        if (it.kind === 'multi') {
          var picked = answer.b[it.id] || {};
          html = it.options.filter(function (o) { return picked[o.id]; }).map(function (o) { return esc(o.label); }).join(' · ');
        } else if (it.kind === 'select') {
          var sel = answer.b[it.id];
          var opt = it.options.filter(function (o) { return o.v === sel; })[0];
          html = opt ? esc(opt.label) : '';
        } else if (it.kind === 'number') {
          var nv = answer.b[it.id];
          html = (nv === undefined || nv === '') ? '' : esc(String(nv)) + ' ' + esc(it.unit || '');
        } else {
          html = esc(wsText(answer.b, it.id)).replace(/\n/g, '<br>');
        }
        return '<div class="pv-row"><span>' + esc(it.label) + '</span><div>' + (html || '<i class="pv-empty">미입력</i>') + '</div></div>';
      }).join('');
      box.innerHTML = '<div class="pv pv-doc"><div class="pv-doc-top"><span class="pv-ic">📄</span><b>' + esc(p.deliverable.title) + '</b><span class="pv-live">초안</span></div>' +
        '<div class="pv-doc-body">' + rows + '</div>' +
        '<div class="pv-doc-foot">' + esc(p.deliverable.footer || '') + '</div></div>';
    }
    function sync() {
      var n = filledCount();
      var prog = stage.querySelector('#ws-prog');
      if (prog) prog.textContent = n + '/' + p.build.length;
      paintRules();
      paintPreview();
      var b = document.getElementById('submit');
      if (b) b.disabled = n < p.build.length;
      var note = document.getElementById('action-note');
      if (note) note.textContent = n < p.build.length
        ? '빈 항목 ' + (p.build.length - n) + '개 — 모두 채우면 판정할 수 있습니다.'
        : '판정을 누르면 항목별 진단과 1분 코칭이 나옵니다.';
    }

    Array.prototype.forEach.call(stage.querySelectorAll('.ws-input'), function (inp) {
      inp.addEventListener('input', function () {
        if (cur.locked) return;
        answer.b[inp.dataset.b] = inp.value;
        var c = stage.querySelector('[data-bc="' + inp.dataset.b + '"]');
        if (c) c.textContent = inp.value.length + '자';
        sync();
      });
      inp.addEventListener('change', function () {
        if (cur.locked) return;
        answer.b[inp.dataset.b] = inp.value;
        sync();
      });
    });

    Array.prototype.forEach.call(stage.querySelectorAll('.ws-multi-btn'), function (btn) {
      btn.addEventListener('click', function () {
        if (cur.locked) return;
        var id = btn.dataset.b, o = btn.dataset.o;
        var box = answer.b[id] || (answer.b[id] = {});
        box[o] = !box[o];
        btn.classList.toggle('on', box[o]);
        sync();
      });
    });

    sync();
  }

  /* ───────── evaluate ───────── */
  function evaluate(mission, answer) {
    var t = mission.type, p = mission.payload, details = [], score = 0;

    if (t === 'decompose_write' || t === 'builder_lab') return evalWorkshop(mission, answer);

    if (t === 'triage') {
      var okn = 0;
      p.items.forEach(function (it) {
        var sel = answer[it.id], ok = sel === it.answer;
        if (ok) okn++;
        var correctLabel = p.buckets.filter(function (b) { return b.id === it.answer; })[0].label;
        var selLabel = p.buckets.filter(function (b) { return b.id === sel; })[0];
        details.push({ ok: ok, label: it.subject, note: (ok ? '“' + correctLabel + '” 분류가 맞습니다. ' : '정답은 “' + correctLabel + '”, 내 선택은 “' + (selLabel ? selLabel.label : '없음') + '”. ') + it.why });
      });
      score = okn / p.items.length;
    }

    if (t === 'choice') {
      var opt = p.options.filter(function (o) { return o.id === answer.opt; })[0];
      var right = p.options.filter(function (o) { return o.correct; })[0];
      var ok = !!(opt && opt.correct);
      details.push({ ok: ok, label: '선택: ' + (opt ? opt.label : '없음'), note: (ok ? '' : '정답: ' + right.label + ' — ') + (opt ? opt.why : '') });
      if (!ok) details.push({ ok: true, label: '정답 해설', note: right.why });
      score = ok ? 1 : 0;
    }

    if (t === 'multi') {
      var oks = 0;
      p.items.forEach(function (it) {
        var sel = !!answer[it.id], good = sel === it.correct;
        if (good) oks++;
        var mark = it.correct ? (sel ? '✓ 골랐습니다. ' : '✗ 놓쳤습니다. ') : (sel ? '✗ 해당 없음. ' : '✓ 제외했습니다. ');
        details.push({ ok: good, label: it.label, note: mark + it.why });
      });
      score = oks / p.items.length;
    }

    if (t === 'order') {
      var oks2 = 0;
      p.items.forEach(function (it) {
        var pos = answer.order.indexOf(it.id);
        var want = p.answer.indexOf(it.id);
        var good = pos === want;
        if (good) oks2++;
        details.push({ ok: good, label: (pos + 1) + '번째: ' + it.label, note: good ? '순서가 맞습니다.' : '정답 순서는 ' + (want + 1) + '번째입니다.' });
      });
      score = oks2 / p.items.length;
    }

    if (t === 'pickrow') {
      var row = p.rows.filter(function (r) { return r.id === answer.row; })[0];
      var rightRow = p.rows.filter(function (r) { return r.ok; })[0];
      var okRow = !!(row && row.ok);
      details.push({ ok: okRow, label: '선택: ' + (row ? row.cells.join(' · ') : '없음'), note: okRow ? row.why : '가장 먼저 볼 후보: ' + rightRow.cells[0] + ' — ' + rightRow.why + (row && row.why ? ' / 고른 후보: ' + row.why : '') });
      score = okRow ? 1 : 0;
    }

    if (t === 'calc') {
      var v = answer.value;
      var good2 = v != null && Math.abs(v - p.answer) <= p.tol;
      details.push({ ok: good2, label: '내 답: ' + (v == null ? '없음' : v) + p.unit, note: (good2 ? '정확합니다. ' : '정답: ' + p.answer + p.unit + '. ') + p.solution });
      score = good2 ? 1 : 0;
    }

    if (t === 'match') {
      var oks3 = 0;
      p.left.forEach(function (l) {
        var sel = answer[l.id];
        var good3 = sel === p.answer[l.id];
        if (good3) oks3++;
        var rightLabel = p.right.filter(function (r) { return r.id === p.answer[l.id]; })[0].label;
        details.push({ ok: good3, label: l.label, note: good3 ? '연결이 맞습니다.' : '정답: ' + rightLabel });
      });
      score = oks3 / p.left.length;
    }

    if (t === 'dialog') {
      var okd = 0;
      p.steps.forEach(function (st) {
        var cid = answer.dialog ? answer.dialog[st.id] : null;
        var chosen = st.choices.filter(function (c) { return c.id === cid; })[0];
        var rightD = st.choices.filter(function (c) { return c.correct; })[0];
        var goodD = !!(chosen && chosen.correct);
        if (goodD) okd++;
        details.push({ ok: goodD, label: (st.short || '응대') + ' — ' + (chosen ? chosen.label : '선택 없음'),
          note: (goodD ? '' : '정답: ' + rightD.label + ' — ') + (chosen ? (chosen.why || '') : '') });
      });
      score = okd / p.steps.length;
    }

    if (t === 'hotspot') {
      var found = 0, wrongMarks = 0;
      var issues = cur.issueSet || [];
      var issueText = {};
      p.blocks.forEach(function (b) { if (b.p) b.p.forEach(function (sp) { if (sp.issue) issueText[sp.t] = sp.issue; }); });
      issues.forEach(function (i) {
        var on = !!(answer.spans && answer.spans[i]);
        if (on) found++;
        details.push({ ok: on, label: on ? '찾음: ' + snippet(i, p) : '놓침: ' + snippet(i, p), note: issueText[snippet(i, p)] || '' });
      });
      Object.keys(answer.spans || {}).forEach(function (k) {
        if (answer.spans[k] && issues.indexOf(Number(k)) === -1) {
          wrongMarks++;
          details.push({ ok: false, label: '해당 없음: ' + snippet(Number(k), p), note: '이 부분은 수정 대상이 아닙니다. 기준을 다시 확인하세요.' });
        }
      });
      score = Math.max(0, (found - wrongMarks * 0.5) / issues.length);
    }

    if (t === 'timed') {
      var okc = 0;
      p.items.forEach(function (it, i) {
        var j = answer.judged[i];
        var good4 = (j === 'defect') === it.defect;
        if (good4) okc++;
        details.push({ ok: good4, label: it.text, note: (j === 'timeout' ? '시간 초과. ' : (good4 ? '정답. ' : '오답. ')) + (it.defect ? '불량 — ' : '정상 — ') + it.why });
      });
      score = okc / p.items.length;
    }

    score = Math.max(0, Math.min(1, score));
    return { score: score, details: details };
  }

  /* 워크숍 채점 — 분해(구조) + 자동 점검(요소), 또는 항목별 정답·규칙 진단 */
  function evalWorkshop(mission, answer) {
    var p = mission.payload, details = [], i;

    if (mission.type === 'decompose_write') {
      var okm = 0;
      p.segments.forEach(function (s) {
        var pick = answer.match ? answer.match[s.id] : null;
        var right = p.tags.filter(function (t) { return t.id === s.tag; })[0];
        var picked = p.tags.filter(function (t) { return t.id === pick; })[0];
        var good = pick === s.tag;
        if (good) okm++;
        details.push({
          ok: good,
          label: '분해 — ' + (picked ? '“' + picked.label + '”' : '미선택'),
          note: (good ? '역할을 정확히 잡았습니다. ' : '이 문장은 “' + right.label + '” 역할입니다. ') + '“' + s.text.slice(0, 46) + (s.text.length > 46 ? '…' : '') + '”'
        });
      });
      var okc = 0;
      p.checks.forEach(function (c) {
        var pass = wsCheckPass(c, answer.fields || {}, mission);
        if (pass) okc++;
        details.push({ ok: pass, label: '점검 — ' + c.label, note: pass ? '충족했습니다.' : wsCheckHint(c) });
      });
      var dec = okm / p.segments.length, wr = okc / p.checks.length;
      return { score: dec * 0.35 + wr * 0.65, details: details, parts: { dec: Math.round(dec * 100), writes: okc, total: p.checks.length } };
    }

    /* builder_lab */
    var units = 0, sum = 0;
    p.build.forEach(function (it) {
      units++;
      if (it.kind === 'text') {
        var len = wsText(answer.b, it.id).trim().length;
        var sc = Math.min(1, len / (it.min || 1));
        sum += sc;
        details.push({ ok: sc >= 1, label: it.label, note: sc >= 1 ? '충분히 작성했습니다. (' + len + '자)' : (it.min || 1) + '자 이상 써야 합니다. 지금 ' + len + '자입니다.' });
      } else if (it.kind === 'number') {
        var val = answer.b[it.id];
        var goodN = val !== undefined && val !== '' && Math.abs(Number(val) - it.answer) <= (it.tol || 0);
        sum += goodN ? 1 : 0;
        details.push({ ok: goodN, label: it.label + ' — ' + (val === '' || val === undefined ? '미입력' : val + (it.unit || '')), note: (goodN ? '정확합니다. ' : '정답: ' + it.answer + (it.unit || '') + '. ') + (it.why || '') });
      } else if (it.kind === 'select') {
        var sel = answer.b[it.id];
        var opt = it.options.filter(function (o) { return o.v === sel; })[0];
        var rightOpt = it.options.filter(function (o) { return o.correct; })[0];
        var goodS = !!(opt && opt.correct);
        sum += goodS ? 1 : 0;
        details.push({ ok: goodS, label: it.label + ' — ' + (opt ? opt.label : '미선택'), note: (goodS ? '' : '적절한 선택: ' + rightOpt.label + '. ') + ((opt && opt.why) || it.why || '') });
      } else if (it.kind === 'multi') {
        var picked2 = answer.b[it.id] || {};
        var rights = it.options.filter(function (o) { return o.correct; });
        var got = 0, wrong = 0;
        it.options.forEach(function (o) { var on = !!picked2[o.id]; if (o.correct && on) got++; if (!o.correct && on) wrong++; });
        var sc2 = Math.max(0, (got - wrong * 0.5) / rights.length);
        sum += sc2;
        var missed = rights.filter(function (o) { return !picked2[o.id]; });
        var wrongOpts = it.options.filter(function (o) { return !o.correct && picked2[o.id]; });
        var noteParts = [];
        if (wrongOpts.length) noteParts.push('해당 없음: ' + wrongOpts.map(function (o) { return o.label + (o.why ? ' — ' + o.why : ''); }).join(' / '));
        if (missed.length) noteParts.push('빠진 항목: ' + missed.map(function (o) { return o.label + (o.why ? ' — ' + o.why : ''); }).join(' / '));
        if (!noteParts.length) noteParts.push('필요한 항목을 모두 골랐습니다.');
        details.push({ ok: sc2 >= 1, label: it.label + ' (고른 항목 ' + got + '/' + rights.length + ')', note: noteParts.join(' ') });
      }
    });
    (p.rules || []).forEach(function (r) {
      units++;
      var pass = wsRulePass(r, answer.b || {});
      sum += pass ? 1 : 0;
      details.push({ ok: pass, label: '자동 진단 — ' + r.label, note: pass ? '오류가 없습니다.' : (r.note || '') });
    });
    return { score: units ? sum / units : 0, details: details };
  }

  function snippet(i, p) {
    var n = 0;
    for (var b = 0; b < p.blocks.length; b++) {
      var blk = p.blocks[b];
      if (!blk.p) continue;
      for (var s = 0; s < blk.p.length; s++) {
        if (n === i) return blk.p[s].t;
        n++;
      }
    }
    return '';
  }

  /* ───────── submit / feedback ───────── */
  function submit() {
    if (!cur || cur.submitted) return;
    cur.submitted = true;
    if (cur.cleanup) cur.cleanup();
    clearTimers();
    var m = cur.mission, job = cur.job, ri = cur.ri;
    var res = evaluate(m, cur.answer);
    var pct = Math.round(res.score * 100);
    var pass = res.score >= PASS;

    var j = js(job.id);
    j.attempts[ri] = (j.attempts[ri] || 0) + 1;
    if (j.best[ri] == null || res.score > j.best[ri]) j.best[ri] = res.score;
    save();

    track('mission_complete', {
      job_id: job.id, job_name: job.name, day: ri + 1,
      score: pct, passed: pass, attempt: j.attempts[ri]
    });

    Array.prototype.forEach.call(document.querySelectorAll('.bucket-btn,.option,select,.hz,.chip-btn,#calc-input,[data-judge],.dlg-choice,.tagbtn,.ws-input,.ws-multi-btn'), function (n) {
      n.disabled = true;
      n.classList.add('locked');
    });
    var sub = document.getElementById('submit');
    if (sub) sub.style.display = 'none';

    var detailHtml = res.details.map(function (d) {
      return '<li class="' + (d.ok ? 'good' : 'bad') + '"><span class="mark">' + (d.ok ? '✓' : '✗') + '</span><div><b>' + esc(d.label) + '</b><p>' + esc(d.note) + '</p></div></li>';
    }).join('');

    var nextLabel = ri < job.rounds.length - 1 ? '다음 일차 →' : '직무 적응력 리포트 →';
    if (ri + 1 === WS_DAY) nextLabel = '직무 적응력 리포트 →';
    var coach = m.coach;
    var isWs = (m.type === 'decompose_write' || m.type === 'builder_lab');
    var okN = res.details.filter(function (d) { return d.ok; }).length;
    var sumLine = isWs
      ? (res.parts
        ? '분해 ' + res.parts.dec + '점 · 요소 점검 ' + res.parts.writes + '/' + res.parts.total + ' 통과 — 전체 ' + okN + '/' + res.details.length + ' 항목이 맞았습니다. '
        : okN + '/' + res.details.length + ' 항목이 맞았습니다. ')
      : okN + '/' + res.details.length + '개 판단이 맞았습니다. ';
    var feedback = document.getElementById('feedback');
    feedback.innerHTML =
      '<div class="result ' + (pass ? 'pass' : 'fail') + '" aria-live="polite">' +
        '<div class="score-ring"><svg viewBox="0 0 42 42"><circle class="ring-bg" cx="21" cy="21" r="18"></circle>' +
        '<circle class="ring-fg" cx="21" cy="21" r="18" style="stroke-dasharray:' + (pct * 1.131) + ' 113.1"></circle></svg>' +
        '<b>' + pct + '</b><small>점</small></div>' +
        '<div class="result-text"><p class="res-kicker">' + (pass ? '통과' : '조금 더 다듬으면 됩니다') + '</p>' +
        '<h3>' + (pass ? '핵심 판단을 잡았습니다.' : '틀린 지점이 가장 좋은 교재입니다.') + '</h3>' +
        '<p>' + sumLine +
        (pass ? '이 감각을 다음 일차에 그대로 써 보세요.' : '아래 해설을 읽고 “현장 공식”을 기억한 뒤 다시 도전해 보세요.') + '</p></div>' +
      '</div>' +
      '<div class="coach">' +
        '<div class="coach-head"><span>👤</span><div><b>선배의 1분 코칭</b><small>왜 이 판단이 실무에서 중요한가</small></div></div>' +
        '<dl><div><dt>' + (pass ? '잘한 점' : '정답 요약') + '</dt><dd>' + esc(coach.good) + '</dd></div>' +
        '<div><dt>실무에서 왜 중요한가</dt><dd>' + esc(coach.why) + '</dd></div>' +
        '<div><dt>적용된 원리</dt><dd>' + esc(coach.theory) + '</dd></div></dl>' +
      '</div>' +
      '<div class="concept"><span class="c-label">현장 공식 1줄</span><p>' + esc(m.concept) + '</p>' +
        '<small>경험 → 성찰 → 개념화 → 재도전 (콜브 순환)</small></div>' +
      '<details class="detail-box"><summary>판단별 해설 보기 (' + res.details.length + ')</summary><ul class="details">' + detailHtml + '</ul></details>' +
      '<div class="actions end">' +
        (pass ? '' : '<button class="btn primary" id="retry">다시 도전</button>') +
        '<button class="btn ' + (pass ? 'primary' : 'ghost') + '" id="next">' + nextLabel + '</button>' +
      '</div>' +
      (pass ? '' : '<p class="action-note">다시 도전하면 이 일차만 새로 시작합니다. 최고 점수는 유지됩니다.</p>');

    if (!pass) {
      document.getElementById('retry').addEventListener('click', function () { renderPlay(job.id, ri); });
    }
    document.getElementById('next').addEventListener('click', function () {
      if (ri < job.rounds.length - 1) renderPlay(job.id, ri + 1);
      else renderReport(job.id);
    });
    feedback.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ───────── report ───────── */
  function renderReport(jobId) {
    clearTimers();
    cleanHash();
    cur = null;
    var job = jobById(jobId);
    if (job) track('report_view', { job_id: job.id, job_name: job.name });
    var j = js(jobId);
    var N = job.rounds.length;
    var scores = j.best.slice(0, N).map(function (b) { return b == null ? 0 : b; });
    var avg = Math.round(scores.reduce(function (a, b) { return a + b; }, 0) / N * 100);
    var done = doneCount(job);

    var skills = {};
    job.rounds.forEach(function (m, i) {
      (m.skills || []).forEach(function (s) {
        if (!skills[s.n]) skills[s.n] = { k: s.k, vals: [] };
        skills[s.n].vals.push(scores[i]);
      });
    });
    var strong = [], weak = [];
    Object.keys(skills).forEach(function (n) {
      var v = skills[n].vals.reduce(function (a, b) { return a + b; }, 0) / skills[n].vals.length;
      (v >= 0.75 ? strong : weak).push({ n: n, k: skills[n].k, v: Math.round(v * 100) });
    });
    strong.sort(function (a, b) { return b.v - a.v; });
    weak.sort(function (a, b) { return a.v - b.v; });

    var ksaoName = { K: '지식', S: '기술', A: '능력', O: '태도' };
    var skillHtml = function (arr, cls, emptyText) {
      if (!arr.length) return '<p class="empty">' + emptyText + '</p>';
      return '<ul class="skill-list ' + cls + '">' + arr.map(function (s) {
        return '<li><span class="ksao-tag k' + s.k + '">' + s.k + '</span><b>' + esc(s.n) + '</b>' +
          '<span class="mini-bar"><i style="width:' + s.v + '%"></i></span><small>' + s.v + '</small></li>';
      }).join('') + '</ul>' +
      '<p class="ksao-legend">K 지식 · S 기술 · A 능력 · O 태도 (KSAO 직무역량 모델)</p>';
    };

    var roundsHtml = job.rounds.map(function (m, i) {
      var b = j.best[i];
      var pct = b == null ? null : Math.round(b * 100);
      var state = b == null ? '미도전' : (b >= PASS ? '통과' : '보완 필요');
      return '<li class="' + (b >= PASS ? 'ok' : (b == null ? '' : 'no')) + '">' +
        '<span class="rnum' + (i + 1 === WS_DAY ? ' ws' : '') + '">' + (i + 1) + '</span>' +
        '<div><b>' + esc(m.title) + '</b><small>' + (i + 1 === WS_DAY ? '🎯 실전 워크숍 · ' : '') + esc(m.principle) + '</small></div>' +
        '<span class="rstate">' + state + (pct != null ? ' · ' + pct + '점' : '') + '</span>' +
        '<button class="link tiny" data-round="' + i + '">' + (b == null ? '시작' : '재도전') + '</button></li>';
    }).join('');

    var artLinksHtml = (A_BY_JOB[job.id] || []).map(function (a) {
      var k = artKind(a);
      return '<li><a class="art-link" href="#article/' + a.id + '" data-art="' + a.id + '" style="--jc:' + job.color + '">' +
        '<span class="art-kind k-' + a.kind + '">' + k.icon + ' ' + esc(k.label) + '</span>' +
        '<b>' + esc(a.title) + '</b><small>읽기 ' + artRead(a) + '분</small></a></li>';
    }).join('');

    var checkHtml = job.checklist.map(function (c, i) {
      var on = j.checks.indexOf(i) > -1;
      return '<li><label class="chk"><input type="checkbox" data-chk="' + i + '"' + (on ? ' checked' : '') + '><span>' + esc(c) + '</span></label></li>';
    }).join('');

    main.innerHTML =
      '<section class="report wrap">' +
        '<button class="link back" id="back">← 직무 목록</button>' +
        '<header class="report-head">' +
          '<span class="job-chip big" style="--jc:' + job.color + '">' + job.icon + ' ' + esc(job.name) + '</span>' +
          '<h1>직무 적응력 리포트</h1>' +
          '<p>' + esc(job.intro) + '</p>' +
          '<div class="report-score"><div><strong>' + avg + '</strong><span>적응력 점수</span></div>' +
          '<div><strong>' + done + '/' + N + '</strong><span>일차 통과</span></div>' +
          '<div><strong>' + j.attempts.reduce(function (a, b) { return a + b; }, 0) + '</strong><span>총 시도</span></div></div>' +
        '</header>' +
        '<div class="report-grid">' +
          '<div class="panel"><h2>강점 역량</h2>' + skillHtml(strong, 'strong', '아직 두드러진 강점이 잡히지 않았습니다. 일차를 다시 도전해 점수를 올려 보세요.') + '</div>' +
          '<div class="panel"><h2>보완 역량</h2>' + skillHtml(weak, 'weak', '지금은 보완이 필요한 역량이 뚜렷하지 않습니다. 다른 직무로 범위를 넓혀 보세요.') + '</div>' +
        '</div>' +
        '<div class="panel"><h2>일차별 결과</h2><ul class="round-list">' + roundsHtml + '</ul>' +
          '<p class="panel-note">틀린 일차는 다시 도전할 수 있습니다. 최고 점수는 유지됩니다.</p></div>' +
        '<div class="panel checklist"><h2>첫 출근 체크리스트</h2>' +
          '<p class="panel-note">출근 첫날 이 네 가지를 확인하면, 모르는 채로 일하는 시간이 크게 줄어듭니다.</p>' +
          '<ul>' + checkHtml + '</ul>' +
          '<p class="save-note">체크 상태는 이 기기에 저장됩니다.</p></div>' +
        '<div class="panel art-panel"><h2>이 직무 실무 아티클 ' + (A_BY_JOB[job.id] || []).length + '편</h2>' +
          '<p class="panel-note">미션에서 마주친 판단을 글로 한 번 더 정리해 보세요. 읽고 나면 다음 일차를 다시 도전할 때 동기가 더 분명해집니다.</p>' +
          '<ul class="art-links">' + artLinksHtml + '</ul></div>' +
        '<div class="actions end"><button class="btn primary" id="home">직무 목록으로</button>' +
        '<button class="btn ghost" id="again">1일차부터 복습</button></div>' +
        '<p class="disclaimer">이 리포트는 학습 참고용입니다. 실제 채용·인사 평가를 대체하지 않습니다.</p>' +
      '</section>';

    document.getElementById('back').addEventListener('click', renderHome);
    document.getElementById('home').addEventListener('click', renderHome);
    document.getElementById('again').addEventListener('click', function () { renderPlay(jobId, 0); });
    Array.prototype.forEach.call(main.querySelectorAll('[data-round]'), function (b) {
      b.addEventListener('click', function () { renderPlay(jobId, Number(b.dataset.round)); });
    });
    Array.prototype.forEach.call(main.querySelectorAll('.report [data-art]'), function (el) {
      el.addEventListener('click', function (e) { e.preventDefault(); nav('article/' + el.dataset.art); });
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-chk]'), function (c) {
      c.addEventListener('change', function () {
        var i = Number(c.dataset.chk), arr = js(jobId).checks;
        var idx = arr.indexOf(i);
        if (c.checked && idx === -1) arr.push(i);
        if (!c.checked && idx > -1) arr.splice(idx, 1);
        save();
      });
    });
    scrollTop();
  }

  /* ───────── theory modal ───────── */
  function openTheory(focusId) {
    var groups = {};
    THEORIES.forEach(function (t) {
      (groups[t.group] = groups[t.group] || []).push(t);
    });
    var html = Object.keys(groups).map(function (g) {
      return '<h3 class="th-group">' + esc(g) + '</h3><div class="th-grid">' + groups[g].map(function (t) {
        return '<article class="th-card" id="th-' + t.id + '"><div class="th-top"><span class="th-num">' + (THEORIES.indexOf(t) + 1) + '</span>' +
          '<div><h4>' + esc(t.name) + '</h4><small>' + esc(t.en) + '</small></div></div>' +
          '<p class="th-line">' + esc(t.line) + '</p>' +
          '<p class="th-body">' + esc(t.body) + '</p>' +
          '<p class="th-use"><b>적용</b> ' + esc(t.use) + '</p></article>';
      }).join('') + '</div>';
    }).join('');
    modalBody.innerHTML = html;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    if (focusId) {
      var tgt = document.getElementById('th-' + focusId);
      if (tgt) { tgt.classList.add('hl'); tgt.scrollIntoView({ block: 'center' }); }
    } else {
      var scroller = modal.querySelector('.modal-body');
      if (scroller) scroller.scrollTop = 0;
    }
  }
  function closeTheory() {
    modal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  /* ───────── boot ───────── */
  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-close-modal]'), function (b) {
      b.addEventListener('click', closeTheory);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-open-theory]'), function (b) {
      b.addEventListener('click', function () { openTheory(); });
    });
    var logo = document.getElementById('logo');
    if (logo) logo.addEventListener('click', function (e) { e.preventDefault(); renderHome(); });
    var resetAll = document.getElementById('reset-all');
    if (resetAll) resetAll.addEventListener('click', function () {
      if (confirm('이 기기에 저장된 모든 직무 기록을 지울까요? 되돌릴 수 없습니다.')) {
        S = { v: 3, jobs: {} };
        save();
        renderHome();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) closeTheory();
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-open-articles]'), function (b) {
      b.addEventListener('click', function () { nav('articles'); });
    });
    window.addEventListener('popstate', route);
    route();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
