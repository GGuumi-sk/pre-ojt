/* 홈 화면에 추가 안내 (manifest + 배너) — PRE·OJT */
(function () {
  'use strict';
  var KEY = 'preojt_install_v1';
  var deferred = null;

  var TXT = {
    aria: '홈 화면에 추가 안내',
    title: 'PRE·OJT를 홈 화면에 두기',
    sub: '주소를 찾지 않고 한 번에 열기',
    x: '오늘은 안 볼게요',
    today: '오늘은 그만 보기',
    never: '다시 보지 않기',
    go: '홈 화면에 추가',
    ios: 'Safari <b>공유</b> 버튼 <span class="ahb-share" aria-hidden="true">↑</span>(안 보이면 주소창 옆 <b>≡</b>·<b>•••</b> → <b>공유</b>) → <b>더 보기</b> → <b>‘홈 화면에 추가’</b> → <b>‘추가’</b>를 누르면 돼요.',
    androidPrompt: '아래 버튼을 누르면 폰 바탕에 PRE·OJT 아이콘이 생겨요.',
    androidManual: 'Chrome 오른쪽 위 <b>⋮</b> 메뉴 → <b>‘홈 화면에 추가’</b><span class="ahb-alt">(기기에 따라 ‘앱 설치’)</span>를 누르면 돼요.',
    desktop: '주소창 오른쪽 <b>아이콘</b> 또는 브라우저 메뉴 → <b>‘홈 화면에 추가’</b>를 누르면 돼요.'
  };

  function kstToday() {
    try {
      var parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      var o = {};
      for (var i = 0; i < parts.length; i++) o[parts[i].type] = parts[i].value;
      var ymd = o.year + '-' + o.month + '-' + o.day;
      if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd;
    } catch (e) {}
    var d = new Date(Date.now() + 9 * 3600 * 1000);
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
  }
  function isStandalone() {
    try {
      if (navigator.standalone === true) return true;
      if (window.matchMedia) {
        if (matchMedia('(display-mode: standalone)').matches) return true;
        if (matchMedia('(display-mode: fullscreen)').matches) return true;
        if (matchMedia('(display-mode: minimal-ui)').matches) return true;
      }
    } catch (e) {}
    return false;
  }
  function loadMemo() {
    try { var o = JSON.parse(window.localStorage.getItem(KEY) || 'null'); return (o && typeof o === 'object') ? o : {}; }
    catch (e) { return {}; }
  }
  function saveMemo(o) { try { window.localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function isIOSDevice() {
    var ua = navigator.userAgent || '';
    if (/iphone|ipad|ipod/i.test(ua)) return true;
    return /macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1;
  }
  function isAndroidDevice() { return /android/i.test(navigator.userAgent || ''); }

  function render() {
    var banner = document.getElementById('ahbBanner');
    if (!banner) return;
    var memo = loadMemo();
    if (isStandalone() || memo.perm || (memo.until && memo.until >= kstToday())) { banner.hidden = true; return; }
    banner.setAttribute('aria-label', TXT.aria);
    document.getElementById('ahbTitle').textContent = TXT.title;
    document.getElementById('ahbSub').textContent = TXT.sub;
    var closeBtn = document.getElementById('ahbClose');
    closeBtn.setAttribute('aria-label', TXT.x); closeBtn.title = TXT.x;
    document.getElementById('ahbToday').textContent = TXT.today;
    document.getElementById('ahbNever').textContent = TXT.never;
    var goBtn = document.getElementById('ahbGo');
    goBtn.textContent = TXT.go;
    var steps = '', canPrompt = false;
    if (isIOSDevice()) { steps = TXT.ios; }
    else if (deferred && typeof deferred.prompt === 'function') { steps = TXT.androidPrompt; canPrompt = true; }
    else if (isAndroidDevice()) { steps = TXT.androidManual; }
    else { steps = TXT.desktop; }
    document.getElementById('ahbSteps').innerHTML = steps;
    goBtn.hidden = !canPrompt;
    banner.hidden = false;

    closeBtn.addEventListener('click', function () { dismiss('today'); });
    document.getElementById('ahbToday').addEventListener('click', function () { dismiss('today'); });
    document.getElementById('ahbNever').addEventListener('click', function () { dismiss('never'); });
    goBtn.addEventListener('click', function () {
      if (!deferred) return;
      var ev = deferred; deferred = null;
      try {
        ev.prompt();
        if (ev.userChoice && typeof ev.userChoice.then === 'function') {
          ev.userChoice.then(function (choice) {
            if (choice && choice.outcome === 'accepted') { saveMemo({ perm: true }); render(); }
            else render();
          }).catch(function () {});
        }
      } catch (e) { render(); }
    });
  }
  function dismiss(kind) {
    if (kind === 'never') saveMemo({ perm: true });
    else saveMemo({ until: kstToday() });
    var b = document.getElementById('ahbBanner');
    if (b) b.hidden = true;
  }

  window.AHBInit = render;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; render(); });
  window.addEventListener('appinstalled', function () { deferred = null; saveMemo({ perm: true }); var b = document.getElementById('ahbBanner'); if (b) b.hidden = true; });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();

  /* 홈 화면 추가(설치형 웹앱) — 서비스 워커는 네트워크를 그대로 쓰는 최소 버전, /pre-ojt/ 범위에서만 등록 */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      try { navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () {}); } catch (e) {}
    });
  }
})();
