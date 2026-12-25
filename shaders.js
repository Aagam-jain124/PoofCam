// WebGL2 effects. Each shader returns the whole finished frame.
(() => {
const HEAD = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uVid,uBg,uMask,uGlow;
uniform float uT,uK,uP,uSince,uAsp,uVar;
vec3 recolor(vec3 c){if(uVar<.5)return c;float a=uVar<1.5?3.7:uVar<2.5?2.1:4.9;vec3 k=vec3(.57735);return clamp(c*cos(a)+cross(k,c)*sin(a)+k*dot(k,c)*(1.-cos(a)),0.,1.);}
uniform vec4 uBox,uH0,uH1,uEyes;
float mask(vec2 p){return texture(uMask,p).a;}
float glow(vec2 p){return texture(uGlow,p).a;}
vec3 vid(vec2 p){return texture(uVid,p).rgb;}
vec3 bg(vec2 p){return texture(uBg,p).rgb;}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec2(11.3,7.7);a*=.5;}return s;}
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec2 asp(vec2 p){return vec2(p.x*uAsp,p.y);}
float stars(vec2 a,float s){vec2 g=a*s,i=floor(g),f=fract(g)-.5;float h=hash(i);return h>.93?smoothstep(.2,0.,length(f))*(.6+.4*sin(uT*3.+h*60.)):0.;}
`;
const SHADERS = {
galaxy: `void main(){vec2 p=vUv,a=asp(p);float m=mask(p),g=glow(p);vec3 c=vid(p);
 vec2 q=vec2(fbm(a*2.4+uT*.07),fbm(a*2.4+vec2(5.2,1.3)-uT*.05));float n=fbm(a*3.+2.6*q);
 vec3 neb=mix(vec3(.05,.02,.16),vec3(.45,.08,.65),smoothstep(.3,.65,n));neb=mix(neb,vec3(0.,.55,.95),smoothstep(.45,.8,q.x));neb=mix(neb,vec3(1.,.4,.65),smoothstep(.55,.85,q.y)*.85);neb=recolor(neb);
 vec3 being=neb*(.5+1.3*lum(c))+vec3(stars(a+uT*.006,60.)+stars(a-uT*.004,130.));
 vec3 back=c*mix(1.,.3,uK)+vec3(stars(a,45.))*.5*uK;
 vec3 col=mix(back,being,m*uK)+vec3(.45,.4,1.)*smoothstep(0.,.55,g)*(1.-m)*1.3*uK;o=vec4(col,1);}`,
cloak: `void main(){vec2 p=vUv;float m=mask(p);for(int i=0;i<8;i++){float t=float(i)*.785;m=max(m,mask(p+vec2(cos(t),sin(t)*uAsp)*.007));}
 vec2 e=vec2(.014,0.);vec2 gr=vec2(glow(p+e.xy)-glow(p-e.xy),glow(p+e.yx*uAsp)-glow(p-e.yx*uAsp));
 vec2 off=-gr*.05+(vec2(noise(p*22.+uT*2.),noise(p*22.-uT*2.3+9.))-.5)*.006;
 float front=uK*1.3-.12,y=p.y+(fbm(p*9.)-.5)*.14,on=smoothstep(front+.03,front-.03,y);
 vec3 r=vec3(bg(p+off*1.2).r,bg(p+off).g,bg(p+off*.8).b);
 float rim=smoothstep(.05,.5,length(gr));r+=vec3(.3,.75,1.)*rim*(.22+.16*sin(uT*5.+p.y*55.));
 vec3 col=mix(vid(p),r,m*on);col+=vec3(.4,.95,1.)*exp(-abs(y-front)*70.)*m*(1.-step(.995,uK));o=vec4(col,1);}`,
hologram: `void main(){vec2 p=vUv,q=p;float gl=step(.93,noise(vec2(floor(uT*11.),floor(p.y*22.))));
 q.x+=(noise(vec2(p.y*50.,uT*18.))-.5)*.004+gl*(noise(vec2(uT*30.,p.y*9.))-.5)*.07;
 float m=mask(q)*smoothstep(1.-uK*1.1-.05,1.-uK*1.1+.05,p.y);float l=lum(vid(q));
 float edge=abs(l-lum(vid(q+vec2(.003,0))))+abs(l-lum(vid(q+vec2(0,.005))));
 float scan=.7+.3*sin(p.y*760.-uT*16.),band=smoothstep(.06,0.,abs(fract(p.y*1.3-uT*.35)-.5));
 vec3 h=vec3(.08,.7,1.)*(l*1.5+.18)*scan+vec3(.6,1.,1.)*(edge*3.+band*.25);
 vec3 room=mix(vid(p),bg(p)*vec3(.3,.42,.6),uK);
 vec3 col=mix(room,h,m*(.82+.18*noise(vec2(uT*24.,0.))));
 col+=vec3(.1,.7,1.)*smoothstep(0.,.5,glow(q))*(1.-m)*.7*uK;
 float cx=uBox.x+uBox.z*.5;vec2 d=vec2((p.x-cx)*uAsp,(p.y-.975)*5.);
 col+=vec3(.2,.8,1.)*uK*(exp(-abs(length(d)-.42)*18.)+.6*exp(-length(d)*4.));
 col+=vec3(.1,.45,.8)*uK*smoothstep(.25+(1.-p.y)*.25,0.,abs(p.x-cx)*uAsp)*p.y*p.y*.3*(.8+.2*noise(vec2(p.x*90.,uT*3.)));col=mix(col,recolor(col),clamp(max(m,smoothstep(0.,.4,glow(q))),0.,1.));o=vec4(col,1);}`,
frost: `void main(){vec2 p=vUv,a=asp(p);float m=mask(p);vec3 c=vid(p);
 vec3 col=mix(c,vec3(lum(c))*vec3(.72,.9,1.2)+vec3(0.,.03,.1),.75*uK);
 vec2 g=a*11.,i=floor(g),id=i;float d1=9.,d2=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 n=i+vec2(x,y),s=n+vec2(hash(n),hash(n+7.));float d=length(g-s);if(d<d1){d2=d1;d1=d;id=n;}else if(d<d2)d2=d;}
 vec2 off=(vec2(hash(id+1.),hash(id+2.))-.5)*.02;float grow=smoothstep(0.,.25,uK*1.3-(1.-p.y));
 vec3 ice=vid(p+off)*vec3(.65,.9,1.2)+vec3(.1,.22,.35)+vec3(.75,.9,1.)*smoothstep(.07,0.,d2-d1)*.65+pow(max(0.,sin(uT*1.6+hash(id)*6.28)),30.)*.5;
 col=mix(col,ice,m*grow*.88);
 vec2 e=abs(p-.5)*2.;float f=smoothstep(1.3-.5*uK,1.55-.45*uK,max(e.x,e.y)+length(e)*.25+fbm(a*7.)*.7-.35);
 col=mix(col,vec3(.85,.93,1.)*(.72+.5*fbm(a*28.)),f*uK);
 for(int l=0;l<3;l++){float s=9.+float(l)*9.;vec2 sp=a*s+vec2(sin(uT*.6+float(l)*2.)*.7,-uT*(1.1+float(l)*.5));vec2 j=floor(sp),ff=fract(sp)-.5-(vec2(hash(j),hash(j+3.))-.5)*.6;if(hash(j+9.)>.6)col+=smoothstep(.13,.02,length(ff))*.75*uK;}
 o=vec4(col,1);}`,
fire: `vec3 flame(vec4 h){if(h.w<.5)return vec3(0.);vec2 d=(asp(vUv)-asp(h.xy))/h.z;d.y=-d.y;
 float n=fbm(vec2(d.x*1.7+h.x*9.,d.y*1.1-uT*3.4)),n2=fbm(vec2(d.x*3.8,d.y*2.6-uT*6.));
 float w=1.-smoothstep(-.4,3.,d.y)*.82;float r=length(vec2(d.x/w+(n-.5)*1.5*max(0.,d.y+.25),(d.y-.3)*(d.y>.3?.4:1.15)));
 float f=clamp(1.3-r+(n2-.5)*1.2,0.,1.)*smoothstep(-1.2,-.3,d.y)*uK;
 return vec3(smoothstep(0.,.45,f),smoothstep(.25,.85,f)*.92,smoothstep(.7,1.,f)*.8);}
