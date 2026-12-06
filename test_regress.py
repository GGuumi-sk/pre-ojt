import sys
from playwright.sync_api import sync_playwright

import os
URL = os.environ.get('OJT_URL', 'file:///workspace/work/pre_ojt/index.html')
JOBS = ['office','sales','production','technical','rnd','marketing','logistics','service','finance','public','education']
errs, fail = [], []
def ck(n, ok, x=''):
    print(('  OK  ' if ok else '  FAIL') + ' ' + n + ((' — ' + str(x)) if x else ''))
    if not ok: fail.append(n)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for w, h in ((390, 844), (1280, 800)):
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2)
        p = ctx.new_page()
        p.on('pageerror', lambda e: errs.append(str(e)))
        p.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        for jid in JOBS:
            p.goto(URL)
            p.evaluate("()=>localStorage.clear()")
            p.reload(); p.wait_for_timeout(100)
            p.locator(f".job-card[data-job='{jid}']").click(); p.wait_for_timeout(120)
            st = p.locator('.stage').inner_text().strip()
            ck(f'{w} {jid}: 1일차 스테이지', len(st) > 40, len(st))
            ov = p.evaluate("()=>document.documentElement.scrollWidth - window.innerWidth")
            ck(f'{w} {jid}: 1일차 넘침 {ov}', ov <= 0)
            # 6일차로 바로 이동 (리포트 없이 pip? 없음) → 상태 주입
            p.evaluate("(jid)=>localStorage.setItem('pre-ojt-v3', JSON.stringify({v:3,jobs:{[jid]:{best:[1,1,1,1,1],attempts:[1,1,1,1,1],checks:[]}}}))", jid)
            p.reload(); p.wait_for_timeout(100)
            p.locator(f".job-card[data-job='{jid}']").click(); p.wait_for_timeout(120)
            ov = p.evaluate("()=>document.documentElement.scrollWidth - window.innerWidth")
            ck(f'{w} {jid}: 6일차 넘침 {ov}', ov <= 0)
        # 아티클 허브 + 아티클 본문
        p.goto(URL); p.wait_for_timeout(150)
        p.locator('.head-nav [data-open-articles]').click(); p.wait_for_timeout(150)
        n = p.locator('.art-card').count()
        ck(f'{w}: 아티클 33편', n == 33, n)
        p.locator('.art-card').first.click(); p.wait_for_timeout(150)
        ck(f'{w}: 아티클 본문', p.locator('.art-body').count() == 1)
        ctx.close()
    b.close()

print('errors', len(errs), errs[:5])
print('failures', len(fail), fail[:5])
sys.exit(1 if (errs or fail) else 0)
