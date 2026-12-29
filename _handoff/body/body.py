"""네 인류의 몸을 한 그물로 빚는다: 부드럽게 이은 덩어리(SDF) → 그물 → 다른 인류의 겉면에 다시 붙이기"""
import numpy as np, sys, json
from skimage import measure
import fast_simplification as fs
V=lambda *a: np.array(a,float)
BONES=['pelvis','spine','chest','neck','head','ua','fa','hand','ua_','fa_','hand_','th','sh','ft','th_','sh_','ft_']
ARM=np.radians(48)
def lerp(a,b,t): return a+(b-a)*t
# ── 인류마다 뼈대와 살
F=dict(
 habilis=dict(pel=.60,hip=.082,knee=.325,ank=.062,chest=.835,neck=1.005,head=1.06,shx=.140,shy=.965,ua=.265,fa=.25,ha=.085,
   thigh=(.082,.047),shin=(.044,.028),calf=.034,foot=(.205,.040),arm=(.040,.032),fore=(.037,.024),delt=.050,pelv=(.125,.095,.098),abd=(.128,.15,.115),rib=(.140,.165,.118),nk=.050,trap=.048,pec=.05,lat=.04,glute=.066,musc=.55,fist=.040,
   head_s=1.0,cran=(.063,.064,.080),cpos=(0,.066,-.008),brow=.0165,browz=.058,browy=.062,muz=(.046,.043,.062),mpos=(0,.012,.060),nose=.010,nz=.105,ny=.032,chin=0.,ear=.024,jaw=.040),
 erectus=dict(pel=.89,hip=.092,knee=.485,ank=.078,chest=1.175,neck=1.395,head=1.455,shx=.172,shy=1.345,ua=.300,fa=.265,ha=.092,
   thigh=(.088,.050),shin=(.047,.031),calf=.042,foot=(.240,.043),arm=(.045,.035),fore=(.040,.026),delt=.057,pelv=(.134,.105,.098),abd=(.128,.17,.094),rib=(.158,.195,.118),nk=.050,trap=.050,pec=.062,lat=.05,glute=.078,musc=.85,fist=.044,
   head_s=1.0,cran=(.070,.076,.096),cpos=(0,.080,-.010),brow=.0165,browz=.070,browy=.079,muz=(.051,.050,.055),mpos=(0,.016,.052),nose=.0145,nz=.100,ny=.045,chin=.004,ear=.027,jaw=.048),
 heidel=dict(pel=.91,hip=.100,knee=.495,ank=.082,chest=1.205,neck=1.435,head=1.50,shx=.202,shy=1.385,ua=.310,fa=.270,ha=.098,
   thigh=(.104,.060),shin=(.056,.036),calf=.054,foot=(.262,.049),arm=(.058,.045),fore=(.052,.032),delt=.073,pelv=(.156,.112,.112),abd=(.160,.17,.114),rib=(.186,.21,.142),nk=.068,trap=.070,pec=.085,lat=.075,glute=.092,musc=1.0,fist=.052,
   head_s=1.0,cran=(.077,.086,.102),cpos=(0,.088,-.006),brow=.0170,browz=.079,browy=.088,muz=(.056,.055,.052),mpos=(0,.018,.054),nose=.0190,nz=.108,ny=.050,chin=.008,ear=.029,jaw=.056),
 sapiens=dict(pel=.955,hip=.094,knee=.520,ank=.080,chest=1.255,neck=1.485,head=1.548,shx=.182,shy=1.438,ua=.305,fa=.262,ha=.090,
   thigh=(.088,.049),shin=(.046,.030),calf=.043,foot=(.252,.043),arm=(.045,.035),fore=(.040,.025),delt=.060,pelv=(.130,.105,.096),abd=(.126,.18,.092),rib=(.164,.20,.118),nk=.050,trap=.050,pec=.066,lat=.056,glute=.074,musc=1.0,fist=.043,
   head_s=1.0,cran=(.074,.096,.094),cpos=(0,.103,-.002),brow=.0085,browz=.080,browy=.098,muz=(.045,.048,.043),mpos=(0,.022,.044),nose=.0135,nz=.104,ny=.060,chin=.0150,ear=.027,jaw=.046))
