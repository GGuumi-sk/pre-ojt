"""실무 아티클 33편 검증: 허브·필터·본문·리포트 연결·GA4 이벤트·콘솔·넘침."""
import sys
from playwright.sync_api import sync_playwright

URL = 'file:///workspace/work/pre_ojt/index.html'
issues = []

def no_overflow(pg, where):
    w = pg.evaluate('document.documentElement.scrollWidth')
    vw = pg.evaluate('window.innerWidth')
    if w > vw:
        issues.append(f'{where}: overflow {w}>{vw}')

with sync_playwright() as pw:
    b = pw.chromium.launch()

    # ── 모바일 390 ──
    m = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2).new_page()
    errs = []
    m.on('console', lambda x: errs.append('console:' + x.text) if x.type == 'error' else None)
    m.on('pageerror', lambda e: errs.append('pageerror:' + str(e)))
    m.goto(URL); m.wait_for_timeout(400)
    no_overflow(m, 'home')

    # HTML 보존 확인
    html = open('/workspace/work/pre_ojt/index.html', encoding='utf-8').read()
    for token in ['G-7HT8Z37FTC', 'ca-pub-1962979284683698', 'cafebraintraining@gmail.com',
                  'privacy.html', '내 기록 초기화', 'articles.js']:
        if token not in html:
            issues.append('index.html missing ' + token)

    arts = m.evaluate('ARTICLES.map(a=>({id:a.id,job:a.job,kind:a.kind,title:a.title}))')
    if len(arts) != 33:
        issues.append(f'article count {len(arts)}')
    for job in m.evaluate('JOBS.map(j=>j.id)'):
        got = [a['kind'] for a in arts if a['job'] == job]
        if sorted(got) != ['attitude', 'mistakes', 'tips']:
            issues.append(f'{job}: kinds {got}')

    # 헤더 진입
    m.locator('.head-nav [data-open-articles]').click(); m.wait_for_timeout(300)
    if m.locator('.arts').count() != 1:
        issues.append('mobile: hub not opened from header')
    if m.locator('.art-card').count() != 33:
        issues.append(f"mobile: hub cards {m.locator('.art-card').count()}")
    no_overflow(m, 'hub 390')

    # 직무 필터
    for job in m.evaluate('JOBS.map(j=>({id:j.id,name:j.name}))'):
        m.locator(f'.fchip[data-ajob="{job["id"]}"]').click(); m.wait_for_timeout(120)
        if m.locator('.art-card').count() != 3:
            issues.append(f"filter {job['id']}: {m.locator('.art-card').count()} cards")
    # 종류 필터
    m.locator('.fchip[data-ajob=""]').click(); m.wait_for_timeout(120)
    for k in ['attitude', 'tips', 'mistakes']:
        m.locator(f'.fchip[data-akind="{k}"]').click(); m.wait_for_timeout(120)
        if m.locator('.art-card').count() != 11:
            issues.append(f'kind filter {k}: {m.locator(".art-card").count()}')
    m.locator('.fchip[data-akind=""]').click(); m.wait_for_timeout(120)

    # 33편 각각 열어 구조·넘침 확인
    for a in arts:
        m.goto(URL + '#article/' + a['id']); m.wait_for_timeout(150)
        title = m.locator('.art-hero h1').inner_text()
        if title.strip() != a['title'].strip():
            issues.append(f"{a['id']}: title mismatch")
        n = m.locator('.art-body h2').count()
        if n < 3 or n > 4:
            issues.append(f"{a['id']}: {n} sections")
        if not m.locator('.art-memo p').inner_text().strip():
            issues.append(f"{a['id']}: empty memo")
        if m.locator('.art-body p').count() < 4:
            issues.append(f"{a['id']}: thin body")
        no_overflow(m, a['id'] + ' 390')

    # GA4 article_view 이벤트
    m.goto(URL + '#articles/office'); m.wait_for_timeout(250)
    m.evaluate('window.dataLayer.length = 0')
    m.locator('.art-card').first.click(); m.wait_for_timeout(300)
    evs = m.evaluate("dataLayer.filter(a=>a[0]==='event').map(a=>({n:a[1],p:a[2]}))")
    av = [e for e in evs if e['n'] == 'article_view']
    if not av:
        issues.append('no article_view event')
    else:
        p = av[-1]['p']
        if not p.get('job_id') or not p.get('article_id'):
            issues.append('article_view params ' + str(p))

    # 본문 열기/닫기 + 이전·다음
    m.goto(URL + '#article/public-tips'); m.wait_for_timeout(250)
    if m.locator('.art-more .art-link').count() != 2:
        issues.append('mobile: other article links')
    m.locator('.art-more .art-link').first.click(); m.wait_for_timeout(250)
    if m.locator('.art-body').count() != 1:
        issues.append('mobile: sibling article did not open')

    # 리포트 → 아티클
    m.goto(URL); m.wait_for_timeout(200)
    m.evaluate("localStorage.setItem('pre-ojt-v3', JSON.stringify({v:3,jobs:{finance:{best:[0.8,0.8,0.8,0.8,0.8,0.8],attempts:[1,1,1,1,1,1],checks:[1]}}}))")
    m.reload(); m.wait_for_timeout(300)
    m.locator(".job-card[data-job='finance']").click(); m.wait_for_timeout(350)
    if m.locator('.report').count() != 1:
        issues.append('mobile: report not reached')
    if m.locator('.art-panel .art-link').count() != 3:
        issues.append('mobile: report article links != 3')
    m.locator('.art-panel .art-link').first.click(); m.wait_for_timeout(300)
    if m.locator('.art-body').count() != 1:
        issues.append('mobile: report article link did not open')
    no_overflow(m, 'report->article 390')

    # 대표 스크린샷 (모바일 아티클 화면)
    m.goto(URL + '#article/office-attitude'); m.wait_for_timeout(400)
    m.screenshot(path='/workspace/downloads/pre-ojt-articles.png')
    m.screenshot(path='/workspace/work/pre_ojt/_shots/final-art-390.png', full_page=True)

    print('mobile console:', errs)
    issues += ['mobile ' + e for e in errs]

    # ── 데스크톱 1280 ──
    d = b.new_context(viewport={'width': 1280, 'height': 800}).new_page()
    derrs = []
    d.on('console', lambda x: derrs.append('console:' + x.text) if x.type == 'error' else None)
    d.on('pageerror', lambda e: derrs.append('pageerror:' + str(e)))
    d.goto(URL + '#articles'); d.wait_for_timeout(400)
    no_overflow(d, 'hub 1280')
    if d.locator('.art-card').count() != 33:
        issues.append('desktop: hub cards')
    d.locator('.fchip[data-ajob="education"]').click(); d.wait_for_timeout(200)
    if d.locator('.art-card').count() != 3:
        issues.append('desktop: education filter')
    d.locator('.art-card').first.click(); d.wait_for_timeout(300)
    no_overflow(d, 'article 1280')
    d.locator('#art-play').click(); d.wait_for_timeout(350)
    if d.locator('.play').count() != 1:
        issues.append('desktop: mission CTA')
    no_overflow(d, 'play 1280')
    print('desktop console:', derrs)
    issues += ['desktop ' + e for e in derrs]
    b.close()

print('\n==== ARTICLE RESULT ====')
if issues:
    for i in issues:
        print(' -', i)
    sys.exit(1)
print('PASS: 33 articles — hub/filter/reader/report/GA4, 0 console errors, no overflow')
