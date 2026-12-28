/** The GhostAi mascot. One soft shape drawn on the graphics card, with no 3D library and no files to download. */
export type V3 = [number, number, number];
export type Pose = "hello" | "idle" | "hush" | "point-left" | "point-right" | "present" | "peek" | "rest";
export type Reaction = "nod" | "shake" | "wave" | "startle" | "sleep" | "wake" | "giggle";
/** Hand positions and head tilt. x is the viewer's right. mouth: 0 smile, 1 open smile, 2 small "o". */
const POSES: Record<Pose, { l: V3; r: V3; tilt: number; pitch: number; mouth: number }> = {
  idle: { l: [-0.7, -0.3, 0.26], r: [0.7, -0.3, 0.26], tilt: 0, pitch: 0, mouth: 0 },
  hello: { l: [-0.72, -0.28, 0.26], r: [0.9, 0.34, 0.24], tilt: 0.1, pitch: 0, mouth: 1 },
  hush: { l: [-0.7, -0.3, 0.26], r: [0.1, -0.14, 0.78], tilt: -0.06, pitch: 0, mouth: 2 },
  "point-left": { l: [-0.98, 0.02, 0.3], r: [0.68, -0.32, 0.28], tilt: 0.08, pitch: 0, mouth: 1 },
  "point-right": { l: [-0.68, -0.32, 0.28], r: [0.98, 0.02, 0.3], tilt: -0.08, pitch: 0, mouth: 1 },
  present: { l: [-0.88, -0.14, 0.42], r: [0.88, -0.14, 0.42], tilt: 0, pitch: 0.06, mouth: 1 },
  peek: { l: [-0.36, 0.5, 0.62], r: [0.7, -0.3, 0.26], tilt: 0.14, pitch: 0, mouth: 0 },
  rest: { l: [-0.26, -0.22, 0.68], r: [0.26, -0.22, 0.68], tilt: 0.06, pitch: 0.05, mouth: 0 },
};
const VERT = `#version 300 es
in vec2 a; uniform vec2 uC, uH; out vec2 p; const float B=1.42;
void main(){ p=a*B; gl_Position=vec4(uC+a*B*uH,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 p; out vec4 o;
uniform float uT,uPx,uLid,uSmile,uMouth,uSq,uSway,uGlow; uniform vec3 uL,uR; uniform mat3 uM; uniform vec2 uGaze;
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float cap(vec3 q,vec3 a,vec3 b,float r0,float r1){ vec3 d=b-a; float h=clamp(dot(q-a,d)/dot(d,d),0.,1.); return length(q-a-d*h)-mix(r0,r1,h); }
vec3 warp(vec3 q){ q.y+=.72; q.y/=1.+uSq; q.xz*=1.+uSq*.5; q.y-=.72; float low=max(0.,.15-q.y); q.x+=uSway*low*low; return q; }
float map(vec3 w){
  vec3 q=uM*warp(w); float an=atan(q.x,q.z);
  // a round head that runs into a full skirt
  float d=cap(q,vec3(0,.18,0),vec3(0,-.55,0),.62,.665);
  float rim=smoothstep(.12,.42,length(q.xz)); float hem=mix(-.48,-.63,rim)+rim*(.085*cos(an*7.+sin(uT*1.4)*.35)+.02*sin(an*2.+uT*1.7));
  d=smax(d,hem-q.y,.13);
  // the wisp on top, always leaning a little behind the movement
  float s=sin(uT*1.6)*.03+uSway*.12;
  vec3 c0=vec3(.03,.7,0),c1=vec3(.0-s*.5,.885,0),c2=vec3(-.115-s,.965,.01),c3=vec3(-.205-s*1.1,.915,.02);
  d=smin(d,cap(q,c0,c1,.2,.098),.2); d=smin(d,cap(q,c1,c2,.092,.066),.06); d=smin(d,cap(q,c2,c3,.064,.046),.04);
  // mitten arms
  d=smin(d,cap(q,vec3(-.47,-.1,.16),uL,.1,.145),.12);
  d=smin(d,cap(q,vec3(.47,-.1,.16),uR,.1,.145),.12);
  return d*.86; }
vec3 nrm(vec3 q){ vec2 e=vec2(.004,-.004); return normalize(e.xyy*map(q+e.xyy)+e.yyx*map(q+e.yyx)+e.yxy*map(q+e.yxy)+e.xxx*map(q+e.xxx)); }
float ed(float d){ return 1.-smoothstep(-uPx,uPx,d); }
float ell(vec2 q,vec2 r){ float k=length(q/r); return (k-1.)*min(r.x,r.y); }
float arc(vec2 q,float w,float h,float th){ q.x=clamp(q.x,-w,w)*0.+q.x; float x=clamp(q.x,-w,w); float y=h*(x*x/(w*w)-1.); return length(vec2(q.x-x,(q.y-y)/sqrt(1.+4.*h*h*x*x/(w*w*w*w))))-th; }
void main(){
  vec3 ro=vec3(p*.12,6.),rd=normalize(vec3(p,0.)-ro); float t=4.5,m=1e3,tm=t; bool hit=false;
  for(int i=0;i<64;i++){ float d=map(ro+rd*t); if(d<m){m=d;tm=t;} if(d<.0012){hit=true;break;} t+=d; if(t>7.3)break; }
  float al=hit?1.:clamp(1.-m/(uPx*1.3),0.,1.);
  // soft shadow on the ground
  vec2 g=(p-vec2(0.,-1.12))/vec2(.62,.075); float sh=exp(-dot(g,g)*1.6)*.34;
  if(al<=0.){ o=vec4(vec3(.05,.065,.085)*sh,sh); return; }
  vec3 w=ro+rd*(hit?t:tm),n=nrm(w),q=uM*warp(w);
  vec3 L=normalize(vec3(-.55,.8,.75)); float df=dot(n,L);
  float ao=clamp(.5+.5*map(w+n*.16)/.137,0.,1.)*clamp(.6+.4*map(w+n*.36)/.31,0.,1.);
  vec3 lit=vec3(.965,.955,.935),mid=vec3(.80,.86,.92),low=vec3(.47,.58,.70);
  float k=smoothstep(-.35,.98,df); vec3 c=mix(low,mid,smoothstep(0.,.5,k)); c=mix(c,lit,smoothstep(.35,.9,k));
  c=mix(c,vec3(.60,.74,.86),smoothstep(-.15,-.75,q.y)*.42); c*=mix(vec3(.60,.68,.80),vec3(1),ao);
  float fr=pow(1.-max(0.,dot(n,-rd)),3.); c+=vec3(.55,.74,.92)*fr*.36*(.5+.5*n.x);
  c+=vec3(1)*pow(max(0.,dot(reflect(rd,n),L)),30.)*.12;
  // the face, drawn on the body only, so a hand can cover it
  float hand=min(length(q-uL)-.2,length(q-uR)-.2);
  if(q.z>.2&&hand>0.){
    vec2 f=q.xy-uGaze*vec2(.05,.035)-vec2(0.,.2); vec2 e=vec2(abs(f.x)-.205,f.y); float side=sign(f.x);
    vec3 ink=vec3(.085,.115,.16);
    c=mix(c,vec3(.96,.62,.60),exp(-dot((e-vec2(.115,-.155))/vec2(.085,.052),(e-vec2(.115,-.155))/vec2(.085,.052)))*.62);
    float open=smoothstep(.12,.3,uLid);
    float ey=ell(e,vec2(.098,.108*max(uLid,.2))); c=mix(c,ink,ed(ey)*open);
    vec2 h=vec2(f.x-side*.205,f.y); float in1=ed(ey)*open;
    c=mix(c,vec3(.36,.56,.72),in1*smoothstep(.02,-.1,f.y)*.55*uGlow);
    c=mix(c,vec3(1),in1*ed(length(h-vec2(-.032,.04)-uGaze*.012)-.031)); c=mix(c,vec3(1),in1*ed(length(h-vec2(.036,-.036)-uGaze*.012)-.014)*.85);
    c=mix(c,ink,ed(arc(e-vec2(0.,-.01),.085,.045,.0135))*(1.-open));
    vec2 mo=f-vec2(0.,-.17);
    float sm=arc(mo,.07,.042*uSmile,.0135);
    float big=smax(ell(mo-vec2(0.,.005),vec2(.082,.085)),mo.y-.004,.02), oh=ell(mo+vec2(0.,.02),vec2(.034,.04));
    float a0=clamp(1.-uMouth,0.,1.),a1=clamp(1.-abs(uMouth-1.),0.,1.),a2=clamp(uMouth-1.,0.,1.);
    c=mix(c,ink,ed(sm)*a0); c=mix(c,ink,ed(big)*a1); c=mix(c,vec3(.93,.52,.52),ed(max(big+.012,ell(mo-vec2(0.,-.085),vec2(.055,.042))))*a1); c=mix(c,ink,ed(oh)*a2);
  }
  o=vec4(c*al+vec3(.05,.065,.085)*sh*(1.-al),al+sh*(1.-al)); }`;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export type Ghost = ReturnType<typeof createGhost>;

