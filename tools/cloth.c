// Offline cloth simulation (XPBD). Bakes the draped cloth used by the landing page.
// gcc -O3 -march=native -ffast-math cloth.c -lm -o cloth && ./cloth out.bin
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define N 128
#define NN (N*N)
#define SIZE 3.5f
typedef struct {float x,y,z;} V;
static V p[NN],q[NN],v[NN]; static float h=SIZE/(N-1);
static V mk(float x,float y,float z){V a={x,y,z};return a;}
static V sub(V a,V b){return mk(a.x-b.x,a.y-b.y,a.z-b.z);} static V add(V a,V b){return mk(a.x+b.x,a.y+b.y,a.z+b.z);}
static V mul(V a,float s){return mk(a.x*s,a.y*s,a.z*s);} static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static float len(V a){return sqrtf(dot(a,a));}
static float smin(float a,float b,float k){float t=fmaxf(k-fabsf(a-b),0)/k;return fminf(a,b)-t*t*k*.25f;}
static float ell(V a,V c,V r){V d=sub(a,c);V e=mk(d.x/r.x,d.y/r.y,d.z/r.z);float k0=len(e);V g=mk(d.x/(r.x*r.x),d.y/(r.y*r.y),d.z/(r.z*r.z));float k1=len(g);return k1<1e-6f?-r.y:k0*(k0-1)/k1;}
static float box(V a,V c,V b,float r){V d=sub(a,c);float x=fabsf(d.x)-b.x+r,y=fabsf(d.y)-b.y+r,z=fabsf(d.z)-b.z+r;V m=mk(fmaxf(x,0),fmaxf(y,0),fmaxf(z,0));return len(m)+fminf(fmaxf(x,fmaxf(y,z)),0)-r;}
static float cap(V a,V b,V c,float r){V pa=sub(a,b),ba=sub(c,b);float t=dot(pa,ba)/dot(ba,ba);t=fminf(fmaxf(t,0),1);return len(sub(pa,mul(ba,t)))-r;}
static float sdf(int f,V a){
 switch(f){
 case 0:{ // bust
  float d=ell(a,mk(0,1.40f,.03f),mk(.205f,.275f,.25f));
  d=smin(d,ell(a,mk(0,1.27f,.13f),mk(.12f,.14f,.13f)),.08f);
  d=smin(d,cap(a,mk(0,1.25f,-.02f),mk(0,.95f,-.04f),.105f),.09f);
  d=smin(d,ell(a,mk(0,.84f,-.03f),mk(.50f,.19f,.21f)),.12f);
  d=smin(d,ell(a,mk(0,.52f,-.02f),mk(.37f,.45f,.24f)),.1f);
  return d;}
 case 1:{ // open laptop
  float d=box(a,mk(0,.10f,.28f),mk(.78f,.045f,.52f),.03f);
  float c=cosf(-.30f),s=sinf(-.30f);V b=sub(a,mk(0,.13f,-.24f));V r=mk(b.x,c*b.y-s*-b.z*-1.f,0);
  r.y=c*b.y+s*b.z; r.z=-s*b.y+c*b.z;
  return fminf(d,box(r,mk(0,.50f,0),mk(.78f,.50f,.03f),.025f));}
 case 2:{ // four small busts
  static const float P[4][3]={{-.78f,.86f,.16f},{-.24f,1.12f,-.22f},{.30f,.98f,.22f},{.82f,1.20f,-.16f}};float d=9;
  for(int i=0;i<4;i++){V c=mk(P[i][0],P[i][1],P[i][2]);
   float e=ell(a,c,mk(.135f,.17f,.15f));e=smin(e,ell(a,mk(c.x,c.y-.29f,c.z),mk(.23f,.11f,.13f)),.09f);
   e=smin(e,cap(a,mk(c.x,c.y-.36f,c.z),mk(c.x,0,c.z),.12f),.08f);d=fminf(d,e);}
  return d;}
 case 3: return box(a,mk(0,.58f,0),mk(.60f,.58f,.60f),.035f);
 case 4: // two sealed machines: a small gateway and a taller model host
  return fminf(box(a,mk(-.62f,.40f,.12f),mk(.27f,.40f,.27f),.03f),box(a,mk(.38f,.66f,-.05f),mk(.36f,.66f,.32f),.03f));
 case 5:{ // five steps
  float d=9;for(int i=0;i<5;i++){float ht=.115f*(i+1);d=fminf(d,box(a,mk(-.84f+.42f*i,ht,0),mk(.215f,ht,.62f),.025f));}return d;}
 }
 return 9;}
