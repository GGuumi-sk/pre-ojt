"""PRE-OJT 1~5일차 55개 판단 미션 전수 검증.

각 미션을 localStorage 상태 주입으로 하나씩 열어, 데이터에 표시된 정답으로
플레이했을 때 100점이 나오는지, 콘솔 에러·가로 넘침·남은 날짜 토큰이 없는지 확인한다.
6일차 워크숍 11개는 test_workshop.py가 담당한다.
"""
import os, sys
from playwright.sync_api import sync_playwright

URL = os.environ.get('OJT_URL', 'file:///workspace/work/pre_ojt/index.html')
issues = []


def answer_mission(pg, m):
    t, p = m['type'], m['payload']
    if t == 'triage':
        for it in p['items']:
            pg.locator(f".bucket-btn[data-item='{it['id']}'][data-bucket='{it['answer']}']").click()
    elif t == 'choice':
        right = [o['id'] for o in p['options'] if o['correct']][0]
        pg.locator(f".option[data-opt='{right}']").click()
    elif t == 'multi':
        for it in p['items']:
            if it['correct']:
                pg.locator(f".option[data-opt='{it['id']}']").click()
    elif t == 'order':
        for iid in p['answer']:
            pg.locator(f".chip-btn[data-item='{iid}']").click()
    elif t == 'pickrow':
        right = [r['id'] for r in p['rows'] if r['ok']][0]
        pg.locator(f".pick[data-row='{right}']").click()
    elif t == 'calc':
        pg.locator('#calc-input').fill(str(p['answer']))
    elif t == 'match':
        for lid, rid in p['answer'].items():
            pg.locator(f"select[data-left='{lid}']").select_option(value=rid)
    elif t == 'hotspot':
        idx = 0
        for b in p['blocks']:
            if 'h' in b:
                continue
            for sp in b['p']:
                if 'issue' in sp:
                    pg.locator(f".hz[data-span='{idx}']").click()
                idx += 1
    elif t == 'timed':
        for it in p['items']:
            pg.wait_for_timeout(90)
            pg.locator(f"[data-judge='{'defect' if it['defect'] else 'ok'}']").click()
    elif t == 'dialog':
        for st in p['steps']:
            right = [c['id'] for c in st['choices'] if c['correct']][0]
            pg.locator(f".dlg-choice[data-ch='{right}']").click()
            pg.wait_for_timeout(40)
    else:
        raise RuntimeError('unknown type ' + t)


def seed(pg, jid, ri):
    best = [1, 1, 1, 1, 1, None]
    best[ri] = None
    pg.evaluate(
        """([jid, best]) => localStorage.setItem('pre-ojt-v3', JSON.stringify(
             {v:3, jobs:{[jid]:{best, attempts:[1,1,1,1,1,1], checks:[]}}}))""",
        [jid, best])


with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg = ctx.new_page()
    errs = []
    pg.on('console', lambda m: errs.append(m.type + ':' + m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('pageerror:' + str(e)))

    pg.goto(URL); pg.wait_for_timeout(300)
    jobs = pg.evaluate('JOBS.map(j=>({id:j.id,name:j.name,rounds:j.rounds.map(r=>({type:r.type,payload:r.payload,title:r.title}))}))')
    total = sum(len(j['rounds']) for j in jobs)
    print('jobs', len(jobs), 'missions', total)
    if len(jobs) != 11 or total != 66:
        issues.append(f'job/mission count {len(jobs)}/{total}')

    played = 0
    for job in jobs:
        if len(job['rounds']) != 6:
            issues.append(f"{job['id']}: rounds {len(job['rounds'])}")
        for ri in range(5):
            m = job['rounds'][ri]
            seed(pg, job['id'], ri)
            pg.reload(); pg.wait_for_timeout(120)
            pg.locator(f".job-card[data-job='{job['id']}']").click(); pg.wait_for_timeout(120)
            head = pg.locator('.mission-head h1').inner_text()
            if head.strip() != m['title'].strip():
                issues.append(f"{job['id']} d{ri+1}: opened {head!r} != {m['title']!r}")
            body = pg.locator('.scene').inner_text()
            if '{' in body or '}' in body:
                issues.append(f"{job['id']} d{ri+1}: leftover token in scene")
            answer_mission(pg, m)
            pg.wait_for_timeout(80)
            if pg.locator('#submit').is_disabled():
                issues.append(f"{job['id']} d{ri+1}: submit disabled")
                continue
            pg.locator('#submit').click(); pg.wait_for_timeout(150)
            score = pg.locator('.score-ring b').inner_text()
            if score != '100':
                issues.append(f"{job['id']} d{ri+1} [{m['type']}]: score {score}")
            if pg.locator('.coach dd').count() != 3:
                issues.append(f"{job['id']} d{ri+1}: coach dd")
            sw = pg.evaluate('document.documentElement.scrollWidth')
            iw = pg.evaluate('window.innerWidth')
            if sw > iw + 1:
                issues.append(f"{job['id']} d{ri+1}: overflow {sw}>{iw}")
            played += 1
            print(f"  {job['id']} d{ri+1} {m['type']} {score}")

    b.close()

print('\nplayed', played, 'of 55')
print('console errors', len(errs), errs[:5])
print('issues', len(issues))
for x in issues[:30]:
    print(' -', x)
sys.exit(1 if issues or errs else 0)