void main(){vec2 p=vUv;vec3 c=vid(p)*mix(1.,.62,uK);vec3 f=flame(uH0)+flame(uH1);
 for(int k=0;k<2;k++){vec4 h=k==0?uH0:uH1;if(h.w<.5)continue;vec2 d=(asp(p)-asp(h.xy))/h.z;c+=vec3(.55,.22,.02)*exp(-dot(d,d)*.12)*(.4+mask(p))*uK*(.85+.15*noise(vec2(uT*12.,float(k))));
  for(int i=0;i<14;i++){float s=float(i)+float(k)*31.,t=fract(uT*(.5+hash(vec2(s,1.))*.7)+hash(vec2(s,2.)));vec2 e=vec2((hash(vec2(s,3.))-.5)*2.2+sin(t*9.+s)*.3,-t*4.5);c+=vec3(1.,.6,.15)*smoothstep(.09,0.,length(d-e))*(1.-t)*uK;}}
 o=vec4(1.-(1.-c)*(1.-recolor(clamp(f,0.,1.))),1);}`,
laser: `vec3 beam(vec2 a,vec2 e,vec2 t){vec2 pa=a-e,ba=t-e;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.),d=length(pa-ba*h);
 float n=noise(vec2(h*30.-uT*28.,3.)),w=.006+.005*n;return vec3(1.,.1,.05)*exp(-d*38.)*(.7+.5*n)+vec3(1.,.85,.75)*smoothstep(w,w*.25,d)+vec3(1.,.3,.1)*exp(-length(pa)*55.);}