static float hash[1];
#define G 128
static int head_[1<<16],nxt[NN];
static inline int hk(int x,int y,int z){return ((unsigned)(x*73856093)^(unsigned)(y*19349663)^(unsigned)(z*83492791))&0xffff;}
static void con(int a,int b,float rest,float k){V d=sub(p[a],p[b]);float l=len(d);if(l<1e-7f)return;float s=k*.5f*(l-rest)/l;V c=mul(d,s);p[a]=sub(p[a],c);p[b]=add(p[b],c);}
static void selfcol(float r){memset(head_,-1,sizeof head_);float inv=1/r;
 for(int i=0;i<NN;i++){int k=hk(floorf(p[i].x*inv),floorf(p[i].y*inv),floorf(p[i].z*inv));nxt[i]=head_[k];head_[k]=i;}
 for(int i=0;i<NN;i++){int x=floorf(p[i].x*inv),y=floorf(p[i].y*inv),z=floorf(p[i].z*inv);
  for(int dx=-1;dx<2;dx++)for(int dy=-1;dy<2;dy++)for(int dz=-1;dz<2;dz++)for(int j=head_[hk(x+dx,y+dy,z+dz)];j>=0;j=nxt[j]){
   if(j<=i)continue;int di=abs(i%N-j%N),dj=abs(i/N-j/N);if(di<3&&dj<3)continue;
   V d=sub(p[i],p[j]);float l2=dot(d,d);if(l2<r*r&&l2>1e-10f){float l=sqrtf(l2);V c=mul(d,.25f*(r-l)/l);p[i]=add(p[i],c);p[j]=sub(p[j],c);
     V vi=sub(p[i],q[i]),vj=sub(p[j],q[j]);V av=mul(sub(vj,vi),.12f);p[i]=add(p[i],av);p[j]=sub(p[j],av);}}}}
static V grad(int f,V a){float e=.006f;V n=mk(sdf(f,add(a,mk(e,0,0)))-sdf(f,add(a,mk(-e,0,0))),sdf(f,add(a,mk(0,e,0)))-sdf(f,add(a,mk(0,-e,0))),sdf(f,add(a,mk(0,0,e)))-sdf(f,add(a,mk(0,0,-e))));float l=len(n);return l>1e-7f?mul(n,1/l):mk(0,1,0);}
static float suck=0,wide=.86f;
static void step(float dt,int form,float grab,V gp,float damp,float wind,float t){
 float g=9.8f*.55f;
 if(suck>0&&form<6)for(int i=0;i<NN;i++){float d=sdf(form,p[i]);if(d>.012f&&d<1.1f){V n=grad(form,p[i]);v[i]=sub(v[i],mul(n,suck*dt*(1-d/1.3f)));}}
 for(int i=0;i<NN;i++){v[i].y-=g*dt;v[i].x+=wind*dt*sinf(2.1f*p[i].y+t*1.7f+p[i].z);v[i].z+=wind*dt*cosf(1.7f*p[i].x+t*1.3f);
  v[i]=mul(v[i],1-damp*dt);q[i]=p[i];p[i]=add(p[i],mul(v[i],dt));}
 for(int it=0;it<14;it++){
  int odd=it&1;
  for(int jj=0;jj<N;jj++){int j=odd?N-1-jj:jj;for(int ii=0;ii<N;ii++){int i=odd?N-1-ii:ii;int a=j*N+i;
   if(i+1<N)con(a,a+1,h,.95f);if(j+1<N)con(a,a+N,h,.95f);
   if(i+1<N&&j+1<N){con(a,a+N+1,h*1.41421f,.28f);con(a+1,a+N,h*1.41421f,.28f);}
   if(i+2<N)con(a,a+2,2*h,.10f);if(j+2<N)con(a,a+2*N,2*h,.10f);
   if(i+5<N)con(a,a+5,5*h,.012f);if(j+5<N)con(a,a+5*N,5*h,.012f);}}
  if(grab>0&&it==0)for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i-(N-1)*.5f)*h,z=(j-(N-1)*.5f)*h,r2=x*x+z*z;float C=cosf(.5f),S=sinf(.5f);
   V tt=mk((x*C-z*S)*wide,gp.y-.20f*r2+.05f*sinf(3.1f*x+t*2)*cosf(2.6f*z),(x*S+z*C)*wide);int a=j*N+i;float k=grab*(.010f+.05f*expf(-r2*1.3f));p[a]=add(p[a],mul(sub(tt,p[a]),k));}
  if(it%4==3)selfcol(h*.92f);
  for(int a=0;a<NN;a++){
   if(p[a].y<.012f){p[a].y=.012f;p[a].x+=(q[a].x-p[a].x)*.12f;p[a].z+=(q[a].z-p[a].z)*.12f;}
   if(form<6){float d=sdf(form,p[a])-.014f;if(d<0){float e=.004f;V n=mk(sdf(form,add(p[a],mk(e,0,0)))-sdf(form,add(p[a],mk(-e,0,0))),sdf(form,add(p[a],mk(0,e,0)))-sdf(form,add(p[a],mk(0,-e,0))),sdf(form,add(p[a],mk(0,0,e)))-sdf(form,add(p[a],mk(0,0,-e))));
     float l=len(n);if(l>1e-7f){n=mul(n,1/l);if(d<-.09f)d=-.09f;p[a]=add(p[a],mul(n,-d));V m=sub(p[a],q[a]);V tn=sub(m,mul(n,dot(m,n)));p[a]=sub(p[a],mul(tn,.30f));}}}}
 }
 float mx=6.f;for(int i=0;i<NN;i++){v[i]=mul(sub(p[i],q[i]),1/dt);float l=len(v[i]);if(l>mx)v[i]=mul(v[i],mx/l);}
}
static unsigned char vox[96*96*96];
static void ao(unsigned char*o){memset(vox,0,sizeof vox);float s=96/4.2f;
 #define VI(a) (int)((a+2.1f)*s)
 for(int j=0;j<N-1;j++)for(int i=0;i<N-1;i++){V c=mul(add(p[j*N+i],p[j*N+i+N+1]),.5f);int x=VI(c.x),y=(int)(c.y*s),z=VI(c.z);if(x>=0&&x<96&&y>=0&&y<96&&z>=0&&z<96)vox[(z*96+y)*96+x]=1;}
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){int a=j*N+i;int l=i?a-1:a,r=i<N-1?a+1:a,u=j?a-N:a,d=j<N-1?a+N:a;V e=sub(p[r],p[l]),f=sub(p[d],p[u]);V n=mk(f.y*e.z-f.z*e.y,f.z*e.x-f.x*e.z,f.x*e.y-f.y*e.x);n=mul(n,1/(len(n)+1e-9f));
  if(n.y<0&&0)n=mul(n,-1);float occ=0,w=0;for(int k=0;k<40;k++){float yy=1-2*(k+.5f)/40,rr=sqrtf(1-yy*yy),ph=k*2.39996f;V dd=mk(rr*cosf(ph),yy,rr*sinf(ph));float c=dot(dd,n);if(c<=.05f)continue;w+=c;
   for(float t=.11f;t<.75f;t+=.042f){V c2=add(p[a],mul(dd,t));if(c2.y<0){occ+=c*.55f;break;}int x=VI(c2.x),y=(int)(c2.y*s),z=VI(c2.z);if(x<0||x>=96||y>=96||z<0||z>=96)break;if(vox[(z*96+y)*96+x]){occ+=c*(1-t/.85f);break;}}}
  float A=1-occ/w;o[a]=(unsigned char)(255*fminf(fmaxf(A,0),1));}
}
static FILE*fo;static int nf=0;
static void rec(){static short b[NN*3];static unsigned char o[NN];for(int i=0;i<NN;i++){b[3*i]=(short)lrintf(p[i].x/2.6f*32767);b[3*i+1]=(short)lrintf((p[i].y-1.3f)/2.6f*32767);b[3*i+2]=(short)lrintf(p[i].z/2.6f*32767);}
 ao(o);fwrite(b,2,NN*3,fo);fwrite(o,1,NN,fo);nf++;}
