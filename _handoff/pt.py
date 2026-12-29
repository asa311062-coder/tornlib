"""index.html 고치기 도우미: 한 곳만 맞는지 확인하고 바꾼다"""
import os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P=R+'/index.html'
class Doc:
    def __init__(s): s.t=open(P,encoding='utf-8',newline='').read()
    def sub(s,a,b,n=1):
        c=s.t.count(a)
        assert c==n,(c,a[:120])
        s.t=s.t.replace(a,b)
    def after(s,a,b): s.sub(a,a+b)
    def before(s,a,b): s.sub(a,b+a)
    def save(s):
        open(P,'w',encoding='utf-8',newline='').write(s.t)
        # 승률판의 전투 엔진은 게임 파일의 것과 두 줄만 다르다
        i=s.t.index('/* =====================================================================\n   스토리브레이커 — 규칙 엔진'); j=s.t.index('</script>',i)
        e=s.t[i:j]
        e=e.replace('(function (root) {\n  \'use strict\';\n','(function initBattleEngine(root) {\n  \'use strict\';\n  if (typeof window !== "undefined" && location.protocol === "file:") root.localBattleEngine = initBattleEngine;\n',1)
        open(R+'/balance/engine.js','w',encoding='utf-8',newline='').write(e)
