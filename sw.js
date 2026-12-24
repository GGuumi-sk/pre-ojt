/* PRE·OJT — 홈 화면에 추가(설치형 웹앱)에 필요한 최소 서비스 워커. /pre-ojt/ 아래에서만 동작합니다.
   별도 캐시를 두지 않고 네트워크를 그대로 쓰므로, 사이트를 고치면 다음 방문에 바로 새 화면이 열립니다. */
self.addEventListener('install', function () {
  self.skipWaiting();
});
self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', function () {
  /* 기본 네트워크 요청을 그대로 사용합니다. */
});
