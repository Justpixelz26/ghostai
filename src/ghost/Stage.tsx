import { useEffect, useRef } from "react";
/** A solid ghost, lit in 3D, drawn only with the characters of encrypted text. No 3D library. */
const VERT = `#version 300 es
in vec2 a; out vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(a,0.,1.); }`;
/* Pass 1: the ghost at one pixel per character. r = light, g = coverage */
const SHAPE = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float uT,uBlink,uMix,uDim; uniform int uA,uB; uniform vec2 uTurn,uRes; uniform vec3 uView;
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float cone(vec3 q,vec3 a,vec3 b,float r0,float r1){ vec3 d=b-a; float h=clamp(dot(q-a,d)/dot(d,d),0.,1.); return length(q-a-d*h)-mix(r0,r1,h); }
mat3 R; 
float box(vec3 q,vec3 b,float r){ vec3 d=abs(q)-b+r; return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.)-r; }
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
float ghost(vec3 q){ float low=max(0.,-q.y); q.x+=sin(uT*.8+q.y*2.)*.05*low; q.z+=cos(uT*.6+q.y*1.6)*.05*low;
  float an=atan(q.x,q.z),rad=length(q.xz); float fold=.06*cos(an*8.+sin(uT*.5)*.6+q.y)*smoothstep(.05,1.,low);
  float d=cone(q,vec3(0.,.34,0.),vec3(0.,-.95,0.),.6,.86)-fold; float rim=smoothstep(.1,.5,rad); float hem=mix(-.95,-1.12,rim)+rim*.1*cos(an*5.+uT*.6); return smax(d,hem-q.y,.1); }
float disc(vec3 q,float r,float h){ vec2 d=vec2(length(q.xy)-r,abs(q.z)-h); return length(max(d,0.))+min(max(d.x,d.y),0.)-.035; }
float coin(vec3 q){ float d=disc(q,.92,.12); return min(d,max(disc(q,.92,.19),.74-length(q.xy))); }
float shield(vec3 q){ vec2 p=vec2(abs(q.x),q.y); float e=max(length(p-vec2(-.72,.34))-1.5,p.y-.82-.1*(1.-smoothstep(0.,.5,p.x))); return smax(e,abs(q.z)-.17+dot(p,p)*.05,.09); }
float dial(vec3 q){ float d=9.; for(int i=0;i<3;i++){ float y=.62-float(i)*.62; float k=sin(uT*.7+float(i)*2.1)*.5; vec3 a=q-vec3(0.,y,0.); d=min(d,cone(a,vec3(-.92,0.,0.),vec3(.92,0.,0.),.09,.09)); d=min(d,length(a-vec3(k,0.,.03))-.25); } return d; }
float lock(vec3 q){ float d=box(q-vec3(0.,-.34,0.),vec3(.76,.6,.3),.13); vec3 s=q-vec3(0.,.42,0.); s.y-=clamp(s.y,-.3,0.); float t=length(vec2(length(s.xy)-.46,s.z))-.12; return min(d,max(t,-(q.y-.1))); }
float arrow(vec3 q){ float d=min(seg(q.xy,vec2(-.72,-.72),vec2(.66,.66)),min(seg(q.xy,vec2(-.18,.7),vec2(.7,.7)),seg(q.xy,vec2(.7,-.18),vec2(.7,.7)))); return smax(d-.17,abs(q.z)-.17,.09); }
float one(int k,vec3 q){ return k==0?ghost(q):k==1?coin(q):k==2?shield(q):k==3?dial(q):k==4?lock(q):arrow(q); }
float map(vec3 w){ vec3 q=R*w; if(uMix<=0.) return one(uA,q)*.8; if(uMix>=1.) return one(uB,q)*.8; return mix(one(uA,q),one(uB,q),uMix)*.7; }
float slots(vec3 q,float y,float gap,float hh,float r){ vec2 e=vec2(abs(q.x)-gap,q.y-y); return length(vec2(e.x,max(abs(e.y)-hh+r,0.)))-r; }
float ink(int k,vec3 q){ if(q.z<0.) return 1.; if(k==0){ float b=max(.06,uBlink); if(uBlink<.3){ vec2 e=vec2(abs(q.x)-.2,q.y-.33); return smoothstep(-.004,.03,length(vec2(max(abs(e.x)-.06,0.),e.y))-.016);} return smoothstep(-.004,.03,slots(q,.33,.2,.155*b,.074)); }
  if(k==1) return smoothstep(-.01,.03,slots(q,.02,.2,.27,.095)); if(k==2) return smoothstep(-.01,.03,min(seg(q.xy,vec2(-.32,.02),vec2(-.08,-.24)),seg(q.xy,vec2(-.08,-.24),vec2(.38,.3)))-.07); if(k==4) return smoothstep(-.01,.03,min(length(q.xy-vec2(0.,-.24))-.12,seg(q.xy,vec2(0.,-.24),vec2(0.,-.52))-.055)); return 1.; }
