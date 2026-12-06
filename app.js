/* PRE-OJT app — 홈 / 플레이 / 피드백 / 리포트 */
(function () {
  'use strict';

  var KEY = 'pre-ojt-v1';
  var PASS = 0.7;
  var S = load();
  var cur = null;
  var timers = [];

  var main = document.getElementById('view');
  var modal = document.getElementById('theory-modal');
  var modalBody = document.getElementById('theory-body');

  /* ───────── state ───────── */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && o.jobs) return o;
      }
    } catch (e) {}
    return { v: 1, jobs: {} };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }
  function js(jobId) {
    if (!S.jobs[jobId]) S.jobs[jobId] = { best: [null, null, null], attempts: [0, 0, 0], checks: [] };
    var j = S.jobs[jobId];
    if (!j.best) j.best = [null, null, null];
    if (!j.attempts) j.attempts = [0, 0, 0];
    if (!j.checks) j.checks = [];
    return j;
  }
  function jobById(id) {
    for (var i = 0; i < JOBS.length; i++) if (JOBS[i].id === id) return JOBS[i];
    return null;
  }
  function doneCount(job) {
    var j = js(job.id), n = 0;
    for (var i = 0; i < 3; i++) if (j.best[i] != null && j.best[i] >= PASS) n++;
    return n;
  }
  function jobScore(job) {
    var j = js(job.id), sum = 0, n = 0;
    for (var i = 0; i < 3; i++) if (j.best[i] != null) { sum += j.best[i]; n++; }
    return n ? Math.round(sum / n * 100) : null;
  }
  function overall() {
    var r = 0, score = 0, scoreN = 0, jobsDone = 0;
    JOBS.forEach(function (job) {
      var j = js(job.id);
      for (var i = 0; i < 3; i++) {
        if (j.best[i] != null && j.best[i] >= PASS) r++;
        if (j.best[i] != null) { score += j.best[i]; scoreN++; }
      }
      if (doneCount(job) === 3) jobsDone++;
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

  /* ───────── home ───────── */
  function renderHome() {
    clearTimers();
    cur = null;
    var o = overall();
    var badges = THEORIES.map(function (t, i) {
      return '<button class="pr-badge" data-th="' + t.id + '"><span>' + (i + 1) + '</span>' + esc(t.name) + '</button>';
    }).join('');

    var cards = JOBS.map(function (job) {
      var j = js(job.id), done = doneCount(job), sc = jobScore(job);
      var dots = j.best.map(function (b, i) {
        var cls = b == null ? '' : (b >= PASS ? 'ok' : 'no');
        return '<span class="pip ' + cls + '" title="라운드 ' + (i + 1) + '"></span>';
      }).join('');
      var btn = done === 3 ? '리포트·복습' : (done > 0 || j.best.some(function (b) { return b != null; }) ? '이어서 하기' : '시작하기');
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
        '<div class="job-foot"><div class="pips">' + dots + '<span class="pip-label">' + done + '/3 라운드</span></div>' +
        '<span class="job-btn">' + btn + ' →</span></div>' +
        '</article>';
    }).join('');

    main.innerHTML =
      '<section class="hero">' +
        '<div class="wrap">' +
          '<p class="kicker">PRE-OJT · 취업 전 실전 연습관</p>' +
          '<h1>출근하기 전에,<br>11개 직무를 <em>실제 화면</em>으로 미리 일해 봅니다.</h1>' +
          '<p class="hero-lead">상식 퀴즈가 아닙니다. 수신함, 작업표준서, 민원 창구, POS, 견적서를 그대로 마주하고 판단합니다. 8가지 과학 원리로 설계한 3라운드 OJT를 마치면, 첫 출근의 낯섦이 줄어듭니다.</p>' +
          '<div class="hero-cta"><button class="btn primary" id="cta-start">직무 고르기</button>' +
          '<button class="btn ghost" data-open-theory>이론 가이드 보기</button></div>' +
          '<div class="hero-stats">' +
            '<div><strong>11</strong><span>직무</span></div>' +
            '<div><strong>33</strong><span>실전 미션</span></div>' +
            '<div><strong>8</strong><span>과학 원리</span></div>' +
            '<div><strong>' + o.rounds + '/33</strong><span>내 완료</span></div>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<section class="principles wrap">' +
        '<div class="sec-head"><h2>어떤 과학으로 설계했나</h2><p>배우는 방식 4 + 일하는 과학 4. 각 직무의 코칭과 리포트에 그대로 연결됩니다.</p></div>' +
        '<div class="pr-grid">' + badges + '</div>' +
      '</section>' +
      '<section class="jobs wrap" id="jobs">' +
        '<div class="sec-head"><h2>직무를 고르세요</h2><p>직무마다 3라운드. 점수는 이 기기에 저장되고, 틀린 라운드는 다시 도전할 수 있습니다.</p></div>' +
        '<div class="job-grid">' + cards + '</div>' +
      '</section>' +
      '<footer class="foot wrap">' +
        '<p><b>PRE-OJT</b> — 교육용 시뮬레이션입니다. 실제 기관·회사의 규정과 기준은 다를 수 있으므로, 입사 후 반드시 사내 규정과 작업표준을 확인하세요.</p>' +
        '<div class="foot-row"><span>상황학습 · 인지적 도제 · 경험학습 · 인지부하 · KSAO/SJT · 행동경제학 · 인간공학 · 의사결정론</span>' +
        '<span class="foot-links"><button class="link" data-open-theory>이론 가이드</button><button class="link danger" id="reset-all">내 기록 초기화</button></span></div>' +
      '</footer>';

    document.getElementById('cta-start').addEventListener('click', function () {
      document.getElementById('jobs').scrollIntoView({ behavior: 'smooth' });
    });
    Array.prototype.forEach.call(main.querySelectorAll('.job-card'), function (card) {
      card.addEventListener('click', function () { openJob(card.dataset.job); });
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-th]'), function (b) {
      b.addEventListener('click', function () { openTheory(b.dataset.th); });
    });
    Array.prototype.forEach.call(main.querySelectorAll('[data-open-theory]'), function (b) {
      b.addEventListener('click', function () { openTheory(); });
    });
    document.getElementById('reset-all').addEventListener('click', function () {
      if (confirm('이 기기에 저장된 모든 직무 기록을 지울까요? 되돌릴 수 없습니다.')) {
        S = { v: 1, jobs: {} };
        save();
        renderHome();
      }
    });
  }

  /* ───────── job / round ───────── */
  function openJob(jobId) {
    var job = jobById(jobId);
    if (!job) return renderHome();
    if (doneCount(job) === 3) return renderReport(jobId);
    var j = js(jobId), next = 0;
    for (var i = 0; i < 3; i++) {
      if (j.best[i] == null || j.best[i] < PASS) { next = i; break; }
      next = 3;
    }
    if (next >= 3) next = 0;
    renderPlay(jobId, next);
  }

  function renderPlay(jobId, ri) {
    clearTimers();
    var job = jobById(jobId);
    var mission = job.rounds[ri];
    var j = js(jobId);
    cur = { job: job, ri: ri, mission: mission, answer: {}, submitted: false, cleanup: null };

    var pips = job.rounds.map(function (m, i) {
      var cls = i === ri ? 'now' : (j.best[i] != null && j.best[i] >= PASS ? 'ok' : '');
      return '<span class="rpip ' + cls + '"><i>' + (i + 1) + '</i>' + esc(m.kind) + '</span>';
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
    if (ri === 0) {
      modelHtml = '<details class="model" open><summary>👤 선배의 예시 (모델링)</summary><p>' + esc(mission.model.replace(/^선배 예시: /, '')) + '</p></details>';
    } else if (ri === 1) {
      modelHtml = '<details class="model"><summary>👤 선배의 예시 다시 보기</summary><p>' + esc(mission.model.replace(/^선배 예시: /, '')) + '</p></details>';
    } else {
      modelHtml = '<p class="fade-note">실전 모드 — 예시와 힌트 없이 판단합니다. (페이딩)</p>';
    }

    var hintHtml = '';
    if (ri < 2 && mission.hints && mission.hints.length) {
      hintHtml = '<div class="hints"><button class="link" id="hint-btn">💡 힌트 보기 (스캐폴딩)</button><ul id="hint-list"></ul></div>';
    }

    main.innerHTML =
      '<section class="play wrap">' +
        '<div class="play-top">' +
          '<button class="link back" id="back">← 직무 목록</button>' +
          '<div class="play-id"><span class="job-chip" style="--jc:' + job.color + '">' + job.icon + ' ' + esc(job.name) + '</span>' +
          '<span class="round-count">라운드 ' + (ri + 1) + ' / 3</span></div>' +
        '</div>' +
        '<div class="round-bar"><div class="round-progress"><i style="width:' + ((ri) / 3 * 100) + '%"></i></div>' +
        '<div class="rpips">' + pips + '</div></div>' +
        '<header class="mission-head">' +
          '<div class="mission-tags"><span class="tag kind">' + esc(mission.kind) + '</span><span class="tag pr">' + esc(mission.principle) + '</span></div>' +
          '<h1>' + esc(mission.title) + '</h1>' +
          '<p class="fit">' + esc(mission.fit) + '</p>' +
        '</header>' +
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
    if (ri < 2 && mission.hints) {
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
        '<p class="pick-note" id="pick-note">표의 단계를 눌러 병목을 고르세요.</p>';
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

  /* ───────── evaluate ───────── */
  function evaluate(mission, answer) {
    var t = mission.type, p = mission.payload, details = [], score = 0;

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
      details.push({ ok: okRow, label: '선택: ' + (row ? row.cells.join(' · ') : '없음'), note: (okRow ? '' : '병목은 “구매 완료” 단계입니다. ') + (row ? row.why : '') });
      if (!okRow) details.push({ ok: true, label: '정답 해설', note: rightRow.why });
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

    Array.prototype.forEach.call(document.querySelectorAll('.bucket-btn,.option,select,.hz,.chip-btn,#calc-input,[data-judge]'), function (n) {
      n.disabled = true;
      n.classList.add('locked');
    });
    var sub = document.getElementById('submit');
    if (sub) sub.style.display = 'none';

    var detailHtml = res.details.map(function (d) {
      return '<li class="' + (d.ok ? 'good' : 'bad') + '"><span class="mark">' + (d.ok ? '✓' : '✗') + '</span><div><b>' + esc(d.label) + '</b><p>' + esc(d.note) + '</p></div></li>';
    }).join('');

    var nextLabel = ri < 2 ? '다음 라운드 →' : '직무 적응력 리포트 →';
    var coach = m.coach;
    var feedback = document.getElementById('feedback');
    feedback.innerHTML =
      '<div class="result ' + (pass ? 'pass' : 'fail') + '" aria-live="polite">' +
        '<div class="score-ring"><svg viewBox="0 0 42 42"><circle class="ring-bg" cx="21" cy="21" r="18"></circle>' +
        '<circle class="ring-fg" cx="21" cy="21" r="18" style="stroke-dasharray:' + (pct * 1.131) + ' 113.1"></circle></svg>' +
        '<b>' + pct + '</b><small>점</small></div>' +
        '<div class="result-text"><p class="res-kicker">' + (pass ? '라운드 통과' : '조금 더 다듬으면 됩니다') + '</p>' +
        '<h3>' + (pass ? '핵심 판단을 잡았습니다.' : '틀린 지점이 가장 좋은 교재입니다.') + '</h3>' +
        '<p>' + res.details.filter(function (d) { return d.ok; }).length + '/' + res.details.length + '개 판단이 맞았습니다. ' +
        (pass ? '이 감각을 다음 라운드에 그대로 써 보세요.' : '아래 해설을 읽고 “현장 공식”을 기억한 뒤 다시 도전해 보세요.') + '</p></div>' +
      '</div>' +
      '<div class="coach">' +
        '<div class="coach-head"><span>👤</span><div><b>선배의 1분 코칭</b><small>왜 이 판단이 실무에서 중요한가</small></div></div>' +
        '<dl><div><dt>잘한 점</dt><dd>' + esc(coach.good) + '</dd></div>' +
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
      (pass ? '' : '<p class="action-note">다시 도전하면 이 라운드만 새로 시작합니다. 최고 점수는 유지됩니다.</p>');

    if (!pass) {
      document.getElementById('retry').addEventListener('click', function () { renderPlay(job.id, ri); });
    }
    document.getElementById('next').addEventListener('click', function () {
      if (ri < 2) renderPlay(job.id, ri + 1);
      else renderReport(job.id);
    });
    feedback.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ───────── report ───────── */
  function renderReport(jobId) {
    clearTimers();
    cur = null;
    var job = jobById(jobId);
    var j = js(jobId);
    var scores = j.best.map(function (b) { return b == null ? 0 : b; });
    var avg = Math.round(scores.reduce(function (a, b) { return a + b; }, 0) / 3 * 100);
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
        '<span class="rnum">' + (i + 1) + '</span>' +
        '<div><b>' + esc(m.title) + '</b><small>' + esc(m.principle) + '</small></div>' +
        '<span class="rstate">' + state + (pct != null ? ' · ' + pct + '점' : '') + '</span>' +
        '<button class="link tiny" data-round="' + i + '">' + (b == null ? '시작' : '재도전') + '</button></li>';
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
          '<div><strong>' + done + '/3</strong><span>라운드 통과</span></div>' +
          '<div><strong>' + j.attempts.reduce(function (a, b) { return a + b; }, 0) + '</strong><span>총 시도</span></div></div>' +
        '</header>' +
        '<div class="report-grid">' +
          '<div class="panel"><h2>강점 역량</h2>' + skillHtml(strong, 'strong', '아직 두드러진 강점이 잡히지 않았습니다. 라운드를 다시 도전해 점수를 올려 보세요.') + '</div>' +
          '<div class="panel"><h2>보완 역량</h2>' + skillHtml(weak, 'weak', '지금은 보완이 필요한 역량이 뚜렷하지 않습니다. 다른 직무로 범위를 넓혀 보세요.') + '</div>' +
        '</div>' +
        '<div class="panel"><h2>라운드별 결과</h2><ul class="round-list">' + roundsHtml + '</ul>' +
          '<p class="panel-note">틀린 라운드는 다시 도전할 수 있습니다. 최고 점수는 유지됩니다.</p></div>' +
        '<div class="panel checklist"><h2>첫 출근 체크리스트</h2>' +
          '<p class="panel-note">출근 첫날 이 네 가지를 확인하면, 모르는 채로 일하는 시간이 크게 줄어듭니다.</p>' +
          '<ul>' + checkHtml + '</ul>' +
          '<p class="save-note">체크 상태는 이 기기에 저장됩니다.</p></div>' +
        '<div class="actions end"><button class="btn primary" id="home">직무 목록으로</button>' +
        '<button class="btn ghost" id="again">첫 라운드부터 복습</button></div>' +
        '<p class="disclaimer">이 리포트는 학습 참고용입니다. 실제 채용·인사 평가를 대체하지 않습니다.</p>' +
      '</section>';

    document.getElementById('back').addEventListener('click', renderHome);
    document.getElementById('home').addEventListener('click', renderHome);
    document.getElementById('again').addEventListener('click', function () { renderPlay(jobId, 0); });
    Array.prototype.forEach.call(main.querySelectorAll('[data-round]'), function (b) {
      b.addEventListener('click', function () { renderPlay(jobId, Number(b.dataset.round)); });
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
      return '<h3 class="th-group">' + esc(g) + '</h3><div class="th-grid">' + groups[g].map(function (t, i) {
        return '<article class="th-card" id="th-' + t.id + '"><div class="th-top"><span class="th-num">' + (i + 1) + '</span>' +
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
      modalBody.scrollTop = 0;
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
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) closeTheory();
    });
    renderHome();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