static float ss(float t){t=fminf(fmaxf(t,0),1);return t*t*(3-2*t);}
int main(int c,char**a){fo=fopen(a[1],"wb");
 float ca=cosf(.5f),sa=sinf(.5f);
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=(i-(N-1)*.5f)*h,z=(j-(N-1)*.5f)*h;p[j*N+i]=mk(x*ca-z*sa,1.86f+.004f*sinf(9*x)*cosf(7*z),x*sa+z*ca);v[j*N+i]=mk(0,0,0);}
 float dt=1/240.f,t=0;
 for(int k=0;k<240*7;k++){suck=k>200&&k<240*4?5.5f:(k<240*5?1.5f:0);step(dt,0,0,mk(0,0,0),k<240*4?.9f:5,k<240*3?.25f:0,t);t+=dt;}
 rec();fprintf(stderr,"hero\n");
 float topY[7]={1.7f,1.15f,1.4f,1.2f,1.3f,1.2f,.1f};
 for(int f=1;f<=6;f++){
  // lift from the middle, swap what is underneath, let go
  V c0=p[(N/2)*N+N/2];float T1=1.25f,T2=.45f,T3=3.3f;wide=f==6?.62f:.93f;int s1=T1*240,s2=T2*240,s3=T3*240;float H=2.35f;
  int stamps[12]={(int)(.22f*s1),(int)(.45f*s1),(int)(.7f*s1),s1-1,s1+s2-1,s1+s2+30,s1+s2+62,s1+s2+95,s1+s2+135,s1+s2+200,s1+s2+330,s1+s2+s3-1};int w=0;
  for(int k=0;k<s1+s2+s3;k++){
   float u=ss(k/(float)s1);V gp=mk(c0.x*(1-u),c0.y+(H-c0.y)*u,c0.z*(1-u));
   int form=k<s1*.62f?f-1:(k<s1+s2-10?9:f);float gr=k<s1+s2?fminf(1,k/40.f):0;
   
   float rel=(k-s1-s2)/(float)s3;
   suck=rel>.10f&&rel<.62f?6.5f:(rel>.62f&&rel<.8f?1.5f:0);
   step(dt,form,gr,gp,rel>.55f?6:(rel>0?1.6f:1.1f),rel>.4f?0:.3f,t);t+=dt;
   if(w<12&&k==stamps[w]){rec();w++;}
  }
  fprintf(stderr,"form %d\n",f);}
 fclose(fo);fprintf(stderr,"%d frames\n",nf);return 0;}