vec3 nrm(vec3 p){ vec2 e=vec2(.006,-.006); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
void main(){
  float cy=cos(uTurn.x),sy=sin(uTurn.x),cx=cos(uTurn.y),sx=sin(uTurn.y);
  R=mat3(cy,0.,sy, 0.,1.,0., -sy,0.,cy)*mat3(1.,0.,0., 0.,cx,-sx, 0.,sx,cx);
  // uView: centre in pixels and half height in pixels
  vec2 p=(vec2(v.x,1.-v.y)*uRes-uView.xy)/uView.z*vec2(1.25,-1.25); o=vec4(0.); if(length(p)>1.75) return;
  vec3 ro=vec3(p*.35,5.),rd=normalize(vec3(p,0.)-ro); float t=3.3; bool hit=false;
  for(int i=0;i<54;i++){ float d=map(ro+rd*t); if(d<.004){hit=true;break;} t+=d; if(t>6.7)break; }
  if(!hit) return;
  vec3 w=ro+rd*t,n=nrm(w),q=R*w; float key=max(0.,dot(n,normalize(vec3(-.62,.62,.62)))),rim=pow(1.-max(0.,dot(n,-rd)),2.6);
  float ao=clamp(.45+.55*map(w+n*.2)/.16,0.,1.);
  float l=.05+pow(key,1.25)*1.08*ao+rim*.5*smoothstep(.0,.9,n.x)+.04*max(0.,n.y);
  l*=mix(ink(uA,q),ink(uB,q),step(.5,uMix));
  // the hem comes apart into nothing
  float g=uMix<.5?(uA==0?1.:0.):(uB==0?1.:0.); float fade=mix(1.2,smoothstep(-1.1,-.42,q.y),g); fade*=1.-3.2*uMix*(1.-uMix); o=vec4(clamp(l*uDim,0.,1.),clamp(fade,0.,1.),0.,1.); }`;
/* Pass 2: one character per cell */
const TEXT = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uS,uA; uniform vec2 uGrid; uniform float uT,uIn;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec2 g=v*uGrid,c=floor(g),f=fract(g); vec4 s=texture(uS,(c+.5)/uGrid); float r=h(c);
  float gone=step(s.g*1.08,h(c+7.7)); float seenAt=step(r*.75+(1.-c.y/uGrid.y)*.25,uIn);
  float l=s.r*(1.-gone)*seenAt*step(.5,s.a);
  // loose characters drift through the dark
  vec2 dc=c+vec2(0.,floor(uT*1.6+h(vec2(c.x,3.))*90.)); if(l<.02&&h(dc)>.988) l=.16*h(dc+2.)*uIn; if(l<.02){ o=vec4(0.); return; }
  float beat=floor(uT*(.35+r*1.3)+r*40.); float k=floor(h(c+beat*.37)*16.);
  float ink=textureLod(uA,vec2((k+clamp(f.x,.04,.96))/16.,clamp(f.y,.03,.97)),0.).r; float tw=.86+.14*sin(uT*2.+r*40.);
  float a=(ink*min(1.,l*1.12)+l*l*.13)*tw; o=vec4(vec3(.95,.95,.94)*a,a); }`;

const SHAPES = ["ghost", "coin", "shield", "dial", "lock", "arrow"] as const;
export type Shape = (typeof SHAPES)[number];
/** A place on the page where the object stands. */
export const Spot = ({ shape, className = "" }: { shape: Shape; className?: string }) => <div data-shape={shape} className={className} aria-hidden="true" />;
/** One canvas behind the whole page. The object flies to the nearest Spot and rebuilds itself as that Spot's shape. */
export function Stage() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, gl = c.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, depth: false });
    if (!gl) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, ease = (x: number) => x * x * (3 - 2 * x);
    let shape: WebGLProgram, text: WebGLProgram, small: WebGLTexture, fbo: WebGLFramebuffer, atlas: WebGLTexture, cols = 1, rows = 1, raf = 0, last = 0, t = 3, tx = 0, ty = 0, yaw = -0.25, pitch = 0, seen = -9, blink = 1, next = 5, shown = 0;
    let from = 0, to = 0, mixT = 1, spot: Element | null = null, was: Element | null = null, fly = 1;
    const make = (fs: string) => { const p = gl.createProgram()!; for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]] as const) { const x = gl.createShader(k)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p); return p; };
    const tex = (f: number) => { const x = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    const size = () => {
      const w = c.clientWidth, h = c.clientHeight, r = Math.min(devicePixelRatio || 1, w < 600 ? 2 : 1.75), cw = w < 600 ? 4.4 : 5.6, ch = cw * 1.5;
      if (!w || !h) return;
      cols = Math.round(w / cw); rows = Math.round(h / ch); c.width = Math.round(w * r); c.height = Math.round(h * r);
      gl.bindTexture(gl.TEXTURE_2D, small); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, small, 0);
      const a = document.createElement("canvas"), gw = Math.ceil(c.width / cols), gh = Math.ceil(c.height / rows); a.width = gw * 16; a.height = gh;
      const x = a.getContext("2d")!; x.fillStyle = "#000"; x.fillRect(0, 0, a.width, gh); x.fillStyle = "#fff"; x.font = `600 ${gh * 0.94}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`; x.textAlign = "center"; x.textBaseline = "middle";
      [..."0123456789abcdef"].forEach((g, i) => x.fillText(g, gw * (i + 0.5), gh * 0.54));
      gl.bindTexture(gl.TEXTURE_2D, atlas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    };
    const build = () => { shape = make(SHAPE); text = make(TEXT); small = tex(gl.NEAREST); atlas = tex(gl.LINEAR); fbo = gl.createFramebuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); size(); };
    const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; t += dt; shown = still ? 1 : Math.min(1, shown + dt * 0.8);
      if (t - seen > 4) { tx = Math.sin(t * 0.35) * 0.55; ty = Math.sin(t * 0.27) * 0.3; }
      const k = 1 - Math.exp(-dt * 3.2); yaw += (tx * 0.62 - yaw) * k; pitch += (ty * 0.2 - pitch) * k;
      if (t > next) { blink = 0; next = t + 3.5 + Math.random() * 4; } blink = Math.min(1, blink + dt * 5);
      // find the nearest place to stand
      let best: Element | null = null, bd = Infinity;
      for (const e of document.querySelectorAll("[data-shape]")) { const r = e.getBoundingClientRect(); if (!r.height) continue; const d = Math.abs(r.top + r.height / 2 - innerHeight / 2); if (d < bd - 1) { bd = d; best = e; } }
      if (best && best !== spot) { was = spot; spot = best; fly = was ? 0 : 1; }
      if (!spot) return;
      const want = SHAPES.indexOf((spot as HTMLElement).dataset.shape as Shape);
      if (want !== to && mixT >= 1) { from = to; to = want; mixT = 0; }
      mixT = still ? 1 : Math.min(1, mixT + dt / 1.15); fly = still ? 1 : Math.min(1, fly + dt / 1.1);
      const A = spot.getBoundingClientRect(), Z = was?.isConnected ? was.getBoundingClientRect() : A, f = ease(fly), L = (a: number, b: number) => a + (b - a) * f, hs = (r: DOMRect) => Math.min(r.height, r.width * 1.12) / 2;
      const X = L(Z.left + Z.width / 2, A.left + A.width / 2), Y = L(Z.top + Z.height / 2, A.top + A.height / 2), S = Math.max(20, L(hs(Z), hs(A))), dim = 1 - 0.75 * Math.sin(Math.PI * f), spin = to === 1 ? Math.sin(t * 0.7) * 0.75 : to === 0 ? 0 : Math.sin(t * 0.5) * 0.35;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, cols, rows); gl.useProgram(shape); gl.uniform1f(U(shape, "uT"), t); gl.uniform1f(U(shape, "uBlink"), blink); gl.uniform1f(U(shape, "uMix"), mixT >= 1 ? 1 : ease(mixT)); gl.uniform1f(U(shape, "uDim"), dim); gl.uniform1i(U(shape, "uA"), from); gl.uniform1i(U(shape, "uB"), to); gl.uniform2f(U(shape, "uRes"), c.clientWidth, c.clientHeight); gl.uniform2f(U(shape, "uTurn"), yaw + spin + (1 - ease(mixT)) * 1.6, pitch); gl.uniform3f(U(shape, "uView"), X, Y, S); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, c.width, c.height); gl.useProgram(text); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, small);
      gl.uniform1i(U(text, "uS"), 0); gl.uniform1i(U(text, "uA"), 1); gl.uniform2f(U(text, "uGrid"), cols, rows); gl.uniform1f(U(text, "uT"), t); gl.uniform1f(U(text, "uIn"), shown); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const loop = (n: number) => { raf = requestAnimationFrame(loop); if (!document.hidden && !gl.isContextLost()) draw(n); };
    const move = (e: PointerEvent) => { const r = spot?.getBoundingClientRect(); if (!r) return; tx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (innerWidth * 0.5))); ty = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (innerHeight * 0.5))); seen = t; };
    const lost = (e: Event) => e.preventDefault();
    build(); draw(0);
    const ro = new ResizeObserver(() => { size(); if (still) draw(0); }); ro.observe(c);
    const again = () => draw(0); if (still) addEventListener("scroll", again, { passive: true });
    c.addEventListener("webglcontextlost", lost); c.addEventListener("webglcontextrestored", build);
    if (!still) { raf = requestAnimationFrame(loop); addEventListener("pointermove", move, { passive: true }); }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener("scroll", again); removeEventListener("pointermove", move); c.removeEventListener("webglcontextlost", lost); c.removeEventListener("webglcontextrestored", build); };
  }, []);
  return <canvas ref={ref} className="stage" aria-hidden="true" />;
}
