import os; H=os.path.dirname(os.path.abspath(__file__))+'/'
import numpy as np, base64, json, zlib
d=np.load(H+'body.npz'); P,J,f,ix,w,m=[d[k] for k in('P','J','f','ix','w','m')]
S=15000
q=np.round(P*S).astype('<i2')               # 4 x n x 3
W=np.round(w*255).astype(np.uint8)
# 꼭짓점을 쓰는 차례로 다시 늘어놓으면 꾸러미가 작아진다
order=np.full(P.shape[1],-1); k=0
for v in f.reshape(-1):
    if order[v]<0: order[v]=k; k+=1
inv=np.argsort(order); f=order[f]
q=q[:,inv]; ix=ix[inv]; W=W[inv]; M=np.round(m[inv]*255).astype(np.uint8)
raw=b''.join([q.tobytes(),ix.astype(np.uint8).tobytes(),W.tobytes(),M.tobytes(),f.astype('<u2').tobytes()])
s=base64.b64encode(raw).decode()
open(H+'body.js','w').write("  /** 네 인류의 몸 (꼭짓점 %d · 면 %d). 같은 그물의 네 모습이라 사이를 이으면 몸이 끊김 없이 변한다 — 손댈 일 없는 데이터 */\n  const BODY = { n: %d, m: %d, unit: %d, joints: %s,\n    data: '%s' };\n"%(P.shape[1],len(f),P.shape[1],len(f),S,json.dumps(np.round(J,4).tolist(),separators=(',',':')),s))
print(P.shape[1],len(f),len(raw),len(s),'gz',len(zlib.compress(raw,9)))
