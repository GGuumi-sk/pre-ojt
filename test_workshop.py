import os, json, sys, re
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

NOW = date.today()
def fd(v):
    def rep(m):
        tok, off = m.group(1), m.group(2)
        d = NOW + timedelta(days=int(off or 0))
        return {'M': str(d.month), 'D': str(d.day), 'MD': '%d/%d' % (d.month, d.day)}[tok]
    return re.sub(r'\{(M|D|MD)([+-]\d+)?\}', rep, v)

URL = os.environ.get('OJT_URL', 'file:///workspace/work/pre_ojt/index.html')
errs = []
fail = []

def check(name, ok, extra=''):
    print(('  OK  ' if ok else '  FAIL') + ' ' + name + ((' — ' + str(extra)) if extra else ''))
    if not ok:
        fail.append(name + ' ' + str(extra))

W = {
 'office': {
   'match': {'g1':'conclusion','g2':'evidence','g3':'deadline','g4':'request'},
   'fields': {
     'subject': '[요청] 냉장고 교체 견적 82만 원 — 오늘 승인 필요',
     'body': '냉장고 교체 견적 비교를 마쳤습니다. 세 곳 중 최저 82만 원이고 설치와 폐가전 수거가 포함된 금액입니다.\n업체는 이번 주 안에 확정하면 토요일 설치가 가능하다고 했습니다.\n예산 승인은 아직이라, 오늘 퇴근 전까지 승인 여부만 회신 부탁드립니다.'}},
 'sales': {
   'match': {'g1':'hook','g2':'empathy','g3':'proof','g4':'cta'},
   'fields': {
     'first': 'B사 라인 납기 준수율 98%로 2년을 버티셨다는 이야기를 들었습니다.',
     'second': '구매팀장님, 경쟁사 견적이 5% 낮다고 단가를 맞추면 납기와 불량에서 다른 손실이 생깁니다.',
     'third': '이번 주 목요일 15분만, 납기 데이터 한 장으로 보여 드려도 될까요?'}},
 'marketing': {
   'match': {'g1':'hook','g2':'empathy','g3':'solution','g4':'cta'},
   'fields': {
     'hook': '퇴근하고 책은 읽었는데, 그 얘기를 할 사람이 없으셨죠?',
     'body': "페이지 12는 그 책 한 권을 들고 이야기하는 모임입니다. 정원 12명 중 4자리 남았고 참가비는 1만 5천 원입니다. 이번 주 금요일 마감이니 댓글로 '신청' 남겨 주세요. 자리를 잡아 드릴게요."}},
 'service': {
   'match': {'g1':'empathy','g2':'fact','g3':'action','g4':'follow'},
   'fields': {
     'reply': '기다리시게 해서 죄송합니다. 12시 20분 주문이 30분 넘게 걸린 점 확인했습니다. 그 시간 주문이 몰려 인력이 한 명뿐이었고, 준비 순서를 안내해 드리지 못한 것이 원인이었습니다. 대기 시간을 미리 볼 수 있게 모바일 주문 안내를 붙였고, 12시부터 1시까지는 인력을 두 명으로 늘렸습니다. 불편하셨던 부분은 매장 대표 번호로 알려 주시면 바로 챙기겠습니다. 다시 찾아 주시면 제가 직접 준비하겠습니다.'}},
 'public': {
   'match': {'g1':'lead','g2':'evidence','g3':'quote','g4':'info'},
   'fields': {
     'title': '서구, 경로당 42곳에 냉방비 월 5만 원 추가 지원',
     'lead': '광주광역시 서구는 {M}월 {D}일부터 관내 경로당 42곳에 냉방비를 월 5만 원씩 추가 지원한다고 밝혔다.',
     'body': '이번 지원은 지난여름 폭염일수가 21일로 최근 10년 평균 12일보다 9일 많았던 데 따른 것이다. 구 관계자는 “어르신이 실제로 머무는 시간이 긴 오후 1시부터 5시까지를 기준으로 지원하겠다”고 말했다. 지원 대상은 {M}월 말 기준 등록된 경로당이며, 자세한 내용은 복지정책과(062-000-0000)로 문의하면 된다.'}},
 'education': {
   'match': {'g1':'term','g2':'analogy','g3':'example','g4':'check'},
   'fields': {
     'explain': '금리는 돈을 빌린 값이에요. 은행에 돈을 맡기면 은행이 그 돈을 다른 사람에게 빌려주고, 그 값으로 우리에게 이자를 줘요. 이자는 내가 맡긴 돈에 붙는 것이고, 금리는 돈을 빌리는 사람이 내는 값이에요. 마치 친구에게 1만 원을 빌려주고 1천 원을 더 받는 것과 같아요. 그 1천 원이 이자이고, 얼마를 더 받을지 정하는 비율이 금리예요. 용돈을 모아 은행에 넣어 두면 1년 뒤 조금 더 돌아오는 걸 볼 수 있어요.',
     'question': '친구에게 1만 원을 빌려주고 1천 원을 더 받았다면, 그 1천 원을 뭐라고 부를까요?'}},
 'production': {'b': {'status':'watch','limit':'78','short':'2','first':'a','note':'2호기 81℃로 규정 78℃를 넘어 30분마다 온도를 기록 중입니다. 3번 랙 자재 2박스가 부족해 09시 입고 전까지 수동 보충이 필요합니다.'}, 'multi': {'checks':['s1','s2','s3']}},
 'technical': {'b': {'cause':'fan','over':'7','first':'b','action':'a','prevent':'a','result':'02:35 냉각팬 교체와 필터 청소를 마쳤습니다. 30분 관찰 중 온도 68℃ 유지, 03:05 정상 가동을 재개했습니다.'}},
 'rnd': {'b': {'hypo':'경화 온도를 40℃로 올리면 20℃ 대비 경화 시간이 30% 이상 줄어들 것이다.','v1':'change','v2':'fix','v3':'fix','v4':'fix','v5':'measure','target':'30','repeat':'3'}},
 'logistics': {'b': {'qty':'60','arrive':'120','when':'b','notice':'고객사 담당자님, A품목 출고가 공급사 사정으로 이틀 늦어집니다. 대신 B품목을 먼저 보내 드리고, 나머지는 다음 주 월요일에 도착합니다.'}},
 'finance': {'b': {'product':'bond','phrase':'이 상품은 원금 손실이 발생할 수 있고, 중도 해지 시 원금보다 적게 돌려받을 수 있습니다. 표시된 수익률은 보장되지 않습니다.','mismatch':'b'}, 'multi': {'explain':['e1','e2','e3','e4']}},
}