export function createGhost(canvas: HTMLCanvasElement, opts: { pixelRatio?: number } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL 2 is not available");
  let ratio = opts.pixelRatio ?? Math.min(devicePixelRatio || 1, 2);
  let U: Record<string, WebGLUniformLocation | null> = {};
  const build = () => {
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader"); }
    gl.bindAttribLocation(prog, 0, "a"); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(["uC", "uH", "uT", "uPx", "uLid", "uSmile", "uMouth", "uSq", "uSway", "uGlow", "uL", "uR", "uM", "uGaze"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  };
  build();
  const lost = (e: Event) => e.preventDefault();
  canvas.addEventListener("webglcontextlost", lost); canvas.addEventListener("webglcontextrestored", build);

  let W = 1, H = 1, x = 0, y = 0, unit = 100, tx = 0, ty = 0, tunit = 100, first = true;
  let pose: Pose = "idle", yaw = 0, pitch = 0, roll = 0, lid = 1, mouth = 0, glow = 1, asleep = false, blinkAt = 2.2, act: { r: Reaction; t: number } | null = null;
  let gx = 0, gy = 0, ex = 0, ey = 0, seen = -9, time = 0, slowFor = 0, eased = false;
  let sq = 0, sqv = 0, sway = 0, swv = 0, bob = 0;
  const l: V3 = [...POSES.idle.l], r: V3 = [...POSES.idle.r], M = new Float32Array(9);

  const advance = (dt: number, vx: number, vy: number) => {
    time += dt;
    const P = POSES[pose], s = act ? time - act.t : 9, fade = (n: number) => Math.max(0, 1 - s / n);
    let nod = 0, shake = 0, wave = pose === "hello" ? 1 : 0, face = P.mouth, wide = 0;
    if (act) {
      if (act.r === "nod") { nod = Math.sin(s * 12) * 0.2 * fade(0.9); face = 1; }
      if (act.r === "shake") { shake = Math.sin(s * 15) * 0.36 * fade(0.9); face = 2; }
      if (act.r === "startle") { wide = 0.14 * fade(0.9); face = s < 0.8 ? 2 : 1; }
      if (act.r === "wave") wave = 1;
      if (act.r === "giggle") { face = 1; shake = Math.sin(s * 22) * 0.07 * fade(0.9); }
      if (s > 1.6) act = null;
    }
    if (asleep) { face = 2; wave = 0; }
    const k = 1 - Math.exp(-dt * 8), slow = 1 - Math.exp(-dt * 5), idle = time - seen > 3.5;
    const lx = asleep ? 0 : idle ? Math.sin(time * 0.43) * 0.3 + (pose === "point-left" ? -0.7 : pose === "point-right" ? 0.7 : 0) : gx, ly = asleep ? -0.5 : idle ? Math.sin(time * 0.31) * 0.15 : gy;
    yaw = mix(yaw, lx * 0.42, slow); pitch = mix(pitch, -ly * 0.2 + P.pitch + (asleep ? 0.06 : 0), slow); roll = mix(roll, P.tilt + Math.sin(time * 1.1) * 0.02, slow);
    ex = mix(ex, lx, k); ey = mix(ey, ly, k);
    const rate = 1 - Math.exp(-dt * 9), w = Math.sin(time * 7.5) * wave;
    for (let i = 0; i < 3; i++) { l[i] = mix(l[i], P.l[i] + (i === 1 ? Math.sin(time * 1.5) * 0.02 : 0), rate); r[i] = mix(r[i], (wave ? [0.9 + w * 0.09, 0.34 - Math.abs(w) * 0.03, 0.24] : P.r)[i] + (i === 1 ? Math.sin(time * 1.5 + 1) * 0.02 : 0), rate); }
    if (time > blinkAt) { lid = 0; blinkAt = time + 2.2 + Math.random() * 3.6; }
    lid = mix(lid, asleep ? 0 : 1 + wide, 1 - Math.exp(-dt * (asleep ? 7 : 16)));
    mouth = mix(mouth, face, k); glow = mix(glow, asleep ? 0 : 1, slow);
    // springs: the body squashes and trails when it moves
    sqv += (-sq * 170 - sqv * 11 + Math.max(-6, Math.min(6, vy)) * 2.2) * dt; sq = Math.max(-0.22, Math.min(0.22, sq + sqv * dt));
    swv += (-sway * 60 - swv * 8 + Math.max(-7, Math.min(7, vx)) * 9) * dt; sway = Math.max(-0.9, Math.min(0.9, sway + swv * dt));
    bob = Math.sin(time * (asleep ? 1 : 1.7)) * 0.04;
    const Y = -(yaw + shake), X = -(pitch + nod), Z = roll, cy = Math.cos(Y), sy = Math.sin(Y), cx = Math.cos(X), sx = Math.sin(X), cz = Math.cos(Z), sz = Math.sin(Z);
    // world to body, column-major: Rx * Ry * Rz
    const a = [cy * cz, -cy * sz, sy, sx * sy * cz + cx * sz, -sx * sy * sz + cx * cz, -sx * cy, -cx * sy * cz + sx * sz, cx * sy * sz + sx * cz, cx * cy];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[j * 3 + i] = a[i * 3 + j];
  };
  const fit = () => { canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio); };

  return {
    setSize(w: number, h: number) { W = w; H = h; fit(); },
    /** Puts the ghost's middle at a screen point. `tall` is its height in pixels. */
    goTo(sx: number, sy: number, tall: number) { tx = sx; ty = sy; tunit = tall / 2.3; if (first) { x = tx; y = ty; unit = tunit; first = false; } },
    setPose(p: Pose) { pose = p; },
    react(e: Reaction) {
      if (e === "sleep") { asleep = true; act = null; return; }
      asleep = false; act = { r: e === "wake" ? "startle" : e, t: time };
      sqv += e === "wake" || e === "startle" ? 3 : e === "giggle" ? -3.2 : 0.9;
    },
    get asleep() { return asleep; },
    over(cx: number, cy: number) { return Math.abs(cx - x) < unit * 0.62 && Math.abs(cy - y) < unit * 0.95; },
    point(cx: number, cy: number) { gx = Math.max(-1, Math.min(1, (cx - x) / (unit * 2.4))); gy = Math.max(-1, Math.min(1, -(cy - y + unit * 0.3) / (unit * 2.2))); seen = time; },
    settle(steps = 120) { for (let i = 0; i < steps; i++) advance(1 / 60, 0, 0); },
    frame(dt: number, follow = 7) {
      // a device that cannot keep up gets a lighter picture, once
      slowFor = dt > 0.026 ? slowFor + dt : Math.max(0, slowFor - dt);
      if (!eased && slowFor > 1.5) { eased = true; ratio = Math.min(1, ratio); fit(); }
      const k = 1 - Math.exp(-dt * follow), ox = x, oy = y;
      x = mix(x, tx, k); y = mix(y, ty, k); unit = mix(unit, tunit, k);
      const d = Math.max(dt, 0.004);
      advance(dt, (x - ox) / unit / d, -(y - oy) / unit / d);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (y < -unit * 1.6 || y > H + unit * 1.6) return;
      gl.uniform2f(U.uC, (x / W) * 2 - 1, 1 - ((y - bob * unit) / H) * 2); gl.uniform2f(U.uH, (2 * unit) / W, (2 * unit) / H);
      gl.uniform1f(U.uT, time); gl.uniform1f(U.uPx, 1 / (unit * ratio)); gl.uniform1f(U.uLid, lid); gl.uniform1f(U.uSmile, 1); gl.uniform1f(U.uMouth, mouth);
      gl.uniform1f(U.uSq, sq + Math.sin(time * (asleep ? 1 : 1.7) + 1) * 0.012); gl.uniform1f(U.uSway, sway); gl.uniform1f(U.uGlow, glow);
      gl.uniform3fv(U.uL, l); gl.uniform3fv(U.uR, r); gl.uniformMatrix3fv(U.uM, false, M); gl.uniform2f(U.uGaze, ex, ey);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() { canvas.removeEventListener("webglcontextlost", lost); canvas.removeEventListener("webglcontextrestored", build); },
  };
}
