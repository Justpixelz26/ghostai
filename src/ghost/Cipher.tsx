import { useEffect, useRef } from "react";
/** A solid ghost, lit in 3D, drawn only with the characters of encrypted text. No 3D library. */
const VERT = `#version 300 es
in vec2 a; out vec2 v; void main(){ v=a*.5+.5; gl_Position=vec4(a,0.,1.); }`;
/* Pass 1: the ghost at one pixel per character. r = light, g = coverage */
const SHAPE = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float uT,uAsp,uBlink; uniform vec2 uTurn; uniform vec3 uView;
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float cone(vec3 q,vec3 a,vec3 b,float r0,float r1){ vec3 d=b-a; float h=clamp(dot(q-a,d)/dot(d,d),0.,1.); return length(q-a-d*h)-mix(r0,r1,h); }
mat3 R; 
float map(vec3 w){ vec3 q=R*w; float low=max(0.,-q.y); q.x+=sin(uT*.8+q.y*2.)*.05*low; q.z+=cos(uT*.6+q.y*1.6)*.05*low;
  float an=atan(q.x,q.z),rad=length(q.xz);
  float fold=.06*cos(an*8.+sin(uT*.5)*.6+q.y)*smoothstep(.05,1.,low);
  float d=cone(q,vec3(0.,.34,0.),vec3(0.,-.95,0.),.6,.86)-fold;
  float rim=smoothstep(.1,.5,rad); float hem=mix(-.95,-1.12,rim)+rim*.1*cos(an*5.+uT*.6);
  return smax(d,hem-q.y,.1)*.8; }
vec3 nrm(vec3 p){ vec2 e=vec2(.006,-.006); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
void main(){
  float cy=cos(uTurn.x),sy=sin(uTurn.x),cx=cos(uTurn.y),sx=sin(uTurn.y);
  R=mat3(cy,0.,sy, 0.,1.,0., -sy,0.,cy)*mat3(1.,0.,0., 0.,cx,-sx, 0.,sx,cx);
  vec2 p=(v*2.-1.)*vec2(uAsp,1.)*uView.z+uView.xy; vec3 ro=vec3(p*.35,5.),rd=normalize(vec3(p,0.)-ro); float t=3.4; bool hit=false;
  for(int i=0;i<54;i++){ float d=map(ro+rd*t); if(d<.004){hit=true;break;} t+=d; if(t>6.6)break; }
  if(!hit){ o=vec4(0.); return; }
  vec3 w=ro+rd*t,n=nrm(w),q=R*w; float key=max(0.,dot(n,normalize(vec3(-.62,.62,.62)))),rim=pow(1.-max(0.,dot(n,-rd)),2.6);
  float ao=clamp(.45+.55*map(w+n*.2)/.16,0.,1.);
  float l=.05+pow(key,1.25)*1.08*ao+rim*.5*smoothstep(.0,.9,n.x)+.04*max(0.,n.y);
  if(q.z>0.){ vec2 e=vec2(abs(q.x+.0)-.2,q.y-.33); float h=.155*max(.06,uBlink); float s=length(vec2(e.x,max(abs(e.y)-h+.07,0.)*1.))-.074; if(uBlink<.3) s=length(vec2(max(abs(e.x)-.06,0.),e.y))-.016; l*=smoothstep(-.004,.03,s); }
  // the hem comes apart into nothing
  float fade=smoothstep(-1.1,-.42,q.y); o=vec4(clamp(l,0.,1.),fade,0.,1.); }`;
/* Pass 2: one character per cell */
const TEXT = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uS,uA; uniform vec2 uGrid; uniform float uT,uIn;
float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){ vec2 g=v*uGrid,c=floor(g),f=fract(g); vec4 s=texture(uS,(c+.5)/uGrid); float r=h(c);
  float gone=step(s.g*1.08,h(c+7.7)); float seenAt=step(r*.75+(1.-c.y/uGrid.y)*.25,uIn);
  float l=s.r*(1.-gone)*seenAt; if(s.a<.5||l<.02){ o=vec4(0.); return; }
  float beat=floor(uT*(.35+r*1.3)+r*40.); float k=floor(h(c+beat*.37)*16.);
  float ink=textureLod(uA,vec2((k+clamp(f.x,.04,.96))/16.,clamp(f.y,.03,.97)),0.).r; float tw=.86+.14*sin(uT*2.+r*40.);
  float a=(ink*min(1.,l*1.12)+l*l*.13)*tw; o=vec4(vec3(.95,.95,.94)*a,a); }`;

export function Cipher({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, gl = c.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, depth: false });
    if (!gl) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let shape: WebGLProgram, text: WebGLProgram, small: WebGLTexture, fbo: WebGLFramebuffer, atlas: WebGLTexture, cols = 1, rows = 1, raf = 0, live = true, last = 0, t = 3, tx = 0, ty = 0, yaw = -0.25, pitch = 0, seen = -9, blink = 1, next = 5, shown = 0;
    const make = (fs: string) => { const p = gl.createProgram()!; for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]] as const) { const x = gl.createShader(k)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p); return p; };
    const tex = (f: number) => { const x = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    const size = () => {
      const w = c.clientWidth, h = c.clientHeight, r = Math.min(devicePixelRatio || 1, 2), cw = w < 600 ? 4.4 : 5.6, ch = cw * 1.5;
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
      const w = c.width / c.height;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, cols, rows); gl.useProgram(shape); gl.uniform1f(U(shape, "uT"), t); gl.uniform1f(U(shape, "uAsp"), w); gl.uniform1f(U(shape, "uBlink"), blink); gl.uniform2f(U(shape, "uTurn"), yaw, pitch); const z = Math.max(1.16, 1.02 / w); gl.uniform3f(U(shape, "uView"), 0, -0.08, z); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, c.width, c.height); gl.useProgram(text); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, small);
      gl.uniform1i(U(text, "uS"), 0); gl.uniform1i(U(text, "uA"), 1); gl.uniform2f(U(text, "uGrid"), cols, rows); gl.uniform1f(U(text, "uT"), t); gl.uniform1f(U(text, "uIn"), shown); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const loop = (n: number) => { raf = requestAnimationFrame(loop); if (live && !document.hidden && !gl.isContextLost()) draw(n); };
    const move = (e: PointerEvent) => { const r = c.getBoundingClientRect(); tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 1.6)); ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.4) * 1.6)); seen = t; };
    const lost = (e: Event) => e.preventDefault();
    build(); draw(0);
    const ro = new ResizeObserver(() => { size(); if (still) draw(0); }); ro.observe(c);
    const io = new IntersectionObserver(([e]) => { live = e.isIntersecting; }); io.observe(c);
    c.addEventListener("webglcontextlost", lost); c.addEventListener("webglcontextrestored", build);
    if (!still) { raf = requestAnimationFrame(loop); addEventListener("pointermove", move, { passive: true }); }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("pointermove", move); c.removeEventListener("webglcontextlost", lost); c.removeEventListener("webglcontextrestored", build); };
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
