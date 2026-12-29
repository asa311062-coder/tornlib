
  /* #####################################################################
     다윈 — 줄기
     ##################################################################### */
  /** 시대를 가르는 앞줄: 달려가는 앞쪽(+z)에서 새 시대가 밀려와 뒤로 지나간다. 돌려주는 값은 네 시대의 몫 */
  const ERA = `uniform vec3 fr; vec4 era(float z){ vec3 s=smoothstep(-.8,.8,vec3(z)-fr); return vec4(1.-s.x,s.x*(1.-s.y),s.y*(1.-s.z),s.z); } float seam(float z){ vec3 e=(vec3(z)-fr)/.9; e=exp(-e*e); return max(e.x,max(e.y,e.z)); }`,
    HORIZON = `const vec3 H0=vec3(1.,.70,.34), H1=vec3(.46,.15,.10), H2=vec3(.74,.82,.90), H3=vec3(1.,.86,.64); vec3 hor(vec4 e){ return H0*e.x+H1*e.y+H2*e.z+H3*e.w; }`;
  /** 구간을 매끄럽게 잇는 길: keys = [[때, 값…], …] */
  const track = (K, t) => {
    let i = 0;
    while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const g = j => K[clamp(j, 0, K.length - 1)],
      [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)],
      h = c[0] - b[0],
      f = clamp((t - b[0]) / h, 0, 1),
      f2 = f * f,
      f3 = f2 * f;
    return b.slice(1).map((_, q) => {
      const y = k => k[q + 1],
        m0 = a === b ? 0 : ((y(c) - y(a)) / (c[0] - a[0])) * h,
        m1 = c === d ? 0 : ((y(d) - y(b)) / (d[0] - b[0])) * h;
      return (2 * f3 - 3 * f2 + 1) * y(b) + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * y(c) + (f3 - f2) * m1;
    });
  };

  /* ---------- 하늘: 노을의 초원 · 불타는 밤 · 눈보라 · 새벽 ---------- */
  const skyMat = U =>
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: U,
      vertexShader: COVER,
      fragmentShader: `varying vec2 v; uniform mat3 eyeM; uniform vec2 lens; uniform vec3 sunD; uniform float t,dist,blank,big,yaw; ${NOISE}${ERA}${HORIZON}
        float band(float x,float e){ return smoothstep(e-.012,e+.012,x); }
        vec3 dusk(vec3 d,float az,float el){
          vec3 c=mix(H0,vec3(.97,.44,.22),smoothstep(0.,.20,el)); c=mix(c,vec3(.62,.20,.30),smoothstep(.14,.42,el)); c=mix(c,vec3(.24,.10,.28),smoothstep(.36,.9,el));
          float s=acos(clamp(dot(d,normalize(vec3(1.,.105,.16))),-1.,1.)); c+=vec3(.9,.45,.12)*exp(-s*3.2)*.55; 
          float n=fb(vec2(az*2.6-dist*.004,el*15.))+.10*fb(vec2(az*11.,el*46.)), m=band(n,.62-.10*smoothstep(.0,.5,el)); vec3 cl=mix(vec3(.50,.16,.28),vec3(1.,.60,.30),band(fb(vec2(az*2.6-dist*.004,el*15.-.55)),.50)); c=mix(c,cl,m*smoothstep(.02,.07,el)*.9); c=mix(c,vec3(1.,.92,.62),smoothstep(.186,.178,s)*(1.-.75*step(.60,fb(vec2(az*3.,el*40.)))));
          float h=.040+.050*fb(vec2(az*3.4-dist*.006,2.)); c=mix(c,vec3(.72,.27,.22),band(h,el)); h=.012+.045*fb(vec2(az*7.-dist*.014,7.)); return mix(c,vec3(.44,.13,.17),band(h,el)); }
        vec3 fire(vec3 d,float az,float el){
          vec3 c=mix(vec3(.40,.13,.12),vec3(.10,.055,.15),smoothstep(.0,.30,el)); c=mix(c,vec3(.025,.035,.10),smoothstep(.25,.8,el));
          vec4 h=rnd(floor(vec2(az*70.,el*90.))); vec2 q=fract(vec2(az*70.,el*90.))-.5; c+=vec3(1.,.93,.82)*step(.965,h.x)*smoothstep(.16,.04,length(q))*smoothstep(.2,.5,el)*(.6+.4*sin(t*5.+h.y*30.));
          float sm=fb(vec2(az*3.-dist*.01,el*4.-t*.55)); c=mix(c,vec3(.23,.09,.10),band(sm,.55)*smoothstep(.75,.1,el)*.85);
          float f=fb(vec2(az*9.-dist*.02,el*7.-t*1.9))*.7+fb(vec2(az*24.-dist*.05,el*20.-t*3.6))*.3, fl=(.055+.20*ns(vec2(az*4.-dist*.012,t*.7)))*(.35+1.3*f)-el; c=mix(c,vec3(.80,.17,.05),band(fl,0.)); c=mix(c,vec3(1.,.50,.10),band(fl,.030)); c=mix(c,vec3(1.,.88,.44),band(fl,.066));
          float g=.010+.040*fb(vec2(az*8.-dist*.016,3.)); return mix(c,vec3(.075,.030,.055),band(g,el)); }
        vec3 snow(vec3 d,float az,float el){
          vec3 c=mix(H2,vec3(.52,.63,.78),smoothstep(0.,.35,el)); c=mix(c,vec3(.27,.36,.54),smoothstep(.25,.95,el));
          for(int i=0;i<2;i++){ float k=float(i), a=az*(2.4+1.9*k)-dist*(.003+.004*k)+k*9., r=1.-abs(2.*ns(vec2(a*1.7,k+4.))-1.), h=(.22-.09*k)*r+(.10-.03*k)*fb(vec2(a*6.,k)); float lit=band(ns(vec2(a*9.+el*30.,el*20.+k))+.45*ns(vec2(a*30.+el*70.,el*30.)),.80-.30*r); vec3 m=mix(mix(vec3(.47,.58,.75),vec3(.30,.41,.60),k),mix(vec3(.86,.92,.98),vec3(.78,.87,.97),k),lit*smoothstep(h-.16,h,el+.05)); c=mix(c,m,band(h,el)); }
          float w=fb(vec2(az*3.+t*2.4,el*9.+t*.5+az)); return mix(c,vec3(.93,.96,1.),smoothstep(.44,.72,w)*.72); }
        vec3 dawn(vec3 d,float az,float el){
          vec3 c=mix(H3,vec3(.99,.66,.52),smoothstep(0.,.18,el)); c=mix(c,vec3(.62,.50,.66),smoothstep(.14,.42,el)); c=mix(c,vec3(.17,.30,.55),smoothstep(.36,.95,el));
          float s=acos(clamp(dot(d,sunD),-1.,1.)); vec3 X=normalize(cross(sunD,vec3(0.,1.,.01))), Y=cross(X,sunD); vec2 an=normalize(vec2(dot(d,Y),dot(d,X))+1e-5); float ray=smoothstep(.40,.66,ns(an*5.3+t*.12)*.62+ns(an*13.-t*.17+40.)*.38); c=mix(c,vec3(.93,.38,.26),big*smoothstep(1.3,.25,s)*.85); c=mix(c,vec3(.34,.13,.34),big*smoothstep(.55,1.5,s)); c+=vec3(1.,.62,.26)*(exp(-s*2.6)*(.16+.50*ray)+.30*exp(-s*8.));
          float n=fb(vec2(az*2.2-dist*.003+4.,el*7.)), m=band(n,.55); vec3 cl=mix(vec3(.80,.50,.56),vec3(1.,.88,.68),band(n-.16*fb(vec2(az*5.,el*16.+2.)),.50)); c=mix(c,cl,m*smoothstep(.05,.14,el)*(1.-.75*smoothstep(.6,.2,s)));
          float sr=mix(.150,.235,big); c=mix(c,vec3(1.,.95,.78),smoothstep(sr+.004,sr-.004,s)); float h=.035+.075*fb(vec2(az*2.8-dist*.004,8.)); c=mix(c,vec3(.78,.60,.68),band(h,el)); h=.010+.055*fb(vec2(az*6.-dist*.010,1.)); return mix(c,vec3(.42,.40,.52),band(h,el)); }
        void main(){
          vec3 d=normalize(eyeM*vec3(v*lens,-1.)); float cy=cos(yaw), sy=sin(yaw), az=yaw+atan(d.x*cy-d.z*sy,d.z*cy+d.x*sy), el=d.y, z=d.z*30.+(fb(d.xy*7.+d.z*3.)-.5)*13.; vec4 e=era(z); vec3 c=vec3(0.);
          if(e.x>.002) c+=e.x*dusk(d,az,el); if(e.y>.002) c+=e.y*fire(d,az,el); if(e.z>.002) c+=e.z*snow(d,az,el); if(e.w>.002) c+=e.w*dawn(d,az,el);
          // 스쳐 지나가는 공기
          float side=1.-abs(d.z); c+=vec3(.10)*smoothstep(.80,.93,ns(vec2(az*2.2+dist*.35,el*150.)))*side; c+=vec3(1.,.80,.45)*seam(z)*.75;
          gl_FragColor=vec4(mix(c,vec3(1.),blank),1.); }`,
    });
  /* ---------- 땅과 풀, 스쳐 가는 것들 ---------- */
  const GROUND_FOG = 'vec3 fog(vec3 c,float d,vec4 e){ return mix(c,hor(e),(1.-exp(-d*.030))*(1.-.35*e.y)); }';
  const landMat = U =>
    new T.ShaderMaterial({
      uniforms: U,
      vertexShader: 'varying vec3 W; void main(){ vec4 w=modelMatrix*vec4(position,1.); W=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 W; uniform float dist,t,blank,crackR; uniform vec2 crackP; ${NOISE}${ERA}${HORIZON}${GROUND_FOG}
        void main(){ vec2 p=vec2(W.x,W.z+dist); float dC=length(W-cameraPosition), j=(fb(vec2(W.x*.6,W.z*.6+t))-.5)*3.; vec4 e=era(W.z+j);
          float n=fb(vec2(p.x*.9,p.y*.42)), n2=fb(vec2(p.x*3.4,p.y*1.1)+9.), path=smoothstep(1.1,.35,abs(p.x+.35*sin(p.y*.23))), s=smoothstep(.47,.50,n+.16*(n2-.5)), s2=smoothstep(.63,.66,n2);
          vec3 a=mix(vec3(.62,.30,.15),vec3(.86,.50,.21),s); a=mix(a,vec3(.94,.63,.32),path*.75); a*=1.-.20*s2;
          vec3 b=mix(vec3(.10,.045,.065),vec3(.20,.085,.075),s); b=mix(b,vec3(.33,.14,.085),path*.7); b+=vec3(1.,.42,.10)*smoothstep(.66,.74,n2)*(.30+.35*ns(vec2(p.y,t*4.)))*.55+vec3(.55,.20,.05)*exp(-dot(W.xz,W.xz)*.16);
          vec3 c=mix(vec3(.60,.71,.87),vec3(.90,.95,1.),smoothstep(.40,.47,n+.10*n2)); c=mix(c,vec3(.78,.86,.96),path*.5); c-=vec3(.10,.07,.03)*s2;
          vec3 d=mix(vec3(.30,.38,.24),vec3(.56,.58,.30),s); d=mix(d,vec3(.87,.72,.48),path*.8); d+=vec3(.16,.13,.06)*s2;
          vec3 o=a*e.x+b*e.y+c*e.z+d*e.w; o=fog(o,dC,e); o+=vec3(1.,.78,.40)*seam(W.z+j)*.8;
          float r=length((W.xz-crackP)*vec2(1.,1.)), an=atan(W.x-crackP.x,W.z-crackP.y); float cr=smoothstep(.030,.006,abs(fract(an*1.43+.35*ns(vec2(r*4.,1.)))-.5)*r*.7)*step(r,crackR); o=mix(o,o*.25,cr);
          gl_FragColor=vec4(mix(o,vec3(1.),blank),1.); }`,
    });
  function bladesOf(n, U) {
    const g = new T.InstancedBufferGeometry(),
      R = prng(4004),
      A = new Float32Array(n * 4),
      pos = [],
      ix = [];
    for (let i = 0; i <= 3; i++) for (const s of [-1, 1]) pos.push(s, i / 3, 0);
    for (let i = 0; i < 3; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    for (let i = 0; i < n; i++) {
      const near = i % 3 === 0,
        x = near ? 0.55 + 2.6 * R() : 0.6 + 11 * R() ** 1.4;
      A.set([(i % 2 ? 1 : -1) * x, R(), R(), R()], i * 4);
    }
    g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('aS', new T.InstancedBufferAttribute(A, 4));
    g.instanceCount = n;
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: U,
        vertexShader: `attribute vec4 aS; varying float u,h; varying vec4 E; varying float D,S; uniform float dist,t; ${ERA}
          void main(){ const float L=26.; float clump=floor(aS.y*90.)/90.; float z=mod(mix(aS.y,clump+aS.z*.012,.75)*L*3.-dist,L)-L*.5; vec3 b=vec3(aS.x,0.,z); E=era(z+(aS.w-.5)*3.); S=seam(z); u=position.y; h=aS.z;
            float H=(.20+.55*aS.w*aS.w)*dot(E,vec4(1.15,.42,.16,.80))*(.55+.45*smoothstep(.4,1.6,abs(b.x)));
            H*=smoothstep(1.1,2.,length(b-cameraPosition)); float gust=sin(z*1.3+t*7.+b.x)*.5+sin(z*.6-t*4.)*.5; vec2 lean=vec2(.14*sign(b.x)*exp(-abs(z)*.5)+.08*(aS.z-.5)*4.,-.55-.20*gust-.7*E.z)*H*u*u;
            vec3 p=b+vec3(lean.x,H*u*(1.-.18*u),lean.y); vec4 q=viewMatrix*vec4(p,1.); float w=(.010+.016*aS.z)*(1.-u*.92)*(1.+.02*length(q.xyz)); q.x+=position.x*w; D=length(q.xyz); gl_Position=projectionMatrix*q; }`,
        fragmentShader: `varying float u,h,D,S; varying vec4 E; uniform float blank; ${HORIZON}${GROUND_FOG} void main(){ vec3 a=mix(vec3(.45,.17,.11),mix(vec3(.94,.60,.24),vec3(1.,.80,.42),h),u), b=mix(vec3(.05,.02,.04),vec3(.95,.38,.10),smoothstep(.55,1.,u)*h), c=mix(vec3(.45,.56,.74),vec3(.92,.96,1.),u), d=mix(vec3(.20,.29,.20),mix(vec3(.62,.66,.30),vec3(1.,.90,.55),h),u); vec3 o=a*E.x+b*E.y+c*E.z+d*E.w; o=fog(o,D,E)+vec3(1.,.8,.4)*S*.6; gl_FragColor=vec4(mix(o,vec3(1.),blank),1.); }`,
      }),
    );
    m.frustumCulled = false;
    return m;
  }
  /** 길가의 것들을 붓으로 그려 둔 그림판 (빨강 = 빛 받는 쪽, 투명도 = 모양) */
  let sceneryTex = null;
  function scenery() {
    if (sceneryTex) return sceneryTex;
    const N = 512,
      cv = document.createElement('canvas');
    cv.width = N * 4;
    cv.height = N * 2;
    const c = cv.getContext('2d'),
      R = prng(1831),
      G = x => `rgb(${x},${x},${x})`,
      at = (i, f) => {
        c.save();
        c.translate((i % 4) * N, Math.floor(i / 4) * N);
        c.beginPath();
        c.rect(3, 3, N - 6, N - 6);
        c.clip();
        f();
        c.restore();
      },
      limb = (x0, y0, x1, y1, w0, w1, col, bend = 0) => {
        const n = 14;
        c.fillStyle = col;
        c.beginPath();
        const L = Math.hypot(x1 - x0, y1 - y0) || 1,
          nx = -(y1 - y0) / L,
          ny = (x1 - x0) / L,
          P = [];
        for (let i = 0; i <= n; i++) {
          const f = i / n,
            b = Math.sin(f * Math.PI) * bend;
          P.push([mix(x0, x1, f) + nx * b, mix(y0, y1, f) + ny * b, mix(w0, w1, f) * (0.86 + 0.28 * R())]);
        }
        P.forEach(([x, y, w], i) => c[i ? 'lineTo' : 'moveTo'](x + nx * w, y + ny * w));
        P.reverse().forEach(([x, y, w]) => c.lineTo(x - nx * w, y - ny * w));
        c.fill();
      },
      puff = (x, y, rx, ry, col, n = 46, s = 1) => {
        c.fillStyle = col;
        for (let i = 0; i < n; i++) {
          const a = R() * TAU,
            r = Math.sqrt(R());
          c.beginPath();
          c.ellipse(x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r, (9 + 15 * R()) * s, (6 + 9 * R()) * s, R() * 0.6 - 0.3, 0, TAU);
          c.fill();
        }
      };
    // 0 우산가시나무
    at(0, () => {
      limb(256, 512, 262, 300, 15, 11, G(70), 14);
      [[262, 330, 90, 190], [262, 310, 170, 150], [262, 300, 280, 130], [262, 310, 370, 150], [262, 330, 440, 195]].forEach(([a, b, x, y]) => limb(a, b, x, y, 8, 3, G(70), 12));
      [[95, 180, 80, 24], [180, 142, 100, 26], [290, 122, 110, 26], [380, 148, 90, 25], [435, 188, 60, 20]].forEach(([x, y, a, b]) => (puff(x, y + 9, a, b, G(80), 90), puff(x + 6, y - 7, a * 0.9, b * 0.6, G(200), 60, 0.8)));
    });
    // 1 바위와 마른 떨기
    at(1, () => {
      for (const [x, w, h] of [[170, 120, 190], [330, 100, 130], [245, 90, 90]]) {
        c.fillStyle = G(80);
        c.beginPath();
        c.moveTo(x - w, 512);
        c.lineTo(x - w * 0.8, 512 - h * 0.6);
        c.lineTo(x - w * 0.2, 512 - h);
        c.lineTo(x + w * 0.5, 512 - h * 0.82);
        c.lineTo(x + w, 512);
        c.fill();
        c.fillStyle = G(190);
        c.beginPath();
        c.moveTo(x - w * 0.2, 512 - h);
        c.lineTo(x + w * 0.5, 512 - h * 0.82);
        c.lineTo(x + w * 0.62, 512 - h * 0.4);
        c.lineTo(x + w * 0.1, 512 - h * 0.62);
        c.fill();
      }
      for (let i = 0; i < 60; i++) limb(80 + R() * 350, 512, 40 + R() * 430, 330 + R() * 90, 2.4, 0.6, G(R() < 0.4 ? 190 : 90), 8);
    });
    // 2 불타는 나무 (255 에 가까운 곳은 불길)
    at(2, () => {
      const fl = (x, y, s) => {
        for (const [k, col] of [[1, 215], [0.66, 235], [0.36, 255]]) {
          c.fillStyle = G(col);
          c.beginPath();
          c.moveTo(x - 24 * s * k, y);
          c.bezierCurveTo(x - 30 * s * k, y - 44 * s * k, x - 4 * s, y - 50 * s * k, x + 5 * s, y - 104 * s * k);
          c.bezierCurveTo(x + 14 * s * k, y - 58 * s * k, x + 30 * s * k, y - 40 * s * k, x + 22 * s * k, y);
          c.fill();
        }
      };
      const go = (x, y, a, l, w, d) => {
        const X = x + Math.sin(a) * l,
          Y = y - Math.cos(a) * l;
        limb(x, y, X, Y, w, w * 0.66, G(26), 6);
        if (d > 0) for (const s of [-0.5, 0.42]) go(X, Y, a + s + (R() - 0.5) * 0.4, l * 0.74, w * 0.64, d - 1);
        if (d < 3) fl(X, Y + 12, 0.6 + 0.5 * R());
      };
      go(256, 512, 0.05, 130, 20, 4);
      for (let i = 0; i < 6; i++) fl(170 + i * 34, 512, 0.9 + 0.7 * R());
    });
    // 3 숯이 된 그루터기
    at(3, () => {
      for (let i = 0; i < 5; i++) limb(120 + i * 66, 512, 110 + i * 70 + R() * 20, 230 + R() * 190, 17, 7, G(20), 10);
      for (let i = 0; i < 9; i++) {
        c.fillStyle = G(222);
        c.beginPath();
        c.ellipse(120 + R() * 280, 330 + R() * 170, 3 + 4 * R(), 9 + 14 * R(), 0.2, 0, TAU);
        c.fill();
      }
    });
    // 4 눈 덮인 전나무
    at(4, () => {
      limb(256, 512, 256, 60, 12, 3, G(40));
      for (let i = 0; i < 9; i++) {
        const y = 70 + i * 47,
          w = 26 + i * 20;
        for (const s of [-1, 1]) {
          c.fillStyle = G(60);
          c.beginPath();
          c.moveTo(256, y - 26);
          c.quadraticCurveTo(256 + s * w * 0.6, y + 6, 256 + s * w * 1.1, y + 46);
          c.lineTo(256 + s * w * 0.5, y + 38);
          c.lineTo(256, y + 50);
          c.fill();
          c.fillStyle = G(225);
          c.beginPath();
          c.moveTo(256, y - 28);
          c.quadraticCurveTo(256 + s * w * 0.6, y + 2, 256 + s * w * 1.12, y + 44);
          c.quadraticCurveTo(256 + s * w * 0.5, y + 16, 256, y + 6);
          c.fill();
        }
      }
    });
    // 5 털매머드 (오른쪽을 본다)
    at(5, () => {
      const hump = (col, dy) => {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(60, 300 + dy);
        c.bezierCurveTo(70, 190 + dy, 180, 150 + dy, 260, 150 + dy);
        c.bezierCurveTo(300, 90 + dy, 392, 84 + dy, 410, 170 + dy);
        c.bezierCurveTo(424, 230 + dy, 420, 262 + dy, 400, 280 + dy);
        c.lineTo(350, 330 + dy);
        c.lineTo(80, 350 + dy);
        c.fill();
      };
      for (const [x, k] of [[120, 0], [190, 10], [300, 0], [350, 12]]) limb(x, 320, x + k, 500, 28, 22, G(48));
      hump(G(70), 0);
      for (let i = 0; i < 150; i++) {
        const x = 66 + R() * 320;
        limb(x, 270 + R() * 60, x - 12 - 10 * R(), 380 + R() * 60, 4, 0.7, G(R() < 0.25 ? 120 : 62), 6);
      }
      c.save();
      c.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 120; i++) {
        const x = 90 + R() * 300,
          y = 130 + R() * 60 + Math.abs(x - 270) * 0.25;
        limb(x, y, x - 16, y + 34, 3, 0.6, G(205), 4);
      }
      c.restore();
      limb(402, 230, 440, 450, 24, 9, G(70), -26);
      c.strokeStyle = G(235);
      c.lineCap = 'round';
      for (const k of [0, 1]) {
        c.lineWidth = 13 - k * 4;
        c.beginPath();
        c.moveTo(396 - k * 16, 268);
        c.bezierCurveTo(420, 400, 500, 400, 492 - k * 14, 292 - k * 10);
        c.stroke();
      }
      puff(330, 210, 24, 34, G(92), 30, 0.8);
    });
    // 6 새벽의 큰 나무
    at(6, () => {
      limb(256, 512, 250, 260, 26, 16, G(60), 10);
      for (const [x, y] of [[120, 200], [190, 130], [300, 110], [390, 190]]) limb(252, 300, x, y, 11, 4, G(60), 10);
      puff(256, 170, 190, 105, G(84), 420, 1.1);
      puff(232, 128, 160, 66, G(160), 210, 0.9);
      puff(214, 100, 120, 40, G(228), 110, 0.8);
    });
    // 7 움막과 연기
    at(7, () => {
      c.fillStyle = G(72);
      c.beginPath();
      c.moveTo(110, 512);
      c.lineTo(256, 250);
      c.lineTo(402, 512);
      c.fill();
      c.fillStyle = G(180);
      c.beginPath();
      c.moveTo(110, 512);
      c.lineTo(256, 250);
      c.lineTo(230, 512);
      c.fill();
      c.fillStyle = G(20);
      c.beginPath();
      c.moveTo(268, 512);
      c.lineTo(292, 390);
      c.lineTo(330, 512);
      c.fill();
      for (let i = -3; i <= 3; i++) limb(256, 256, 256 + i * 20, 206 - R() * 12, 5, 3, G(60));
      for (let i = 0; i < 14; i++) limb(110 + i * 20, 512, 180 + i * 11, 380, 2, 1, G(110), 3);
    });
    sceneryTex = new T.CanvasTexture(cv);
    sceneryTex.generateMipmaps = true;
    sceneryTex.minFilter = T.LinearMipmapLinearFilter;
    sceneryTex.anisotropy = 4;
    return sceneryTex;
  }
  function sceneryOf(U) {
    const R = prng(1836),
      rows = [];
    // [시대, 그림, 몇 개, 가까이, 멀리, 크기]
    for (const [e, tile, n, a, b, s] of [[0, 0, 13, 5, 24, 6], [0, 1, 12, 2.3, 9, 1.3], [1, 2, 13, 3.6, 18, 4.6], [1, 3, 10, 2.2, 9, 1.7], [2, 4, 18, 4.5, 24, 6.4], [2, 5, 7, 7, 17, 6], [2, 1, 6, 2.6, 7, 1], [3, 6, 12, 6, 26, 7.4], [3, 7, 5, 6, 12, 3.4], [3, 1, 8, 2.4, 8, 0.9]])
      for (let i = 0; i < n; i++) rows.push([(i % 2 ? 1 : -1) * mix(a, b, R() ** 1.3), (i + R() * 0.7) / n, s * (0.75 + 0.5 * R()), tile, e, R()]);
    const g = new T.InstancedBufferGeometry();
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setAttribute('aP', new T.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r.slice(0, 4))), 4));
    g.setAttribute('aE', new T.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r.slice(4, 6))), 2));
    g.instanceCount = rows.length;
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { ...U, map: F(scenery()) },
        vertexShader: `attribute vec4 aP; attribute vec2 aE; varying vec2 q; varying vec4 E; varying float D,S,z0,tile; uniform float dist,t; ${ERA}
          void main(){ const float L=84.; float slow=aP.w==5.?.72:1.; float z=mod(aP.y*L-dist*slow,L)-L*.5; E=era(z+(aE.y-.5)*4.); S=seam(z); int k=int(aE.x+.5); float w=k==0?E.x:k==1?E.y:k==2?E.z:E.w; float g=smoothstep(.35,.95,w); g=g<=0.?0.:g*(1.+.25*sin(g*3.1416)); tile=aP.w; z0=aP.y*9.;
            vec3 b=vec3(aP.x,-.02,z); vec3 r=normalize(cross(vec3(0.,1.,0.),cameraPosition-b)); float bob=aP.w==5.?.02*sin(t*9.+z0*7.):0., tilt=aP.w==5.?.03*sin(t*4.5+z0*7.):0.; float fl=aP.w==5.&&dot(r,vec3(0.,0.,1.))<0.?-1.:1.;
            vec3 p=b+r*(position.x*.5+tilt*position.y)*aP.z+vec3(0.,(position.y+bob)*aP.z*g,0.); vec2 uv0=vec2((position.x*fl*.5+.5),position.y)*.984+.008; q=vec2((mod(aP.w,4.)+uv0.x)*.25,(1.-floor(aP.w/4.)+uv0.y)*.5); vec4 c=viewMatrix*vec4(p,1.); D=length(c.xyz); gl_Position=g<=0.?vec4(9.):projectionMatrix*c; }`,
        fragmentShader: `varying vec2 q; varying vec4 E; varying float D,S,z0,tile; uniform sampler2D map; uniform float t,blank; ${NOISE}${HORIZON}${GROUND_FOG}
          void main(){ vec2 u=q; if(tile==2.) u+=vec2(.004,.006)*(vec2(ns(vec2(q.x*70.,q.y*50.-t*5.)),ns(vec2(q.x*60.+9.,q.y*44.-t*6.)))-.5)*step(.5,texture2D(map,q).r+.5); vec4 m=texture2D(map,u); if(m.a<.5) discard; float l=smoothstep(.42,.50,m.r);
            vec3 a=mix(vec3(.34,.10,.14),vec3(.80,.38,.18),l), b=mix(vec3(.05,.02,.045),vec3(.24,.09,.09),l), c=mix(vec3(.25,.33,.50),vec3(.93,.97,1.),l), d=mix(vec3(.24,.30,.30),mix(vec3(.52,.56,.34),vec3(1.,.84,.52),smoothstep(.74,.80,m.r)),l);
            if(tile==5.) c=mix(vec3(.13,.11,.17),vec3(.33,.32,.42),l)+vec3(.55,.56,.52)*smoothstep(.86,.92,m.r); vec3 o=a*E.x+b*E.y+c*E.z+d*E.w; o=fog(o,D,E);
            if(tile==2.||tile==3.){ vec3 f=mix(vec3(.95,.27,.05),vec3(1.,.60,.12),smoothstep(.86,.90,m.r)); f=mix(f,vec3(1.,.93,.55),smoothstep(.95,.98,m.r)); o=mix(o,f*(.86+.2*ns(vec2(t*9.,z0))),smoothstep(.79,.83,m.r)*step(.5,E.y)); }
            gl_FragColor=vec4(mix(o+vec3(1.,.8,.4)*S*.5,vec3(1.),blank),1.); }`,
      }),
    );
    m.frustumCulled = false;
    return m;
  }
  /** 바람에 실려 오는 것: 티끌 · 불티 · 눈 · 꽃가루 */
  function driftOf(n, U) {
    const g = new T.InstancedBufferGeometry(),
      R = prng(12);
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    g.setAttribute('aS', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, R)), 4));
    g.instanceCount = n;
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: U,
        vertexShader: `attribute vec4 aS; varying vec2 v; varying vec4 E; varying float k; uniform float dist,t,slowT; ${ERA}
          void main(){ const vec3 L=vec3(9.,4.2,14.); vec4 g=vec4(0.); vec3 p=aS.xyz*L; p.z-=dist*1.25+t*2.; float z=mod(p.z,L.z)-L.z*.5; E=era(z); p.y+=t*(-.25*E.x+1.5*E.y-1.1*E.z+.3*E.w)+.2*sin(t*3.+aS.w*30.); p.x+=.4*sin(t*1.7+aS.w*20.); p=vec3(mod(p.x,L.x)-L.x*.5,mod(p.y,L.y),z); k=aS.w;
            vec4 c=viewMatrix*vec4(p,1.); vec3 d=mat3(viewMatrix)*vec3(0.,dot(E,vec4(0.,.18,-.12,0.)),-1.); vec2 a=normalize(d.xy+1e-4); float s=(.006+.012*aS.w)*dot(E,vec4(.8,1.1,1.5,.9)), len=1.+(7.*E.z+4.*E.y+2.)*length(d.xy)*slowT; s*=smoothstep(.5,2.2,-c.z); c.xy+=a*position.x*s*len+vec2(-a.y,a.x)*position.y*s; v=position.xy; gl_Position=projectionMatrix*c; }`,
        fragmentShader: `varying vec2 v; varying vec4 E; varying float k; uniform float blank,t; void main(){ float r=length(v); if(r>1.) discard; vec3 c=vec3(1.,.82,.5)*E.x+mix(vec3(1.,.42,.08),vec3(1.,.85,.4),step(r,.5))*E.y+vec3(1.)*E.z+vec3(1.,.95,.7)*E.w; float a=dot(E,vec4(.55,1.,.92,.75))*(.55+.45*sin(t*12.+k*50.)*E.y+.45*(1.-E.y)); gl_FragColor=vec4(c,a*(1.-blank)); }`,
      }),
    );
    m.frustumCulled = false;
    return m;
  }
  /** 발이 땅을 찰 때 이는 먼지: 덩이가 부풀었다가 구멍이 나며 사라진다 */
  function puffsOf(n, U) {
    const g = new T.InstancedBufferGeometry(),
      A = new Float32Array(n * 4).fill(-99),
      B = new Float32Array(n * 4);
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
    const a = new T.InstancedBufferAttribute(A, 4),
      b = new T.InstancedBufferAttribute(B, 4);
    g.setAttribute('aP', a);
    g.setAttribute('aV', b);
    g.instanceCount = n;
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: U,
        vertexShader: `attribute vec4 aP,aV; varying vec2 v; varying float k,s; varying vec4 E; uniform float t,dist; ${ERA} void main(){ k=(t-aP.w)/(.42+.25*fract(aV.w*7.)); s=aV.w*30.; vec3 p=vec3(aP.x,aP.y,aP.z-dist)+aV.xyz*(1.-exp(-k*3.))*.5; E=era(p.z); float r=(.10+.20*fract(aV.w*13.))*(.35+1.1*sqrt(max(k,0.)))*length(aV.xyz)*.8; vec4 c=viewMatrix*vec4(p,1.); c.xy+=position.xy*r; v=position.xy; gl_Position=k<0.||k>1.?vec4(9.):projectionMatrix*c; }`,
        fragmentShader: `varying vec2 v; varying float k,s; varying vec4 E; uniform float blank; ${NOISE} void main(){ float n=fb(v*1.7+s), r=length(v)+.45*(n-.5); if(r>.82||n<k*k*.95-.10) discard; float l=step(.10,dot(v,vec2(-.35,.6))-.5*(n-.5)); vec3 c=mix(vec3(.70,.36,.22),vec3(1.,.72,.42),l)*E.x+mix(vec3(.22,.09,.09),vec3(.95,.40,.12),l)*E.y+mix(vec3(.62,.74,.92),vec3(1.),l)*E.z+mix(vec3(.70,.56,.44),vec3(1.,.90,.68),l)*E.w; gl_FragColor=vec4(mix(c,vec3(1.),blank),1.); }`,
      }),
    );
    m.frustumCulled = false;
    let i = 0;
    m.kick = (x, y, z, t, k = 1, num = 5) => {
      for (let q = 0; q < num; q++, i = (i + 1) % n) {
        A.set([x + (Math.random() - 0.5) * 0.12 * k, y + 0.03, z, t + Math.random() * 0.03], i * 4);
        B.set([(Math.random() - 0.5) * 1.5 * k, (0.25 + 0.7 * Math.random()) * k, (-0.5 - 0.9 * Math.random()) * (k > 1.5 ? (Math.random() - 0.5) * 2.4 : 1) * k, Math.random()], i * 4);
      }
      a.needsUpdate = b.needsUpdate = true;
    };
    m.clear = () => (A.fill(-99), (a.needsUpdate = true));
    return m;
  }

  /* ---------- 손에 쥐는 것: 돌 · 횃불 · 창 ---------- */
  const propMat = (R, col, o = {}) =>
    new T.ShaderMaterial({
      uniforms: { ...R.U, col: F(col), glow: F(o.glow || 0) },
      vertexShader: 'varying vec3 vN,vW; varying vec2 v; void main(){ v=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vN,vW; varying vec2 v; uniform vec3 col,ghostC; uniform float ghost,glow; ${NOISE}${TOON} void main(){ if(gone>.6) discard; vec3 c=toon(col*(.82+.36*step(.5,ns(vec2(v.x*7.,v.y*60.)))),normalize(vN),vW,0.); c=mix(mix(c,col,glow),ghostC,ghost); gl_FragColor=done(c); }`,
    });
  const inked = (geo, mat, R, w = 0.007) => {
    const g = new T.Group(),
      o = new T.Mesh(
        geo,
        new T.ShaderMaterial({ side: T.BackSide, uniforms: { ...R.U, w: F(w) }, vertexShader: 'uniform float w; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normalize(normal)*w,1.); }', fragmentShader: 'uniform vec3 ghostC; uniform float ghost,gone; void main(){ if(gone>.6) discard; gl_FragColor=vec4(mix(vec3(.05,.03,.045),ghostC,ghost),1.); }' }),
      );
    g.add(new T.Mesh(geo, mat), o);
    return g;
  };
  /** 타오르는 불꽃 (만화의 불) */
  const flameQuad = R => {
    const m = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { ...R.U, drag: F(0.8), k: F(1) },
        vertexShader: 'varying vec2 v; uniform float drag,k; void main(){ v=uv; vec4 o=modelMatrix*vec4(0.,0.,0.,1.); vec4 c=viewMatrix*(o+vec4(0.,uv.y*.52*k,-uv.y*uv.y*drag*.5*k,0.)); c.x+=position.x*.42*k; gl_Position=projectionMatrix*c; }',
        fragmentShader: `varying vec2 v; uniform float t,ghost,gone,lin; uniform vec3 ghostC; ${NOISE} void main(){ vec2 p=vec2(v.x*2.-1.,v.y); p.x+=(ns(vec2(p.y*3.-t*6.,2.))-.5)*1.1*p.y; float w=.62*sqrt(max(0.,p.y+.05))*(1.-p.y)*1.7, d=w-abs(p.x)+.34*(ns(vec2(p.x*3.,p.y*4.-t*7.))-.5); if(d<0.||gone>.4) discard; vec3 c=d>.34?vec3(1.,.97,.72):d>.17?vec3(1.,.72,.18):vec3(1.,.34,.06); c=mix(c,ghostC,ghost); gl_FragColor=vec4(mix(c,pow(c,vec3(2.2))*1.25,lin),1.); }`,
      }),
    );
    m.frustumCulled = false;
    return m;
  };
  function armory(R) {
    const stone = inked(
        (() => {
          const g = new T.IcosahedronGeometry(0.072, 1),
            p = g.attributes.position,
            r = prng(3),
            k = {};
          for (let i = 0; i < p.count; i++) {
            const key = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(3)).join(),
              s = (k[key] = k[key] || 0.78 + 0.42 * r());
            p.setXYZ(i, p.getX(i) * s * 1.25, p.getY(i) * s * 0.8, p.getZ(i) * s);
          }
          g.computeVertexNormals();
          return g;
        })(),
        propMat(R, V3(0.62, 0.58, 0.55)),
        R,
      ),
      wood = V3(0.45, 0.29, 0.18),
      torch = inked(new T.CylinderGeometry(0.026, 0.017, 0.62, 9).translate(0, 0.17, 0), propMat(R, wood), R, 0.006),
      wrap = inked(new T.CylinderGeometry(0.044, 0.032, 0.15, 9).translate(0, 0.45, 0), propMat(R, V3(0.22, 0.12, 0.08)), R, 0.006),
      fl = flameQuad(R),
      spear = new T.Group(),
      shaft = inked(new T.CylinderGeometry(0.0135, 0.0165, 2.1, 8).translate(0, 0.12, 0), propMat(R, wood), R, 0.006),
      head = inked(new T.OctahedronGeometry(1, 0).scale(0.036, 0.15, 0.014).translate(0, 1.29, 0), propMat(R, V3(0.80, 0.84, 0.9)), R, 0.006),
      bind = inked(new T.CylinderGeometry(0.022, 0.022, 0.09, 8).translate(0, 1.13, 0), propMat(R, V3(0.74, 0.22, 0.12)), R, 0.005),
      feather = inked(new T.SphereGeometry(1, 6, 5).scale(0.012, 0.11, 0.03).translate(0.02, 0.98, -0.03), propMat(R, V3(0.95, 0.93, 0.86)), R, 0.004);
    fl.position.y = 0.46;
    torch.add(wrap, fl);
    spear.add(shaft, head, bind, feather);
    const kit = [stone, torch, spear];
    R.hand.add(...kit);
    R.fire = fl;
    R.spear = spear;
    /** 단계에 맞는 것만 쥔다. s: 소수 단계 */
    R.hold2 = (s, pop = 1) => {
      const i = Math.min(2, Math.round(s));
      kit.forEach((k, j) => ((k.visible = j === i), k.scale.setScalar(pop)));
      feather.visible = s > 2.5;
      return i;
    };
    return R;
  }
  /** 네 인류가 달릴 때 손에 쥔 것을 드는 쪽 */
  const carry = (s, ph) => (s < 0.5 ? V3(0, 1, 0) : s < 1.5 ? V3(-0.42, 1, 0.36 + 0.12 * Math.sin(ph * TAU)) : V3(-0.06, 0.1 + 0.1 * Math.sin(ph * TAU), 1));

  /* ---------- 가지 치는 줄기: 노트의 스케치이자, 판을 가르는 금 ---------- */
  /** paths: [[점…], 굵기, 시작 거리] → 띠 하나로 엮는다. 점은 [x, y, z] */
  function ribbons(paths, mat, order) {
    const P = [],
      N = [],
      S = [],
      I = [];
    let far = 0;
    for (const [pts, w0, w1, d0] of paths) {
      let d = d0;
      const at = P.length / 3;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)],
          b = pts[Math.min(pts.length - 1, i + 1)],
          t0 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        if (i) d += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
        for (const s of [-1, 1]) {
          P.push(...p);
          N.push(...t0, mix(w0, w1, i / (pts.length - 1)));
          S.push(s, d);
        }
        if (i) I.push(at + i * 2 - 2, at + i * 2 - 1, at + i * 2, at + i * 2 - 1, at + i * 2 + 1, at + i * 2);
      });
      far = Math.max(far, d);
    }
    const g = new T.BufferGeometry();
    g.setIndex(I);
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('aD', new T.Float32BufferAttribute(N, 4));
    g.setAttribute('aS', new T.Float32BufferAttribute(S, 2));
    const m = mesh(g, mat, order);
    m.far = far;
    return m;
  }
  const RIB = up => `attribute vec4 aD; attribute vec2 aS; varying vec2 v; varying float w0; uniform float fat; void main(){ vec3 n=normalize(cross(aD.xyz,vec3(${up}))+1e-6); v=aS; w0=aD.w; gl_Position=projectionMatrix*modelViewMatrix*vec4(position+n*aS.x*aD.w*fat,1.); }`;
  /** 펜으로 그은 줄 */
  const penMat = () =>
    fxMat({ grow: F(0), fat: F(1), ink: F(V3(0.13, 0.085, 0.07)) }, 'varying float w0; uniform float grow; uniform vec3 ink; void main(){ if(v.y>grow) discard; float e=abs(v.x)+.55*(ns(vec2(v.y*60.,v.x*2.))-.5), wet=exp(-(grow-v.y)*7.); if(e>.80) discard; gl_FragColor=vec4(mix(ink*(.9+.5*ns(vec2(v.y*24.,3.))),vec3(.02,.015,.05),wet),a); }', {
      add: false,
      depth: false,
      vert: RIB('0.,0.,1.'),
    });
  /** 판을 가르며 자라는 줄기: 속은 검고 가장자리는 빛난다 */
  const riftMat = () =>
    fxMat({ grow: F(0), fat: F(1), hot: F(1) }, 'varying float w0; uniform float grow,hot; void main(){ if(v.y>grow) discard; float e=abs(v.x)+.40*(ns(vec2(v.y*9.,1.))-.5)+.25*(ns(vec2(v.y*30.,v.x))-.5), tip=exp(-(grow-v.y)*1.6); if(e>1.) discard; float core=smoothstep(.62,.50,e), rim=smoothstep(.50,.62,e)*smoothstep(1.,.72,e); vec3 c=mix(vec3(.02,.012,.010),vec3(2.6,1.15,.28)*(1.+2.*tip),rim*hot)+vec3(3.,1.6,.5)*core*(tip*.8+.35*hot*ns(vec2(v.y*5.-t*3.,2.))); gl_FragColor=vec4(c,a*max(core,rim)); }', {
      add: false,
      vert: RIB('0.,1.,0.'),
    });
  /** 뿌리에서 가지 끝까지 저절로 갈라지는 나무 (화면 자리) */
  function treeOf(seed, x0, y0, len, depth = 5, a0 = 0, k = 1) {
    const R = prng(seed),
      out = [],
      tips = [];
    const go = (x, y, a, l, w, d, at) => {
      const pts = [],
        b = (R() - 0.5) * 0.5;
      let X = x,
        Y = y,
        A = a;
      for (let i = 0; i <= 8; i++) {
        pts.push([X, Y, 0]);
        A += b / 8 + (R() - 0.5) * 0.1;
        X += (Math.sin(A) * l) / 8;
        Y += (Math.cos(A) * l) / 8;
      }
      const e = pts[8];
      out.push([pts, w, w * 0.72, at]);
      if (!d) return tips.push([e[0], e[1], at + l, A]);
      const n = d > 3 || R() < 0.72 ? 2 : 3;
      for (let i = 0; i < n; i++) go(e[0], e[1], A + (n === 2 ? (i ? 1 : -1) * (0.36 + 0.3 * R()) : (i - 1) * 0.62) * k, l * (0.66 + 0.2 * R()), w * 0.7, d - 1, at + l);
    };
    go(x0, y0, a0, len, 0.0115, depth, 0);
    return { paths: out, tips };
  }
  /** 종이: 물든 자국과 옅은 결, 멀리 비치는 뒷장의 글씨 */
  const PAPER = `vec3 page(vec2 p){ float f=fb(p*2.2+3.), g=ns(p*vec2(160.,150.)), l=ns(vec2(p.x*24.,p.y*210.)); vec3 c=mix(vec3(.93,.86,.71),vec3(.84,.73,.54),smoothstep(.30,.85,f)); c*=.95+.05*g+.03*l; float st=length(p-vec2(.72,-.46))+.03*fb(p*6.); c*=1.-.13*smoothstep(.020,.0,abs(st-.30))-.05*smoothstep(.31,.28,st);
      // 뒷장에서 비치는 글씨 줄
      float y=p.y*9.+.12*ns(vec2(p.x*2.,floor(p.y*9.))), r=fract(y), ln=floor(y), w=step(.30,ns(vec2(p.x*7.+ln*5.,ln))); float s=abs(r-.5-.20*(ns(vec2(p.x*42.+ln*9.,ln*3.))-.5)*2.); c*=1.-.10*smoothstep(.10,.03,s)*w*step(.2,ns(vec2(ln*3.7,8.))); return c; }`;

  /* ---------- 새 떼: 갈라파고스의 핀치. 몸 · 날개 · 부리를 한 번에 그린다 ---------- */
  let finchGeo = null;
  function finches(n, o = {}) {
    if (!finchGeo) {
      const P = [],
        N = [],
        K = [],
        add = (g, f, kind) => {
          g = g.index ? g.toNonIndexed() : g;
          f && f(g);
          g.computeVertexNormals();
          P.push(...g.attributes.position.array);
          N.push(...g.attributes.normal.array);
          for (let i = 0; i < g.attributes.position.count; i++) K.push(kind);
        };
      add(new T.SphereGeometry(0.3, 12, 8), g => g.scale(0.72, 0.74, 1.25), 0);
      add(new T.SphereGeometry(0.21, 10, 8), g => g.translate(0, 0.16, 0.36), 0);
      add(new T.ConeGeometry(0.115, 0.26, 8), g => g.rotateX(Math.PI / 2).translate(0, 0.13, 0.62), 3);
      add(new T.BoxGeometry(0.2, 0.03, 0.42), g => g.translate(0, 0.02, -0.55), 4);
      for (const s of [-1, 1]) {
        const w = new T.PlaneGeometry(0.95, 0.5, 5, 1).rotateX(-Math.PI / 2).translate(s * 0.55, 0.06, -0.02),
          q = w.attributes.position;
        for (let i = 0; i < q.count; i++) {
          const x = Math.abs(q.getX(i)) / 1.02;
          q.setZ(i, q.getZ(i) * (1.1 - 0.75 * x * x) - 0.22 * x * x);
        }
        add(w, null, s < 0 ? 1 : 2);
      }
      finchGeo = [P, N, K];
    }
    const g = new T.InstancedBufferGeometry(),
      A = new Float32Array(n * 4),
      B = new Float32Array(n * 4),
      R = prng(1835);
    g.setAttribute('position', new T.Float32BufferAttribute(finchGeo[0], 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(finchGeo[1], 3));
    g.setAttribute('kind', new T.Float32BufferAttribute(finchGeo[2], 1));
    const a = new T.InstancedBufferAttribute(A, 4),
      b = new T.InstancedBufferAttribute(B, 4);
    g.setAttribute('aP', a);
    g.setAttribute('aD', b);
    g.setAttribute('aK', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => [[0.55, 1.5], [1.35, 1], [0.8, 0.75], [1.05, 1.35]][i % 4].concat(R(), R())).flat()), 4));
    g.instanceCount = n;
    const m = mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        transparent: true,
        uniforms: { uN: F(noiseTex), lin: F(o.lin || 0), inkish: F(o.ink || 0), a: F(1) },
        vertexShader: `attribute vec4 aP,aD,aK; attribute float kind; varying vec3 vN; varying float k,h,x0; void main(){ vec3 p=position,n=normal; if(kind==3.){ p.xy=(p.xy-vec2(0.,.13))*aK.x+vec2(0.,.13); p.z=.5+(p.z-.5)*aK.y; }
          float s=kind==1.?-1.:1.; x0=abs(p.x); if(kind==1.||kind==2.){ float f=sin(aD.w), an=f*1.05-.12, x=abs(p.x), c=cos(an*(.55+.45*x)), q=sin(an*(.55+.45*x)); p=vec3(s*x*c,p.y+x*q,p.z); n=normalize(vec3(-s*q,c,0.)); }
          vec3 Z=normalize(aD.xyz+1e-5), X=normalize(cross(vec3(0.,1.,0.),Z)+1e-5), Y=cross(Z,X); mat3 M=mat3(X,Y,Z); vN=M*n; k=kind; h=aK.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(aP.xyz+M*p*aP.w,1.); }`,
        fragmentShader: `varying vec3 vN; varying float k,h,x0; uniform float lin,inkish; void main(){ vec3 b=k==0.?mix(vec3(.62,.47,.32),vec3(.27,.23,.26),step(.6,h)):k==3.?vec3(1.,.66,.22):mix(mix(vec3(.50,.36,.25),vec3(.24,.21,.25),step(.6,h)),vec3(.95,.80,.58),step(.60,x0)*step(k,2.5)); vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.); float d=dot(n,normalize(vec3(.35,.8,.45))); vec3 c=b*(d>.25?vec3(1.25,1.15,1.):d>-.25?vec3(.8,.7,.7):vec3(.45,.38,.45)); c=mix(c,mix(vec3(.10,.07,.06),vec3(.34,.24,.18),step(.25,d)),inkish); gl_FragColor=vec4(mix(c,pow(c,vec3(2.2))*.95,lin),1.); }`,
      }),
      o.order || 12,
    );
    /** i 번째 새를 놓는다 */
    m.put = (i, p, d, s, flap) => {
      A.set([p.x, p.y, p.z, s], i * 4);
      B.set([d.x, d.y, d.z, flap], i * 4);
      a.needsUpdate = b.needsUpdate = true;
    };
    return m;
  }

  /* ---------- 네 시대가 이어진 한 줄기 땅 ---------- */
  let epochs = null;
  function epoch() {
    if (epochs) return epochs;
    const sc = new T.Scene(),
      eye = new T.PerspectiveCamera(34, 1, 0.06, 160),
      U = { uN: F(noiseTex), t: F(0), dist: F(0), fr: F(V3(1e3, 1e3, 1e3)), eyeM: F(new T.Matrix3()), lens: F(V2(1, 1)), sunD: F(V3(0, 0.12, 1).normalize()), blank: F(0), crackR: F(0), crackP: F(V2(0, 0)), slowT: F(1), big: F(0), yaw: F(0) },
      sky = new T.Mesh(quad, skyMat(U)),
      land = new T.Mesh(new T.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), landMat(U)),
      kin = Array.from({ length: 4 }, () => armory(makeRunner())), // 0 = 주인공, 나머지는 나란히 달리는 조상들
      grass = bladesOf(few(4200), U),
      road = sceneryOf(U),
      drift = driftOf(few(300), U),
      dustQ = puffsOf(96, U);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    sc.add(sky, land, grass, road, dustQ, drift);
    kin.forEach((k, i) => ((k.g.visible = !i), sc.add(k.g), (k.U.uN = k.U.uN)));
    // 시대마다 다른 빛 [밝은 쪽, 그늘, 짙은 그늘, 테두리, 해의 자리]
    const LIGHT = [
        [[1.16, 0.9, 0.66], [0.84, 0.47, 0.38], [0.45, 0.2, 0.26], [1.0, 0.62, 0.24], [0.62, 0.42, 0.55]],
        [[1.24, 0.74, 0.42], [0.58, 0.3, 0.34], [0.22, 0.13, 0.25], [1.0, 0.42, 0.1], [-0.55, 0.35, 0.68]],
        [[1.08, 1.06, 1.08], [0.66, 0.7, 0.88], [0.36, 0.42, 0.62], [0.72, 0.88, 1.0], [0.72, 0.55, 0.42]],
        [[1.16, 1.03, 0.86], [0.84, 0.62, 0.6], [0.5, 0.36, 0.48], [1.05, 0.86, 0.52], [-0.35, 0.5, 0.78]],
      ],
      v = V3();
    epochs = {
      sc,
      eye,
      U,
      kin,
      hero: kin[0],
      grass,
      dust: dustQ,
      road,
      drift,
      /** 사람이 서 있는 자리의 빛. e: 0..3 사이 (소수면 섞인다) */
      light(e, who = kin, gain = 1) {
        const i = Math.min(2, Math.floor(e)),
          f = e - i;
        for (const k of who) {
          ['lit', 'mid', 'dark', 'rimC', 'sun'].forEach((n, q) => k.U[n].value.set(...[0, 1, 2].map(c => mix(LIGHT[i][q][c], LIGHT[i + 1][q][c], f))));
          k.U.sun.value.normalize();
          k.U.rim.value = gain;
        }
      },
      /** 카메라: 보는 곳에서 th 도 돌아선 자리, d 만큼 떨어져, y 높이에서 */
      look(p, at, fov, roll = 0) {
        eye.position.copy(p);
        eye.up.set(0, 1, 0);
        eye.lookAt(at);
        eye.rotateZ(roll);
        eye.fov = fov;
        eye.updateMatrixWorld();
        eye.aspect = Screen.asp.value || camera.aspect;
        U.eyeM.value.setFromMatrix4(eye.matrixWorld);
        // 하늘 무늬의 이음매는 언제나 카메라 등 뒤에
        const y = Math.atan2(at.x - p.x, at.z - p.z);
        U.yaw.value += Math.atan2(Math.sin(y - U.yaw.value), Math.cos(y - U.yaw.value));
        const k = Math.tan((fov * DEG) / 2);
        U.lens.value.set(k * eye.aspect, k);
        for (const h of kin) h.U.flex.value = eye.aspect;
      },
      tick(t, dist) {
        U.t.value = t;
        U.dist.value = dist;
        for (const h of kin) h.U.t.value = t;
      },
    };
    v.set(0, 0, 0);
    return epochs;
  }

  /** 컷신을 비추는 막: 종이 → 잉크가 번지며 그 안의 세계가 열린다 → 흑백 임팩트 프레임 */
  const reelMat = w =>
    flat(
      { m: Screen.now, w, paper: F(0), open: F(-1), O: F(V2(0, 0)), glow: F(1), zoom: F(0), Z: F(V2(0, 0)), hit: F(0), neg: F(0), flash: F(0), rush: F(0), tint: F(0), seed: F(0) },
      `uniform sampler2D m,w; uniform float asp,paper,open,glow,zoom,hit,neg,flash,rush,tint,seed; uniform vec2 O,Z,px; ${LUM}${PAPER}
      void main(){ vec2 p=v*vec2(asp,1.); vec2 u=v*.5+.5; vec3 o=texture2D(m,u).rgb;
        if(paper>0.){ float f=fb(p*3.)+.35*ns(p*22.); float k=smoothstep(0.,.03,paper*1.5-f-.15*length(p)); vec3 pg=page(p*(1.-.0)); pg*=1.-.34*pow(length(v*vec2(.72,.8)),3.); o=mix(o,pg,k); }
        float r=length(p-O), e=open+.16*(fb(p*3.6+seed)-.5)*min(1.,open*3.+.2)+.05*(ns(p*26.)-.5)*step(0.,open);
        if(open>-.5 && r<e+.05){
          vec3 c; vec2 z=(Z/vec2(asp,1.))*.5+.5; if(zoom>0.){ c=vec3(0.); float j=ns(gl_FragCoord.xy*1.31+t*50.); for(int i=0;i<8;i++) c+=texture2D(w,mix(u,z,zoom*(float(i)+j)/8.)).rgb; c/=8.; } else c=texture2D(w,u).rgb;
          vec3 g=vec3(0.); for(int i=0;i<10;i++){ float a=float(i)*2.4, q=.010+.0055*float(i); vec3 s=texture2D(w,u+vec2(cos(a)/asp,sin(a))*q).rgb; g+=s*smoothstep(.80,1.05,lum(s)); } c+=g*.026*glow*(1.-.6*lum(c)); 
          c*=1.-.32*pow(length(v*vec2(.70,.80)),3.);
          // 화면 가운데로 쏠리는 선
          float an=atan(p.y-Z.y,p.x-Z.x), q=ns(vec2(an*38.,floor(t*24.)))*.7+ns(vec2(an*90.,floor(t*24.)+7.))*.3, l=smoothstep(.72,.80,q)*smoothstep(.45,1.15,length(p-Z)); c=mix(c,vec3(1.),l*rush);
          if(hit>0.){ float b=smoothstep(.50,.54,lum(c)); float k=smoothstep(.60,.63,ns(vec2(an*26.,seed))*.75+ns(vec2(an*71.,seed+3.))*.35)*smoothstep(.30,.95,length(p-Z)+.25*ns(vec2(an*30.,seed))); float x=clamp(b-k,0.,1.); x=mix(x,1.-x,neg); c=mix(c,mix(vec3(.035,.02,.03),mix(vec3(1.,.985,.95),vec3(.86,.16,.07),tint),x),hit); }
          float edge=smoothstep(e,e-.02,r); o=mix(vec3(.06,.035,.03),c,edge); }
        else if(open>-.5) o=mix(o,vec3(.10,.06,.045),smoothstep(e+.075,e+.05,r));
        gl_FragColor=vec4(mix(o,vec3(1.,.985,.95),flash),1.); }`,
      { vert: COVER },
    );

  const UPV = V3(0, 1, 0);
  const RUN = 640; // 걸음 한 고리(두 걸음)의 시간
  /** 던지기 · 뛰어오르기의 자세 (도) */
  const POSE = {
    stamp: { lean: 30, curl: 16, look: -34, yaw: 6, twist: 24, out: 16, armL: 62, elbowL: 60, armR: -46, elbowR: 60, hipL: 66, kneeL: 72, ankL: 10, hipR: -18, kneeR: 40, ankR: -40 },
    rise: { lean: 0, curl: -8, look: -4, yaw: -6, twist: -10, outL: 22, outR: 30, armL: 120, elbowL: 18, armR: 150, elbowR: 30, hipL: 92, kneeL: 100, ankL: -20, hipR: -16, kneeR: 24, ankR: -40, spread: 4 },
    draw: { lean: -14, curl: -24, look: 26, yaw: 18, twist: 34, outL: 14, outR: 44, armL: 72, elbowL: 10, armR: 170, elbowR: 64, hipL: 52, kneeL: 100, ankL: -30, hipR: -30, kneeR: 96, ankR: -40, spread: 8 },
    strike: { lean: 40, curl: 34, look: -46, yaw: -14, twist: -42, outL: 40, outR: 10, armL: -40, elbowL: 60, armR: 118, elbowR: 6, hipL: 40, kneeL: 96, ankL: -30, hipR: 18, kneeR: 70, ankR: -30, spread: 8 },
    hurl: { lean: -8, curl: -14, look: 8, yaw: 16, twist: 40, outL: 16, outR: 50, armL: 86, elbowL: 8, armR: 178, elbowR: 88, hipL: 46, kneeL: 18, ankL: 14, hipR: -20, kneeR: 34, ankR: -20 },
    thrown: { lean: 30, curl: 18, look: -28, yaw: -14, twist: -40, outL: 34, outR: 12, armL: -38, elbowL: 48, armR: 84, elbowR: 10, hipL: 48, kneeL: 48, ankL: 6, hipR: -26, kneeR: 34, ankR: -40 },
    lift: { lean: -14, curl: -16, look: 0, out: 14, armL: 176, elbowL: 44, armR: 176, elbowR: 44, hipL: 34, kneeL: 40, ankL: 8, hipR: -16, kneeR: 46, ankR: -26 },
    smash: { lean: 44, curl: 30, look: -40, out: 8, armL: 74, elbowL: 14, armR: 74, elbowR: 14, hipL: 58, kneeL: 72, ankL: 14, hipR: -8, kneeR: 58, ankR: -36 },
    call: { lean: -6, curl: -10, look: -6, yaw: 0, twist: 10, outL: 26, outR: 20, armL: 10, elbowL: 34, armR: 172, elbowR: 8, hipL: 12, kneeL: 8, ankL: 2, hipR: -12, kneeR: 10, ankR: 0, spread: 7 },
    whip: { lean: 18, curl: 10, look: -16, yaw: -10, twist: -34, outL: 34, outR: 34, armL: -20, elbowL: 70, armR: 92, elbowR: 14, hipL: 50, kneeL: 46, ankL: 8, hipR: -20, kneeR: 40, ankR: -30 },
  };
  const FIELDS = ['lean', 'curl', 'look', 'yaw', 'twist', 'roll', 'out', 'outL', 'outR', 'armL', 'elbowL', 'armR', 'elbowR', 'hipL', 'kneeL', 'ankL', 'hipR', 'kneeR', 'ankR', 'spread'];
  const val = (a, n) => (a[n] != null ? a[n] : n === 'outL' || n === 'outR' ? a.out || 0 : 0);
  const blend = (a, b, k) => Object.fromEntries(FIELDS.map(n => [n, mix(val(a, n), val(b, n), k)]));

  PREP.darwin = async () => {
    const W = epoch(),
      to = new T.WebGLRenderTarget(4, 4),
      A = armory(makeRunner());
    A.U.lin.value = 1;
    await Promise.all([
      brew(W.sc, W.eye, to),
      brew(rack([reelMat(F(null)), penMat(), finches(1), pageMat()]), W.eye, null),
      brew(rack([A.g, riftMat(), finches(1, { lin: 1 })]), camera, SETTINGS.low ? null : composer.renderTarget1, scene),
    ]);
    to.dispose();
  };

  /* ---------- 궁극기 「종의 기원」: 하빌리스가 달리기 시작한다. 달리는 동안 시대가 밀려오고 몸이 변한다 ---------- */
  async function originOfSpecies(c) {
    const { uv } = c,
      W = epoch(),
      { sc, eye, U, hero, kin, dust: puffs } = W,
      foes = foesOf(c),
      note = c.seg.find(e => e.t === 'origin') || { n: 0 },
      mid = middle(foes.length ? foes : [uv]),
      L = Screen.open(),
      V = L.world(sc, eye),
      q = fxQuad(reelMat(V.tex), 1),
      show = clearTable(),
      bars = film(),
      A = camera.aspect,
      tall = A < 1 ? 1.5 : A < 1.5 ? 1.12 : 1,
      // 노트의 나무
      tree = treeOf(1837, 0, -0.62, A < 1 ? 0.36 : 0.44, 4),
      pen = ribbons(tree.paths, penMat(), 2),
      tip = tree.tips.reduce((a, b) => (Math.abs(b[0]) + Math.abs(b[1] - 0.45) < Math.abs(a[0]) + Math.abs(a[1] - 0.45) ? b : a)),
      GO = 620, // 잉크가 번지며 초원이 열린다
      X = [2300, 3900, 5400], // 달리던 사람이 새 시대로 넘어가는 순간
      ALL = 5650, // 조상들이 나란히 달린다
      ONE = 6750, // 하나로 겹친다
      STAMP = 7060, // 마지막 한 발
      FLY = STAMP + 210,
      STAB = FLY + 1180,
      HIT = STAB + 210,
      END = HIT + 1750,
      swift = 7.4; // 달리는 빠르기 (m/s)
    L.g.add(q, pen);
    V.on = false;
    U.blank.value = 0;
    U.crackR.value = 0;
    U.slowT.value = 1;
    puffs.clear();
    kin.forEach((k, i) => {
      k.g.visible = !i;
      k.g.position.set(0, 0, 0);
      k.g.rotation.set(0, 0, 0);
      k.U.ghost.value = 0;
      k.U.shout.value = 0;
      k.U.gone.value = 0;
      k.line(0.0034);
      k.castOn(true);
    });
    // [때, 도는 각, 거리, 눈높이, 보는 높이, 보는 앞뒤, 화각, 기울기]
    const PATH = [
        [GO - 200, -96, 5.2, 0.5, 0.72, 0.2, 30, 0, 0],
        [GO + 700, -84, 4.0, 0.62, 0.72, 0.18, 30, 0.01, 0],
        [X[0] - 150, -62, 3.2, 0.52, 0.86, 0.1, 31, 0.03, 0],
        [X[0] + 520, -34, 3.0, 0.6, 1.02, 0.05, 32, 0.05, 0],
        [X[0] + 1080, -14, 2.7, 0.95, 1.16, 0.0, 31, 0.02, 0],
        [X[1] - 80, 30, 3.1, 0.7, 1.05, 0.0, 33, -0.05, 0],
        [X[1] + 620, 74, 3.9, 0.8, 0.95, 0.15, 32, -0.02, 0],
        [X[2] - 160, 128, 4.2, 1.35, 1.0, 0.7, 34, 0.0, 0],
        [ALL + 330, 168, 5.6, 1.32, 1.08, 1.0, 36, 0.0, 0.95],
        [ONE - 330, 226, 5.6, 1.05, 1.0, 0.4, 34, 0.02, 0.8],
        [ONE + 90, 262, 4.5, 0.62, 0.95, 0.15, 31, 0.0, 0],
        [STAMP, 268, 4.3, 0.58, 0.92, 0.12, 31, 0.0, 0],
      ],
      stageAt = t => X.reduce((s, x) => s + smooth(phase(t, x - 330, x + 420)), 0),
      eraAt = t => X.reduce((s, x) => s + smooth(phase(t, x - 90, x + 90)), 0);
    let lastStep = -1,
      dist = 0,
      lastT = 0;
    const steps = (t, ph) => {
      const n = Math.floor(ph * 2);
      if (n === lastStep) return;
      lastStep = n;
      const s = stageAt(t),
        x = n % 2 ? -0.09 : 0.09;
      puffs.kick(x, 0, dist - 0.05, t / 1000, 0.8 + 0.12 * s, 6);
      Snd.tone([[0, 110 - 8 * s], [1, 46]], 0.13, 0.42);
      Snd.hiss(900 - 120 * s, 260, 0.09, 0.26, { q: 0.7 });
      // 북이 발에 맞춰 쌓인다
      if (t > X[0] - 300) Snd.drum(0.62 + 0.16 * s);
      if (t > X[1] - 300 && n % 2) Snd.tone([[0, 150], [1, 70]], 0.16, 0.4, { at: RUN / 4000 });
      if (t > X[2] - 200) Snd.tone([[0, 240], [1, 120]], 0.08, 0.2, { at: RUN / 8000 });
    };
    const chord = (list, d, g, a = 0.5) => list.forEach(f => (Snd.tone(f, d, g, { type: 'sawtooth', lp: 900, a }), Snd.tone(f * 1.004, d, g * 0.8, { type: 'triangle', a })));
    cam(mid, 0, 5.8, 7, { y: 0.2 }, 44, 3);
    Snd.brush(1);
    Snd.room(0.7);
    const pose0 = V3(),
      look0 = V3(),
      B0 = V3();
    await play(
      L.g,
      END,
      (_, t, cue) => {
        const { u } = q,
          s = stageAt(t),
          T1 = t / 1000,
          dt = Math.min(60, t - lastT);
        lastT = t;
        u.t.value = T1;
        // ── 노트
        u.paper.value = t < HIT ? phase(t, 0, 260) : 0;
        pen.visible = t < GO + 420;
        pen.u.grow.value = pen.far * ease.inOutCubic(phase(t, 60, GO)) * 1.02;
        pen.position.set(-tip[0] * 0.25 * ease.inCubic(phase(t, 200, GO + 380)), -tip[1] * 0.25 * ease.inCubic(phase(t, 200, GO + 380)), 0);
        u.O.value.set(tip[0] + pen.position.x, tip[1] + pen.position.y);
        u.open.value = t < GO - 60 ? -1 : 3.4 * ease.inCubic(phase(t, GO - 60, GO + 560)) + 0.02;
        cue(60, () => (Snd.hiss(3400, 5200, 0.5, 0.12, { a: 0.05, q: 2 }), Snd.tone(73.4, 7, 0.16, { a: 0.6 })));
        cue(GO - 40, () => (Snd.hiss(200, 1500, 0.7, 0.4, { a: 0.4, q: 0.6 }), chord([110, 146.8, 220], 2.1, 0.045, 0.5)));
        cue(GO - 60, () => (V.on = true));
        cue(GO + 640, () => V.blind(true));
        // ── 달리기
        const slow = t > ONE ? 1 - 0.35 * phase(t, ONE, STAMP) : 1;
        if (t < STAMP) dist += (dt / 1000) * swift * (0.72 + 0.1 * s) * slow;
        else if (t > FLY && t < STAB) dist += (dt / 1000) * 1.2;
        const ph = t / RUN;
        W.tick(t < FLY ? T1 : FLY / 1000 + (t - FLY) / 1000 / (t < STAB - 330 ? 4.5 : 1.2), dist);
        U.fr.value.set(...X.map(x => ((x - t) / 1000) * (x === X[2] ? 34 : 24)));
        const e = eraAt(t),
          surge = X.reduce((a, x) => a + pulse(t, x + 40, 170), 0);
        W.light(e, kin, 0.95 + 1.6 * surge);
        hero.become(s);
        hero.hold2(s, 1 + 0.5 * X.reduce((a, x) => a + pulse(t, x + 90, 110), 0));
        hero.g.visible = true;
        hero.U.ghostC.value.set(1.25, 0.95, 0.5);
        hero.U.ghost.value = 0;
        hero.U.aura.value = 1.5 * surge + 1.6 * pulse(t, ONE + 30, 130);
        hero.U.eye.value = 0.74;
        X.forEach((x, i) =>
          cue(x - 330, () => {
            Snd.hiss(260, 3200, 0.42, 0.42, { a: 0.3, q: 0.6 });
            wait(330).then(() => {
              Snd.drum(1.5 + 0.2 * i);
              Snd.bronze([220, 196, 294][i], 0.1);
              Snd.room([0.5, 1, 0.8][i]);
              chord([[98, 146.8, 233], [87.3, 130.8, 207.7], [146.8, 220, 370]][i], [1.7, 1.6, 2.2][i], 0.05, 0.12);
              if (!i) Snd.hiss(420, 900, 1.6, 0.26, { a: 0.3, q: 0.4 });
              if (i === 1) Snd.hiss(1500, 620, 1.7, 0.34, { a: 0.3, q: 0.8 });
            });
          }),
        );
        if (t < STAMP) {
          if (t > GO - 60) steps(t, ph);
          hero.grip(carry(s, ph));
          hero.run(ph);
          const [th, d, y, ly, lz, fov, roll, lx] = track(PATH, t),
            a = th * DEG,
            D = d * mix(1, tall, 0.4 + 0.6 * Math.abs(Math.sin(a))),
            jig = 0.012 * Math.sin(ph * 2 * TAU + 0.8);
          look0.set(lx, ly + jig * 0.6, lz);
          pose0.set(lx + Math.sin(a) * D, y + jig, Math.cos(a) * D + lz * 0.4);
          pose0.x += 0.01 * Math.sin(t * 0.05);
          W.look(pose0, look0, fov, roll);
        }
        // ── 조상 셋이 옆에서 나란히 달리다가 하나로 겹친다
        const join = ease.inOutCubic(phase(t, ONE - 430, ONE));
        for (let i = 1; i < 4; i++) {
          const k = kin[i],
            on = t > ALL - 260 && t < ONE + 10;
          k.g.visible = on;
          if (!on) continue;
          const st = i - 1,
            come = ease.outCubic(phase(t, ALL - 260 + i * 110, ALL + 330 + i * 110));
          k.become(st);
          k.hold2(st);
          k.grip(carry(st, ph + i * 0.17));
          k.U.ghostC.value.set(1.25, 0.98, 0.6);
          k.U.ghost.value = 0;
          k.U.aura.value = Math.max(1.6 * (1 - come), 2 * smooth(phase(t, ONE - 260, ONE)));
          k.g.position.set([0, 2.35, 1.6, 0.82][i] * (1 - join), 0, mix(-6, [0, -0.5, -0.34, -0.16][i], come) * (1 - join));
          k.run(ph + i * 0.17 * (1 - join));
        }
        cue(ALL, () => chord([146.8, 185, 293.7], 1.4, 0.05, 0.2));
        cue(ONE - 330, () => Snd.hiss(300, 5200, 0.36, 0.5, { a: 0.3, q: 0.6 }));
        cue(ONE, () => (Snd.bronze(392, 0.16), Snd.drum(2), Snd.strum([293, 440, 587, 740], 0.09, 0.02)));
        // ── 마지막 한 발
        if (t >= STAMP && t < FLY) {
          hero.hold(blend(POSE.stamp, POSE.stamp, 0));
          hero.grip(V3(-0.1, 0.35, 1));
          const k = phase(t, STAMP, FLY);
          pose0.set(-0.95 * tall, 0.13, 1.7 * tall);
          W.look(pose0, look0.set(0.02, 0.36 + 0.06 * k, 0.1), 38, 0.1);
          pose0.y += 0;
          U.crackP.value.set(0.09, 0.2);
          U.crackR.value = 2.6 * ease.outCubic(k);
        }
        cue(STAMP, () => {
          puffs.kick(0.09, 0, dist - 0.1, W.U.t.value, 1.5, 16);
          Snd.stone(1.4);
          Snd.drum(1.9);
          Snd.tone([[0, 60], [1, 26]], 0.7, 0.9);
        });
        // ── 도약: 해를 등지고, 시간이 늘어진다
        if (t >= FLY && t < HIT) {
          const k = phase(t, FLY, STAB),
            f = phase(t, STAB - 330, STAB),
            up1 = ease.outCubic(phase(k, 0, 0.62)),
            y = 1.0 + 2.1 * up1 + 0.12 * Math.sin(k * 3),
            a = blend(blend(POSE.rise, POSE.draw, smooth(phase(k, 0.12, 0.56))), POSE.strike, ease.inOutCubic(phase(t, STAB - 270, STAB - 70)));
          hero.k.lean = 0;
          B0.set(0, 0, mix(-2.6, -1.9, k));
          hero.hold(a, y - 0.35 * f, B0);
          const F0 = hero.fist(V3()),
            pose = V3(-0.95, 0.5, 0.6 * tall).lerp(V3(-0.8, 1.75, 0.55 * tall), ease.outCubic(k));
          // 찌를 때는 창끝이 화면으로 곧장 날아온다
          const cd = pose.clone().sub(F0).normalize(),
            side = V3().crossVectors(UPV, cd).normalize(),
            aim = cd.clone().addScaledVector(side, 0.2).addScaledVector(UPV, -0.12).normalize();
          hero.grip(V3(0.12, -0.28, 1).lerp(aim, smooth(phase(t, STAB - 300, STAB - 130))));
          hero.hold(a, y - 0.35 * f, B0);
          const dive = ease.inCubic(phase(t, STAB - 230, STAB + 40)),
            near = F0.clone().addScaledVector(cd, 1.78);
          pose.lerp(near, dive);
          look0.set(0, y + 0.12, B0.z).lerp(F0, 0.75 * dive);
          W.look(pose, look0, mix(mix(50, 42, k), 64, dive), mix(-0.16, 0.12, k));
          // 해는 언제나 그의 등 뒤에
          U.sunD.value.copy(look0).sub(eye.position).normalize();
          hero.U.shout.value = smooth(phase(t, STAB - 520, STAB - 380));
          u.rush.value = 0.85 * smooth(phase(t, STAB - 300, STAB - 200));
          u.zoom.value = 0.16 * f * f;
          u.Z.value.set(0, 0);
          hero.U.sun.value.set(-0.45, 0.35, 0.8).normalize();
          hero.U.rim.value = 1.5;
          hero.U.lit.value.set(1.02, 0.72, 0.5);
          hero.U.mid.value.set(0.62, 0.36, 0.36);
          hero.U.dark.value.set(0.32, 0.16, 0.27);
          hero.U.rimC.value.set(1.1, 0.8, 0.4);
          U.big.value = 1;
          U.slowT.value = 0.3;
        } else {
          U.sunD.value.set(-0.02, 0.105, 1).normalize();
          U.big.value = 0;
          u.rush.value = u.zoom.value = 0;
        }
        cue(FLY, () => {
          Snd.room(1);
          Snd.tone([[0, 220], [1, 880]], 0.9, 0.05, { a: 0.3 });
          Snd.tone(1174, 1.3, 0.035, { a: 0.1 });
        });
        cue(FLY + 420, () => (Snd.tone([[0, 58], [1, 36]], 0.2, 0.7), Snd.tone([[0, 50], [1, 32]], 0.22, 0.5, { at: 0.17 })));
        cue(STAB - 330, () => (Snd.hiss(500, 6400, 0.3, 0.8, { a: 0.26, q: 0.5 }), Snd.tone([[0, 90], [1, 420]], 0.3, 0.3, { type: 'sawtooth', lp: 1400, a: 0.2 })));
        // ── 흑백 임팩트 프레임
        const im = t >= STAB && t < HIT;
        u.hit.value = im ? 1 : 0;
        u.neg.value = im && Math.floor((t - STAB) / 52) % 2 ? 1 : 0;
        u.tint.value = im && Math.floor((t - STAB) / 52) === 2 ? 1 : 0;
        u.seed.value = im ? 11 + 7 * Math.floor((t - STAB) / 52) : 0;
        U.blank.value = im ? 1 : 0;
        if (im) (hero.U.ghostC.value.set(0, 0, 0), (hero.U.ghost.value = 1), (u.Z.value.set(0.04, -0.06)));
        cue(STAB, () => (Snd.slap(), Snd.tone([[0, 1400], [1, 90]], 0.2, 0.5, { type: 'square', lp: 2400 })));
        // ── 판으로
        cue(STAB + 60, () => {
          cam(mid, 0, 6.2, 5.6, { y: 0.1, z: 0.2 }, 44, 9);
          snapCam();
        });
        if (t >= HIT) {
          const k = (t - HIT) / 1000;
          u.open.value = -1;
          u.flash.value = 0.95 * Math.exp(-k * 30);
          u.zoom.value = 0;
        }
        cue(HIT, () => {
          V.blind(false);
          V.on = false;
          show();
          rend(mid, foes, note.n);
          Sfx.quake(2);
          Sfx.explode();
          Snd.drum(2.5);
          Snd.stone(2);
          Snd.tone([[0, 60], [1, 20]], 1.7, 1, { a: 0.003 });
          Snd.hiss(1400, 70, 1.5, 0.9, { type: 'lowpass', a: 0.004 });
          CamRig.shake(1.5);
          if (note.n) popLabel(up(mid, 1.5), `적응 ×${note.n}`, 'critl');
        });
        cue(HIT + 40, () => c.impact(null, { hitstop: 190, shake: 1.2, knock: 0.5, heavy: true, crit: true, sparkColor: [C(4, 2.2, 0.7), C(3, 1.2, 0.4)], nsparks: 26 }));
        c.extras.forEach((h, i) =>
          cue(HIT + 330 + i * 95, () => {
            const v = units[h.uid];
            if (v) (dust(v.home, 10, 0.5), Snd.stone(0.6));
            c.impact([h], { hitstop: 30, shake: 0.3, knock: 0.2 });
          }),
        );
        cue(HIT + 700, bars);
      },
      () => {
        Snd.room(0);
        L.free();
        show();
        bars();
      },
    );
    await returnHome(uv, 200);
    CamRig.reset(2.2);
  }

  /** 일격이 꽂힌 자리에서 줄기가 뻗어 나가 모든 적에게 닿는다 */
  function rend(p, foes, n) {
    const R = prng(59),
      paths = [],
      reach = foes.map(v => v.home.clone().sub(p).setY(0));
    const vein = (x, z, tx, tz, w, d0, depth) => {
      const pts = [],
        L = Math.hypot(tx - x, tz - z) || 0.1,
        nx = -(tz - z) / L,
        nz = (tx - x) / L;
      const bow = (R() - 0.5) * 0.42;
      let off = 0;
      for (let i = 0; i <= 12; i++) {
        const f = i / 12;
        off += (R() - 0.5) * 0.05 * L;
        const b = L * bow * Math.sin(f * Math.PI) + off * Math.sin(f * Math.PI) + 0.05 * L * Math.sin(f * 9 + bow * 40);
        pts.push([mix(x, tx, f) + nx * b, 0, mix(z, tz, f) + nz * b]);
      }
      paths.push([pts, w, w * 0.45, d0]);
      if (depth)
        for (const f of [0.38, 0.62, 0.86]) {
          const q = pts[Math.round(f * 12)],
            a = Math.atan2(tx - x, tz - z) + (R() < 0.5 ? -1 : 1) * (0.5 + 0.5 * R()),
            l = L * (0.28 + 0.34 * R()) + 0.35;
          vein(q[0], q[2], q[0] + Math.sin(a) * l, q[2] + Math.cos(a) * l, w * 0.55, d0 + L * f, depth - 1);
        }
    };
    reach.forEach(d => {
      const l = d.length();
      if (l > 0.5) vein(0, 0, d.x, d.z, 0.15, 0, 2);
    });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + R() * 0.5,
        l = 1.6 + 1.8 * R();
      vein(0, 0, Math.sin(a) * l, Math.cos(a) * l, 0.11, 0, 2);
    }
    const m = ribbons(paths, riftMat(), 3),
      g = stageGroup().add(m);
    g.position.copy(up(p, 0.035));
    crack(p, 4.6);
    dust(p, few(50), 1.1);
    for (let i = 0; i < 3; i++) wait(i * 80).then(() => ringBurst(up(p, 0.06), V3(0, 1, 0), C(3.4 - i * 0.7, 1.7 - i * 0.3, 0.6), 4.5 + i * 2.4, 560));
    burst(up(p, 0.2), { count: few(110), speed: 8, up: 1.1, color: [C(4, 2, 0.6), C(0.4, 0.28, 0.2), C(2.4, 1, 0.3)], size: 0.05, life: 1, gravity: 10, stretch: 0.05, jitter: 0.6 });
    foes.forEach((v, i) =>
      wait(60 + i * 40).then(() => {
        crack(v.home, 1.8 + 0.08 * n);
        dust(v.home, few(20), 0.7);
        burst(up(v.home, 0.1), { count: few(26), speed: 5, up: 1.6, color: [C(4, 2, 0.6), C(0.5, 0.35, 0.25)], size: 0.05, life: 0.8, gravity: 9, stretch: 0.05 });
      }),
    );
    return play(g, 1900, (_, t) => {
      m.u.t.value = t / 1000;
      m.u.grow.value = m.far * ease.outCubic(phase(t, 0, 420)) * 1.02;
      m.u.fat.value = 1.25 - 0.45 * phase(t, 0, 700);
      m.u.hot.value = 1.5 * (1 - 0.7 * phase(t, 300, 1500));
      m.u.a.value = 1 - smooth(phase(t, 1300, 1900));
    });
  }

  /* ---------- 판 위로 뛰쳐나온 조상 ---------- */
  const BODY_SIZE = 1.02;
  function actor(s, size = BODY_SIZE) {
    const R = armory(makeRunner());
    R.U.lin.value = 1;
    R.U.flex.value = camera.aspect;
    R.U.sun.value.set(-0.35, 0.75, 0.5).normalize();
    R.U.eye.value = 0.8;
    R.U.rimC.value.set(1.0, 0.7, 0.36);
    R.U.lit.value.set(1.15, 1.02, 0.9).multiplyScalar(s < 0.5 ? 1.25 : 1);
    R.U.mid.value.set(0.8, 0.6, 0.56).multiplyScalar(s < 0.5 ? 1.3 : 1);
    R.line(weak() ? 0.0042 : 0.003);
    R.g.scale.setScalar(size);
    R.g.traverse(o => (o.renderOrder = 6));
    R.become(s);
    R.hold2(s);
    let ph = 0,
      foot = -1;
    const at = V3(),
      old = V3();
    return Object.assign(R, {
      /** p 자리에 서서 dir 쪽을 본다 */
      stand(p, dir) {
        R.g.position.set(p.x, 0.03, p.z);
        R.g.rotation.y = Math.atan2(dir.x, dir.z);
        old.copy(p);
      },
      /** 두 점 사이를 달린다. k: 0..1 */
      dash(a, b, k, y = 0) {
        at.lerpVectors(a, b, k);
        const d = Math.hypot(at.x - old.x, at.z - old.z);
        if (d > 1e-4) R.g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        old.copy(at);
        ph += d / (2.5 * size);
        R.g.position.set(at.x, 0.03 + y, at.z);
        R.grip(carry(R.stage, ph));
        R.run(ph);
        const n = Math.floor(ph * 2);
        if (n !== foot) (foot = n), dust(up(at, 0.02), 4, 0.25), Snd.tone([[0, 130], [1, 55]], 0.09, 0.26);
      },
      /** 나타남 · 사라짐 */
      veil(k) {
        R.U.gone.value = 1 - k;
        R.U.aura.value = 1.4 * (1 - Math.abs(k * 2 - 1)) + 1.1 * (k < 1 ? 1 - k : 0);
        R.castOn(k > 0.6);
        R.g.visible = k > 0.02;
      },
      tick(t) {
        R.U.t.value = t / 1000;
      },
    });
  }
  const toward = (a, b) => b.clone().sub(a).setY(0).normalize();
  /** 잉크가 튀며 카드에서 뛰쳐나온다 */
  const leapOut = v => {
    ringBurst(up(v.home, 0.06), V3(0, 1, 0), C(1.7, 1.1, 0.5), 1.7, 380);
    burst(v.chest, { count: few(20), speed: 2.4, color: [C(0.05, 0.035, 0.03), C(1.6, 0.95, 0.4)], size: 0.05, life: 0.5, gravity: 5 });
    Snd.brush(0.7);
  };
  const oursFirst = (c, v) => c.seg.filter(e => e.t === 'hit' && !e.extra && e.uid === v.uid && e.src === c.uv.uid);

  /* ---------- 진화 0단계 「돌」: 하빌리스가 뛰쳐나가 돌로 내리찍는다 ---------- */
  async function stoneAge(c) {
    const { uv, tv } = c;
    if (!tv) return;
    const R = actor(0, 1.32),
      d = toward(uv.home, tv.home),
      A = uv.home.clone().addScaledVector(d, 0.5),
      B = tv.home.clone().addScaledVector(d, -0.95),
      GO = 130,
      UP = GO + 560,
      HIT = UP + 300,
      END = HIT + 560;
    R.stand(A, d);
    leapOut(uv);
    cam(middle([uv, tv]).lerp(tv.home, 0.45), 0, 3.7, 4.3, { y: 0.75 }, 42, 9);
    await play(
      stageGroup().add(R.g),
      END,
      (_, t, cue) => {
        R.tick(t);
        R.veil(Math.min(phase(t, 0, 240), 1 - phase(t, HIT + 260, END)));
        uv.extraRot.x = -0.2 * Math.sin(Math.PI * phase(t, 0, 420));
        if (t < UP) R.dash(A, B, ease.inOutCubic(phase(t, GO, UP)));
        else {
          const k = phase(t, UP, HIT),
            f = ease.inCubic(phase(t, HIT - 110, HIT));
          R.grip(V3(0, 1, 0));
          R.hold(blend(blend(R.pose(0.1), POSE.lift, ease.outCubic(phase(t, UP, UP + 150))), POSE.smash, f));
          R.g.position.set(B.x, 0.03 + 0.62 * Math.sin(Math.PI * Math.min(1, k)), B.z).addScaledVector(d, 0.32 * k);
        }
        cue(UP, () => Snd.hiss(500, 1700, 0.26, 0.3, { a: 0.15, q: 0.8 }));
        cue(HIT, () => {
          Snd.stone(1.3);
          Snd.slap();
          crack(tv.home, 2.3);
          dust(tv.home, few(26), 0.7);
          burst(up(tv.home, 0.5), { count: few(36), speed: 5, up: 1.4, color: [C(0.7, 0.62, 0.55), C(0.35, 0.3, 0.27)], size: 0.07, life: 0.9, gravity: 11, jitter: 0.3 });
          c.impact(null, { hitstop: 110, shake: 0.5, knock: 0.3, heavy: true, sparkColor: [C(3, 2.4, 1.6)], nsparks: 14 });
        });
      },
      () => R.free(),
    );
    await returnHome(uv, 180);
  }

  /** 땅에서 치솟는 불길 (만화의 불) */
  const pyre = (p, w, h, seed) => {
    const m = fxQuad(
      fxMat({ k: F(0), z: F(seed) }, 'uniform float k,z; void main(){ vec2 p=vec2(v.x*2.-1.,v.y); p.x+=(ns(vec2(p.y*3.4-t*4.6,z))-.5)*.9*p.y; float w=(.78*k)*pow(max(0.,1.-p.y/max(.05,k)),.75), d=w-abs(p.x)+.42*(fb(vec2(p.x*2.4+z,p.y*3.-t*3.6))-.45)*step(.02,k); if(d<0.||p.y>k*1.15) discard; vec3 c=d>.42?vec3(1.05,.82,.34):d>.20?vec3(1.0,.34,.03):vec3(.72,.075,.01); gl_FragColor=vec4(c,a); }', { add: false }),
      9,
      w,
      h,
    );
    m.position.copy(up(p, h / 2));
    m.tick2 = (t, k) => {
      m.u.t.value = t / 1000;
      m.u.k.value = k;
      m.visible = k > 0.02;
      m.quaternion.copy(camera.quaternion);
    };
    return m;
  };
  /* ---------- 진화 1단계 「불」: 에렉투스가 횃불을 들고 적진을 가로지른다. 지나간 자리마다 불기둥이 선다 ---------- */
  async function fireAge(c) {
    const { uv } = c,
      foes = foesOf(c).sort((a, b) => a.home.x - b.home.x);
    if (!foes.length) return;
    if (Math.abs(foes[0].home.x - uv.home.x) > Math.abs(foes[foes.length - 1].home.x - uv.home.x)) foes.reverse();
    const R = actor(1),
      m = middle(foes),
      d = toward(uv.home, m),
      front = v => v.home.clone().addScaledVector(d, -0.95 - 0.3 * Math.abs(v.home.z - m.z)).setY(0),
      first = front(foes[0]),
      last = front(foes[foes.length - 1]),
      side = foes.length > 1 ? toward(first, last) : V3(1, 0, 0),
      pts = [uv.home.clone().addScaledVector(d, 0.5), first.clone().addScaledVector(side, -0.7), ...foes.map(front), last.clone().addScaledVector(side, 0.95)],
      way = pts.map((p, i) => (i ? p.distanceTo(pts[i - 1]) : 0)).reduce((a, x) => (a.push((a[a.length - 1] || 0) + x), a), []),
      SPEED = 7.6,
      GO = 120,
      T0 = way.map(x => GO + (x / SPEED) * 1000),
      OUT = T0[T0.length - 1],
      END = OUT + 620,
      fires = foes.map((v, i) => pyre(v.home.clone().addScaledVector(d, -0.12), v.wide ? 2.9 : 2.1, 2.5, i * 7 + 3)),
      g = stageGroup().add(R.g, ...fires);
    R.stand(pts[0], d);
    leapOut(uv);
    cam(m.clone().lerp(uv.home, 0.28), 0, 4.3, 5.2, { y: 0.6 }, 44, 9);
    Snd.hiss(700, 1200, (OUT + 500) / 1000, 0.24, { a: 0.2, q: 0.4 });
    await play(
      g,
      END,
      (_, t, cue) => {
        R.tick(t);
        R.veil(Math.min(phase(t, 0, 220), 1 - phase(t, OUT - 60, OUT + 260)));
        let i = 0;
        while (i < pts.length - 2 && t > T0[i + 1]) i++;
        R.dash(pts[i], pts[i + 1], phase(t, T0[i], T0[i + 1]));
        const e = R.fire.getWorldPosition(V3());
        if (t < OUT + 100) for (let q = 0; q < 2; q++) PA.emit({ pos: e.clone().add(rndDir().multiplyScalar(0.08)), vel: V3(0, 1 + Math.random(), 0), age: 0, life: 0.45, c1: C(3.4, 1.3, 0.2), size: 0.05 });
        foes.forEach((v, j) => {
          const h = T0[j + 2] - 40;
          fires[j].tick2(t, 1.02 * ease.outBack(phase(t, h, h + 200)) * (1 - ease.inCubic(phase(t, h + 330, h + 700))));
          cue(h, () => {
            Sfx.explode();
            Snd.hiss(300, 1900, 0.5, 0.6, { a: 0.02, q: 0.5 });
            flashLight(up(v.home, 1), 0xff7a2a, 14, 460);
            burst(up(v.home, 0.4), { count: few(30), speed: 3.4, up: 2, color: [C(4, 1.6, 0.2), C(4, 3, 1)], size: 0.05, life: 0.8, gravity: -1.5, stretch: 0.04 });
            c.impact(oursFirst(c, v), { hitstop: 46, shake: 0.32, knock: 0.2, sparkColor: [C(4, 1.8, 0.3)], nsparks: 12 });
          });
        });
      },
      () => R.free(),
    );
    await returnHome(uv, 160);
  }

  /* ---------- 진화 2단계 「창」: 하이델베르크인이 온몸을 활처럼 젖혀 창을 던진다. 뒷줄까지 꿰뚫는다 ---------- */
  async function spearAge(c) {
    const { uv, tv } = c;
    if (!tv) return;
    const R = actor(2, 1.04),
      d = toward(uv.home, tv.home),
      A = uv.home.clone().addScaledVector(d, 0.45),
      B = uv.home.clone().addScaledVector(d, 1.35),
      far = B.distanceTo(tv.home),
      GO = 120,
      SET = GO + 330,
      LET = SET + 360,
      HIT = LET + 60 + far * 26,
      END = HIT + 900,
      shot = R.spear.clone(),
      wake = fxQuad(fxMat({ k: F(0) }, 'uniform float k; void main(){ float x=abs(v.x*2.-1.); gl_FragColor=vec4(vec3(2.4,2.1,1.6)*exp(-x*x*26.)*v.y*v.y*k*a,1.); }'), 8, 0.5, 2.8),
      g = stageGroup().add(R.g, shot, wake),
      from = V3(),
      to = up(tv.home, 0.72);
    R.stand(A, d);
    shot.visible = wake.visible = false;
    shot.scale.setScalar(0.95);
    leapOut(uv);
    cam(uv.home.clone().lerp(tv.home, 0.35), 0, 3.7, 4.6, { y: 0.8 }, 42, 9);
    await play(
      g,
      END,
      (_, t, cue) => {
        R.tick(t);
        R.veil(Math.min(phase(t, 0, 220), 1 - phase(t, HIT + 260, HIT + 600)));
        if (t < SET) R.dash(A, B, phase(t, GO, SET));
        else {
          const k = smooth(phase(t, SET, SET + 210));
          R.grip(V3(0, 0.08, 1));
          R.hold(blend(blend(R.pose(0.02), POSE.hurl, k), POSE.thrown, ease.outCubic(phase(t, LET - 45, LET + 60))));
          R.g.position.set(B.x, 0.03, B.z).addScaledVector(d, 0.18 * phase(t, LET - 60, LET + 80) - 0.06 * k);
        }
        cue(SET, () => Snd.creak(0.3));
        cue(LET, () => {
          R.g.updateMatrixWorld(true);
          R.hand.getWorldPosition(from);
          R.spear.visible = false;
          R.hold2 = () => 2;
          shot.visible = wake.visible = true;
          Snd.hiss(900, 5200, 0.2, 0.7, { a: 0.01, q: 0.6 });
          Sfx.whoosh();
          cam(tv.home, 0, 4.2, 4.8, { y: 0.35 }, 42, 8);
        });
        if (t >= LET) {
          const k = phase(t, LET, HIT),
            aim = to.clone().sub(from).normalize(),
            p = from.clone().lerp(to, k);
          p.y += 0.22 * Math.sin(k * Math.PI);
          shot.position.copy(p).addScaledVector(aim, -1.05 + 0.45 * phase(t, HIT, HIT + 40));
          shot.quaternion.setFromUnitVectors(UPV, aim);
          if (t > HIT) shot.rotateX(0.06 * Math.exp(-(t - HIT) / 120) * Math.sin(t * 0.09));
          wake.position.copy(shot.position).addScaledVector(aim, -0.9);
          wake.quaternion.copy(shot.quaternion);
          wake.u.k.value = t < HIT ? 1 : 1 - phase(t, HIT, HIT + 160);
          if (t > HIT + 420) shot.visible = false;
        }
        cue(HIT, () => {
          Snd.slap();
          Snd.stone(0.8);
          Snd.tone([[0, 1200], [1, 160]], 0.18, 0.3, { type: 'square', lp: 2600 });
          impactFrame(40);
          ringBurst(to, d.clone().negate(), C(3, 2.6, 2), 2.8, 420);
          burst(to, { count: few(40), dir: d, speed: 7, color: [C(3, 2.4, 1.6), C(0.9, 0.7, 0.5)], size: 0.05, life: 0.5, stretch: 0.07 });
          crack(tv.home, 1.6);
          c.impact(null, { hitstop: 150, shake: 0.7, knock: 0.55, heavy: true, big: true, sparkColor: [C(3.4, 2.8, 2)], nsparks: 20 });
        });
        cue(HIT + 420, () => burst(shot.position, { count: 16, speed: 1.2, color: [C(0.5, 0.34, 0.2), C(1.6, 1, 0.5)], size: 0.04, life: 0.5, gravity: 3 }));
      },
      () => R.free(),
    );
    await returnHome(uv, 160);
  }

  /* ---------- 진화 3단계 「협동」: 사피엔스가 부르면 조상들이 함께 뛰고, 곁의 아군도 뛰어든다 ---------- */
  async function together(c) {
    const { uv } = c,
      call = c.seg.find(e => e.t === 'assaultHit'),
      ally = call && units[call.uid],
      foes = foesOf(c).filter(v => oursFirst(c, v).length);
    if (!foes.length) return;
    const m = middle(foes),
      d = toward(uv.home, m),
      chief = actor(3, 1.04),
      team = [0, 1, 2].slice(0, Math.max(foes.length, weak() ? 2 : 3)).map(i => actor(i, i ? 1 : 1.2)),
      goal = team.map((_, i) => foes[i % foes.length]),
      at = uv.home.clone().addScaledVector(d, 0.6),
      start = team.map((_, i) => uv.home.clone().addScaledVector(d, 0.35).add(V3((i - 1) * 0.8, 0, 0))),
      stop = team.map((_, i) => goal[i].home.clone().addScaledVector(toward(start[i], goal[i].home), -0.85).add(V3(i >= foes.length ? 0.5 : 0, 0, 0))),
      CALL = 180,
      GO = CALL + 420,
      HITS = team.map((_, i) => GO + 560 + i * 130),
      LAST = HITS[HITS.length - 1],
      END = LAST + 520;
    chief.stand(at, d);
    team.forEach((R, i) => R.stand(start[i], d));
    leapOut(uv);
    cam(m.clone().lerp(uv.home, 0.42), 0, 4.5, 5.5, { y: 0.55 }, 44, 9);
    await play(
      stageGroup().add(chief.g, ...team.map(R => R.g)),
      END,
      (_, t, cue) => {
        chief.tick(t);
        chief.veil(Math.min(phase(t, 0, 220), 1 - phase(t, END - 320, END)));
        chief.grip(V3(0, 1, 0.12).lerp(V3(0, 0.1, 1), smooth(phase(t, GO - 60, GO + 120))));
        chief.U.shout.value = smooth(phase(t, CALL, CALL + 80)) * (1 - phase(t, GO + 200, GO + 320));
        chief.hold(blend(blend(chief.pose(0.05), POSE.call, ease.outBack(phase(t, CALL - 120, CALL + 120))), POSE.whip, smooth(phase(t, GO - 60, GO + 120))));
        cue(CALL, () => {
          Snd.tone([[0, 196], [0.3, 392], [1, 330]], 0.6, 0.2, { type: 'sawtooth', lp: 1300, a: 0.04 });
          Snd.tone([[0, 294], [0.3, 588], [1, 494]], 0.6, 0.12, { type: 'sawtooth', lp: 1500, a: 0.04 });
          for (let i = 0; i < 3; i++) wait(i * 90).then(() => ringBurst(up(at, 0.9), V3(0, 1, 0), C(2.4, 1.6, 0.7), 2 + i * 1.3, 460));
          if (ally) (ringBurst(up(ally.home, 0.06), V3(0, 1, 0), C(3, 2, 0.8), 2, 520), popLabel(ally.worldTop, '함께!', 'buff'));
        });
        team.forEach((R, i) => {
          const h = HITS[i];
          R.tick(t);
          R.veil(Math.min(phase(t, CALL + 60 + i * 60, GO + i * 60), 1 - phase(t, h + 150, h + 420)));
          if (t < h - 150) R.dash(start[i], stop[i], ease.inOutCubic(phase(t, GO - 40, h - 150)));
          else {
            const hit1 = ease.inCubic(phase(t, h - 60, h));
            R.grip([V3(0, 1, 0), V3(-0.2, 0.7, 0.7), V3(0, 0, 1)][i]);
            R.hold(blend(blend(R.pose(0.1), [POSE.lift, POSE.lift, POSE.hurl][i], smooth(phase(t, h - 150, h - 70))), [POSE.smash, POSE.whip, POSE.strike][i], hit1));
            R.g.position.y = 0.03 + 0.4 * Math.sin(Math.PI * phase(t, h - 150, h + 40));
          }
          cue(h, () => {
            const v = goal[i];
            Snd.drum(1.1 + 0.2 * i);
            Snd.slap();
            dust(v.home, few(14), 0.5);
            crack(v.home, 1.2);
            starFlash(v.chest, { size: 1.3, color: C(3.4, 2, 0.7), core: C(5, 5, 4.4), dur: 180, rays: 6 });
            if (i < foes.length) c.impact(oursFirst(c, v), { hitstop: 56, shake: 0.36, knock: 0.24, sparkColor: [C(4, 2.4, 0.8)], nsparks: 12 });
            else CamRig.shake(0.2);
          });
        });
      },
      () => [chief, ...team].forEach(R => R.free()),
    );
    // 곁의 아군도 함께 친다
    if (ally) {
      const i0 = c.seg.indexOf(call),
        mine = c.seg.filter((e, i) => i > i0 && e.t === 'hit' && !e.extra && e.src === ally.uid),
        tv = units[mine[0] ? mine[0].uid : call.target];
      c.mark(call);
      if (tv && mine.length) await assaultOne(ally, tv, 0, () => c.impact(mine, { from: ally.root.position, hitstop: 110, shake: 0.5, heavy: true, knock: 0.4 }));
      await wait(260);
    }
    await returnHome(uv, 160);
  }
  const evolveSkill = c => [stoneAge, fireAge, spearAge, together][c.a.stage || 0](c);

  /* ---------- 진화하는 순간: 카드 위에서 달리던 조상이 다음 인류가 된다 ---------- */
  marks.evolve = (v, to) => {
    const R = actor(to - 1, 0.62),
      MS = 1500,
      base = v.worldTop.clone().add(V3(0, 0.12, 0)),
      ring = fxQuad(fxMat({ k: F(0) }, 'uniform float k; void main(){ vec2 p=v*2.-1.; float r=length(p), an=atan(p.y,p.x); float ink=smoothstep(.05,.0,abs(r-.62-.03*sin(an*5.+t*2.)))+.6*smoothstep(.02,.0,abs(r-.78+.04*ns(vec2(an*3.,t)))); float on=step((an+3.1416)/6.2832,k); gl_FragColor=vec4(vec3(2.6,1.5,.5)*ink*on*a,1.); }'), 5, 1.5, 1.5);
    R.castOn(false);
    R.line(0.0024);
    ring.rotation.x = -Math.PI / 2;
    Snd.strum([[196, 247, 294, 392], [220, 277, 330, 440], [262, 330, 392, 523]][to - 1], 0.1, 0.07);
    popLabel(v.worldTop.clone().add(V3(0, 1.05, 0)), `진화 — ${E.CHAR.darwin.stages[to].name.split(' · ')[0]}`, 'buff');
    return play(
      stageGroup().add(R.g, ring),
      MS,
      (_, t, cue) => {
        const s = to - 1 + smooth(phase(t, 420, 900));
        base.copy(v.worldTop);
        R.tick(t);
        R.become(s);
        R.hold2(s, 1 + 0.5 * pulse(t, 700, 90));
        R.g.position.copy(base).y += 0.06;
        R.g.rotation.y = Math.PI * 0.42 * (viewSide() ? -1 : 1);
        R.grip(carry(s, t / 620));
        R.run(t / 620);
        R.veil(Math.min(phase(t, 0, 200), 1 - phase(t, MS - 280, MS)));
        R.U.aura.value += 1.6 * pulse(t, 660, 170);
        ring.position.copy(base).y += 0.05;
        ring.u.t.value = t / 1000;
        ring.u.k.value = phase(t, 60, 520);
        ring.u.a.value = 1 - phase(t, MS - 400, MS);
        cue(660, () => {
          Snd.bronze(392 + to * 60, 0.1);
          burst(base.clone().add(V3(0, 0.5, 0)), { count: few(26), speed: 2, color: [C(4, 2.4, 0.8), C(2, 1.2, 0.5)], size: 0.035, life: 0.7, gravity: 1 });
        });
      },
      () => R.free(),
    );
  };

  /* ---------- 기본기 「핀치의 부리」: 부리가 저마다 다른 핀치들이 날아와 쫀다 ---------- */
  async function finchBeaks(c) {
    const { uv, tv } = c;
    if (!tv) return;
    const n = few(11),
      R = prng(uv.uid * 13 + 5),
      B = finches(n, { lin: 1 }),
      from = uv.chest.clone(),
      to = tv.chest.clone().add(V3(0, 0.1, 0.1)),
      birds = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU + R(),
          hub = to.clone().add(V3(Math.cos(a) * (0.9 + 0.5 * R()), 1.15 + 0.8 * R(), Math.sin(a) * 0.8 + 0.3)),
          peck = i < n - 4 ? 620 + i * 62 : 620 + (n - 4) * 62 + 130;
        return { t0: i * 26, hub, peck, s: 0.44 + 0.14 * R(), side: V3((R() - 0.5) * 2.4, 0.9 + R(), (R() - 0.5) * 1.2), out: V3((R() - 0.5) * 5, 3.6 + R(), (R() - 0.5) * 3), f: R() * 6, hit: to.clone().add(V3((R() - 0.5) * 0.6, (R() - 0.5) * 0.7, 0)) };
      }),
      HIT = 620 + (n - 4) * 62 + 130,
      p = V3(),
      q = V3(),
      dir = V3(),
      where = (b, t, o) => {
        if (t < b.peck - 170) {
          const k = ease.outCubic(phase(t, b.t0, b.peck - 170)),
            m = 1 - k;
          o.copy(from).multiplyScalar(m * m).addScaledVector(from.clone().lerp(b.hub, 0.5).add(b.side), 2 * m * k).addScaledVector(b.hub, k * k);
        } else if (t < b.peck) o.copy(b.hub).lerp(b.hit, ease.inCubic(phase(t, b.peck - 170, b.peck)));
        else o.copy(b.hit).addScaledVector(b.out, ease.inOutCubic(phase(t, b.peck + 40, b.peck + 620)));
        return o;
      };
    cam(tv.home.clone().lerp(uv.home, 0.18), 0, 4.1, 4.4, { y: 0.8 }, 42, 8);
    Snd.brush(0.5);
    for (let i = 0; i < 6; i++) Snd.tone([[0, 2600 + 700 * R()], [1, 3300 + 600 * R()]], 0.06, 0.03, { at: 0.05 + i * 0.09 });
    await play(
      stageGroup().add(B),
      HIT + 620,
      (_, t, cue) => {
        uv.extraRot.x = -0.16 * Math.sin(Math.PI * phase(t, 0, 380));
        birds.forEach((b, i) => {
          where(b, t, p);
          where(b, t + 18, q);
          dir.copy(q).sub(p);
          if (dir.lengthSq() < 1e-6) dir.copy(b.hit).sub(b.hub);
          const s = b.s * ease.outBack(phase(t, b.t0, b.t0 + 160)) * (1 - phase(t, b.peck + 420, b.peck + 620));
          B.put(i, p, dir, Math.max(0.0001, s), t > b.peck - 150 && t < b.peck ? 1.2 : t * 0.032 + b.f);
          if (i < n - 4)
            cue(b.peck, () => {
              Snd.tone([[0, 2400], [1, 900]], 0.05, 0.1, { type: 'square', lp: 3200 });
              Snd.hiss(3000, 1500, 0.04, 0.22, { q: 1.5 });
              burst(b.hit, { count: 5, speed: 2, color: [C(3.4, 2.4, 1), C(1, 0.8, 0.6)], size: 0.03, life: 0.25, stretch: 0.05 });
              tv.offset.x = 0.03 * (i % 2 ? 1 : -1);
            });
        });
        cue(HIT, () => {
          tv.offset.x = 0;
          Snd.slap();
          Snd.stone(0.4);
          burst(to, { count: few(18), speed: 1.6, up: 0.6, color: [C(0.5, 0.42, 0.34), C(0.16, 0.13, 0.12)], size: 0.05, life: 1, gravity: 1.2, stretch: 0.05 });
          c.impact(null, { hitstop: 80, shake: 0.3, knock: 0.24, sparkColor: [C(3.4, 2.2, 0.8)], nsparks: 12 });
        });
      },
      () => scrapOf(B),
    );
    await returnHome(uv, 160);
  }
  const scrapOf = m => {
    m.geometry.dispose();
    m.material.dispose();
    if (m.parent) m.parent.remove(m);
  };

  /* ---------- 등장: 항해 노트가 판을 덮는다. 줄기가 자라고, 가지 끝마다 핀치가 날아올라 한 장의 카드로 모인다 ---------- */
  const pageMat = () =>
    flat(
      { m: Screen.now, k: F(0), at: F(V2(0, 0)), dim: F(0), burn: F(0) },
      `uniform sampler2D m; uniform float asp,k,dim,burn; uniform vec2 at; ${LUM}${PAPER}
      void main(){ vec2 p=v*vec2(asp,1.); vec3 o=texture2D(m,v*.5+.5).rgb; o*=1.-dim*.6; float r=length((p-at)*vec2(1.,1.1)), n=fb(p*3.4+2.)*.42+ns(p*19.)*.06, e=k*3.1-n; 
        if(r<e+.10){ vec3 c=page(p); c*=1.-.36*pow(length(v*vec2(.72,.8)),3.); c=mix(c,vec3(.30,.17,.09),smoothstep(e-.13,e,r)*.9); c=mix(c,vec3(.10,.05,.03),smoothstep(e-.035,e,r)); float in1=smoothstep(e+.006,e-.006,r); o=mix(o*(1.-.6*smoothstep(e+.10,e,r)),c,in1); o+=vec3(1.,.55,.16)*burn*smoothstep(.030,.0,abs(r-e)); }
        gl_FragColor=vec4(o,1.); }`,
      { vert: COVER },
    );
  async function voyage(nv, dest) {
    const L = Screen.open(),
      bars = film(),
      show = clearTable(),
      A = camera.aspect,
      q = fxQuad(pageMat(), 1),
      tree = treeOf(1859, 0, -0.9, A < 1 ? 0.4 : 0.45, 5, 0, A < 1 ? 0.62 : 1.05),
      pen = ribbons(tree.paths, penMat(), 2),
      n = Math.min(few(64), tree.tips.length),
      birds = finches(n, { ink: 1, order: 4 }),
      R = prng(1835),
      GROW = 260,
      FULL = 1500,
      FLY = 1560,
      LAND = 3180,
      END = 3820,
      goal = V2(0, 0),
      p = V3(),
      o = V3(),
      dir = V3(),
      list = Array.from({ length: n }, (_, i) => {
        const t = tree.tips[Math.floor((i / n) * tree.tips.length)];
        return { x: t[0], y: t[1], t0: FLY + 420 * R(), a: R() * TAU, r: 0.35 + 0.55 * R(), z: 0.15 + 0.95 * R(), s: 0.052 + 0.035 * R(), w: (R() < 0.8 ? 1 : -1) * (3.2 + 1.6 * R()), f: R() * 6 };
      }),
      where = (b, t, out) => {
        const k = smooth(phase(t, b.t0, b.t0 + 620)),
          j = ease.inCubic(phase(t, b.t0 + 520, LAND - 20)),
          a = b.a + (b.w * (t - b.t0)) / 1000,
          rr = b.r * (1 - j * 0.96);
        const cx = goal.x * j,
          cy = 0.05 * (1 - j) + goal.y * j;
        return out.set(mix(b.x, cx + Math.cos(a) * rr * Math.max(1, A * 0.8), k), mix(b.y, cy + Math.sin(a) * rr * 0.72, k), b.z * k * (1 - j) + 0.04);
      };
    L.g.add(q, pen, birds);
    nv.root.position.copy(nv.home);
    nv.root.visible = false;
    cam(dest, 0, 5.4, 5.6, { y: 0.4 }, 42, 5);
    Snd.hiss(500, 1800, 0.5, 0.3, { a: 0.2, q: 0.5 });
    Snd.room(0.6);
    await play(
      L.g,
      END,
      (_, t, cue) => {
        const { u } = q;
        goal.copy(Screen.at(dest.clone().setY(0.3)));
        u.t.value = t / 1000;
        u.at.value.copy(goal);
        u.k.value = t < 2400 ? 1.05 * ease.outCubic(phase(t, 0, 620)) : 1.05 * (1 - ease.inCubic(phase(t, LAND - 620, LAND - 30)));
        u.dim.value = phase(t, 0, 400) * (1 - phase(t, LAND - 60, LAND + 200));
        u.burn.value = phase(t, LAND - 640, LAND - 500);
        pen.u.grow.value = pen.far * ease.inOutCubic(phase(t, GROW, FULL)) * 1.02;
        pen.u.a.value = 1 - phase(t, LAND - 640, LAND - 380);
        pen.visible = t < LAND - 370;
        birds.visible = t < LAND;
        list.forEach((b, i) => {
          where(b, t, p);
          where(b, t + 20, o);
          dir.copy(o).sub(p);
          if (dir.lengthSq() < 1e-9) dir.set(b.x, 1, 0.4);
          const s = b.s * ease.outBack(phase(t, b.t0 - 140, b.t0 + 60)) * (1 - 0.5 * ease.inCubic(phase(t, LAND - 300, LAND)));
          birds.put(i, p, dir, Math.max(1e-5, s), t < b.t0 ? 0.4 : t * 0.036 + b.f);
        });
        for (let i = 0; i < 9; i++) cue(GROW + i * 130, () => Snd.hiss(3600 + 500 * (i % 3), 5200, 0.09, 0.13, { q: 2.4, a: 0.02 }));
        [294, 330, 392, 440, 587].forEach((f, i) => cue(GROW + 160 + i * 230, () => Snd.pluck(f, 0.08)));
        cue(FLY, () => {
          Snd.hiss(1200, 2600, 1.4, 0.34, { a: 0.3, q: 0.5 });
          for (let i = 0; i < 16; i++) Snd.tone([[0, 2300 + 1200 * R()], [1, 3000 + 1100 * R()]], 0.07, 0.03, { at: R() * 1.2 });
        });
        cue(LAND - 620, () => Snd.hiss(500, 4600, 0.6, 0.4, { a: 0.5, q: 0.7 }));
        cue(LAND, () => {
          show();
          nv.root.visible = true;
          Snd.drum(1.5);
          Snd.stone(0.7);
          Snd.strum([147, 220, 294, 370, 440], 0.12, 0.03);
          hitstop(60);
          CamRig.shake(0.5);
          crack(dest, 2.1);
          dust(dest, 24, 0.6);
          ringBurst(up(dest, 0.06), V3(0, 1, 0), C(2.6, 1.5, 0.6), 3.4, 600);
          burst(up(dest, 0.6), { count: few(40), speed: 2.6, up: 1.2, color: [C(0.5, 0.42, 0.34), C(0.12, 0.1, 0.09), C(1.6, 1, 0.5)], size: 0.05, life: 1.4, gravity: 1.4, stretch: 0.05 });
          landed(nv);
        });
        if (t >= LAND) nv.scale = 1 + 0.18 * (1 - ease.outBack(phase(t, LAND, LAND + 380)));
      },
      () => {
        Snd.room(0);
        L.free();
        show();
        settle(nv);
      },
    );
    bars();
    updatePanels();
    CamRig.reset(2.4);
  }

  RareStage.arrivals.darwin = voyage;
  CHOREO.darwin = { basic: finchBeaks, skill: evolveSkill, ult: originOfSpecies };

  /* ---------- 표식: 네 인류의 걸음. 적응이 셋 모일 때마다 다음 사람이 밝아진다 ---------- */
  const WALKERS = [
    // 엉덩이, 어깨, 머리, 앞손, 앞발, 뒷발 (높이 1 을 사피엔스로)
    [0.3, 0.44, 0.52, 0.6],
    [0.46, 0.7, 0.84, 0.86],
    [0.47, 0.73, 0.88, 0.92],
    [0.5, 0.78, 0.95, 1],
  ];
  marks.lineage = (view, c) => {
    const n = view.v.st.evo || 0,
      st = E.evoStage(view.v),
      y = HUD_ROW3,
      S = E.RULES.EVO_STEP;
    c.save();
    c.fillStyle = 'rgba(28,20,12,0.93)';
    rrect(c, 118, y - 21, 366, 42, 12);
    c.fill();
    c.strokeStyle = n ? '#e8b964' : 'rgba(190,165,120,0.6)';
    c.lineWidth = st === 3 ? 4 : 3;
    c.stroke();
    c.textBaseline = 'middle';
    c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const [hip, sh, hd, H] = WALKERS[i],
        x = 146 + i * 72,
        on = i <= st,
        now = i === st,
        base = y + 15,
        h = 31,
        lean = [7, 2.4, 2, 1.4][i];
      c.strokeStyle = c.fillStyle = now ? '#ffe2a4' : on ? '#b98d48' : 'rgba(170,150,120,0.42)';
      if (now) (c.shadowColor = '#ffb84a'), (c.shadowBlur = 11);
      c.lineWidth = i ? 4.4 : 4;
      const L = pts => (c.beginPath(), pts.forEach(([a, b], j) => c[j ? 'lineTo' : 'moveTo'](x + a, base - b * h)), c.stroke());
      L([[-6 + (i ? 0 : 1), 0], [-2.5, hip * 0.5], [0, hip]]);
      L([[6, 0], [4, hip * 0.55], [0, hip]]);
      c.lineWidth = i ? 6 : 6.4;
      L([[0, hip], [lean, sh]]);
      c.lineWidth = 3;
      L([[lean, sh - 0.02], [lean + 5, sh - 0.2], [lean + 8, sh - (i ? 0.12 : 0.3)]]);
      c.beginPath();
      c.arc(x + lean * 1.35 + 1, base - hd * h, i ? 4.7 : 4.3, 0, TAU);
      c.fill();
      c.shadowBlur = 0;
      // 다음 사람까지 남은 걸음
      if (i < 3)
        for (let k = 0; k < S; k++) {
          c.beginPath();
          c.arc(x + 23 + k * 11, y + 9, 3.6, 0, TAU);
          c.fillStyle = n > i * S + k ? '#ffcf6a' : 'rgba(150,130,100,0.45)';
          c.fill();
        }
    }
    c.font = `900 25px ${FONT_SANS}`;
    c.textAlign = 'center';
    c.lineWidth = 5;
    c.strokeStyle = 'rgba(0,0,0,0.85)';
    c.strokeText(n, 446, y + 1);
    c.fillStyle = '#ffe6b0';
    c.fillText(n, 446, y + 1);
    c.restore();
  };
  /** 적응 하나를 얻는다 */
  marks.adapt = (v, ev) => {
    v.v.st.evo = ev.total;
    v.v.evo = { ...(v.v.evo || {}), [ev.el]: ev.n };
    v.drawHud();
    if (v.fogged) return;
    const col = new T.Color(EL_HEX[ev.el] || '#e8b964');
    if (!ev.up) popLabel(v.worldTop.clone().add(V3(0.3, 0.1, 0)), `${E.EL_NAME[ev.el]} 적응 ${ev.n}`, 'buff');
    log(`${nameOfView(v)} ${E.EL_NAME[ev.el]} 적응 <b>${ev.n}</b> — 그 속성에게 받는 피해 -${Math.min(100, Math.round(ev.n * E.RULES.EVO_CUT * 100))}%`);
    ringBurst(up(v.home, 0.05), V3(0, 1, 0), C(col.r * 2 + 0.3, col.g * 2 + 0.3, col.b * 2 + 0.2), 1.6, 420);
    Snd.pluck(330 + 55 * Math.min(9, ev.total), 0.07);
    if (ev.up) {
      log(`<b style="color:#e8b964">${nameOfView(v)} ${E.CHAR.darwin.stages[ev.stage].name.split(' · ')[0]}</b>(으)로 진화 — 전투 스킬이 바뀐다`);
      marks.evolve(v, ev.stage);
    }
  };