ORDER=['habilis','erectus','heidel','sapiens']
HEAD=1.09
for g_ in F.values():
    for k_ in('cran','cpos','muz','mpos'): g_[k_]=tuple(x*HEAD for x in g_[k_])
    for k_ in('brow','browz','browy','nose','nz','ny','chin','ear','jaw'): g_[k_]*=HEAD
def joints(f):
    d=V(np.sin(ARM),-np.cos(ARM),0.); J={}
    J['pelvis']=V(0,f['pel'],0); J['spine']=V(0,f['pel']+.09,.0); J['chest']=V(0,f['chest'],0.); J['neck']=V(0,f['neck'],-.012); J['head']=V(0,f['head'],.004)
    sh=V(f['shx'],f['shy'],-.01)
    for s,x in(('',1),('_',-1)):
        m=V(x,1,1); a=sh*m; e=a+d*m*f['ua']; w=e+d*m*f['fa']
        J['ua'+s],J['fa'+s],J['hand'+s]=a,e,w
        J['th'+s]=V(x*f['hip'],f['pel']-.02,0); J['sh'+s]=V(x*(f['hip']+.004),f['knee'],.006); J['ft'+s]=V(x*(f['hip']+.004),f['ank'],-.012)
    return J
# ── 덩어리들
def rcone(p,a,b,r1,r2):
    ba=b-a; l2=ba@ba; t=np.clip(((p-a)@ba)/l2,0,1); return np.linalg.norm(p-a-t[:,None]*ba,axis=1)-(r1+(r2-r1)*t)
def ell(p,c,r,R=None):
    q=p-c
    if R is not None: q=q@R
    r=np.asarray(r); k0=np.linalg.norm(q/r,axis=1); k1=np.linalg.norm(q/(r*r),axis=1); return k0*(k0-1)/np.maximum(k1,1e-9)
