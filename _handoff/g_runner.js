  /* ---------- 달리는 사람: 네 인류의 몸을 이어 변하게 하고, 실제 달리기의 관절 각도로 움직인다 ---------- */
  const BONES = ['pelvis', 'spine', 'chest', 'neck', 'head', 'ua', 'fa', 'hand', 'ua_', 'fa_', 'hand_', 'th', 'sh', 'ft', 'th_', 'sh_', 'ft_'],
    PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15],
    REST = (48 * Math.PI) / 180, // 빚을 때 팔을 벌려 둔 각도
    DEG = Math.PI / 180,
    /** 한 걸음 고리(발이 땅에 닿는 순간 = 0)의 관절 각도. [때, 각도] */
    GAIT = {
      hip: [[0, 40], [0.08, 33], [0.18, 12], [0.29, -9], [0.37, -17], [0.46, -8], [0.55, 16], [0.65, 45], [0.75, 66], [0.84, 67], [0.92, 54]],
      knee: [[0, 20], [0.08, 38], [0.16, 43], [0.26, 31], [0.35, 17], [0.42, 28], [0.51, 74], [0.6, 110], [0.69, 118], [0.78, 96], [0.87, 52], [0.95, 20]],
      ankle: [[0, 6], [0.1, 22], [0.2, 20], [0.3, -4], [0.38, -30], [0.47, -24], [0.58, -8], [0.72, 6], [0.88, 10]],
      arm: [[0, -34], [0.12, -42], [0.25, -30], [0.37, 2], [0.5, 40], [0.62, 50], [0.75, 34], [0.88, -6]],
      elbow: [[0, 92], [0.14, 96], [0.3, 84], [0.5, 104], [0.62, 116], [0.8, 92]],
    };
  /** 되풀이되는 매끄러운 곡선 */
  const cyc = (K, x) => {
    x = ((x % 1) + 1) % 1;
    const n = K.length;
    let i = n - 1;
    while (i > 0 && K[i][0] > x) i--;
    const g = j => {
        const k = ((j % n) + n) % n;
        return [K[k][0] + Math.floor(j / n), K[k][1]];
      },
      [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)],
      f = (x - b[0]) / (c[0] - b[0]),
      m0 = ((c[1] - a[1]) / (c[0] - a[0])) * (c[0] - b[0]),
      m1 = ((d[1] - b[1]) / (d[0] - b[0])) * (c[0] - b[0]),
      f2 = f * f,
      f3 = f2 * f;
    return (2 * f3 - 3 * f2 + 1) * b[1] + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * c[1] + (f3 - f2) * m1;
  };
  /** 인류마다 다른 달리는 자세와 얼굴 */
  const KIN = [
    { lean: 33, curl: 14, look: -34, stride: 0.72, crouch: 20, armOut: 20, armUp: 0.75, elbow: -26, hop: 0.05, browY: 0.0676, eyeZ: 0.05, cran: [0.0687, 0.0698, 0.0872], cpos: [0.0000, 0.0719, -0.0087], hair: 0.03, beard: 0, cloth: 0.0, mouth: 0.0131 },
    { lean: 19, curl: 6, look: -17, stride: 0.98, crouch: 6, armOut: 13, armUp: 1, elbow: 0, hop: 0.075, browY: 0.0861, eyeZ: 0.06, cran: [0.0763, 0.0828, 0.1046], cpos: [0.0000, 0.0872, -0.0109], hair: 0.085, beard: 0.0, cloth: 0.86, mouth: 0.0174 },
    { lean: 17, curl: 7, look: -16, stride: 0.94, crouch: 7, armOut: 17, armUp: 0.95, elbow: -4, hop: 0.06, browY: 0.0959, eyeZ: 0.07, cran: [0.0839, 0.0937, 0.1112], cpos: [0.0000, 0.0959, -0.0065], hair: 0.13, beard: 0.09, cloth: 0.9, mouth: 0.0196 },
    { lean: 15, curl: 4, look: -13, stride: 1.08, crouch: 0, armOut: 9, armUp: 1.08, elbow: 4, hop: 0.095, browY: 0.1068, eyeZ: 0.07, cran: [0.0807, 0.1046, 0.1025], cpos: [0.0000, 0.1123, -0.0022], hair: 0.27, beard: 0, cloth: 1, mouth: 0.0240 },
  ];
  const SKIN_VERT = `uniform vec4 sunk; attribute vec3 p1,p2,p3,n1,n2,n3; attribute vec4 sk,sw,mk; uniform vec4 form; uniform mat4 B[17]; uniform float line,flex;
    varying vec3 vN,vW,vP,vR; varying vec4 vM;
    void main(){
      vec3 p=position*form.x+p1*form.y+p2*form.z+p3*form.w, n=normalize(normal*form.x+n1*form.y+n2*form.z+n3*form.w);
      mat4 M=B[int(sk.x+.5)]*sw.x+B[int(sk.y+.5)]*sw.y+B[int(sk.z+.5)]*sw.z+B[int(sk.w+.5)]*sw.w;
      vec4 w=modelMatrix*(M*vec4(p,1.)); vec3 N=normalize(mat3(modelMatrix)*(mat3(M)*n)); vP=p; vR=position; vM=mk; vN=N; vW=w.xyz;
      if(sunk.w>0.){ float h=max(0.,w.y-sunk.z); w.xz+=sunk.xy*h; w.y=sunk.z+.006+.0004*h; }
      vec4 c=projectionMatrix*viewMatrix*w;
      if(line>0.){ vec4 c2=projectionMatrix*viewMatrix*vec4(w.xyz+N,1.); vec2 d=c2.xy/c2.w-c.xy/c.w; d.x*=flex; float l=length(d); if(l>1e-5) c.xy+=d/l*vec2(1./flex,1.)*line*c.w*(.55+.45*smoothstep(.9,.2,mk.a))*(1.+form.x*1.6*fract(sin(dot(position.xy,vec2(127.1,311.7)))*4375.5)); c.z+=.0006*c.w; }
      gl_Position=c; }`;
  /** 두 겹 그늘 + 역광 테두리. 색은 화면에 보이는 값 그대로 */
  const TOON = `uniform vec3 sun,lit,mid,dark,rimC; uniform float rim,ink,lin,gone,aura;
    vec4 done(vec3 c){ c=mix(c,vec3(.03,.02,.03),ink); return vec4(mix(c,pow(clamp(c,0.,1.12),vec3(2.2))*1.05,lin),1.); }
    vec3 toon(vec3 base,vec3 N,vec3 W,float occ){ vec3 V=normalize(cameraPosition-W); float d=dot(N,sun)-.30*occ, a0=smoothstep(.10,.16,d), b0=smoothstep(-.42,-.36,d);
      vec3 c=base*mix(mix(dark,mid,b0),lit,a0); float fr=1.-max(0.,dot(N,V)), r=smoothstep(.56,.62,fr*(.55+.45*smoothstep(-.4,.5,dot(N,normalize(sun*vec3(1.,.4,-1.)+vec3(0.,.35,0.)))))); float au=smoothstep(.15,.95,fr); return c+rimC*r*rim+vec3(1.,.66,.24)*aura*(au*au*1.1+.10); }`;
  let flesh = null;
  function bodyGeo() {
    if (flesh) return flesh;
    const bin = Uint8Array.from(atob(BODY.data), c => c.charCodeAt(0)).buffer,
      { n, m, unit } = BODY,
      geo = new T.BufferGeometry(),
      idx = new Uint16Array(bin.slice(n * 36, n * 36 + m * 6)),
      names = ['position', 'p1', 'p2', 'p3'];
    geo.setIndex(new T.BufferAttribute(idx, 1));
    names.forEach((k, i) => {
      const raw = new Int16Array(bin.slice(i * n * 6, (i + 1) * n * 6)),
        pos = Float32Array.from(raw, x => x / unit),
        tmp = new T.BufferGeometry();
      tmp.setIndex(geo.index);
      tmp.setAttribute('position', new T.BufferAttribute(pos, 3));
      tmp.computeVertexNormals();
      geo.setAttribute(k, tmp.attributes.position);
      geo.setAttribute(i ? 'n' + i : 'normal', tmp.attributes.normal);
    });
    const bytes = (at, norm) => new T.BufferAttribute(new Uint8Array(bin.slice(n * at, n * (at + 4))), 4, norm);
    geo.setAttribute('sk', bytes(24, false));
    geo.setAttribute('sw', bytes(28, true));
    geo.setAttribute('mk', bytes(32, true));
    geo.keep = true;
    return (flesh = geo);
  }
  let hairGeo = null,
    hideGeo = null;
  function makeRunner() {
    const geo = bodyGeo();
    let grip = null;
    const B = Array.from({ length: 17 }, () => new T.Matrix4()),
      W = Array.from({ length: 17 }, () => new T.Matrix4()),
      J = Array.from({ length: 17 }, () => V3()),
      Q = Array.from({ length: 17 }, () => new T.Quaternion()),
      form = new T.Vector4(1, 0, 0, 0),
      U = { form: F(form), B: F(B), sun: F(V3(0.4, 0.7, 0.55).normalize()), lit: F(V3(1.08, 1, 0.9)), mid: F(V3(0.72, 0.56, 0.52)), dark: F(V3(0.42, 0.3, 0.36)), rimC: F(V3(1, 0.85, 0.6)), rim: F(0.8), ink: F(0), uN: F(noiseTex), hj: F(V3()), face: F(new T.Vector4()), eye: F(1), shout: F(0), flex: F(1), t: F(0), fur: F(1), hue: F(V3()), cloth: F(0), grit: F(0), wind: F(1), cr: F(V3()), cp: F(V3()), hl: F(V2(0, 0)), ghost: F(0), ghostC: F(V3(1, 1, 1)), lin: F(0), gone: F(0), aura: F(0) },
      common = { uniforms: U, side: T.FrontSide };
    const body = new T.Mesh(
        geo,
        new T.ShaderMaterial({
          ...common,
          uniforms: { ...U, line: F(0), sunk: F(new T.Vector4(0, 0, 0, 0)) },
          vertexShader: SKIN_VERT,
          fragmentShader: `varying vec3 vN,vW,vP,vR; varying vec4 vM; uniform vec3 hj,hue,ghostC; uniform vec4 face,form; uniform float eye,fur,cloth,grit,t,ghost,shout; ${NOISE}${TOON}
            void main(){
              if(gone>0. && fb(vP.xy*9.+vP.z*7.)<gone*.9) discard; vec3 N=normalize(vN), h=vP-hj; vec3 skin=hue; float g=ns(vP.xy*90.+vP.z*40.);
              // 털: 하빌리스는 얼굴과 손발바닥만 빼고 덮여 있다
              float arm=smoothstep(.03,.07,abs(vP.x)-face.w)*step(hj.y*.42,vP.y); vec2 fl=mix(vec2(vP.x+vP.z,vP.y),vec2(abs(vP.x)*.67+vP.y*.74+vP.z,vP.y*.67-abs(vP.x)*.74),arm); float str=ns(fl*vec2(150.,15.)+3.)*.6+ns(fl*vec2(310.,31.))*.4, f=fur*(1.-vM.b)*(1.-.92*smoothstep(.35,.62,vM.r+.18*(str-.5)))*(1.-.35*smoothstep(.02,.10,vP.z)*step(abs(vP.x),.12)*step(vP.y,hj.y-.12));
              vec3 pelt=mix(vec3(.20,.125,.09),vec3(.36,.235,.155),smoothstep(.45,.70,str)); vec3 base=mix(skin,pelt,smoothstep(.25,.6,f));
              // 두른 가죽
              float cl=step(.5,vM.g*cloth+.12*(str-.5))*step(.02,cloth); base=mix(base,mix(vec3(.30,.19,.12),vec3(.50,.35,.22),smoothstep(.3,.75,str)),cl);
              base*=1.-grit*.35*smoothstep(.55,.8,fb(vP.xy*14.+vP.z*9.))*(1.-vM.r);
              vec3 c=toon(base,N,vW,vM.a*.9);
              c=mix(c,c*vec3(.50,.38,.42),smoothstep(.42,.62,vM.a)*.75*(1.-vM.r)*(1.-f*.6));
              // 배와 등의 골은 붓으로 그은 선처럼
              float q=(vP.y-face.z)/(hj.y-face.z), fr=smoothstep(.02,.05,vP.z)*(1.-vM.r)*(1.-cl)*(1.-f)*step(abs(vP.x),.2), hx=abs(vP.x)/max(.05,face.w);
              float ab=smoothstep(.0042,.0016,abs(vP.x))*step(q,.66)*step(-.05,q); for(int i=0;i<3;i++) ab=max(ab,smoothstep(.0050,.0020,abs(q-(.10+.145*float(i))-.05*hx)*.6)*smoothstep(.50,.40,hx)); ab=max(ab,smoothstep(.0050,.0022,abs(hx-.50-.10*sin(q*7.))*.16)*step(q,.44)*step(-.08,q));
              float bk=smoothstep(-.03,-.06,vP.z)*(1.-vM.r)*(1.-cl)*(1.-f)*smoothstep(.0048,.0018,abs(vP.x))*step(q,.92); c=mix(c,c*vec3(.42,.28,.32),max(ab*fr,bk)*.85*step(vP.y,hj.y-.02));
              // 얼굴
              if(vM.r>.2 && h.z>.0){
                float ax=abs(h.x)-.0322; vec2 e=vec2(ax,h.y-face.x+.0267);
                float slant=e.y-ax*.16*sign(1.), open=.0088*eye; float inE=smoothstep(.0012,-.0004,length(vec2(ax/.0165,slant/max(.0008,open)))*.0165-.0165);
                vec3 white=mix(vec3(.80,.72,.62),vec3(.97,.96,.94),form.w); vec3 irisC=mix(vec3(.24,.12,.05),vec3(.33,.20,.10),form.w);
                float ir=smoothstep(.0078,.0070,length(vec2(ax+.0010,slant))), pu=smoothstep(.0040,.0032,length(vec2(ax+.0010,slant))), hi=smoothstep(.0021,.0014,length(vec2(ax+.0034,slant-.0030)));
                vec3 ec=mix(white,irisC,ir); ec=mix(ec,vec3(.02),pu); ec*=mix(.55,1.,smoothstep(.0085,.0010,slant)); ec=mix(ec,vec3(1.),hi); c=mix(c,ec,inE*step(.02,eye));
                float lash=smoothstep(.0032,.0014,abs(slant-open*sqrt(max(0.,1.-sq(ax/.0175)))-.0007))*step(abs(ax),.0185); c=mix(c,vec3(.05,.025,.03),lash);
                float bw=smoothstep(.0062,.0040,abs(h.y-face.x+.0045-.10*abs(h.x)*form.w+.05*ax))*smoothstep(.030,.024,abs(ax+.002)); c=mix(c,vec3(.10,.055,.04),bw*(.55+.45*form.w));
                float my=h.y-face.y-.0022*cos(h.x*62.), op=shout*.017*sqrt(max(0.,1.-sq(h.x/.027))); float mo=smoothstep(.0021,.0009,abs(abs(my+op*.5)-op*.5))*smoothstep(.028,.023,abs(h.x))*step(.04,h.z), inn=step(abs(my+op*.5),op*.5)*step(.04,h.z)*step(.02,shout); c=mix(c,mix(vec3(.24,.05,.05),vec3(.95,.93,.88),smoothstep(-.0045,-.0035,my)*step(.3,shout)),inn); c=mix(c,vec3(.17,.05,.05),mo*.95);
              }
              c=mix(c,ghostC,ghost); gl_FragColor=done(c); }`,
        }),
      ),
      hull = new T.Mesh(
        geo,
        new T.ShaderMaterial({ side: T.BackSide, uniforms: { ...U, sunk: F(new T.Vector4(0, 0, 0, 0)), line: F(0.006), hullC: F(V3(0.055, 0.03, 0.045)) }, vertexShader: SKIN_VERT, fragmentShader: `uniform vec3 hullC,ghostC; uniform float ghost,gone; varying vec3 vP; ${NOISE} void main(){ if(gone>0. && fb(vP.xy*9.+vP.z*7.)<gone*.9) discard; gl_FragColor=vec4(mix(hullC,ghostC,ghost),1.); }` }),
      );
    // ── 머리카락과 수염: 뿌리에서 바람을 타고 흐르는 가닥들
    const locks = (() => {
      if (!hairGeo) {
      const R = prng(1859),
        S = 7,
        pos = [],
        root = [],
        kind = [],
        ind = [];
      const add = (d, beard, r) => {
        const at = pos.length / 3;
        for (let i = 0; i <= S; i++)
          for (let k = 0; k < 3; k++) {
            pos.push(k, i / S, r[0]);
            root.push(d[0], d[1], d[2], r[1]);
            kind.push(beard, r[2], r[3]);
          }
        for (let i = 0; i < S; i++)
          for (let k = 0; k < 3; k++) {
            const a = at + i * 3 + k,
              b = at + i * 3 + ((k + 1) % 3);
            ind.push(a, b, a + 3, b, b + 3, a + 3);
          }
      };
      for (let i = 0; i < 260; i++) {
        // 이마 선 위와 뒤통수
        const u = R() * TAU,
          y = 0.02 + 0.98 * R(),
          q = Math.sqrt(1 - Math.min(1, y * y)),
          d = [Math.cos(u) * q, y, Math.sin(u) * q];
        if (d[1] < (d[2] > 0.3 ? 0.52 : d[2] > -0.1 ? 0.3 : 0.02) + 0.1 * R()) continue;
        add(d, 0, [R(), 0.75 + 0.5 * R(), R(), R()]);
      }
      for (let i = 0; i < 74; i++) {
        const a = (R() * 2 - 1) * 1.75;
        add([Math.sin(a) * 0.86, -0.42 - 0.62 * R() * (1 - 0.3 * Math.abs(a)), Math.cos(a) * 0.62 + 0.3], 1, [R(), 0.7 + 0.5 * R(), R(), R()]);
      }
      const g = new T.BufferGeometry();
      g.setIndex(ind);
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('root', new T.Float32BufferAttribute(root, 4));
      g.setAttribute('kind', new T.Float32BufferAttribute(kind, 3));
      g.keep = true;
      hairGeo = g;
      }
      const g = hairGeo;
      const mat = line =>
        new T.ShaderMaterial({
          side: line ? T.FrontSide : T.BackSide,
          uniforms: { ...U, line: F(line), dye: F(V3(0.4, 0.235, 0.17)) },
          vertexShader: `attribute vec4 root; attribute vec3 kind; uniform mat4 B[17]; uniform vec3 hj,cr,cp; uniform vec2 hl; uniform float line,flex,t,wind; varying vec3 vN,vW; varying float vU;
            void main(){
              float u=position.y, L=mix(hl.x,hl.y,kind.x)*root.w, w0=mix(.021,.015,kind.x)*(.8+.5*kind.y); vec3 r=hj+cp+root.xyz*(cr+vec3(.002,.004,.002))*mix(1.,.92,kind.x); if(kind.x>.5) r+=vec3(0.,-.018,.016);
              r=(B[4]*vec4(r,1.)).xyz; vec3 o=normalize(mat3(B[4])*root.xyz);
              // 뒤로 흐르되 물결친다
              float ph=t*13.+kind.z*6.28; vec3 back=normalize(vec3(.16*sin(kind.y*40.),mix(-.30,-.55,kind.x)+.10*sin(ph*.5),-1.)); vec3 dir=normalize(mix(o*1.0+vec3(0.,.25,0.),back,clamp(u*1.5*wind+.15,0.,1.)));
              vec3 c=r+(o*.35*min(u,.35)+dir*u)*L; c+=vec3(.10*sin(ph-u*4.),.13*sin(ph*1.2-u*5.),0.)*L*u*u*wind;
              vec3 X=normalize(cross(dir,vec3(0.,1.,.001))), Y=cross(X,dir); float a=position.x*2.0944+.5, k=w0*(1.-pow(u,1.6))*(1.+.35*sin(u*3.1416))*step(.004,L); vec3 n=X*cos(a)*1.5+Y*sin(a)*.62; vec3 p=c+n*k; vN=normalize(mat3(modelMatrix)*n); vU=u;
              vec4 W=modelMatrix*vec4(p,1.); vW=W.xyz; vec4 q=projectionMatrix*viewMatrix*W; if(line>0.){ vec4 c2=projectionMatrix*viewMatrix*vec4(W.xyz+vN,1.); vec2 d=c2.xy/c2.w-q.xy/q.w; d.x*=flex; float l=length(d); if(l>1e-5) q.xy+=d/l*vec2(1./flex,1.)*line*q.w*.32*step(.004,L); }
              gl_Position=q; }`,
          fragmentShader: line
            ? 'uniform vec3 ghostC; uniform float ghost,gone; void main(){ if(gone>.05) discard; gl_FragColor=vec4(mix(vec3(.045,.025,.035),ghostC,ghost),1.); }'
            : `uniform vec3 dye,ghostC; uniform float ghost; varying vec3 vN,vW; varying float vU; ${TOON} void main(){ if(vU+.02>1.02-gone*1.1) discard; vec3 N=normalize(vN); vec3 c=toon(dye*(1.+.5*vU),N,vW,0.); c=mix(c,min(c,dye*2.1*lit),.8*step(aura,.05)); c+=vec3(.42,.27,.18)*smoothstep(.80,.84,dot(N,normalize(sun+vec3(0.,.7,-.2))))*smoothstep(.08,.2,vU)*smoothstep(.62,.45,vU); c=mix(c,ghostC,ghost); gl_FragColor=done(c); }`,
        });
      return [new T.Mesh(g, mat(0)), new T.Mesh(g, mat(0.005))];
    })();
    // ── 허리에 두른 가죽 자락: 앞뒤와 옆으로 나부낀다
    const skirt = (() => {
      if (!hideGeo) {
      const pos = [],
        ind = [],
        N = 14,
        S = 6;
      for (let j = 0; j < N; j++) {
        const at = pos.length / 3;
        for (let i = 0; i <= S; i++) for (let k = 0; k < 2; k++) pos.push(j + k * 1.25, i / S, k);
        for (let i = 0; i < S; i++) {
          const a = at + i * 2;
          ind.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      const g = new T.BufferGeometry();
      g.setIndex(ind);
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.keep = true;
      hideGeo = g;
      }
      const g = hideGeo;
      return new T.Mesh(
        g,
        new T.ShaderMaterial({
          side: T.DoubleSide,
          uniforms: { ...U, waist: F(V3()), thighL: F(V3()), thighR: F(V3()) },
          vertexShader: `uniform mat4 B[17]; uniform vec3 waist; uniform float t,wind,cloth; varying vec3 vN,vW; varying vec2 vQ;
            void main(){ float a=position.x/14.*6.2832, u=position.y, h=fract(sin(floor(position.x+.01)*12.9)*43758.5); vec3 o=vec3(sin(a),0.,cos(a)); float L=(.17+.09*h)*cloth*(1.-.25*abs(o.x));
              vec3 top=vec3(o.x*waist.x,waist.y,o.z*waist.z); vec3 p=top+vec3(o.x*.05*u,-L*u,o.z*.035*u);
              vec4 P=B[0]*vec4(p,1.); // 허벅지에 밀려 올라간다
              float s=step(0.,o.x)*2.-1.; mat4 H=o.x>0.?B[11]:B[14]; vec4 T1=H*vec4(p+o*.018,1.); float f=smoothstep(.15,.9,u)*(.62+.2*abs(o.x)); P=mix(P,T1,f);
              float ph=t*15.+h*6.; P.z+=(-.10*u*u+.045*u*sin(ph-u*3.))*wind; P.x+=.02*u*sin(ph*1.3+a)*wind;
              vec4 W=modelMatrix*P; vW=W.xyz; vN=normalize(mat3(modelMatrix)*(mat3(B[0])*(o+vec3(0.,.15,0.)))); vQ=vec2(position.z,u); gl_Position=cloth<.05?vec4(9.):projectionMatrix*viewMatrix*W; }`,
          fragmentShader: `varying vec3 vN,vW; varying vec2 vQ; uniform vec3 ghostC; uniform float ghost; ${NOISE}${TOON} void main(){ float ed=min(vQ.x/1.,1.-vQ.x)*2., fr=vQ.y+.16*ns(vec2(vQ.x*9.+vW.x*3.,1.)); if(fr>1.02-gone*1.1) discard; vec3 b=mix(vec3(.27,.165,.105),vec3(.52,.36,.22),smoothstep(.3,.8,ns(vec2(vQ.x*14.,vQ.y*4.)))); vec3 c=toon(b,normalize(vN),vW,.25*(1.-vQ.y)); if(dot(normalize(vN),cameraPosition-vW)<0.) c=b*dark*.7; c=mix(c,vec3(.05,.03,.04),smoothstep(.14,.06,ed)+smoothstep(.96,1.0,fr)); c=mix(c,ghostC,ghost); gl_FragColor=done(c); }`,
        }),
      );
    })();
    const g = new T.Group(),
      hand = new T.Group(), // 오른손에 쥔 것
      shade = new T.Mesh(geo, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: true, uniforms: { ...U, line: F(0), sunk: F(new T.Vector4(-0.6, -0.5, 0, 1)), k: F(0.5), tint: F(V3(0.1, 0.05, 0.1)) }, vertexShader: SKIN_VERT, fragmentShader: 'uniform vec3 tint; uniform float k; void main(){ gl_FragColor=vec4(tint,k); }' }));
    shade.material.depthFunc = T.LessDepth;
    for (const o of [body, hull, ...locks, skirt, shade]) (o.frustumCulled = false), g.add(o);
    hand.matrixAutoUpdate = false;
    g.add(hand);
    const e = new T.Euler(),
      q = new T.Quaternion(),
      M = new T.Matrix4(),
      v = V3(),
      one = V3(1, 1, 1),
      UP = V3(0, 1, 0),
      AX = V3(Math.cos(REST - 0.14), Math.sin(REST - 0.14), 0),
      BX = V3(Math.cos(REST - 0.14), -Math.sin(REST - 0.14), 0),
      rx = a => q.setFromEuler(e.set(a * DEG, 0, 0, 'YXZ'));
    const R = {
      g,
      U,
      hand,
      shade: shade.material.uniforms,
      castOn: k => (shade.visible = k),
      W,
      J,
      line: x => ((hull.material.uniforms.line.value = x), (locks[1].material.uniforms.line.value = x * 0.8)),
      hullC: hull.material.uniforms.hullC.value,
      stage: 0,
      k: {},
      /** 손에 쥔 것의 위쪽이 볼 방향 */
      grip: d => (grip = d.clone().normalize()),
      /** 손의 자리 */
      fist: (out = V3()) => out.set(-0.045, -0.05, 0.012).applyMatrix4(W[10]),
      /** 몸의 모습: 0 하빌리스 … 3 사피엔스, 소수면 그 사이 */
      become(s) {
        const i = Math.min(2, Math.floor(clamp(s, 0, 3))),
          f = clamp(s, 0, 3) - i,
          a = KIN[i],
          b = KIN[i + 1];
        R.stage = s;
        form.set(0, 0, 0, 0).setComponent(i, 1 - f);
        form.setComponent(i + 1, form.getComponent(i + 1) + f);
        for (const k in a) R.k[k] = Array.isArray(a[k]) ? a[k].map((x, j) => mix(x, b[k][j], f)) : mix(a[k], b[k], f);
        for (let j = 0; j < 17; j++) J[j].set(...[0, 1, 2].map(c => mix(BODY.joints[i][j][c], BODY.joints[i + 1][j][c], f)));
        U.hj.value.copy(J[4]);
        U.face.value.set(R.k.browY, R.k.mouth, J[1].y, J[5].x);
        U.cr.value.set(...R.k.cran);
        U.cp.value.set(...R.k.cpos);
        U.hl.value.set(R.k.hair, R.k.beard);
        U.cloth.value = R.k.cloth;
        U.fur.value = clamp(1 - s * 0.95, 0, 1);
        const tone = [[0.45, 0.30, 0.22], [0.56, 0.36, 0.25], [0.70, 0.48, 0.35], [0.80, 0.56, 0.41]];
        U.hue.value.set(...[0, 1, 2].map(c => mix(tone[i][c], tone[i + 1][c], f)));
        skirt.material.uniforms.waist.value.set(mix(0.128, 0.142, f), J[0].y + 0.055, mix(0.1, 0.112, f));
        return R;
      },
      /** 뼈를 놓는다. a: 관절 각도(도) */
      place(a) {
        const L = 11,
          Rr = 14;
        Q[0].setFromEuler(e.set((a.lean || 0) * DEG * 0.55, (a.yaw || 0) * DEG, (a.roll || 0) * DEG, 'YXZ'));
        Q[1].setFromEuler(e.set((a.lean || 0) * DEG * 0.2 + (a.curl || 0) * DEG * 0.5, -(a.yaw || 0) * DEG * 0.9, -(a.roll || 0) * DEG * 0.8, 'YXZ'));
        Q[2].setFromEuler(e.set((a.lean || 0) * DEG * 0.25 + (a.curl || 0) * DEG * 0.5, -(a.twist || 0) * DEG, 0, 'YXZ'));
        Q[3].setFromEuler(e.set((a.look || 0) * DEG * 0.5, (a.twist || 0) * DEG * 0.5 + (a.turn || 0) * DEG * 0.5, 0, 'YXZ'));
        Q[4].setFromEuler(e.set((a.look || 0) * DEG * 0.5, (a.twist || 0) * DEG * 0.5 + (a.turn || 0) * DEG * 0.5, 0, 'YXZ'));
        [[5, 1, a.armL, a.elbowL, a.outL ?? a.out, a.twL, AX], [8, -1, a.armR, a.elbowR, a.outR ?? a.out, a.twR, BX]].forEach(([i, s, up, bend, out, tw, ax]) => {
          Q[i].setFromEuler(e.set(-up * DEG, (tw || 0) * DEG * s, 0, 'YXZ')).multiply(q.setFromEuler(e.set(0, 0, -s * (REST - out * DEG))));
          Q[i + 1].setFromAxisAngle(v.set(ax.x, ax.y, 0), -bend * DEG);
          Q[i + 2].setFromAxisAngle(v.set(ax.x, ax.y, 0), -(a.wrist || 0) * DEG);
        });
        [[L, a.hipL, a.kneeL, a.ankL, 1], [Rr, a.hipR, a.kneeR, a.ankR, -1]].forEach(([i, h, k, n2, s]) => {
          // 골반이 숙인 만큼 되돌려 다리는 땅을 기준으로 놓는다
          Q[i].setFromEuler(e.set(-(h + (a.lean || 0) * 0.55) * DEG, 0, (a.spread || 0) * DEG * s, 'YXZ'));
          Q[i + 1].copy(rx(k));
          Q[i + 2].copy(rx(-n2));
        });
        for (let i = 0; i < 17; i++) {
          const p = PARENT[i];
          v.copy(J[i]);
          if (p >= 0) v.sub(J[p]);
          else v.set(0, 0, 0);
          M.compose(v, Q[i], one);
          p >= 0 ? W[i].multiplyMatrices(W[p], M) : W[i].copy(M);
        }
      },
      /** 가장 낮은 발끝의 높이 (골반이 원점일 때). only: 한쪽 발만 */
      sole(only) {
        let y = 9;
        for (const i of [13, 16]) {
          if (only && i !== only) continue;
          const h = J[13].y;
          for (const [dy, dz] of [[-h, -0.04], [-h, 0.09], [-h * 0.9, mix(0.15, 0.185, clamp(R.stage, 0, 1))]]) y = Math.min(y, v.set(0, dy, dz).applyMatrix4(W[i]).y);
        }
        return y;
      },
      seat(y, at) {
        M.makeTranslation(at ? at.x : 0, y, at ? at.z : 0);
        for (let i = 0; i < 17; i++) {
          W[i].premultiply(M);
          B[i].copy(W[i]).multiply(M2.makeTranslation(-J[i].x, -J[i].y, -J[i].z));
        }
        // 주먹 자리에, 정해 준 쪽을 보고 쥔다
        const p = v.set(-0.045, -0.05, 0.012).applyMatrix4(W[10]);
        hand.matrix.compose(p, q.setFromUnitVectors(UP, grip || UP), one);
        hand.matrixWorldNeedsUpdate = true;
      },
      /** 달리기의 한 순간. ph: 걸음 고리의 자리 */
      pose(ph, o = {}) {
        const k = R.k,
          st = k.stride * (o.stride || 1),
          leg = p => ({ hip: 24 + (cyc(GAIT.hip, p) - 24) * st + k.crouch * 0.55, knee: cyc(GAIT.knee, p) * mix(0.86, 1, st) + k.crouch * (1 - 0.6 * pulse(((p % 1) + 1) % 1, 0.62, 0.18)), ank: cyc(GAIT.ankle, p) + k.crouch * 0.35 }),
          arm = p => ({ up: cyc(GAIT.arm, p) * k.armUp + 6, bend: Math.max(12, cyc(GAIT.elbow, p) + k.elbow) }),
          l = leg(ph),
          r = leg(ph + 0.5),
          al = arm(ph),
          ar = arm(ph + 0.5),
          s2 = Math.sin(ph * TAU);
        return {
          lean: k.lean + (o.lean || 0) + 2.5 * Math.sin(ph * 2 * TAU + 0.6),
          curl: k.curl,
          look: k.look + (o.look || 0),
          yaw: -9 * Math.cos(ph * TAU) * st,
          twist: -20 * Math.cos(ph * TAU) * st,
          roll: 4 * s2,
          out: k.armOut,
          armL: al.up,
          elbowL: al.bend,
          armR: ar.up,
          elbowR: ar.bend,
          hipL: l.hip,
          kneeL: l.knee,
          ankL: l.ank,
          hipR: r.hip,
          kneeR: r.knee,
          ankR: r.ank,
        };
      },
      run(ph, o = {}) {
        // 디딘 발이 땅에 붙어 있게 골반 높이를 구하고, 두 발이 다 뜬 동안은 포물선으로 잇는다
        const c = ((ph % 1) + 1) % 1,
          h = c < 0.5 ? c : c - 0.5,
          base = c < 0.5 ? 0 : 0.5,
          foot = c < 0.5 ? 13 : 16,
          OFF = 0.37;
        let y;
        if (h <= OFF) {
          R.place(R.pose(ph, o));
          y = -R.sole(foot);
        } else {
          R.place(R.pose(base + OFF, o));
          const y0 = -R.sole(foot);
          R.place(R.pose(base + 0.5, o));
          const y1 = -R.sole(foot === 13 ? 16 : 13),
            u = (h - OFF) / (0.5 - OFF);
          y = mix(y0, y1, u) + 4 * u * (1 - u) * R.k.hop;
          R.place(R.pose(ph, o));
        }
        R.seat(y + (o.y || 0), o.at);
        return y;
      },
      /** 정해진 자세 */
      hold(a, y = null, at) {
        R.place(a);
        R.seat(y == null ? -R.sole() : y, at);
      },
      free() {
        g.traverse(o => o.isMesh && (o.geometry.keep || o.geometry.dispose(), o.material.dispose()));
        if (g.parent) g.parent.remove(g);
      },
    };
    const M2 = new T.Matrix4();
    return R.become(0);
  }