void main(){vec2 p=vUv,a=asp(p);vec3 c=vid(p)*mix(1.,.5,uK);c.r+=.05*uK;
 vec2 e0=asp(uEyes.xy),e1=asp(uEyes.zw);vec2 t=uH0.w>.5?asp(uH0.xy):vec2(uAsp*(.5+.42*sin(uT*1.1)),.88+.07*sin(uT*2.3));
 float ext=clamp(uSince*3.,0.,1.);vec2 t0=mix(e0,t,ext),t1=mix(e1,t,ext);
 c+=recolor(clamp((beam(a,e0,t0)+beam(a,e1,t1))*uK,0.,1.));
 vec2 d=a-t;float r=length(d),an=atan(d.y,d.x);
 c+=vec3(1.,.55,.2)*uK*ext*(exp(-r*17.)*1.6+exp(-r*7.)*pow(noise(vec2(an*9.,uT*16.)),4.)*3.);o=vec4(c,1);}`,
aura: `void main(){vec2 p=vUv,a=asp(p);float m=mask(p);
 vec2 n=vec2(fbm(a*8.+vec2(0.,uT*4.)),fbm(a*8.+vec2(3.1,uT*4.6)))-.47;
 float f=max(glow(p+n*.09+vec2(0.,.035)),max(glow(p+n*.14+vec2(0.,.11))*.85,glow(p+n*.2+vec2(0.,.2))*.6));
 f*=(1.-m*.92)*(.35+1.5*fbm(a*vec2(11.,5.)+vec2(0.,uT*6.5)));f=clamp(f*1.7*uK,0.,1.);
 vec3 fl=vec3(smoothstep(0.,.35,f),smoothstep(.2,.95,f)*.8,smoothstep(.85,1.1,f)*.45)*.92;
 vec3 c=vid(p)*mix(1.,.55,uK*(1.-m));c=mix(c,c*vec3(1.08,1.02,.85)+vec3(.04,.02,0.),m*uK);
 c+=vec3(.9,.55,.05)*clamp(m-glow(p)*.85,0.,1.)*uK;
 o=vec4(1.-(1.-c)*(1.-recolor(fl)),1);}`,
hole: `void main(){vec2 p=vUv,a=asp(p),C=vec2(uAsp*.5,.38),d=a-C;float r=length(d),R=.17;
 vec2 s=C+d*(1.-R*R*1.7/(r*r+.002));
 vec3 col=vec3(.004,.008,.03)+vec3(.05,.09,.25)*pow(fbm(s*2.3),3.)*2.5+vec3(.2,.05,.25)*pow(fbm(s*3.1+9.),4.)*2.+vec3(stars(s,26.)+stars(s,61.)*.7);
 col*=smoothstep(R*.97,R*1.03,r);
 float an=atan(d.y,d.x);
 col+=vec3(1.,.75,.45)*exp(-abs(r-R*1.06)*150.)*1.3;
 col+=vec3(1.,.55,.2)*smoothstep(R*1.02,R*1.2,r)*exp(-(r-R*1.2)*14.)*(.35+.9*fbm(vec2(an*4.-uT*.8,r*26.)))*smoothstep(.3,-.7,d.y/r);
 vec2 q=vec2(d.x,d.y*5.6+d.x*d.x*.35);float rr=length(q),qa=atan(q.y,q.x);
 float disk=smoothstep(R*1.15,R*1.5,rr)*smoothstep(R*4.6,R*1.9,rr);
 float sw=fbm(vec2(rr*34.,qa*2.5-uT*1.7+rr*9.));
 vec3 dc=mix(vec3(1.,.93,.8),vec3(1.,.38,.08),smoothstep(R*1.3,R*3.4,rr))*disk*(.35+1.7*sw*sw)*(1.+.6*-d.x/(abs(d.x)+.2));
 if(d.y>0.||r>R)col+=dc*1.5;
 col+=vec3(.9,.5,.25)*exp(-abs(d.y)*55.)*exp(-abs(d.x)*3.2)*.7;
 float m=mask(p);vec3 me=vid(p)*(.85+.15*(1.-uK))+vec3(.55,.28,.08)*clamp(m-glow(p)*.8,0.,1.);
 o=vec4(mix(mix(vid(p),col,uK),me,m),1);}`,
melt: `void main(){vec2 p=vUv;float t=uP*uP*(3.-2.*uP);
 float n=noise(vec2(p.x*26.,3.1))*.6+noise(vec2(p.x*75.,7.7))*.4;
 float hs=clamp(1.-t*(1.25+(n-.5)*1.3),.001,1.);
 vec2 s=vec2(p.x+sin(p.y*28.+uT*3.)*.008*t,1.-(1.-p.y)/hs);
 float m=s.y>=0.?mask(s)*(1.-smoothstep(.85,1.,uP)):0.;
 vec3 me=vid(s);me=mix(me,me*me*1.5,t)+pow(noise(vec2(p.x*60.,p.y*5.-uT*4.)),6.)*.9*t;
 vec3 col=mix(bg(p),me,m);
 float cx=uBox.x+uBox.z*.5,w=uBox.z*.75*smoothstep(0.,.7,uP),ph=.09*smoothstep(.1,.7,uP)*(1.-smoothstep(.75,1.,uP));
 vec2 d=vec2((p.x-cx)/max(w,.001),(1.-p.y)/max(ph,.001));
 float pud=smoothstep(1.05,.9,length(d)+(noise(vec2(p.x*22.,uT))-.5)*.3)*step(.001,ph);
 vec3 pc=vid(vec2(cx,.93))*.6+pow(noise(vec2(p.x*30.-uT,p.y*90.)),5.)*1.2;
 o=vec4(mix(col,pc,pud),1);}`,
vortex: `void main(){vec2 p=vUv,a=asp(p),C=asp(vec2(uBox.x+uBox.z*.5,uBox.y+uBox.w*.45)),d=a-C;float r=length(d),an=atan(d.y,d.x);
 float t=uP*uP*(3.-2.*uP),sc=max(1.-t,.001),R=r/sc,A=an-t*t*10.*exp(-R*1.6)-t*2.5;
 vec2 s=C+R*vec2(cos(A),sin(A));s.x/=uAsp;
 float m=(s.x<0.||s.x>1.||s.y<0.||s.y>1.)?0.:mask(s)*(1.-smoothstep(.93,1.,uP));
 float e=sin(uP*3.14159);
 vec2 bp=C+(1.-.35*e*exp(-r*5.))*r*vec2(cos(an+e*1.6*exp(-r*5.)),sin(an+e*1.6*exp(-r*5.)));bp.x/=uAsp;
 vec3 col=mix(bg(bp),vid(s),m);
 float arm=pow(.5+.5*sin(an*3.+r*34.-uT*11.),4.)*exp(-r*5.);
 col+=(vec3(.55,.2,1.)*arm*2.+vec3(.2,.8,1.)*exp(-abs(r-.09*sc-.015)*60.))*e;
 col*=1.-smoothstep(.07,.02,r)*e;o=vec4(col,1);}`,
teleport: `void main(){vec2 p=vUv;float cx=uBox.x+uBox.z*.5;
 float wh=smoothstep(0.,.3,uP),dis=smoothstep(.25,.85,uP)*1.45;
 vec2 cell=floor(vec2(p.x*220.,p.y*40.+noise(vec2(floor(p.x*220.),1.))*9.));
 float kill=step(hash(cell)*.45+p.y*.0+(p.y)*.55+.0001,dis-.0);
 float m=mask(p)*(1.-kill)*(1.-step(.98,uP));
 vec3 me=mix(vid(p),vec3(.75,.95,1.),wh*(.55+.45*noise(vec2(p.x*120.,p.y*6.+uT*14.))));
 vec3 col=mix(bg(p),me,m);
 float show=smoothstep(0.,.15,uP)*(1.-smoothstep(.88,1.,uP));
 float w=uBox.z*.55*(1.-smoothstep(.72,1.,uP))+.004,x=abs(p.x-cx);
 col+=vec3(.25,.65,1.)*show*smoothstep(w,w*.3,x)*(.22+.4*noise(vec2(p.x*90.,p.y*2.+uT*7.)));
 col+=vec3(.7,.95,1.)*show*exp(-abs(x-w)*160.)*.7;
 vec2 g=vec2(p.x*uAsp*55.,(p.y+uT*.7+noise(vec2(floor(p.x*uAsp*55.),4.)))*38.),f=fract(g)-.5;
 col+=vec3(.8,.97,1.)*step(.86,hash(floor(g)))*smoothstep(.35,0.,length(f*vec2(1.,.55)))*show*smoothstep(w*1.2,w*.5,x)*1.6;
 o=vec4(col,1);}`,
};
const VERT = `#version 300 es
out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}`;

let cv, gl, progs = {}, tex;
function init() {
  cv = document.createElement('canvas');
  gl = cv.getContext('webgl2', { premultipliedAlpha: false, antialias: false });
  if (!gl) return false;
  cv.addEventListener('webglcontextlost', () => { gl = null; });
  progs = {};
  tex = [0, 1, 2, 3].map((i) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  });
  return true;
}
function build(name) {
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, HEAD + SHADERS[name])); gl.linkProgram(pr);
  return pr;
}
// images: [video, background, mask, glow]
function render(name, W, H, images, u) {
  if (!gl && !init()) return null;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  gl.viewport(0, 0, W, H);
  const pr = progs[name] ||= build(name);
  gl.useProgram(pr);
  ['uVid', 'uBg', 'uMask', 'uGlow'].forEach((n, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images[i]);
    gl.uniform1i(gl.getUniformLocation(pr, n), i);
  });
  for (const [k, v] of Object.entries(u)) {
    const loc = gl.getUniformLocation(pr, k);
    if (Array.isArray(v)) gl.uniform4fv(loc, v); else gl.uniform1f(loc, v);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return cv;
}
window.__poofGL = { render, names: Object.keys(SHADERS) };
})();