with sync_playwright() as pw:
    b = pw.chromium.launch()

    def newpage(w, h):
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2)
        p = ctx.new_page()
        p.on('console', lambda m: errs.append('CONSOLE ' + m.type + ': ' + m.text) if m.type in ('error',) else None)
        p.on('pageerror', lambda e: errs.append('PAGEERROR: ' + str(e)))
        return p

    # ── 1. 모바일: 모든 직무 6일차 워크숍 플레이 ──
    for jid, ans in W.items():
        p = newpage(390, 844)
        p.goto(URL)
        p.evaluate("""(jid)=>localStorage.setItem('pre-ojt-v3', JSON.stringify({v:3,jobs:{[jid]:{best:[1,1,1,1,1],attempts:[1,1,1,1,1],checks:[]}}}))""", jid)
        p.reload(); p.wait_for_timeout(120)
        p.locator(f".job-card[data-job='{jid}']").click()
        p.wait_for_timeout(150)
        check(f'{jid}: 6일차 워크숍 렌더', p.locator('.ws').count() == 1)
        check(f'{jid}: 6일차 표시', '워크숍' in p.locator('.round-count').inner_text(), p.locator('.round-count').inner_text())
        typ = p.evaluate("(jid)=>WORKSHOP_ROUNDS[jid][0].type", jid)

        if typ == 'decompose_write':
            for sid, tag in ans['match'].items():
                p.locator(f".tagbtn[data-seg='{sid}'][data-tag='{tag}']").click()
            check(f'{jid}: 분해 진행 4/4', p.locator('#ws-prog').inner_text() == '4/4', p.locator('#ws-prog').inner_text())
            for fid, txt in ans['fields'].items():
                p.fill(f".ws-input[data-f='{fid}']", fd(txt))
            p.wait_for_timeout(120)
            check(f'{jid}: 미리보기 렌더', p.locator('.ws-preview .pv').count() == 1)
            chk = p.locator('#ws-ok').inner_text()
            check(f'{jid}: 자동 점검 만점', chk.split('/')[0] == chk.split('/')[1], chk)
        else:
            for bid, val in ans['b'].items():
                sel = p.locator(f".ws-input[data-b='{bid}']")
                tag = sel.evaluate("n=>n.tagName")
                if tag == 'SELECT':
                    p.select_option(f".ws-input[data-b='{bid}']", val)
                else:
                    p.fill(f".ws-input[data-b='{bid}']", fd(val))
            for mid, opts in (ans.get('multi') or {}).items():
                for o in opts:
                    p.locator(f".ws-multi-btn[data-b='{mid}'][data-o='{o}']").click()
            p.wait_for_timeout(120)
            check(f'{jid}: 미리보기 렌더', p.locator('.ws-preview .pv-doc').count() == 1)
            pr = p.locator('#ws-prog').inner_text()
            check(f'{jid}: 항목 모두 채움', pr.split('/')[0] == pr.split('/')[1], pr)

        check(f'{jid}: 판정 버튼 활성', not p.locator('#submit').is_disabled())
        p.locator('#submit').click()
        p.wait_for_timeout(200)
        score = p.locator('.score-ring b').inner_text()
        check(f'{jid}: 100점 통과', score == '100', score)
        check(f'{jid}: 코칭 노출', p.locator('.coach').count() == 1)
        # 다음 = 리포트
        p.locator('#next').click(); p.wait_for_timeout(200)
        check(f'{jid}: 리포트 전환', p.locator('.report').count() == 1)
        rt = p.locator('.round-list').inner_text()
        check(f'{jid}: 리포트에 실전 워크숍 반영', '실전 워크숍' in rt)
        over = p.evaluate("()=>document.documentElement.scrollWidth - window.innerWidth")
        check(f'{jid}: 가로 넘침 {over}', over <= 0, over)
        p.context.close()

    # ── 2. 홈·전체 수치 ──
    p = newpage(390, 844)
    p.goto(URL); p.wait_for_timeout(200)
    stats = p.locator('.hero-stats').inner_text().replace('\n', ' ')
    check('홈 총 미션 66', '66' in stats, stats)
    p.evaluate("()=>localStorage.clear()"); p.reload(); p.wait_for_timeout(200)
    card = p.locator(".job-card[data-job='marketing']").inner_text()
    check('홈 카드에 라운드·실전 워크숍', '0/6 라운드' in card and '6일차 실전 워크숍' in card, card.replace('\n',' ')[-80:])
    p.screenshot(path='/workspace/work/pre_ojt/_shots/ws-home-390.png', full_page=True)

    # ── 3. 마이그레이션 (v2 5칸 → v3 6칸) ──
    p.evaluate("""()=>{
      localStorage.clear();
      localStorage.setItem('pre-ojt-v2', JSON.stringify({v:2,jobs:{office:{best:[0.8,1,0.9,0.7,0.6],attempts:[2,1,1,3,2],checks:[1,3]}}}));
    }""")
    p.reload(); p.wait_for_timeout(200)
    card = p.locator(".job-card[data-job='office']").inner_text()
    check('v2 기록 유지 4/6', '4/6 라운드' in card, card.replace('\n',' ')[-80:])
    mig = p.evaluate("()=>JSON.parse(localStorage.getItem('pre-ojt-v3')||'{}')")
    best = (mig.get('jobs', {}).get('office', {}) or {}).get('best')
    check('v3 저장 길이 6', isinstance(best, list) and len(best) == 6, best)
    check('앞 5칸 보존', best[:5] == [0.8, 1, 0.9, 0.7, 0.6], best)
    # 5일차(0.6)가 미통과이므로 이어서 5일차부터 — 6일차 칸은 비어 있는 채로 유지
    p.locator(".job-card[data-job='office']").click(); p.wait_for_timeout(150)
    check('v2 사용자 이어서 진입', '5일차' in p.locator('.round-count').inner_text(), p.locator('.round-count').inner_text())
    check('v2 사용자 6일차 핍 존재', p.locator('.rpip.wsd').count() == 1)
    # 5칸 모두 통과한 v2 데이터면 6일차 워크숍으로 진입
    p.evaluate("""()=>{localStorage.clear();localStorage.setItem('pre-ojt-v2', JSON.stringify({v:2,jobs:{office:{best:[0.8,1,0.9,1,0.8],attempts:[2,1,1,1,2],checks:[]}}}));}""")
    p.reload(); p.wait_for_timeout(150)
    p.locator(".job-card[data-job='office']").click(); p.wait_for_timeout(150)
    check('v2 사용자 6일차 워크숍 진입', p.locator('.ws').count() == 1 and '워크숍' in p.locator('.round-count').inner_text(), p.locator('.round-count').inner_text())
    p.context.close()

    # ── 4. 데스크톱 ──
    d = newpage(1280, 800)
    d.goto(URL); d.wait_for_timeout(200)
    d.evaluate("""()=>localStorage.setItem('pre-ojt-v3', JSON.stringify({v:3,jobs:{marketing:{best:[1,1,1,1,1],attempts:[1,1,1,1,1],checks:[]}}}))""")
    d.reload(); d.wait_for_timeout(150)
    d.locator(".job-card[data-job='marketing']").click(); d.wait_for_timeout(150)
    for sid, tag in W['marketing']['match'].items():
        d.locator(f".tagbtn[data-seg='{sid}'][data-tag='{tag}']").click()
    for fid, txt in W['marketing']['fields'].items():
        d.fill(f".ws-input[data-f='{fid}']", fd(txt))
    d.wait_for_timeout(150)
    over = d.evaluate("()=>document.documentElement.scrollWidth - window.innerWidth")
    check(f'데스크톱 가로 넘침 {over}', over <= 0, over)
    d.locator('.ws-sample').scroll_into_view_if_needed()
    d.screenshot(path='/workspace/work/pre_ojt/_shots/ws-marketing-1280.png')
    d.screenshot(path='/workspace/work/pre_ojt/_shots/ws-marketing-1280-full.png', full_page=True)
    d.locator('.ws-pv-head').scroll_into_view_if_needed()
    d.screenshot(path='/workspace/work/pre_ojt/_shots/ws-marketing-preview-1280.png')
    d.locator('#submit').click(); d.wait_for_timeout(200)
    check('데스크톱 100점', d.locator('.score-ring b').inner_text() == '100', d.locator('.score-ring b').inner_text())
    d.context.close()

    b.close()

# 모바일 대표 스크린샷은 별도 스크립트에서
print('\n--- console/page errors:', len(errs))
for e in errs[:20]:
    print('   ', e)
print('--- failures:', len(fail))
for f in fail:
    print('   ', f)
sys.exit(1 if (errs or fail) else 0)