def smin(a,b,k): h=np.clip(k-np.abs(a-b),0,None)/k; return np.minimum(a,b)-h*h*k*.25
def rot(ax,an):
    c,s=np.cos(an),np.sin(an); return {'x':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'y':np.array([[c,0,s],[0,1,0],[-s,0,c]]),'z':np.array([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
def prims(f):
    """[뼈, 붙는 부드러움, 거리 함수]"""
    J=joints(f); P=[]; m=f['musc']
    def add(b,k,fn): P.append((b,k,fn))
    pe=J['pelvis']; ch=J['chest']; 
    add('pelvis',.05,lambda p:ell(p,pe+V(0,.005,-.006),f['pelv']))
    ab=(J['spine']+ch)/2+V(0,-.02,.004); add('spine',.06,lambda p:ell(p,ab,f['abd']))
    rb=ch+V(0,.045,-.004); add('chest',.06,lambda p:ell(p,rb,f['rib']))
    add('neck',.045,lambda p:rcone(p,J['neck']+V(0,-.05,-.012),J['head']+V(0,.045,-.008),f['nk']*1.12,f['nk']*.94))
    for s,x in(('',1),('_',-1)):
        mx=V(x,1,1); a,e,w=J['ua'+s],J['fa'+s],J['hand'+s]; d=(e-a)/np.linalg.norm(e-a); up=np.cross(d,V(0,0,1)); 
        add('chest',.05,lambda p,a=a,x=x:rcone(p,V(x*.03,f['neck']+.005,-.035),a+V(-x*.02,.0,-.02),f['trap']*.85,f['trap']*.72))  # 승모근
        add('chest',.040,lambda p,x=x:ell(p,ch+V(x*f['shx']*.47,.095,f['rib'][2]*.54),(f['shx']*.58,f['pec']*.95,.034+.009*m),rot('z',-x*.20)))  # 가슴
        add('chest',.05,lambda p,x=x:rcone(p,ch+V(x*f['shx']*.80,.075,-.045),V(x*f['abd'][0]*.66,f['pel']+.13,-.034),f['lat']*1.05,f['lat']*.50))  # 넓은등근
        add('ua'+s,.035,lambda p,a=a,d=d:ell(p,a+d*.028+V(0,.008,0),(f['delt'],f['delt']*1.12,f['delt'])))
        add('ua'+s,.035,lambda p,a=a,e=e:rcone(p,a,e,f['arm'][0]*.92,f['arm'][1]))
        q=a+d*f['ua']*.55
        add('ua'+s,.03,lambda p,q=q,d=d:rcone(p,q-d*.055+V(0,0,.014),q+d*.05+V(0,0,.014),f['arm'][0]*.62*(.8+.3*m),f['arm'][0]*.60*(.8+.3*m)))
        add('ua'+s,.03,lambda p,q=q,d=d:rcone(p,q-d*.07+V(0,0,-.016),q+d*.04+V(0,0,-.014),f['arm'][0]*.66*(.8+.3*m),f['arm'][0]*.55))
        add('fa'+s,.03,lambda p,e=e,w=w:rcone(p,e,w,f['fore'][0]*.86,f['fore'][1]))
        q2=e+d*f['fa']*.26
        add('fa'+s,.03,lambda p,q2=q2,d=d:rcone(p,q2-d*.035,q2+d*.07,f['fore'][0]*1.02,f['fore'][0]*.70))
        # 주먹: 말아 쥔 손가락 넷과 엄지
        k=f['fist']; c=w+d*k*1.25
        add('hand'+s,.018,lambda p,c=c,k=k:ell(p,c,(k*.92,k*1.02,k*.98),rot('z',x*0)))
        n=np.cross(d,V(0,0,1)); n/=np.linalg.norm(n)
        for i in range(4):
            o=c+V(0,0,1)*(i-1.5)*k*.50+d*k*.42
            add('hand'+s,.008,lambda p,o=o,k=k,n=n,d=d:rcone(p,o-n*k*.62,o+n*k*.62+d*k*.10,k*.33,k*.30))
        add('hand'+s,.012,lambda p,c=c,k=k,n=n,d=d,x=x:rcone(p,c+V(0,0,k*.75)-d*k*.55,c+V(0,0,k*.92)+d*k*.30+n*k*.25*x,k*.34,k*.28))
        # 다리
        h,kn,an=J['th'+s],J['sh'+s],J['ft'+s]
        add('th'+s,.05,lambda p,h=h,kn=kn,x=x:rcone(p,h+V(x*.006,-.02,.0),kn+V(0,.02,0),f['thigh'][0],f['thigh'][1]))
        add('th'+s,.04,lambda p,h=h,kn=kn,x=x:rcone(p,lerp(h,kn,.28)+V(x*.012,0,.028),lerp(h,kn,.72)+V(x*.004,0,.022),f['thigh'][0]*.70,f['thigh'][1]*.86))  # 앞허벅지
        add('th'+s,.03,lambda p,h=h,kn=kn,x=x:ell(p,lerp(h,kn,.86)+V(-x*.022,0,.022),(.022,.045,.024)))                                             # 안쪽넓은근
        add('th'+s,.04,lambda p,h=h,kn=kn:rcone(p,lerp(h,kn,.25)+V(0,0,-.030),lerp(h,kn,.75)+V(0,0,-.020),f['thigh'][0]*.66,f['thigh'][1]*.80))
        add('pelvis',.045,lambda p,h=h,x=x:ell(p,h+V(-x*.006,.012,-.058),(f['glute']*.98,f['glute']*1.06,f['glute']*.86)))
        add('sh'+s,.03,lambda p,kn=kn:ell(p,kn+V(0,.0,.022),(f['shin'][0]*.80,.040,.030)))
        add('sh'+s,.035,lambda p,kn=kn,an=an:rcone(p,kn,an,f['shin'][0]*.92,f['shin'][1]))
        add('sh'+s,.035,lambda p,kn=kn,an=an,x=x:rcone(p,lerp(kn,an,.14)+V(-x*.006,0,-.026),lerp(kn,an,.46)+V(0,0,-.018),f['calf']*1.02,f['calf']*.62))  # 종아리
        L,t=f['foot']; g=V(an[0],0,an[2])
        add('ft'+s,.035,lambda p,an=an,g=g,L=L,t=t:rcone(p,an+V(0,-.005,-.012),g+V(0,t*.72,-.030),f['shin'][1]*1.02,t*.80))                   # 뒤꿈치
        add('ft'+s,.035,lambda p,an=an,g=g,L=L,t=t:rcone(p,an+V(0,.0,.012),g+V(0,t*.62,L*.56),f['shin'][1]*1.02,t*.60))                        # 발등
        add('ft'+s,.022,lambda p,g=g,L=L,t=t,x=x:ell(p,g+V(x*.010,t*.55,L*.54),(t*.98,t*.55,t*1.05)))
        for i in range(5):
            tx=(-1.0+i*.52)*t*.74*x; tz=L*(.70-.020*i*i*.55)
            add('ft'+s,.009,lambda p,g=g,tx=tx,tz=tz,t=t,i=i,L=L:rcone(p,g+V(tx+x*.008,t*.42,L*.56),g+V(tx*1.12+x*.008,t*.30,tz),t*(.33 if i else .42),t*(.25 if i else .34)))
        add('head',.010,lambda p,x=x:ell(p,J['head']+V(x*(f['cran'][0]+.004),f['browy']*.80,-.010),(.010,f['ear'],f['ear']*.62),rot('y',x*.45)))
    H=J['head']; o=lambda *a:H+V(*a)
    add('head',.035,lambda p:ell(p,o(*f['cpos']),f['cran']))
    add('head',.032,lambda p:ell(p,o(*f['mpos']),f['muz']))
    add('head',.030,lambda p:rcone(p,o(0,f['mpos'][1]-.012,.02),o(0,f['mpos'][1]-.022,f['mpos'][2]+f['muz'][2]*.55),f['jaw'],f['jaw']*.62))
    add('head',.016,lambda p:rcone(p,o(-.034,f['browy'],f['browz']),o(.034,f['browy'],f['browz']),f['brow'],f['brow']))
    add('head',.014,lambda p:rcone(p,o(0,f['ny']+.022,f['nz']-.022),o(0,f['ny']-.004,f['nz']),f['nose']*.62,f['nose']))
    add('head',.014,lambda p:ell(p,o(0,f['ny']-.007,f['nz']-.010),(f['nose']*1.55,f['nose']*.80,f['nose']*1.05)))
    for x in(1,-1): add('head',.024,lambda p,x=x:ell(p,o(x*.040,f['ny']+.004,f['nz']-.046),(.026,.020,.024)))
    if f['chin']: add('head',.022,lambda p:ell(p,o(0,f['mpos'][1]-.038,f['mpos'][2]+f['muz'][2]*.70),(.026,.020,.012+f['chin']*.7)))
    add('head',.007,lambda p:rcone(p,o(-.017,f['mpos'][1]-.004,f['mpos'][2]+f['muz'][2]*.93),o(.017,f['mpos'][1]-.004,f['mpos'][2]+f['muz'][2]*.93),.0075,.0075))
    return P,J
SIDE=lambda b: 1 if b in('ua','fa','hand','th','sh','ft') else -1 if b.endswith('_') else 0
def field(P,p,f,J):
    d=None
    for b,k,fn in P:
        v=fn(p)
        d=v if d is None else smin(d,v,k)
    # 눈구멍: 그늘이 지도록 살짝 판다
    H=J['head']
    for x in(1,-1):
        c=H+V(x*.029,f['browy']-.024,f['browz']+.012); e=-ell(p,c,(.019,.0125,.020)); h=np.clip(.016-np.abs(d-e),0,None)/.016; d=np.maximum(d,e)+h*h*.004
    return d
def grad(P,p,f,J,h=.0012):
    g=np.zeros_like(p)
    for i in range(3):
        e=np.zeros(3); e[i]=h; g[:,i]=field(P,p+e,f,J)-field(P,p-e,f,J)
    return g/(2*h)
def weights(P,p):
    W=np.zeros((len(p),len(BONES)))
    D=np.full((len(p),len(BONES)),9.)
    for b,k,fn in P:
        i=BONES.index(b); D[:,i]=np.minimum(D[:,i],fn(p))
    D-=D.min(1,keepdims=True); W=np.exp(-D/.016); W[D>.07]=0
    for i,b in enumerate(BONES):
        s=SIDE(b)
        if s: W[:,i]*=np.clip(p[:,0]*s/.012+.5,0,1)
    return W/W.sum(1,keepdims=True)
def main(target=5200):
    f=F['erectus']; P,J=prims(f); h=.0085
    lo,hi=V(-.80,-.01,-.20),V(.80,1.68,.26); n=((hi-lo)/h).astype(int)+1
    ax=[lo[i]+h*np.arange(n[i]) for i in range(3)]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3)
    d=np.concatenate([field(P,c,f,J) for c in np.array_split(G,40)]).reshape(n)
    v,fa,_,_=measure.marching_cubes(d,0,spacing=(h,)*3); v+=lo
    print('원본',len(v),len(fa))
    # 머리와 손은 촘촘하게: 크게 부풀려 놓고 줄인 뒤 되돌린다
    def warp(p,k):
        q=p.copy(); m=p[:,1]>J['neck'][1]+.03; c=J['head']+V(0,.08,.02); s=1+(k-1)*np.clip((p[:,1]-J['neck'][1]-.02)/.04,0,1); return c+(q-c)*s[:,None] if k>1 else q
    H=J['head']+V(0,.08,.02); s=lambda y:1+1.5*np.clip((y-J['neck'][1]-.02)/.05,0,1)
    vv=v.copy(); k=s(v[:,1]); vv=H+(v-H)*k[:,None]; tag=np.arange(len(v))
    v2,f2=fs.simplify(vv.astype(np.float32),fa.astype(np.int32),target_count=target*2,agg=4)
    from scipy.spatial import cKDTree
    _,ix=cKDTree(vv).query(v2); base=v[ix]; f2=f2[:, [0,1,2]]
    print('줄임',len(base),len(f2))
    W=weights(P,base)
    # 살이 접히는 자리가 찢어지지 않게 뼈의 몫을 이웃과 섞는다
    for it in range(7):
        acc=np.zeros_like(W); cnt=np.zeros(len(W))
        for a,b in((0,1),(1,2),(2,0)):
            np.add.at(acc,f2[:,a],W[f2[:,b]]); np.add.at(cnt,f2[:,a],1); np.add.at(acc,f2[:,b],W[f2[:,a]]); np.add.at(cnt,f2[:,b],1)
        W=.5*W+.5*acc/np.maximum(cnt,1)[:,None]
    # 뼈마다 자리와 크기를 옮긴 뒤, 그 인류의 겉면에 붙인다
    out={}; JS={}
    seg={'pelvis':('pelvis','spine'),'spine':('spine','chest'),'chest':('chest','neck'),'neck':('neck','head')}
    chain={'ua':'fa','fa':'hand','th':'sh','sh':'ft'}
    for name in ORDER:
        g=F[name]; Q,K=prims(g); pos=np.zeros_like(base)
        for i,b in enumerate(BONES):
            w=W[:,i:i+1]
            if not w.any(): continue
            core=b.rstrip('_'); sfx=b[len(core):]
            nxt=seg.get(core,(None,None))[1] or (chain.get(core) and chain[core]+sfx)
            r={'pelvis':g['pelv'][0]/f['pelv'][0],'spine':g['abd'][0]/f['abd'][0],'chest':g['rib'][0]/f['rib'][0],'neck':g['nk']/f['nk'],'head':g['cran'][0]/f['cran'][0],'ua':g['arm'][0]/f['arm'][0],'fa':g['fore'][0]/f['fore'][0],'hand':g['fist']/f['fist'],'th':g['thigh'][0]/f['thigh'][0],'sh':g['shin'][0]/f['shin'][0],'ft':g['foot'][0]/f['foot'][0]}[core]
            q=base-J[b]
            if nxt:
                a0=J[nxt]-J[b]; a1=K[nxt]-K[b]; L0,L1=np.linalg.norm(a0),np.linalg.norm(a1); u0=a0/L0; u1=a1/L1; t=q@u0; pos+=w*(K[b]+np.outer(t*L1/L0,u1)+(q-np.outer(t,u0))*r)
            else: pos+=w*(K[b]+q*r)
        for it in range(9):
            dd=field(Q,pos,g,K); n_=grad(Q,pos,g,K); l=np.linalg.norm(n_,axis=1,keepdims=True)+1e-9
            step=np.clip(dd,-.02,.02)[:,None]*(n_/l)*(.55 if it<5 else .9)
            pos-=step
            if it<6: # 그물이 뭉치지 않게 고루 편다
                acc=np.zeros_like(pos); cnt=np.zeros(len(pos))
                for a,b in((0,1),(1,2),(2,0)):
                    np.add.at(acc,f2[:,a],pos[f2[:,b]]); np.add.at(cnt,f2[:,a],1); np.add.at(acc,f2[:,b],pos[f2[:,a]]); np.add.at(cnt,f2[:,b],1)
                av=acc/np.maximum(cnt,1)[:,None]; nn=n_/l; de=av-pos; pos+=.35*(de-(de*nn).sum(1,keepdims=True)*nn)
        out[name]=pos; JS[name]=np.array([K[b] for b in BONES]); print(name,'남은 틈',np.abs(field(Q,pos,g,K)).max().round(4))
    # 칠할 곳: r 얼굴 · g 천으로 가린 곳 · b 손발바닥 · a 살의 골
    s_=F['sapiens']; Q,K=prims(s_); p=out['sapiens']; n_=grad(Q,p,s_,K); n_/=np.linalg.norm(n_,axis=1,keepdims=True)
    H=K['head']; face=np.clip((p[:,2]-H[2]-.028)/.03,0,1)*np.clip((p[:,1]-H[1]+.03)/.03,0,1)*np.clip((H[1]+.135-p[:,1])/.02,0,1)
    cloth=np.clip(1-np.abs(p[:,1]-(s_['pel']-.035))/.125*1.0,0,1); cloth=np.clip(cloth*4,0,1)*(np.abs(p[:,0])<.26)
    wh=W[:,[7,10]].sum(1); wf=W[:,[13,16]].sum(1); palm=np.clip(wh*1.2,0,1)*.7+np.clip(wf,0,1)*np.clip(-n_[:,1],0,1)
    # 골: 겉면에서 조금 띄운 자리의 거리가 띄운 만큼보다 짧으면 옆에 살이 있다
    e=.022; crease=np.clip(1-field(Q,p+n_*e,s_,K)/e,0,1)
    M=np.stack([face,cloth,palm,np.clip(crease*1.6,0,1)],1)
    ix4=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,ix4,1); w4/=w4.sum(1,keepdims=True)
    np.savez(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/body.npz',f=f2,ix=ix4,w=w4,m=M,J=np.stack([JS[n] for n in ORDER]),P=np.stack([out[n] for n in ORDER]))
if __name__=='__main__': main(int(sys.argv[1]) if len(sys.argv)>1 else 5200)
