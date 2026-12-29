"""연출 묶음(거인)을 index.html 에 끼워 넣는다"""
import sys,os; W=os.path.dirname(os.path.abspath(__file__))+'/'; sys.path.insert(0,W)
from pt import Doc
d=Doc()
body=''.join(open(W+f,encoding='utf-8').read() for f in ['g_head.js','g_newton.js','body/body.js','g_runner.js','g_darwin.js','g_gogh.js','g_foot.js'] if os.path.exists(W+f))
A='/* =====================================================================\n   거인 —'; B='/* ---------- 결과 ---------- */\n'
i=d.t.find(A); j=d.t.index(B)
d.t=d.t[:i if i>=0 else j]+body+d.t[j:]
d.save()
