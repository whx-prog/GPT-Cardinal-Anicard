import * as THREE from 'three';

// The capital uses a local floor plane at +5 m. Static geometry is emitted into
// indexed batches by district so distant streets can be culled independently.
export function buildCity(scene, ground, addCollider, materials, outposts=null) {
  const town = new THREE.Group();
  town.name = 'Meridian | Grand capital';
  town.position.y = 5;
  scene.add(town);
  const TAU = Math.PI * 2, PI = Math.PI, {sin,cos,sqrt,abs,hypot}=Math;
  let seed=1032421;
  function rand(){ seed=Math.imul(1664525,seed)+1013904223|0; return (seed>>>0)/4294967296; }
  const pick=a=>a[Math.floor(rand()*a.length)];
  const wall=0xe8cba1, white=0xf9e6c2, dark=0x533424, oak=0x845135, blue=0x497092,
    slate=0x394b6b, green=0x537668, red=0xb24429, ink=0x223044, gold=0xe7ae4c, wine=0x9f2f25;
  const mats={}, scale={}, gain={};
  function define(id,base,w,h,g,opts={}) {
    mats[id]=base ? base.clone() : new THREE.MeshStandardMaterial();
    Object.assign(mats[id],{vertexColors:true},opts);
    scale[id]=[1/w,1/h]; gain[id]=g;
  }
  // Tileable mineral wash and hand-leaded glass for the buildings.
  function surfaceMap(makePixel,N=256) {
    const data=new Uint8Array(N*N*4);
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const idx=(j*N+i)*4, col=makePixel(i/N,j/N,i,j);
      data[idx]=col[0];data[idx+1]=col[1];data[idx+2]=col[2];data[idx+3]=255;
    }
    const tx=new THREE.DataTexture(data,N,N);
    tx.wrapS=tx.wrapT=THREE.RepeatWrapping;
    tx.generateMipmaps=true;tx.magFilter=THREE.LinearFilter;tx.minFilter=THREE.LinearMipMapLinearFilter;
    tx.anisotropy=4;tx.needsUpdate=true;return tx;
  }
  const hash=(x,y)=>(Math.imul(Math.imul((x&255)+137,1619)^Math.imul((y&255)+59,691),374761393)>>>16)/65535;
  function noise(x,y,p){
    x*=p;y*=p;
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    return (1-b)*((1-a)*hash(i,j)+a*hash((i+1)%p,j))+b*((1-a)*hash(i,(j+1)%p)+a*hash((i+1)%p,(j+1)%p));
  }

  const glassMap=surfaceMap((x,y)=>{
    const a=Math.abs(x+y-Math.round(x+y)),b=Math.abs(x-y-Math.round(x-y));
    const v=151+32*noise(x,y,5)+60*Math.sin(PI*x);
    return Math.min(a,b)<.036?[41,46,54]:[v*.91,v*.97,v];
  },64);
  const fabric=surfaceMap((x,y,i,j)=>{
    const n=177+34*noise(x,y,4)+19*noise(x,y,16)+12*Math.cos(y*TAU*54)+11*Math.cos(x*TAU*54);
    return [n,n,n];
  });
  define('s',materials.stone,5.3,4.1,2.01);
  define('r',materials.tile,4.5,3.6,1.9);
  define('w',materials.wood,2.4,2.4,2.1);
  define('p',materials.paving,5.9,5.9,1.85);
  define('q',materials.court||materials.paving,3.81,3.81,2.1);
  define('c',materials.plaster,3.57,3.14,1.83,{roughness:.84});
  define('f',null,1,1,.78,{roughness:.93});
  define('m',null,1,1,1,{roughness:.36,metalness:.58});
  define('g',null,.59,.65,1,{map:glassMap,roughness:.19,metalness:.25,emissive:new THREE.Color(0x191c1d)});
  define('l',null,.59,.65,1,{map:glassMap,emissiveMap:glassMap,emissive:new THREE.Color(0xff952e),emissiveIntensity:1.54});
  define('v',null,1,1,1,{map:fabric,roughness:.82,side:THREE.DoubleSide});
  define('h',null,1,1,1,{roughness:.16,metalness:.21,emissive:new THREE.Color(0x123f4c),side:THREE.DoubleSide});
  // Baked windows hold the silhouette from the aerial view. They replace
  // all individual mullions and masonry relief once the camera is two streets away.
  const savedSeed=seed;
  const siding=document.createElement('canvas');siding.width=siding.height=256;
  const brush=siding.getContext('2d');
  const band=(c,x,y,w,h)=>{brush.fillStyle=c;brush.fillRect(x,y,w,h);};
  band('#ede9df',0,0,256,256);band('#c3b7a6',0,0,256,18);
  for(let i=0;i<8000;i++)band(i%3?'#c7c0aa38':'#8a7f7030',rand()*256,rand()*256,rand()*10,1+rand()*2);
  band('#987e61',0,246,256,10);band('#695340',0,251,256,5);
  band('#baa897',72,39,112,165);band('#362f26',79,46,98,153);
  band('#3c5264',84,52,88,140);band('#61727c',84,52,88,31);
  band('#a0845e',124,49,7,147);band('#8e7048',81,91,98,6);
  band('#5a4535',64,31,128,12);band('#705942',60,197,136,11);
  band('#e4d4bd',60,197,136,5);band('#6e614d',42,51,26,143);band('#6e614d',188,51,26,143);
  seed=savedSeed;
  const farMap=new THREE.CanvasTexture(siding);farMap.wrapS=farMap.wrapT=THREE.RepeatWrapping;farMap.colorSpace=THREE.SRGBColorSpace;
  define('z',null,1,1,.92,{map:farMap,roughness:.9});
  const windows={value:0}
  mats.z.onBeforeCompile=s=>{
   s.uniforms.litHours=windows
   s.vertexShader='varying float house;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   house=1.;
   #ifdef USE_INSTANCING
   house=instanceMatrix[3].x*.357+instanceMatrix[3].z*.176;
   #endif`)
   s.fragmentShader='uniform float litHours;varying float house;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float on=fract(sin(dot(floor(vMapUv),vec2(61.8,57.34))+house)*704.84);
    vec2 tile=fract(vMapUv);
    float inside=step(.333,tile.x)*step(tile.x,.666)*step(.25,tile.y)*step(tile.y,.79);
    float trim=step(.018,abs(tile.x-.5))*step(.02,abs(tile.y-.634));
    totalEmissiveRadiance+=litHours*vec3(2.45,.93,.22)*inside*trim*smoothstep(.68,.81,on);`)
  }
  mats.z.customProgramCacheKey=()=>'distantLantern'
  mats.g.emissiveMap=glassMap
  function lighting(){
    windows.value=scene.userData.night||0
    mats.g.emissive.set(windows.value?0xb57638:0x242428)
    mats.l.emissiveIntensity=1.54+windows.value*2.21
  }
  const tintCache=new Map(); let groups=new Map(), detail=0, instancing=false;
  let cx=0,cz=0,u=1,v=0,sector=0,lift=0,zone=null;
  function local(x,z,a,fn) {
    const saved=[cx,cz,u,v,sector];
    cx+=x*u+z*v; cz+=z*u-x*v;
    const xaxis=u*cos(a)-v*sin(a);
    v=v*cos(a)+u*sin(a); u=xaxis;
    fn();
    [cx,cz,u,v,sector]=saved;
  }
  function collide(x,z,r) { if(instancing)return;addCollider(cx+x*u+z*v,cz+z*u-x*v,r); }
  function rectCollision(w,d,offset=0) {
    const r=Math.min(1.84,w*.495,d*.495);
    const nx=Math.ceil((w-2*r)/(1.26*r)),nz=Math.ceil((d-2*r)/(1.26*r));
    for(let i=0;i<=nx;i++) for(let j=0;j<=nz;j++) if(i===0||i===nx||j===0||j===nz)
      collide((i/nx-.5)*(w-2*r),offset+(j/nz-.5)*(d-2*r),r+.13);
  }
  function dist(a,b){return hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);}
  function face(t,col,points,uv,shade=1){
    if(instancing && t!=='z') {if(detail===2)t='f';else if(detail===1 && t!=='r' && t!=='t')t='c';}
    const key=t+sector;
    let b=groups.get(key); if(!b) groups.set(key,b={t,p:[],uv:[],c:[],i:[]});
    let rgb=tintCache.get(col); if(!rgb) tintCache.set(col,rgb=new THREE.Color(col));
    const start=b.p.length/3, len=points.length;
    if(!uv){
      const width=dist(points[0],points[1]),height=dist(points[0],points[len-1]);
      uv=[[0,0],[width,0],[width,height],[0,height]];
      if(t==='z'){
        const U=Math.max(1,Math.round(width/3.72)),V=Math.max(1,Math.round(height/3.52));
        uv=[[0,0],[U,0],[U,V],[0,V]];
      }
      if(len===3) uv[2]=[width*.5,height];
    }
    for(let i=0;i<len;i++){
      const [x,y,z]=points[i],k=gain[t]*shade*(y<.11&&t!=='p'&&t!=='q'?.78:1);
      b.p.push(cx+x*u+z*v,y+lift,cz+z*u-x*v);
      b.uv.push(uv[i][0]*scale[t][0],uv[i][1]*scale[t][1]);
      b.c.push(rgb.r*k,rgb.g*k,rgb.b*k);
      if(i>1) b.i.push(start,start+i-1,start+i);
    }
  }
  // Most near-surface details only need a single, outward-facing quad.
  function panel(t,col,x,y,z,w,h){
    const a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2;
    face(t,col,[[a,c,z],[b,c,z],[b,d,z],[a,d,z]]);
  }
  function deck(t,col,x,y,z,w,d) {
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
    face(t,col,[[a,y,e],[b,y,e],[b,y,c],[a,y,c]],[[a,e],[b,e],[b,c],[a,c]]);
  }
  function box(t,col,x,y,z,w,h,d){
    const a=x-w/2,b=x+w/2,c=y-h/2,f=y+h/2,g=z-d/2,e=z+d/2;
    panel(t,col,x,y,e,w,h);
    face(t,col,[[b,c,g],[a,c,g],[a,f,g],[b,f,g]]);
    face(t,col,[[a,c,g],[a,c,e],[a,f,e],[a,f,g]]);
    face(t,col,[[b,c,e],[b,c,g],[b,f,g],[b,f,e]]);
    face(t,col,[[a,f,e],[b,f,e],[b,f,g],[a,f,g]]);
    if(c>.12) face(t,col,[[a,c,g],[b,c,g],[b,c,e],[a,c,e]],null,.73);
  }
  function beam(t,col,x1,y1,x2,y2,z,w,d=.08) {
    const dx=x2-x1,dy=y2-y1,k=w*.5/hypot(dx,dy);
    const A=[x1+dy*k,y1-dx*k,z],B=[x2+dy*k,y2-dx*k,z],
          C=[x2-dy*k,y2+dx*k,z],D=[x1-dy*k,y1+dx*k,z];
    face(t,col,[A,B,C,D]);
    if(d>0) {
      const E=[A[0],A[1],z-d],F=[B[0],B[1],z-d],G=[C[0],C[1],z-d],H=[D[0],D[1],z-d];
      face(t,col,[E,F,B,A]); face(t,col,[D,C,G,H]); face(t,col,[H,G,F,E]);
    }
  }
  function trunk(t,col,x,y,z,r,b,h,n=12,cap=true){
    for(let i=0;i<n;i++){
      const a=TAU*i/n,j=TAU*(i+1)/n;
      const A=[x+sin(a)*r,y,z+cos(a)*r],B=[x+sin(j)*r,y,z+cos(j)*r],
            C=[x+sin(j)*b,y+h,z+cos(j)*b],D=[x+sin(a)*b,y+h,z+cos(a)*b];
      const q=i*TAU*Math.max(b,r)/n,s=(i+1)*TAU*Math.max(b,r)/n,depth=hypot(h,b-r);
      if(b>.0001){
        face(t,col,[A,B,C,D],[[q,0],[s,0],[s,depth],[q,depth]]);
        if(cap) face(t,col,[D,C,[x,y+h,z]],[[D[0],D[2]],[C[0],C[2]],[x,z]]);
      } else face(t,col,[A,B,C],[[q,0],[s,0],[(q+s)*.5,depth]]);
    }
  }
  function ring(t,col,x,y,z,ri,ro,n=36,a=0,b=TAU){
    for(let i=0;i<n;i++){
      const m=a+(b-a)*i/n,k=a+(b-a)*(i+1)/n;
      const points=[[x+ro*sin(m),y,z+ro*cos(m)],[x+ro*sin(k),y,z+ro*cos(k)],
                    [x+ri*sin(k),y,z+ri*cos(k)],[x+ri*sin(m),y,z+ri*cos(m)]];
      face(t,col,points,points.map(p=>[p[0],p[2]]));
    }
  }
  function arch(t,col,x,y,z,inner,outer,n=12){
    for(let i=0;i<n;i++) {
      const a=i*PI/n,k=(i+1)*PI/n;
      const A=[x+outer*cos(a),y+outer*sin(a),z],B=[x+outer*cos(k),y+outer*sin(k),z];
      if(inner===0)face(t,col,[A,B,[x,y,z]]);
      else face(t,col,[A,B,[x+inner*cos(k),y+inner*sin(k),z],[x+inner*cos(a),y+inner*sin(a),z]],null,i%2?.9:1);
    }
  }
  const shadeP=[],shadeC=[],shadeI=[];
  function shadow(x,z,w,d,f=.32) { if(instancing)return;
    let start=shadeP.length/3;
    for(let i=0;i<13;i++){
      const a=TAU*i/12,dx=x+sin(a)*w,dz=z+cos(a)*d;
      for(let k of [.5,1]){
        const X=x+(dx-x)*k,Z=z+(dz-z)*k;
        shadeP.push(cx+X*u+Z*v,.075+lift,cz+Z*u-X*v); shadeC.push(.04,.019,.012,k===1?0:f);
      }
      if(i>0){
        const q=start+2*i;
        shadeI.push(q-2,q-1,q+1,q-2,q+1,q);
        if(i>1)shadeI.push(start,q-2,q);
      }
    }
  }

  function crest(z,y,a,h,col) {
    panel('c',gold,0,y-h*.44,z,a,h*.88);
    panel('c',col,0,y-h*.435,z+.012,a-.11,h*.87);
    face('c',gold,[[-a*.5,y-h*.88,z],[0,y-h-a*.27,z],[a*.5,y-h*.88,z]]);
    face('c',col,[[-a*.46,y-h*.86,z+.015],[0,y-h-a*.22,z+.015],[a*.46,y-h*.86,z+.015]]);
    const Y=y-h*.47,Z=z+.035;
    face('c',gold,[[-a*.27,Y,Z],[0,Y-a*.58,Z],[a*.27,Y,Z],[0,Y+a*.68,Z]]);
    face('c',col,[[-a*.13,Y,Z+.01],[0,Y-a*.24,Z+.01],[a*.13,Y,Z+.01],[0,Y+a*.33,Z+.01]]);
    for(let s of [-1,1]) beam('c',white,0,Y-a*.13,s*a*.4,Y+a*.31,Z+.015,.052,0);
    box('m',gold,0,y,z,a+.28,.09,.12);
  }
  
  function lancet(x,y,z,w,h,t='g',col=0x34434b,border=white){
    const dh=h-w/2;
    panel(t,col,x,y+dh/2,z,w,dh); arch(t,col,x,y+dh,z,0,w/2,8);
    for(let s of [-1,1])panel('c',border,x+s*(w/2+.065),y+dh/2,z,.13,dh+.02);
    arch('c',border,x,y+dh,z,w/2,w/2+.13,8);
    panel('c',border,x,y+h*.45,z+.014,.06,h*.9);
    panel('c',border,x,y+dh*.76,z+.014,w,.07);
  }

  function barrel(x,z,size=1){
    shadow(x,z,.66*size,.66*size);
    trunk('w',oak,x,.05,z,size*.32,size*.39,.43*size,10,false);
    trunk('w',oak,x,.05+.43*size,z,.39*size,.32*size,.46*size,10);
    for(let a of [.09,.68]) trunk('m',0x423932,x,.05+a*size,z,.363*size,.369*size,.08*size,10,false);
    collide(x,z,.35*size);
  }
  function lantern(x,y,z,post=false) {
    if(post){
      shadow(x,z,.57,.56,.33);
      trunk('s',wall,x,.03,z,.32,.21,.55,8);
      trunk('m',ink,x,.52,z,.095,.063,y-.85,8);
      trunk('m',gold,x,.61,z,.112,.112,.09,8);
      collide(x,z,.24);
    }
    trunk('m',ink,x,y-.38,z,.094,.224,.19,6);
    trunk('l',0xf4ba54,x,y-.19,z,.158,.213,.44,6);
    trunk('m',ink,x,y+.25,z,.29,.044,.21,6);
    for(let s of [-1,1])box('m',ink,x+.15*s,y,z,.034,.55,.18);
  }
  function planter(x,y,z,w){
    box('w',oak,x,y,z,w,.2,.31);
    const petals=pick([0xe14a37,0xf1cc5c,0xdf7e92,0xfff8db]);
    for(let i=0;i<w*9;i++){
      const k=x+(rand()-.5)*w,h=y+.17+rand()*.33,X=k+rand()*.32-.16;
      face('v',pick([0x607431,0x405329,0x628043,0x889346]),[[k-.11,y+.09,z],[k+.1,y+.08,z+.11],[X,h,z+rand()*.27]]);
      if(i%2===0) face('v',petals,[[X-.073,h,z+.17],[X,h-.07,z+.2],[X+.084,h+.012,z+.17],[X,h+.08,z+.14]]);
    }
  }
  function glass(x,y,z,w=1,h=1.4,detailed=true){
    const bright=rand()<.14;
    panel('c',0x29221b,x,y,z,w+.23,h+.22);
    panel(bright?'l':'g',bright?0xffb660:pick([0x49606e,0x426178,0x303843,0x263340]),x,y,z+.011,w,h);
    panel('c',0xb58b5d,x,y,z+.025,.054,h);
    panel('c',oak,x,y+.13*h,z+.026,w,.062);
    box('w',dark,x,y-h/2-.11,z+.08,w+.41,.14,.26);
    if(detailed){
      box('w',dark,x,y+h/2+.1,z+.05,w+.37,.14,.19);
      const col=pick([green,0x416070,0x985c39,0x6d422b]);
      for(let s of [-1,1]){
        const X=x+s*(w*.5+.29);
        panel('w',col,X,y,z+.036,.34,h);
        for(let j of [-1,1])panel('m',0x3b3327,X,y+j*h*.32,z+.052,.36,.046);
      }
      if(rand()<.55)planter(x,y-h*.5-.055,z+.23,w+.29);
    }
  }
  function door(x,z,detailed){
    const w=1.42;
    panel('c',0x261c16,x,1,z+.013,w+.4,2);
    panel('w',oak,x,1,z+.025,w,2);
    for(let i=1;i<8;i++)panel('c',0x422419,x-w/2+i*w/8,1,z+.031,.015,2);
    for(let j of [.35,1.54])panel('m',ink,x,j,z+.04,w,.088);
    box('m',gold,x+.47,1.03,z+.06,.11,.14,.11);
    arch('c',dark,x,2,z+.042,.7,.93,10);
    arch('g',0x705032,x,2,z+.04,0,.7,10);
    if(detailed){
      for(let i=1;i<6;i++)beam('m',0xce9950,x,2,x+.72*cos(i*PI/6),2+.72*sin(i*PI/6),z+.048,.05,0);
      box('s',white,x,.097,z+.16,1.9,.14,.49);
      box('m',ink,x-1.29,2.82,z+.34,.09,.1,.79);
      lantern(x-1.29,2.35,z+.58);
    }
  }
  function canopy(x,z,w,col,height=3.33,d=1.64) {
    const n=Math.ceil(w/.47);
    for(let j=0;j<n;j++){
      const a=x-w*.5+w*j/n,b=a+w/n,h=height-1.03;
      const hue=j%2===0?0xf3dfb3:col;
      face('v',hue,[[a,h,z+d],[b,h,z+d],[b,height,z],[a,height,z]]);
      panel('v',hue,(a+b)/2,h-.087,z+d,b-a,.18);
      face('v',hue,[[a,h-.17,z+d],[(a+b)/2,h-.29,z+d+.03],[b,h-.17,z+d]]);
    }
    box('w',dark,x,height-1.12,z+d-.052,w+.23,.11,.11);
    for(let s of [-1,1])box('w',dark,x+s*(w*.48),1.14,z+d-.21,.09,2.28,.09);
  }
  function stall(x,z,angle,col){
    local(x,z,angle,()=>{
      const w=4.43;
      canopy(0,-.94,w,col,3.35,2.42);
      shadow(0,.1,3.5,2.33,.36);
      for(let s of [-1,1])box('w',dark,s*2.12,1.67,-.92,.12,3.35,.12);
      box('w',oak,0,.46,.81,w,.88,1.13);
      box('w',dark,0,.92,.81,w+.18,.14,1.22);
      for(let k=-2;k<=2;k++) box('w',0x70462a,k*(w-.14)*.25,.45,1.401,.147,.84,.091);
      for(let k of [.21,.67])box('w',0x9d7143,0,k,1.403,w,.093,.058);
      for(let k of [-1,1])beam('w',oak,0,.24,k*(w-.21)*.5,.73,1.459,.097,.042);
      for(let k of [-1,1]) {
        box('w',oak,k*(w/2-.11),1.52,1.27,.13,1.36,.13);
        box('m',gold,k*(w/2-.11),1.1,1.27,.15,.083,.15);
      }
      for(let j=-1;j<=1;j++){
        const x=j*1.41;
        box('w',0x9a673a,x,1.07,.85,1.29,.21,.98);
        const hue=pick([0x951f23,0xe19339,0xa8b743,0x7d9250,0xae4424]);
        for(let k=0;k<10;k++){
          const X=x+(k%5-2)*.23+rand()*.065,Z=.66+Math.floor(k/5)*.38+rand()*.08;
          const h=.13+rand()*.087;
          trunk('c',hue,X,1.118,Z,.088,.135,h*.52,6,false);
          trunk('c',hue,X,1.118+h*.52,Z,.135,.06,h*.56,6);
          face('v',0x557329,[[X-.046,1.11+h,Z],[X+.048,1.11+h,Z],[X+(k%2?.086:-.089),1.192+h,Z+.07]]);
        }
      }
      rectCollision(w,1.86,.39); barrel(-2.82,.03,1.19);
    });
  }
  
  function roof(w,d,eave,rise,color,ridge=true) {
    const a=w/2,b=d/2;
    for(let s of [-1,1]) {
      face('r',color,[[s*a,eave,s*b],[s*a,eave,-s*b],[0,eave+rise,-s*b],[0,eave+rise,s*b]]);
      box('w',dark,s*a,eave-.089,0,.16,.19,d+.07);
    }
    if(ridge) box('m',0x644937,0,eave+rise,0,.18,.16,d+.09);
  }
  function dormer(x,y,z){
    local(x,z,0,()=>{
      box('w',oak,0,y+.37,0,1.28,1.17,1.38);
      face('c',wall,[[-.64,y+.94,.7],[.64,y+.94,.7],[0,y+1.68,.7]]);
      glass(0,y+.43,.724,.66,.71,false);
      roof(1.62,1.71,y+.91,.85,blue,false);
    });
  }
  const roofs=[0x496889,0x566782,0x47637c,0xb65a31,0xaa4128,0x687988,0x3b685d];
  function ivy(x,y,z,len,dir) {
    const saved=seed,leaf=[0x2d5228,0x355529,0x5f7130,0x647533,0x456730,0x365128];
    for(let branch=0;branch<5;branch++){
      let a=x+branch*.26*dir,b=y;
      const n=Math.ceil(len*(.65+rand()*.7)/.22)*((branch>1)?.68:1);
      for(let j=0;j<n;j++){
        const k=a+(rand()-.5)*.22,m=b-.21;
        beam('v',0x484129,a,b,k,m,z,.037,0);
        for(let s of [-1,1]){
          const f=pick(leaf),r=.14+rand()*.121,Z=z+rand()*.106;
          const X=k+r*s,Y=m+rand()*.14;
          face('v',f,[[k,m,Z],[X,Y+r*.5,Z+.046],[X+r*.35*s,Y-r*.41,Z+.12],[X,Y-r*.66,Z+.075]]);
          if(rand()<.17)face('v',0xcbbdea,[[X-.054,Y,Z+.1],[X,Y-.068,Z+.13],[X+.069,Y,Z+.16],[X,Y+.06,Z+.14]]);
        }
        a=k;b=m;
      }
    }
    seed=saved;
  }

  const pools=[],heritage=[],districts=[],housePlots=[];
  const bisque=0xffe6b9,ivory=0xfff2d2,ochre=0xbd8448,umber=0x432f29,brass=0xd09545,
        sea=0x225760,oxide=0x526e60,bronze=0x65523b,copper=0xab5f39, indigo=0x263950;
  const signs=[0x872f33,0x2d645b,0x335578,0x9a6126,0x723957];
  // A kit is authored three times. Its finest geometry is streamed in only in
  // the handful of nearby streets, keeping the rest of the kilometre-wide city cheap.
  function bake(map){
    const list=[];
    for(const [key,b] of map){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));
      geo.setIndex(b.i);geo.computeVertexNormals();geo.computeBoundingSphere();
      if(b.t==='t'&&instancing){
        const pos=geo.getAttribute('position'),norm=geo.getAttribute('normal'),tangent=new THREE.Vector3();
        for(let i=0;i<pos.count;i++){
          tangent.fromBufferAttribute(pos,i);tangent.y=tangent.y*.63-2.16;
          tangent.normalize();norm.setXYZ(i,tangent.x,tangent.y,tangent.z);
        }
      }
      list.push({geo,mat:mats[b.t],casts:'swcrvftz'.includes(b.t),key});
    }
    map.clear();return list;
  }
  function kit(name,fn,lod=[64,174,2400]){
    const restore=[groups,detail,instancing,sector,seed,cx,cz,u,v];
    instancing=true;cx=0;cz=0;u=1;v=0;sector=0;
    const levels=[];
    for(let i=0;i<lod.length;i++){
      seed=10733+37*pools.length;detail=i;groups=new Map();fn(i);
      levels.push({limit:lod[i],data:bake(groups),parts:[],n:0});
    }
    [groups,detail,instancing,sector,seed,cx,cz,u,v]=restore;
    let result={name,levels,items:[]};pools.push(result);return result;
  }
  function place(asset,x,z,yaw=0,sx=1,sy=sx,sz=sx,tint=0xffffff,y=0) {
    const X=cx+x*u+z*v,Z=cz+z*u-x*v,A=Math.atan2(v,u)+yaw;
    const mat=new THREE.Matrix4().makeRotationY(A);
    mat.scale(new THREE.Vector3(sx,sy,sz));mat.setPosition(X,y+lift,Z);
    let shade=tintCache.get(tint); if(!shade)tintCache.set(tint,shade=new THREE.Color(tint));
    asset.items.push({x:X,z:Z,y:y+lift+12,mat,shade,zone});
  }
  function finishKits(){
    for(const asset of pools){
      for(const level of asset.levels)for(const {geo,mat,casts} of level.data){
        if(!asset.items.length)continue;
        const m=new THREE.InstancedMesh(geo,mat,asset.items.length);
        m.name=asset.name;m.castShadow=casts;m.receiveShadow=true;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.count=0;town.add(m); level.parts.push(m);
      }
    }
  }
  const oldCam=new THREE.Vector3(1e5,1e5,1e5);
  function visibility(cam){
    const pos=cam?.position??cam??{x:0,y:7,z:4690};
    if(!Number.isFinite(pos.x)||oldCam.distanceToSquared(pos)<9)return;
    oldCam.copy(pos);
    for(const pool of pools){
      for(const layer of pool.levels)layer.n=0;
      for(const item of pool.items){
        if(item.zone&&farFrom(pos,item.zone))continue;
        const dx=pos.x-item.x,dz=pos.z-item.z,dy=pos.y-item.y,d=dx*dx+dy*dy+dz*dz;
        for(const layer of pool.levels)if(d<layer.limit*layer.limit) {
          const idx=layer.n++;
          for(const part of layer.parts){
            part.setMatrixAt(idx,item.mat);part.setColorAt(idx,item.shade);
          }
          break;
        }
      }
      for(const layer of pool.levels) for(const m of layer.parts){
        m.count=layer.n;m.visible=m.count>0;
        if(m.visible) {m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();}
      }
    }
  }
  function column(x,z,y,h,r,col=white,ornate=true){
    const base=y+r*1.36,top=y+h-r*1.47;
    box('s',col,x,y+r*.25,z,r*2.9,r*.52,r*2.9);
    trunk('s',col,x,y+r*.49,z,r*1.32,r*.98,r*.9,12,false);
    trunk('s',col,x,base,z,r,r*.81,top-base,12,false);
    trunk('s',col,x,top,z,r*.81,r*1.36,r*.89,12,false);
    box('s',col,x,y+h-r*.29,z,r*2.89,r*.58,r*2.89);
    if(!ornate)return;
    for(let a of [.54,1.24,h/r-1.5,h/r-.54]){
      const R=r*(a===.54||a>h/r-1?1.41:1.1);
      trunk('m',brass,x,y+a*r,z,R,R,.13*r,12);
    }
    for(let i=0;i<8;i++)local(x,z,TAU*i/8,()=>{
      const q=r*.11;
      face('c',0xdec7a9,[[-q,base+r,r],[q,base+r,r],[q,top-r*.65,r*.86],[-q,top-r*.65,r*.86]]);
    });
  }
  function walkwayArch(radius,spring,top,d,n=18,stone=wall){
    // Real vault, open under the springing line. Each voussoir has its own face.
    for(let j=0;j<n;j++){
      const a=j*PI/n,b=(j+1)*PI/n;
      const A=[radius*cos(a),spring+radius*sin(a),d/2],B=[radius*cos(b),spring+radius*sin(b),d/2];
      face('s',stone,[A,[A[0],top,d/2],[B[0],top,d/2],B]);
      face('s',0xb29b7a,[B,[B[0],B[1],-d/2],[A[0],A[1],-d/2],A]);
    }
    arch('s',ivory,0,spring,d/2+.021,radius,radius+.18*radius,n);
    arch('m',bronze,0,spring,d/2+.03,radius*1.18,radius*1.208,n);
    for(let j=1;j<n;j++){
      const a=j*PI/n;
      beam('c',0xa48260,radius*cos(a),spring+radius*sin(a),radius*1.18*cos(a),spring+radius*1.18*sin(a),d/2+.044,.039,0);
    }
    const q=.057*radius;
    face('s',bisque,[[-q,spring+radius*.971,d/2+.08],[q,spring+radius*.971,d/2+.08],[q*1.55,spring+radius*1.22,d/2+.08],[-q*1.55,spring+radius*1.22,d/2+.08]]);
  }
  function rosette(x,y,z,r,fill=sea,rays=12){
    for(let i=0;i<rays*2;i++){
      const a=i*PI/rays,b=(i+1)*PI/rays;
      const p=(a,k,bias=0)=>[x+r*k*cos(a),y+r*k*sin(a),z+bias];
      face('g',fill,[p(a,.94),p(b,.94),[x,y,z]]);
      face('m',gold,[p(a,1,.02),p(b,1,.02),p(b,.94,.02),p(a,.94,.02)]);
      face('c',ivory,[p(a,.54,.043),p(b,.54,.043),p(b,.51,.043),p(a,.51,.043)]);
      if(i%2===0)beam('m',gold,x,y,x+.94*r*cos(a),y+.94*r*sin(a),z+.05,.043*r,0);
      beam('c',white,x+.94*r*cos(a),y+.94*r*sin(a),x+.53*r*cos(b),y+.53*r*sin(b),z+.058,.021*r,0);
    }
  }
  function cupola(x,y,z,r,h,c,segments=14){
    let last=r,H=y;
    for(let i=1;i<=6;i++){
      const a=i*PI/12,R=r*cos(a),Y=y+h*sin(a);
      trunk('m',c,x,H,z,last,R,Y-H,segments,false);
      for(let j=0;j<segments;j+=2)local(x,z,j*TAU/segments,()=>{
        face('m',brass,[[-.052,H,last+.05],[.052,H,last+.05],[.052,Y,R+.05],[-.052,Y,R+.05]]);
      });
      last=R;H=Y;
    }
    trunk('m',gold,x,y+h-.15,z,r*.117,.021,r*.51,9);
  }
  function mansard(w,d,h,rise,clr,hip){
    const a=w/2,b=d/2;
    for(let s of [-1,1]){
      face('r',clr,[[s*a,h,s*b],[s*a,h,-s*b],[0,h+rise,-s*(b-hip)],[0,h+rise,s*(b-hip)]]);
      face('r',clr,[[-s*a,h,s*b],[s*a,h,s*b],[0,h+rise,s*(b-hip)]]);
      if(detail<2)box('w',dark,s*a,h-.08,0,.16,.17,d);
      if(detail===0){
        local(0,0,s>0?0:PI,()=>{
          for(let k of [-1,1]){
            const top=h+rise+.065;
            face('m',copper,[[k*a-.075,h,b],[k*a+.075,h,b],[.075,top,b-hip],[-.075,top,b-hip]]);
          }
        });
      }
    }
    if(detail===0)box('m',bronze,0,h+rise,0,.2,.17,d-hip*2+.11);
  }
  function balcony(x,y,z,w){
    box('s',ivory,x,y,z+.56,w+.45,.24,1.23);
    box('m',bronze,x,y+1.02,z+1.07,w+.38,.09,.09);
    box('m',ink,x,y+.29,z+1.07,w+.38,.07,.07);
    for(let j=-4;j<=4;j++){
      box('m',ink,x+j*w*.12,y+.6,z+1.07,.046,.93,.046);
      if(j%2===0)box('m',gold,x+j*w*.12,y+.66,z+1.07,.123,.13,.093);
    }
    for(let k of [-1,1]){
      box('m',bronze,x+k*(w+.29)/2,y+1.02,z+.52,.096,.09,1.14);
      box('m',ink,x+k*(w+.29)/2,y+.58,z+1.07,.105,1.14,.105);
      box('s',bisque,x+k*w*.41,y-.29,z+.31,.31,.55,.74);
      trunk('m',gold,x+k*(w+.29)/2,y+1.12,z+1.07,.112,.001,.27,8);
    }
  }
  function deepWindow(x,y,z,style,simple=false){
    const w=style===2?1.41:1.32,h=style===0?1.87:2.18;
    if(simple){panel('c',0x3a4248,x,y+h*.5,z,w,h);return;}
    if(style===0) { glass(x,y+h*.5,z,w,h,true);return; }
    const trim=style===1?white:0xe4c796;
    panel('c',0xa88461,x,y+h*.5,z,w+.39,h+.29);
    lancet(x,y,z+.034,w,h,'g',pick([0x2a3f48,0x2f4756,0x576063]),trim);
    for(let k of [-1,1])box('s',trim,x+k*(w*.5+.145),y+h*.38,z+.107,.146,h*.81,.19);
    box('s',trim,x,y-.14,z+.13,w+.61,.18,.35);
    box('m',brass,x,y+h*.72,z+.125,w+.47,.061,.16);
    if(style===2){
      box('s',trim,x,y+h+.29,z+.13,w+.72,.18,.31);
      for(let k of [-1,1])beam('s',ivory,x+k*(w*.5+.41),y+h+.32,x,y+h+.79,z+.23,.13,.25);
    }
  }
  
  const plans=[
    [3,0,0,0xe6c290,0x374f66,0x336367], [2,0,1,0xf7e7c4,0xb55234,0x8e3130],
    [3,1,1,0xe1b990,0x416164,0x2b4962], [3,2,2,0xffebc6,0x42536d,0x623247],
    [4,2,3,0xe1c9a3,0x5e6774,0x264f50], [2,1,4,0xe6bf86,0x9b593d,0xa06229],
    [3,0,4,0xe8dda7,0x486078,0x9c3b2a], [4,1,0,0xe4d8c5,0x8c4838,0x335664],
    [3,2,1,0xd4bfa1,0x35525b,0x8e3130], [2,0,2,0xf6dbb4,0x804134,0x3e7465],
    [3,1,3,0xf2e0b8,0x49616d,0x3a5882], [4,0,1,0xf4cca0,0x4a5871,0x925533],
  ];
  const fronts=plans.map(([floors,style,roofStyle,hue,top,stripe],id)=>kit('Townhouse '+id,lod=>{
    const a=5.7,b=6.15,h=4.32+(floors-1)*3.52,rise=roofStyle===0?6.16:4.61;
    const joinery=style===0?umber:ivory;
    box(lod?'z':'s',0xe8cba2,0,2.15,0,11.4,4.3,12.3);
    box(lod?'z':style===2?'s':'c',hue,0,(h+4.3)*.5,0,11.61,h-4.3,12.51);
    if(lod<2){
      box('s',0xb69e7c,0,.4,0,11.71,.74,12.62);
      for(let j=1;j<=floors;j++)box(style===0?'w':'s',joinery,0,4.29+(j-1)*3.52,0,11.96,.24,12.87);
      if(!lod) {
        box('s',bisque,0,4.03,0,11.8,.13,12.7);
        box('m',bronze,0,h+.14,0,12.09,.12,12.95);
        for(let s of [-1,1])for(let k of [-1,1]){
          if(style===0)box('w',joinery,s*a,h*.5,k*b,.35,h,.35);
          else for(let j=0;j<Math.floor(h/.77);j++)box('s',white,s*a,j*.77+.37,k*b,j%2?.68:.46,.744,j%2?.5:.7);
        }
      }
    }
    for(let side=0;side<4;side++){
      local(0,0,side*PI/2,()=>{
        const A=side%2?b:a,B=side%2?a:b,F=B+.126,front=side===0;
        if(!lod){
          const shop=front&&(id%3!==1);
          const doorX=shop?-3.63:0;
          if(front){
            door(doorX,B+.02,true);
            for(let s of [-1,1]){
              column(doorX+s*1.12,B+.18,.08,3.18,.132,bisque,false);
              beam('s',white,doorX+s*1.4,3.32,doorX,3.95,B+.43,.14,.43);
            }
            box('s',white,doorX,3.28,B+.22,2.92,.16,.57);
          }
          for(let j=-1;j<=1;j++){
            if(front&&Math.abs(j*3.63-doorX)<1)continue;
            const X=j*3.63;
            if(shop){
              panel('w',dark,X,1.83,B+.025,3.04,2.55);
              for(let m=-1;m<=1;m++){
                panel('g',m===0?0x515f65:0x344755,X+m*.918,1.9,B+.046,.783,2.14);
                panel('m',brass,X+m*.918,2.36,B+.063,.86,.086);
              }
              box('w',oak,X,.83,B+.211,3.23,.16,.48);
              planter(X,.96,B+.316,2.98);
            }else deepWindow(X,.91,B+.037,style===2?1:style,false);
          }
          if(shop){
            canopy(1.75,B+.21,7.07,stripe,3.81,1.82);
            for(let k of [-1,1]) {
              box('w',dark,1.75+k*3.39,2.36,B+1.84,.117,.86,.117);
              local(1.75+k*3.39,B,PI/2,()=>beam('w',oak,-.16,3.72,-1.82,2.66,.06,.14,.1));
            }
            const X=5.26;
            box('m',ink,X,4.34,B+1.23,.128,.094,2.52);
            local(X,B+1.82,PI/2,()=>{
              box('w',umber,0,3.24,0,1.47,1.41,.17);
              for(let side of [-1,1]){
                box('m',gold,side*.46,4.1,0,.034,.44,.043);
                local(0,0,side===1?0:PI,()=>{
                  crest(.102,3.82,1.04,.91,stripe);
                });
              }
            });
          }
        } else if(lod===1&&front){
          panel('c',umber,0,1.58,B+.026,1.67,3.14);
          if(id%3!==1)face('r',stripe,[[-1.74,2.79,B+1.68],[5.24,2.79,B+1.68],[5.24,3.8,B],[-1.74,3.8,B]]);
        }
        if(!lod)for(let level=1;level<floors;level++){
          const y=4.33+(level-1)*3.52,n=side%2||style===0?4:3;
          for(let j=0;j<n;j++){
            const X=(j-(n-1)*.5)*((A*2-.45)/n);
            deepWindow(X,y+.62,F,style,lod===1);
            if(lod===0&&front&&level===1&&style!==0&&(j===1||id%4===0))balcony(X,y+.26,F,2.59);
            if(!lod&&style===0){
              const left=(j/n-.5)*(2*A-.09);
              if(j)box('w',umber,left,y+1.76,F+.038,.153,3.49,.134);
              for(let s of [-1,1])beam('w',umber,X+s*(A/n-.11),y+3.12,X+s*.77,y+3.41,F+.15,.13,0);
            }
          }
          if(!lod&&style===1){
            for(let j=-1;j<=1;j++)panel('c',0xbda17b,j*3.59,y+.25,F+.027,2.48,.223);
          }
        }
        if(!lod&&front){
          ivy(-5.21,h-.34,F+.27,3.34,1);
          if(style===2)crest(F+.33,h-.6,1.21,5.27,stripe);
          if(style===1)ivy(5.31,7.5,F+.22,2.27,-1);
        }
        if(!(side%2)&&(roofStyle===0||roofStyle===4)){
          const nr=roofStyle===4?2:1;
          for(let j=0;j<nr;j++){
            const w=(a+.23)/nr,X=nr===2?(j?1:-1)*w:0;
            face('c',hue,[[X-w,h-.07,F],[X+w,h-.07,F],[X,h+rise,F]]);
            if(lod===2)continue;
            for(let s of [-1,1])beam('w',joinery,X+s*(w+.12),h-.03,X,h+rise+.06,F+.52,.19,.53);
            if(!lod){
              box('w',joinery,X,h+rise*.42,F,w*1.13,.16,.15);
              panel('w',joinery,X,h+rise*.711,F+.061,.143,rise*.58);
              for(let s of [-1,1]){
                beam('w',joinery,X+s*w*.64,h+.13,X+s*.15,h+rise*.58,F+.15,.19,.064);
                if(nr===1)glass(X+s*1.33,h+1.31,F+.21,1.02,1.54,false);
              }
              if(nr===2)glass(X,h+1.06,F+.19,.87,1.28,false);
              else rosette(X,h+rise*.59,F+.19,.77,stripe,7);
            }
          }
        }
      });
    }
    if(roofStyle===0||roofStyle===4){
      const n=roofStyle===4?2:1;
      for(let j=0;j<n;j++)local(n===2?(j?1:-1)*3.0:0,0,0,()=>{
        const w=12.42/n;
        if(lod<2)roof(w,13.61,h+.018,rise,top);
        else for(let s of [-1,1])face('r',top,[[s*w*.5,h,s*6.81],[s*w*.5,h,-s*6.81],[0,h+rise,-s*6.81],[0,h+rise,s*6.81]]);
      });
    }else {
      mansard(12.43,13.38,h+.11,rise,top,roofStyle===3?5.62:3.51);
      if(roofStyle===3){
        const y=h+rise-.54;
        trunk('s',bisque,0,y,0,1.93,1.93,2.73,8);
        trunk('r',top,0,y+2.7,0,2.51,0,5.67,8);
        if(!lod)for(let j=0;j<8;j++)local(0,0,(j+.5)*PI/4,()=>{
          lancet(0,y+.51,1.82,.82,1.65,'g',0x314658);
        });
      }
      if(lod===0)for(let q of [-1,1])dormer(q*2.33,h+1.13,5.32);
    }
    if(lod<2) {
      box('s',0xc38e62,2.37,h+rise*.68,-2.74,.92,rise+.83,.93);
      box('s',white,2.37,h+rise*1.18+.32,-2.74,1.12,.22,1.13);
      if(!lod)for(let s of [-1,1])trunk('s',0x94553a,2.37+s*.24,h+rise*1.18+.41,-2.74,.164,.147,.56,8);
    }
  }));
  
  // Leaves are drawn at startup from branching stems and curved leaf blades.
  const leaves=document.createElement('canvas');leaves.width=leaves.height=256;
  const paint=leaves.getContext('2d');
  function branch(x,y,a,len,k){
    const X=x+len*cos(a),Y=y+len*sin(a);
    paint.strokeStyle='#797450';paint.lineWidth=Math.max(.75,k*1.3);paint.beginPath();paint.moveTo(x,y);paint.lineTo(X,Y);paint.stroke();
    if(k===0){
      for(let j=0;j<10;j++){
        const dx=X+(rand()-.5)*44,dy=Y+(rand()-.5)*46,size=8+rand()*12;
        const g=Math.floor(135+rand()*120);paint.fillStyle='rgb('+g+','+g+','+Math.floor(.89*g)+')';
        paint.save();paint.translate(dx,dy);paint.rotate(a+(rand()-.5)*3);
        paint.beginPath();paint.moveTo(0,0);paint.quadraticCurveTo(size*.38,-size*.64,size,0);
        paint.quadraticCurveTo(size*.45,size*.44,0,0);paint.fill();paint.restore();
      }
    }else for(let i=0;i<3;i++) branch(X,Y,a+(i-1)*.74+rand()*.54-.27,len*.76,k-1);
  }
  for(let i=0;i<3;i++)branch(128,246,-PI*.5+(i-1)*.38,53,4);
  const fade=paint.createRadialGradient(128,128,72,128,128,127);
  fade.addColorStop(0,'#fff');fade.addColorStop(.79,'#ffffffaa');fade.addColorStop(1,'#ffffff00');
  paint.globalCompositeOperation='destination-in';paint.fillStyle=fade;paint.fillRect(0,0,256,256);
  const sprayMap=new THREE.CanvasTexture(leaves);sprayMap.colorSpace=THREE.SRGBColorSpace;
  define('t',null,1,1,1.19,{map:sprayMap,alphaTest:.36,side:THREE.DoubleSide,roughness:.8});
  define('b',null,1,1,.83,{roughness:.9});
  mats.t.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  function limb(t,c,p,q,r,s,n=6){
    const a=new THREE.Vector3(...p),b=new THREE.Vector3(...q),axis=b.clone().sub(a).normalize();
    const e=new THREE.Vector3(0,1,0);
    if(abs(axis.y)>.91)e.set(1,0,0);
    const left=axis.clone().cross(e).normalize(),right=axis.clone().cross(left);
    function point(p,r,i){return p.clone().addScaledVector(left,r*cos(i*TAU/n)).addScaledVector(right,r*sin(i*TAU/n)).toArray();}
    for(let i=0;i<n;i++)face(t,c,[point(a,r,i),point(a,r,i+1),point(b,s,i+1),point(b,s,i)]);
  }
  function spray(x,y,z,r,col){
    const a=rand()*TAU,k=.34+rand()*.61,s=cos(a)*r,c=sin(a)*r;
    const dy=r*(1-k*.24),dx=c*k,dz=-s*k;
    face('t',col,[[x-s-dx,y-dy,z-c-dz],[x+s-dx,y-dy,z+c-dz],[x+s+dx,y+dy,z+c+dz],[x-s+dx,y+dy,z-c+dz]],[[0,0],[1,0],[1,1],[0,1]]);
  }
  function crown(x,y,z,r,c,n){
    for(let j=0;j<n;j++){
      const a=TAU*rand(),b=rand()*1.9-.95,R=r*sqrt(1-b*b);
      spray(x+R*sin(a),y+r*b*.91,z+R*cos(a),r*(.53+.32*rand()),pick(c));
    }
  }
  const nursery=[
    [0x64863b,0x426438,0x8b9d4c,0x5d8739],[0xba7337,0xd39948,0x9e5634,0xae7335],
    [0x536632,0x608445,0x7a933e,0x748735],[0xda848e,0xf0c9ba,0xf6d1c4,0x93635d]
  ].map((leaf,i)=>kit('Sycamore '+i,lod=>{
    const narrow=i===2;
    if(lod===2){
      trunk('w',umber,0,0,0,.34,.16,5.5,5,false);
      trunk('c',leaf[1],0,3,0,.45,narrow?1.47:3.16,3.3,6,false);
      trunk('c',leaf[0],0,6.3,0,narrow?1.47:3.16,.44,3.68,6);return;
    }
    trunk('s',0xb6a489,0,.045,0,1.06,1.06,.31,12);
    trunk('s',ivory,0,.35,0,1.12,1.12,.127,12);
    trunk('c',0x473521,0,.475,0,.91,.91,.012,12);
    limb('w',oak,[0,.28,0],[.21,3.49,-.22],.38,.28,8);
    limb('w',oak,[.21,3.49,-.22],[-.11,7.82,.1],.29,.089,8);
    if(!lod)for(let k=0;k<16;k++)spray(.71*cos(k),.62,.65*sin(k),.24,0x648340);
    for(let j=0;j<7;j++){
      const a=TAU*j/7,b=3.15+rand()*1.4,h=4.68+rand()*2.7,R=(narrow?.83:1.94)+rand()*.23;
      const X=sin(a)*R,Z=cos(a)*R;
      if(!lod) {
        limb('w',0x684938,[.15,b,-.11],[X*.81,h-.89,Z*.76],.151,.086);
        limb('w',oak,[X*.81,h-.89,Z*.76],[X,h+.24,Z],.09,.025,5);
        crown(X,h+.43,Z,narrow?1.04:1.55,leaf,22);
      }else crown(X,h+.48,Z,narrow?.97:1.63,leaf,5);
    }
    crown(0,8.24,0,narrow?1.17:1.78,leaf,lod?7:28);
  },[81,187,1500]));
  const lamps=kit('Bronze lantern',lod=>{
    if(lod===1){trunk('c',ink,0,0,0,.098,.062,4.17,5,false);trunk('c',gold,0,4.17,0,.24,.18,.44,5);return;}
    trunk('s',bisque,0,.04,0,.46,.36,.42,8);
    trunk('m',ink,0,.46,0,.314,.179,.78,9);
    trunk('m',ink,0,1.21,0,.123,.081,3.31,10);
    for(let h of [.54,1.24,3.64,4.44])trunk('m',brass,0,h,0,h===.54?.35:.167,h===.54?.35:.167,.09,10);
    lantern(0,4.94,0);
    for(let s of [-1,1]){
      beam('m',ink,0,3.72,s*.7,4.27,.046,.079,.095);
      beam('m',ink,s*.7,4.27,s*.95,4.18,.046,.079,.095);
      lantern(s*.93,3.74,0);
      box('m',brass,s*.93,4.23,0,.045,.29,.045);
    }
  },[74,214]);
  const foliage=[],smokeFlues=[];
  function tree(x,z,i=0,s=1){
    place(nursery[i],x,z,rand()*TAU,s,s,s);
    collide(x,z,s*1.04);shadow(x,z,2.19*s,2.19*s,.37);
    foliage.push([cx+x*u+z*v,cz+z*u-x*v]);
  }
  const lanterns=[]
  function lamp(x,z,rot=0){lanterns.push(new THREE.Vector3(cx+x*u+z*v,9.56,cz+z*u-x*v));place(lamps,x,z,rot);collide(x,z,.34);shadow(x,z,.65,.65,.38);}
  // Carved curtain wall, conical watch towers and arched bridges.
  const fortWall=kit('Crenellated basalt',lod=>{
    box('s',0xe3cda8,0,6.4,0,20.33,13.62,3.3);
    for(let y of [1.62,12.56,13.43])box('s',white,0,y,0,20.29,.49,3.79);
    if(lod<2){
      for(let i=-4;i<=4;i++)for(let s of [-1,1]){
        box('s',wall,i*2.22,14.46,s*1.31,1.27,1.71,1.04);
        if(!lod) {
          box('s',white,i*2.22,15.34,s*1.31,1.42,.17,1.15);
          box('s',wall,i*2.22,12.21,s*1.9,.67,1.24,.66);
        }
      }
      for(let i=-1;i<=1;i++)box('s',wall,6.67*i,6.27,0,1.08,12.5,4.12);
      if(!lod)for(let s of [-1,1])local(0,0,s>0?0:PI,()=>{
        for(let i of [-1,1])local(i*3.35,1.65,0,()=>{
          lancet(0,6.83,.035,.79,3.23,'g',0x29313a);
          box('s',white,0,6.72,.12,1.33,.26,.35);
        });
      });
    }
  },[91,280,2000]);
  const keep=kit('Bastion',lod=>{
    const n=lod===2?9:16;
    trunk('s',wall,0,-.51,0,5.14,4.24,2.84,n,false);
    trunk('s',bisque,0,2.31,0,4.26,4.26,17.14,n,false);
    trunk('s',wall,0,19.42,0,4.26,4.98,1.31,n,false);
    trunk('s',white,0,20.71,0,5.01,5.01,.51,n);
    ring('w',umber,0,21.14,0,5.62,4.77,n);
    trunk('r',slate,0,21.14,0,5.62,3.93,1.54,n,false);
    trunk('r',slate,0,22.67,0,3.92,.003,9.74,n,false);
    trunk('m',gold,0,31.92,0,.29,.013,2.32,7,false);
    if(lod===2)return;
    for(let y of [2.32,8.31,14.94,18.71])trunk('s',white,0,y,0,4.43,4.43,.25,n,false);
    for(let i=0;i<n;i++)local(0,0,(i+.5)*TAU/n,()=>{
      if(i%2===0){
        if(!lod){lancet(0,9.22,4.21,.77,3.11);lancet(0,15.55,4.21,.54,1.97);}
        else panel('c',ink,0,10.84,4.21,.68,2.95);
      }
      box('s',wall,0,19.53,4.48,.49,1.93,.81);
    });
  },[115,294,2400]);
  const rail=kit('Cloud promenade',lod=>{
    box('s',bisque,0,.29,0,12.14,.54,.9);
    box('s',white,0,1.46,0,12.13,.23,.66);
    box('s',wall,-5.72,.8,0,.94,1.6,1.02);
    if(!lod){
      for(let i=-7;i<8;i++){
        const x=i*.725;
        trunk('s',white,x,.54,0,.13,.181,.53,6,false);
        trunk('s',white,x,1.07,0,.18,.109,.34,6,false);
      }
      box('s',white,-5.72,1.69,0,1.09,.15,1.16);
      trunk('m',bronze,-5.72,1.75,0,.298,.087,.46,9);
    }
  },[98,624]);
  

  const standards=[];
  function standard(x,y,z,size=2.25,col=wine){
    trunk('m',gold,x,y,z,.087,.04,size+1.13,7);
    trunk('m',gold,x,y+size+1.1,z,.16,.005,.47,7);
    const geo=new THREE.PlaneGeometry(size*1.51,size,12,5);
    geo.translate(.755*size,-size*.5,0);
    const arr=geo.getAttribute('position').array.slice();
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:col,map:fabric,side:THREE.DoubleSide,roughness:.78}));
    mesh.position.set(cx+x*u+z*v,y+size+.91,cz+z*u-x*v);
    mesh.rotation.y=.32;town.add(mesh);
    standards.push({mesh,arr,phase:TAU*rand()});
  }
  const watchGate=kit('Sun gate',lod=>{
    box('s',wall,0,15.85,0,26.62,5.19,5.82);
    box('s',ivory,0,18.42,0,26.97,.38,6.21);
    for(let s of [-1,1])local(0,0,s>0?0:PI,()=>{
      walkwayArch(8.18,5.14,13.35,5.86,22,bisque);
      for(let j of [-1,1]){
        box('s',wall,j*9.76,6.74,0,3.26,13.57,5.82);
        if(!lod) {
          column(j*8.85,3.21,.02,5.18,.44,white);
          column(j*10.38,3.21,.02,5.18,.44,white);
          box('s',white,j*9.71,5.26,3.02,3.76,.43,1.58);
          local(j*6.73,0,0,()=>crest(3.43,17.86,1.61,5.17,j>0?sea:wine));
        }
      }
      if(!lod){
        box('s',white,0,14.81,3,0+21,.38,.63);
        for(let j=-5;j<=5;j++)if(j!==0)lancet(j*1.52,15.36,2.936,.72,1.93);
        rosette(0,16.43,3.17,1.21,indigo,8);
      }
      for(let i=-6;i<=6;i++)box('s',wall,i*1.75,19.26,2.34,.98,1.32,1.02);
    });
  },[182,1800]);
  function greatGate(x,z,a){
    local(x,z,a,()=>{
      place(watchGate,0,0);
      for(let s of [-1,1]){
        place(keep,s*13.5,0,0,1.24,1.3,1.24);
        collide(s*13.5,0,5.62);shadow(s*13.5,0,8.51,8.51,.37);
        for(let j of [-1,1])collide(s*9.57,j*1.97,1.62);
        standard(s*13.5,42.3,0,3.07,s===1?wine:sea);
      }
    });
  }
  // Aerial silhouettes stay visible to the full extent of the free camera.
  // Each distant settlement reduces to one opaque draw with no texture sampling.
  const farFrom=(p,h)=>((p.x-h.x)**2+(p.y-h.y)**2+(p.z-h.z)**2>1700**2);
  function skyline(h){
    const restore=[groups,lift,sector];
    groups=new Map();sector=0;lift=h?h.y-5:0;
    for(let id=0;id<fronts.length;id++)for(const item of fronts[id].items){
      if(item.zone!==h)continue;
      const m=item.mat.elements,A=hypot(m[0],m[2])*5.81,B=hypot(m[8],m[10])*6.23;
      const [floors,style,shape,col,roof]=plans[id];
      const H=m[5]*(4.31+3.52*(floors-1)),top=H+m[5]*(shape===0?6.2:4.72);
      local(item.x,item.z,Math.atan2(m[8],m[10]),()=>{
        for(const s of [-1,1]){
          panelAt(s);
          function panelAt(sign){local(0,0,sign>0?0:PI,()=>{
            panel('f',col,0,H/2,B,2*A,H);
            face('f',col,[[-A,H,B],[A,H,B],[0,top,B]]);
          });}
          face('f',col,[[s*A,0,s*B],[s*A,0,-s*B],[s*A,H,-s*B],[s*A,H,s*B]]);
          face('f',roof,[[s*A,H,s*B],[s*A,H,-s*B],[0,top,-s*B],[0,top,s*B]]);
        }
      });
    }
    if(h)ring('f',0xd7c4a3,h.x,.3,h.z,.01,h.r*.86,36);
    else {
      ring('f',0xcebc9e,0,.42,4900,.05,499.96,86,PI/2,PI*1.5);
      for(let i=0;i<72;i++){
        const a=(i+.5)*PI/72-PI/2;
        local(498*sin(a),4900-498*cos(a),-a,()=>{
          box('f',0xe7d2ad,0,7.2,0,21.96,14.41,3.64);
          if(i%3===1){
            trunk('f',0xffe4bd,0,0,0,5,5,21,7,false);
            trunk('f',slate,0,21,0,5.83,0,11,7,false);
          }
        });
      }
      trunk('f',wall,64,0,4702,21,21,18,20);
      trunk('f',0x282b32,64,18,4702,21,15,13,20,false);
      trunk('f',0x282b32,64,31,4702,15,.5,12,20);

      box('f',bisque,0,11,4652,25,22,8);
      box('f',slate,0,23,4652,25,3,8);
      for(let [x,z] of [[-97,4542],[103,4546],[-203,4805],[201,4807],[-76,4702]]){
        box('f',wall,x,10,z,28,20,27);
        trunk('f',slate,x,20,z,18,4,10,8);
      }
    }
    const data=bake(groups)[0];[groups,lift,sector]=restore;
    const mesh=new THREE.Mesh(data.geo,data.mat);mesh.name='Aerial skyline';
    mesh.visible=false;town.add(mesh);return mesh;
  }
  if(outposts){
    town.name='Outer settlements';
    const fixed=[],areas=new Map(),domain=(hub,fn)=>{
      const restore=lift;lift=hub.y-5;zone=hub;
      local(hub.x,hub.z,0,()=>{sector=100+hub.i;areas.set(sector,hub);fn();});
      lift=restore;zone=null;
    };
    const layer=outposts({town,domain,local,place,fronts,keep,rail,tree,lamp,collide,rectCollision,shadow,
      kit,face,deck,box,panel,trunk,beam,limb,ring,arch,column,glass,door,planter,ivy,crest,
      lancet,rosette,cupola,mansard,walkwayArch,roof,stall,barrel,canopy,lantern,strings});
    for(const {geo,mat,casts,key} of bake(groups)){
      const mesh=new THREE.Mesh(geo,mat);mesh.name='Settlement '+key;mesh.castShadow=casts;mesh.receiveShadow=true;
      town.add(mesh);fixed.push([mesh,areas.get(+key.slice(1))]);
    }
    const sh=new THREE.BufferGeometry();
    sh.setAttribute('position',new THREE.Float32BufferAttribute(shadeP,3));
    sh.setAttribute('color',new THREE.Float32BufferAttribute(shadeC,4));sh.setIndex(shadeI);
    town.add(new THREE.Mesh(sh,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})));
    finishKits();
    const horizons=[...areas.values()].map(h=>[h,skyline(h)]);
    const update=(t,cam)=>{
      lighting();visibility(cam);const p=cam?.position??cam??oldCam;
      for(const [h,mesh] of horizons)mesh.visible=farFrom(p,h);
      for(const [mesh,h] of fixed)if(h){
        const d=(h.x-p.x)**2+(h.z-p.z)**2+(p.y-h.y)**2;
        mesh.visible=!farFrom(p,h);
        if(mesh.visible)mesh.castShadow=d<264**2;
      }
      layer.update?.(t,p);
    };
    update(0,{x:0,y:8,z:4690});
    return {...layer,root:town,update};
  }
  const gateAngle=Math.atan2(3,4),stations=[-PI/2,-gateAngle,0,gateAngle,PI/2];
  for(let k=0;k<4;k++){
    const a=stations[k]+(k===0?.006:.03),b=stations[k+1]-(k===3?.006:.03),
          count=Math.ceil((b-a)*500/20),step=(b-a)/count;
    for(let j=0;j<count;j++){
      const mid=a+(j+.5)*step,r=498.02,span=2*r*sin(step*.5);
      local(sin(mid)*r,4900-cos(mid)*r,-mid,()=>{
        place(fortWall,0,0,0,span/19.99,1,1);
        for(let i=-3;i<=3;i++)collide(i*span/7,0,2.07);
        if(j%3===1 && j<count-1){
          place(keep,0,0);collide(0,0,4.74);
        }
      });
    }
  }
  greatGate(0,4400,0);greatGate(-300,4500,gateAngle);greatGate(300,4500,-gateAngle);
  for(let i=-41;i<=41;i++){
    const x=i*12;
    place(rail,x,4898.97);
    for(let j=-2;j<=2;j++)collide(x+j*2.4,4899.12,1.32);
    if(i%3===0){lamp(x-5.72,4897.62);tree(x+3,4891.77,(i+42)%4,1.08);}
  }
  // The southern edge is a true half disk. The radial boulevards are aligned
  // with the physical gaps in the curtain wall, not with the residential grid.
  sector=1;
  ring('q',0xeadbca,0,.028,4900,.14,499.97,172,PI/2,PI*1.5);
  for(let r of [45,117,229,338,434,482]){
    ring('p',0xa49781,0,.035,4900,r-2.46,r+2.46,119,PI/2,PI*1.5);
    for(let dr of [-2.53,2.53])ring('p',0xd4be9a,0,.037,4900,r+dr-.13,r+dr+.13,119,PI/2,PI*1.5);
  }
  function street(x1,z1,x2,z2,w,level,clr){
    const len=hypot(x2-x1,z2-z1),a=Math.atan2(x2-x1,z2-z1);
    local((x1+x2)/2,(z1+z2)/2,a,()=>{
      deck('p',clr,0,level,0,w,len);
      for(let s of [-1,1]){
        deck('p',0x867362,s*(w/2-.22),level+.002,0,.41,len);
        deck('p',0xffe9bd,s*(w/2+.26),level+.003,0,.61,len);
        deck('p',0x9d8664,s*(w/2+.81),level+.004,0,.32,len);
        for(let j=-len/2;j<len/2-2;j+=3.06)deck('p',0x6c6055,s*(w/2+.22),level+.005,j,.71,.058);
      }
    });
  }
  street(-481,4877,481,4877,11,.041,0xe1cbad);
  street(0,4400,0,4899,13.21,.045,0xe2cfaf);
  for(let k of [-1,1])street(0,4690,300*k,4500,10.81,.051,0xdbc5a7);
  street(-362,4702,362,4702,9.24,.056,0xe1c8ac);
  for(let x of [-273,-144,144,273]){
    const z=4900-sqrt(489*489-x*x);
    street(x,z,x,4880,6.3,.04,0xc5b199);
  }
  // Distinct entrance to the upper promenade with an astronomical clock.
  sector=2;
  function astronomicalClock(){
    const y=17.13,z=2.49,r=3.44;
    for(let i=0;i<72;i++){
      const a=TAU*i/72,b=TAU*(i+1)/72;
      const p=(a,r,d)=>[r*cos(a),y+r*sin(a),z+d];
      for(let [outer,inner,c,t,d] of [[3.66,3.43,ochre,'s',.04],[3.43,3.24,gold,'m',.08],[3.24,2.97,sea,'c',.04],[2.97,2.91,brass,'m',.08],[2.91,2.19,ivory,'c',.07],[2.19,2.09,gold,'m',.08],[2.09,0,indigo,'m',.066]]){
        face(t,c,[p(a,outer,d),p(b,outer,d),p(b,inner,d),p(a,inner,d)]);
      }
      if(i%6===0) {
        beam('c',ink,2.34*cos(a),y+2.34*sin(a),2.8*cos(a),y+2.8*sin(a),z+.11,.127,0);
        for(let k of [-1,1])beam('m',gold,.47*cos(a),y+.47*sin(a),1.94*cos(a+k*.26),y+1.94*sin(a+k*.26),z+.118,.036,0);
      }else beam('m',bronze,3.01*cos(a),y+3.01*sin(a),3.19*cos(a),y+3.19*sin(a),z+.115,.036,0);
    }
    beam('m',gold,0,y,-1.07,y+.66,z+.14,.157,.08);
    beam('m',gold,0,y,.96,y+1.76,z+.167,.111,.08);
    rosette(0,y,z+.197,.32,copper,6);
  }
  local(0,4652,0,()=>{
    for(let s of [-1,1]){
      const x=s*11.79;
      local(x,0,0,()=>{
        rectCollision(7.11,7.43);
        shadow(0,0,6.66,5.44,.49);
        box('s',bisque,0,10.99,0,7.13,22.17,7.42);
        for(let h of [1.01,4.82,12.46,20.94,22.16]){
          box('s',ivory,0,h,0,7.76,.47,7.96);
          box('m',brass,0,h+.26,0,7.79,.092,7.99);
        }
        for(let j=0;j<4;j++)local(0,0,j*PI/2,()=>{
          for(let k of [-1,1]){
            column(k*2.91,3.84,.02,4.82,.407,ivory);
            column(k*2.89,3.81,5.08,7.27,.319,bisque);
            column(k*2.89,3.81,12.65,8.18,.327,white);
            column(k*2.41,2.37,22.37,4.49,.284,ivory);
            lancet(k*1.02,13.46,3.753,1.27,6.48,'g',0x223647,white);
            lancet(k*1.02,5.93,3.759,1.27,4.92,'g',0x553822,white);
          }
          if(j%2===0){
            crest(4.11,13.86,2.49,6.17,s>0?sea:wine);
            for(let side of [-1,1])lantern(side*2.1,3.53,4.11);
          }
        });
        box('s',white,0,27.06,0,6.22,.71,6.31);
        trunk('m',0x946029,0,23.39,0,1.63,1.13,1.51,14);
        trunk('m',brass,0,23.31,0,1.82,1.64,.23,14);
        trunk('m',bronze,0,24.88,0,1.13,.12,.96,14);
        trunk('m',ink,0,25.81,0,.12,.12,1.14,7);
        mansard(7.23,7.23,27.32,6.31,0x23516a,3.49);
        trunk('m',gold,0,33.21,0,.36,0,2.54,7);
        standard(0,34.16,0,2.49,s>0?sea:wine);
      });
    }
    box('s',0xebd3a6,0,16.93,0,16.61,8.73,4.73);
    for(let s of [-1,1]) local(0,0,s===1?0:PI,()=>{
      walkwayArch(8.23,4.61,13.16,4.78,32);
      for(let j of [-1,1]){
        for(let k=0;k<2;k++)lancet(j*(4.71+k*1.68),13.88,2.408,1.11,5.41,'g',0x2c485a);
        box('s',bisque,j*5.41,19.91,2.51,3.51,.31,.54);
        column(j*7.52,2.4,13.32,7.67,.29);
      }
      astronomicalClock();
      box('s',white,0,21.19,2.43,17.09,.42,.62);
    });
    local(0,0,PI/2,()=>mansard(6.7,18.52,21.37,4.24,0x355574,2.78));
    cupola(0,24.36,0,1.67,1.84,0x5c846f);
  });
  
  // The archive is a ribbed, blackened bronze rotunda, with a walkable
  // entrance portico. The main vault rises above a ring of smaller reading bays.
  sector=3;
  const vault=0x222831;
  local(64,4702,-PI/2,()=>{
    shadow(0,0,33,33,.39);
    collide(0,0,20.28);
    trunk('s',wall,0,.03,0,20.47,20.04,1.92,48,false);
    trunk('s',0xe5d1af,0,1.92,0,20,20,13.42,48,false);
    trunk('m',vault,0,15.31,0,20.64,20.62,1.26,48,false);
    trunk('s',white,0,16.56,0,20.78,20.81,.65,48);
    trunk('m',vault,0,17.17,0,20.97,16.05,4.82,48,false);
    trunk('s',wall,0,21.97,0,16.12,16.12,4.79,48,false);
    trunk('m',brass,0,26.74,0,16.54,16.54,.46,48);
    cupola(0,27.2,0,16.56,14.87,0x272c34,48);
    for(let j=0;j<24;j++){
      local(0,0,j*TAU/24,()=>{
        box('m',brass,0,16.16,20.69,3.58,.071,.09);
        lancet(0,22.69,16.17,2.22,3.42,'g',0x2e423f,bisque);
        for(let k of [-1,1])box('m',brass,k*1.66,24.44,16.04,.16,4.31,.15);
        if(j>=2&&j<=22){
          column(-2.61,19.96,.17,15.13,.52,bisque);
          lancet(0,6.17,20.059,3.23,7.27,'g',0x203b4e,white);
          rosette(0,11.34,20.091,1.27,indigo,9);
          for(let k of [-1,1])box('m',brass,k*1.88,9.53,20.1,.139,7.28,.15);
          box('s',white,0,5.88,20.19,4.39,.32,.63);
          if(j%3===0)crest(20.29,6.33,1.49,3.63,sea);
        }
      });
    }
    trunk('m',vault,0,41.71,0,2.88,2.18,1.32,18);
    for(let j=0;j<10;j++)local(0,0,j*TAU/10,()=>column(0,1.86,43,3.58,.171,ivory,false));
    cupola(0,46.53,0,2.72,3.37,vault);
    trunk('m',gold,0,49.41,0,.37,.001,4.72,8);
    for(let i=0;i<4;i++)local(0,0,(i+.5)*PI/2,()=>{
      trunk('s',wall,0,0,18.52,5.63,5.43,10.43,14);
      trunk('m',bronze,0,10.43,18.52,5.71,5.71,.41,14);
      cupola(0,10.84,18.52,5.76,5.32,vault,18);
      collide(0,18.52,5.56);
    });
    deck('s',ivory,0,.063,22.16,22,13.16);
    for(let i of [-9.94,-6.71,-3.49,3.49,6.71,9.94]){
      column(i,26.2,.042,12.62,.69,ivory);collide(i,26.2,.91);
      shadow(i,26.2,2.18,2.23,.36);
    }
    box('s',white,0,13.33,22.56,22.04,1.39,9.67);
    box('m',brass,0,14.14,22.56,22.61,.18,9.91);
    box('s',wall,0,14.39,22.63,22.91,.36,10.09);
    face('s',bisque,[[-11.39,14.47,27.62],[11.39,14.47,27.62],[0,20.06,27.62]]);
    for(let s of [-1,1]){
      beam('s',ivory,s*11.58,14.46,0,20.27,27.99,.53,.78);
      beam('m',brass,s*9.39,14.87,0,19.57,27.73,.13,.12);
    }
    local(0,22.55,0,()=>roof(23.24,10.47,14.53,5.78,indigo));
    rosette(0,16.93,27.82,1.72,0x244963,16);
    panel('w',dark,0,4.01,20.14,5.82,8.03);
    arch('m',vault,0,8.03,20.17,0,2.91,24);
    arch('m',gold,0,8.03,20.21,2.89,3.13,24);
    for(let s of [-1,1]){
      box('w',umber,s*1.46,4.01,20.32,2.84,7.99,.31);
      for(let y of [1.48,4.06,6.59]){
        panel('m',brass,s*1.46,y,20.51,2.39,2.11);
        panel('w',dark,s*1.46,y,20.54,2.19,1.92);
        rosette(s*1.46,y,20.57,.63,bronze,7);
      }
      column(s*3.42,20.36,.08,8.03,.33);

      crestForWing(s);
      function crestForWing(s){local(s*6.36,0,0,()=>crest(20.7,11.24,2.27,6.77,0x273746));}
    }
    // A canopy of small lamps visible between the columns.
    for(let j of [-8,-4,0,4,8]){
      box('m',ink,j,11.56,23.77,.045,2.54,.045);lantern(j,9.98,23.77);
    }
  });
  // Open western market and the long gallery of guilds.
  sector=4;
  const arcade=kit('Guild colonnade',lod=>{
    for(let k of [-1,1])local(0,0,k>0?0:PI,()=>{
      walkwayArch(2.67,3.07,6.54,4.21,13,bisque);
      for(let s of [-1,1])box('s',wall,s*2.98,4.93,1.91,.64,3.49,.39);
    });
    box('s',white,0,6.51,0,6.17,.36,4.81);
    for(let s of [-1,1])column(-3.07,s*1.92,0,3.26,.34,white,!lod);
    roof(6.35,5.27,6.69,1.66,slate);
  },[124,340]);
  for(let side of [-1,1]){
    for(let k=0;k<6;k++){
      const x=-33.92-k*6.14,z=4702+side*19.06;
      place(arcade,x,z);
      for(let j of [-1,1])collide(x-3.07,z+j*1.92,.47);
    }
    for(let [j,x] of [-35,-44,-53.03,-62.14].entries()){
      stall(x,4702+side*14.92,side>0?PI:0,signs[(j+(side>0?1:2))%5]);
      lamp(x-2.62,4702+side*10.96);
      if(j%2===0)tree(x,4702+side*8.18,j===0?0:1,.88);
    }
  }
  local(-77.42,4702,PI/2,()=>{
    rectCollision(27,14);
    shadow(0,0,20,11,.42);box('s',0xdbc39b,0,7.4,0,27,14.81,14);
    mansard(28.71,14.72,14.73,6.62,0x6e4234,4.93);
    for(let s of [-1,1]){
      local(s*11.62,4.51,0,()=>{
        box('s',white,0,8.49,0,5.04,17.11,5.91);
        for(let k=0;k<3;k++)lancet(0,1.27+4.87*k,2.98,1.65,3.72);
        mansard(5.66,6.43,17.07,6.62,0x456064,2.86);
      });
      local(s*4.87,0,0,()=>crest(7.28,12.84,1.61,7.06,wine));
    }
    for(let j=-2;j<=2;j++) {
      if(j!==0)column(j*3.92,7.2,.05,14.23,.361,ivory);
      if(j!==0)lancet(j*3.89,8.42,7.06,1.91,4.38);
    }
    box('s',white,0,14.53,7.29,19.72,.61,1.13);
    panel('w',dark,0,2.47,7.14,4.12,4.91);arch('w',dark,0,4.92,7.14,0,2.06);
    arch('s',ivory,0,4.92,7.19,2.06,2.42);
    rosette(0,10.69,7.79,2.49,sea,13);
    for(let k of [-1,1]){
      column(k*2.32,7.34,.09,4.86,.23,white);
      lantern(k*2.86,3.31,7.66,true);collide(k*2.86,7.66,.31);
      for(let j of [1.14,3.12])panel('m',brass,k*1.09,j,7.18,1.78,.11);
    }
  });
  

  // The transfer square is built of individually cut wedges, hour markers
  // and brass inlays. It is level with the avenues and has a free walking ring.
  sector=5;
  const effectRoot=new THREE.Group();effectRoot.position.set(0,0,4702);town.add(effectRoot);
  const loops=[],jets=[],spark=[];
  local(0,4702,0,()=>{
    const layers=[[.01,5.23,0x4e5657],[5.23,5.46,0xa78556],[5.46,6.87,0x67787d],[6.87,7.16,0xffedc9],
      [7.16,8.37,0x5d5e59],[8.37,8.57,0x9c764a],[8.57,11.93,0xf9deb4],[11.93,12.15,0x5d6155],
      [12.15,12.71,0xb49254],[12.71,13.03,0x665e4f],[13.03,17.22,0xffeed2],[17.22,17.61,0x816748],
      [17.61,19.53,0xc3b29e],[19.53,19.84,0x816c51],[19.84,22.87,0xfae7bb],[22.87,23.33,0x97794f],
      [23.33,24.2,0xd1ae73]];
    for(const [a,b,c] of layers)ring('p',c,0,.064,0,a,b,128);
    for(let j=0;j<96;j++){
      const a=j*TAU/96;
      local(0,0,a,()=>{
        deck('m',j%3?brass:gold,0,.067,7.76,j%3?.063:.12,j%3?.43:.96);
        for(let r of [10.24,18.63,21.53])deck('p',0xa58d72,0,.068,r,.044,r>20?2.91:r<12?3.26:1.86);
        if(j%3===0){
          const w=.56,tip=j%12===0?21.73:j%6===0?19.01:16.42;
          const A=[0,.071,tip],B=[w,.071,13.42],C=[0,.071,11.17],D=[-w,.071,13.42];
          face('p',0x6f7163,[A,B,C]);face('p',0xbd9352,[A,C,D]);
          for(let k of [-1,1]) {
            const x=.62*k;
            face('m',brass,[[x-.046,.07,13.42],[x+.046,.07,13.42],[.03,.07,tip],[-.03,.07,tip]]);
          }
        }
      });
    }
    collide(0,0,5.08);shadow(0,0,8.7,8.7,.41);
    for(let [y,r,b,h,t,c] of [[.051,5.21,5.21,.16,'s',white],[.21,5.04,5.04,.19,'s',wall],[.4,4.92,4.81,.45,'s',bisque],
      [.86,4.83,4.93,.12,'m',brass],[.97,4.98,4.98,.15,'s',ivory],[1.09,4.47,4.47,.06,'h',0x3d8588],[1.15,1.93,1.76,.44,'s',ivory],
      [1.58,1.76,1.51,.31,'m',bronze],[1.89,1.46,.88,1.44,'s',wall],[3.33,.91,2.07,.61,'m',brass],[3.94,2.11,2.1,.23,'s',ivory],
      [4.17,1.94,1.94,.09,'h',0x3b9499],[4.23,.97,.54,.69,'m',bronze]])trunk(t,c,0,y,0,r,b,h,40);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      local(0,0,a,()=>{
        box('s',white,0,.86,4.67,.73,1.02,.73);
        trunk('m',bronze,0,1.37,4.67,.38,.29,.31,8);
        trunk('m',gold,0,1.68,4.67,.31,.02,.36,8);
        for(let k of [-1,1])limb('m',brass,[k*.32,1.59,1.52],[k*.12,3.98,1.87],.087,.058);
      });
      const path=[];
      for(let j=0;j<=20;j++){
        const k=j/20,R=1.91+2.18*k,Y=4.25+2.17*k-5.31*k*k;
        path.push(new THREE.Vector3(R*sin(a),Y,R*cos(a)));
        if(j>0){
          const A=path[j-1],B=path[j],W=.067-.038*k;
          face('h',0xd2f2eb,[[A.x-W*cos(a),A.y,A.z+W*sin(a)],[A.x+W*cos(a),A.y,A.z-W*sin(a)],[B.x+W*cos(a),B.y,B.z-W*sin(a)],[B.x-W*cos(a),B.y,B.z+W*sin(a)]]);
        }
      }
      jets.push(new THREE.CatmullRomCurve3(path));
    }
  });
  const metalInlay=new THREE.MeshStandardMaterial({color:0xd4a255,metalness:.75,roughness:.25});
  const azureInlay=new THREE.MeshStandardMaterial({color:0x69dfe6,emissive:0x3de4e5,emissiveIntensity:1.42,metalness:.23,roughness:.13});
  const facet=new THREE.Mesh(new THREE.OctahedronGeometry(.99),new THREE.MeshStandardMaterial({color:0x248a9d,metalness:.34,roughness:.12,emissive:0x2dcdc8,emissiveIntensity:.72,flatShading:true}));
  facet.scale.y=2.21;facet.position.y=8.26;effectRoot.add(facet);
  for(let j=0;j<4;j++){
    const q=new THREE.Group();q.position.y=8.16;effectRoot.add(q);loops.push(q);
    const r=3.35-j*.27;
    const mesh=new THREE.Mesh(new THREE.TorusGeometry(r,.048+j*.012,7,80),j===2?azureInlay:metalInlay);
    q.add(mesh);
    if(j===0){
      const marks=new THREE.InstancedMesh(new THREE.BoxGeometry(.075,.25,.066),metalInlay,80);
      for(let i=0;i<80;i++){
        const a=i*TAU/80,m=new THREE.Matrix4().makeRotationZ(-a);
        if(i%5!==0)m.scale(new THREE.Vector3(.41,.46,.59));
        m.setPosition(sin(a)*r,cos(a)*r,0);marks.setMatrixAt(i,m);
      }
      q.add(marks);
    }
  }
  const gemGeo=new THREE.BufferGeometry(),gemAttr=new THREE.BufferAttribute(new Float32Array(336*3),3);
  gemGeo.setAttribute('position',gemAttr);gemGeo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,5,0),12);
  const spriteTex=surfaceMap(()=>[255,255,255],32);
  for(let i=0;i<1024;i++)spriteTex.image.data[4*i+3]=Math.max(0,1-hypot(i%32-15.5,Math.floor(i/32)-15.5)/15)*255;
  effectRoot.add(new THREE.Points(gemGeo,new THREE.PointsMaterial({map:spriteTex,size:.12,opacity:.85,transparent:true,depthWrite:false,color:0xb2fff7,blending:THREE.AdditiveBlending})));
  // Ceremonial pylons, blue and crimson streamers and inset lamps.
  function obelisk(x,z,rot,hue,scale=1){
    local(x,z,rot,()=>{
      shadow(0,0,2.61,2.61,.41);collide(0,0,1.31);
      for(let [y,w,h,t,c] of [[.04,2.32,.21,'s',white],[.25,2.01,.24,'s',wall],[.49,1.78,1.67,'s',bisque],[2.16,2.01,.24,'m',bronze],
        [2.4,1.73,.23,'s',ivory],[2.63,1.18,6.17,'s',white],[8.8,1.73,.21,'m',brass],[9.01,1.46,.21,'s',bisque]])box(t,c,0,(y+h/2)*scale,0,w,h*scale,w);
      for(let j=0;j<4;j++)local(0,0,j*PI/2,()=>{
        rosette(0,1.31*scale,.906,.57,hue,6);
        crest(.657,8.76*scale,.91,4.76*scale,hue);
        for(let k of [-1,1])box('m',brass,k*.564,5.7*scale,.596,.064,6.23*scale,.072);
      });
      trunk('m',bronze,0,9.22*scale,0,.73,.29,.43*scale,8);
      trunk('l',0x9bdeb5,0,9.65*scale,0,.21,.53,.66*scale,8);
      trunk('l',0x9bdeb5,0,10.31*scale,0,.53,.003,.81*scale,8);
    });
  }
  for(let s of [-1,1]){
    for(let z of [4694,4710]){
      obelisk(18.62*s,z,-s*PI/2,s>0?sea:wine);
      lamp(16.23*s,z);
    }
    for(let z of [4690,4714])tree(22.61*s,z,s>0?0:1,1.06);
    for(let z of [4671.11,4661.33]){
      tree(s*10.91,z,s===1?0:2,1.03);
      lamp(s*8.28,z+1.36);
    }
    for(let z of [4721,4729]){tree(s*9.87,z,s>0?3:0,1.08);lamp(s*7.65,z-2.53);}
    obelisk(8.71*s,4664.27,0,s>0?sea:wine,.76);
  }
  // Seasonal flower beds flank the royal avenue. Narrowing the planted
  // shoulders makes the open space read as a sequence of courtyards.
  const flowerBox=kit('Hanging gardens',lod=>{
    box('s',wall,0,.43,0,3.98,.71,1.22);
    box('s',ivory,0,.81,0,4.08,.17,1.29);
    box('w',dark,0,.92,0,3.71,.095,1.02);
    if(lod===0){
      for(let i=0;i<52;i++){
        const X=(rand()-.5)*3.74,Z=(rand()-.5)*.98,H=.93+rand()*.22;
        spray(X,H,Z,.34,pick([0x559025,0x477920,0x85ab3d]));
        if(i%2===0){
          const c=pick([0xe5b53f,0xd35049,0xffde92,0xf56c6b]);
          trunk('c',c,X,H+.13,Z,.06,.107,.078,5,false);
          trunk('c',c,X,H+.204,Z,.109,.071,.047,5);
        }
      }
    }else box('c',0x5c7129,0,1.02,0,3.79,.31,1.03);
  },[64,170]);
  for(let s of [-1,1]){
    place(flowerBox,11.34*s,4672.91);shadow(11.34*s,4672.91,2.94,1.17);
    for(let k of [-1,0,1])collide(11.34*s+k*1.24,4672.91,.78);
    stall(18.21*s,4664.84,s*.55,s>0?wine:sea);
    barrel(s*14.57,4664.93,1.23);
    strings(15.61*s,4663.11,.21*s,14.28,6.13);
    lamp(20.83*s,4660.78);
  }
  // Half-timber frontages lining the three main gates.
  const footprints=[];
  function townhouse(id,x,z,a,w,d,ys=1,bias=0xffffff){
    place(fronts[id],x,z,a,w/11.4,ys,d/12.3,bias);
    local(x,z,a,()=>{
      rectCollision(w,d);
      shadow(0,0,w*.78,d*.79,.43);
      const X=cx+w*.214*u-d*.231*v,Z=cz-d*.231*u-w*.214*v;
      const floors=plans[id][0],rise=plans[id][2]===0?6.16:4.61;
      if(rand()<.59)smokeFlues.push([X,(4.32+(floors-1)*3.52+rise*1.18+.97)*ys,Z]);
    });
    footprints.push([x,z,.51*hypot(w,d)]);
    housePlots.push({x,z,a,w,d});
  }
  function strings(x,z,a,len,y){
    local(x,z,a,()=>{
      const count=Math.round(len/.717);
      for(let i=0;i<count;i++){
        const x=i*len/count-len*.5,r=x+len/count,Y=y+3.8*(x/len)**2,R=y+3.8*(r/len)**2;
        beam('v',dark,x,Y,r,R,.03,.031,0);
        const hue=[wine,bisque,sea,0xd8a34f][i%4];
        face('v',hue,[[x+.066,Y,0],[(x+r)/2,(Y+R)/2-.79,rand()*.31],[r-.066,R,0]]);
      }
    });
  }
  for(let s of [-1,1]){
    const facing=-s*PI/2;
    for(let i=0;i<16;i++){
      const z=4634-i*13.41,dist=16.42+rand()*1.52;
      townhouse((i*5+(s===1?2:4))%12,s*dist,z,facing,11.4+rand()*1.26,12.65,.96+rand()*.16);
      if(i%2===0)tree(8.88*s,z-2.4,(i/2)%3,1.02);
      lamp(7.91*s,z+2.9);
    }
    for(let i=0;i<10;i++){
      const z=4737.7+i*13.55;
      townhouse((i*7+(s===1?6:10))%12,s*16.88,z,facing,11.4+rand()*1.31,12.87,1.04);
      tree(8.92*s,z-2.55,i%3,.97);
      lamp(7.81*s,z+3.07);
    }
  }
  for(let z of [4627,4535,4441,4751,4843])strings(0,z,0,22.81,6.46);
  
  // Four satellite squares interrupt the roofscape. The two northern halls
  // lead towards the walls and the two southern loggias open to the promenade.
  sector=6;
  function royalHall(x,z,mirror,kind){
    const hue=kind===0?0x24606b:kind===1?0xab6742:kind===2?0x4d6175:0x846464;
    local(x,z,mirror,()=>{
      rectCollision(28.2,29.2);
      shadow(0,0,22,23,.42);
      box('s',kind%2?0xe2bd90:white,0,10.21,0,28.22,20.48,29.22);
      for(let y of [1.14,6.22,12.97,19.97])box('s',white,0,y,0,28.97,.58,29.95);
      for(let side=0;side<4;side++)local(0,0,side*PI/2,()=>{
        const Z=side%2?14.23:14.72;
        for(let i=-2;i<=2;i++){
          if(side===0&&i===0)continue;
          for(let y of [1.68,7.19,13.84])lancet(i*4.73,y,Z,2.27,4.16,'g',indigo,ivory);
        }
        if(side===0) {
          panel('w',dark,0,3.13,Z,4.11,6.27);
          arch('w',dark,0,6.26,Z,0,2.05);
          rosette(0,14.29,Z+.15,3.75,hue,12);
        }
      });
      mansard(30.3,31.53,20.46,8.62,hue,10.86);
      if(kind%2) {
        trunk('s',white,0,25.38,0,7.41,7.41,5.51,16);
        cupola(0,30.85,0,7.74,7.92,hue,24);
      }
      for(let s of [-1,1]){
        local(s*13.74,12.67,0,()=>{
          place(keep,0,0,0,.86,kind<2?1.57:1.11,.86);
          collide(0,0,3.87);
        });
        local(s*5.37,0,0,()=>crest(15.26,19.11,1.91,7.39,hue));
        for(let q of [3.71,10.23,17.46]){
          tree(s*q,25.2,(kind+s+1)%4,.96);lamp(s*q,21.96);
        }
      }
      ring('p',0xffe6c5,0,.06,21.9,.12,12.66,51);
      ring('p',0x84684b,0,.061,21.9,11.53,11.96,51);
    });
    heritage.push({x,z,kind});
  }
  royalHall(-97,4542,0,0);royalHall(103,4546,0,1);
  royalHall(-203,4805,PI,2);royalHall(201,4807,PI,3);
  // Oriented radial plots between the main thoroughfares. Height, setbacks,
  // roof types, spacing, materials and street furniture vary by district.
  const roadLen=hypot(300,190);
  function inLane(x,z,r){
    const X=abs(x);
    if(X<7.94+r||abs(z-4702)<5.91+r||abs(z-4877)<6.74+r)return true;
    if(abs(X-144)<4.1+r||abs(X-273)<4.1+r)return true;
    const dot=(X*300+(4690-z)*190)/roadLen;
    if(dot>-r&&dot<roadLen+r&&abs(X*190+(z-4690)*300)/roadLen<6.54+r)return true;
    return false;
  }
  function inReserve(x,z,r){
    if(hypot(x,z-4900)>486-r||z>4893-r)return true;
    if(hypot(x,z-4702)<25+r||hypot(x-64,z-4702)<29+r)return true;
    if(x>-86-r&&x<-24+r&&abs(z-4702)<22+r)return true;
    if(abs(x)<16+r&&abs(z-4652)<5+r)return true;
    if(abs(x)<20+r&&z>4661-r&&z<4687+r)return true;
    if(hypot(x,z-4400)<22+r||hypot(abs(x)-300,z-4500)<22+r)return true;
    for(const h of heritage){
      const dz=(z-h.z)*(h.kind<2?1:-1);
      if(abs(x-h.x)<19+r&&dz>-16-r&&dz<29+r)return true;
    }
    return false;
  }
  function blocked(x,z,r,count=footprints.length){
    if(inReserve(x,z,r)||inLane(x,z,r))return true;
    for(let i=0;i<count;i++){
      const p=footprints[i],dx=x-p[0],dz=z-p[1];
      if(dx*dx+dz*dz<(p[2]+r-.4)**2)return true;
    }
    return false;
  }
  sector=7;
  const blocks=[[0,1,2,5,6,7,9],[1,2,3,5,8,10],[0,1,3,4,6,11],[1,4,5,7,9,10,11]];
  const washes=[0xfff6ef,0xf5ebe3,0xe8eff4,0xf7e4ce,0xe9dbce,0xe6d3c8,0xfffaf2,0xf8f9f5];
  for(let side of [-1,1]){
    const theta=side*Math.atan2(300,-190),dx=side*300/roadLen,dz=-190/roadLen;
    for(let sign of [-1,1]){
      const fixed=footprints.length;
      for(let i=0;i<23;i++){
        const dist=33.84+i*13.82,off=(15.32+rand()*.92)*sign;
        const x=dx*dist+dz*off,z=4690+dz*dist-dx*off;
        if(blocked(x,z,8.19,fixed))continue;
        townhouse(pick(blocks[sign>0?0:2]),x,z,theta-sign*PI/2,11.28+rand()*1.41,11.59,.87+rand()*.27,pick(washes));
        if(i%2===0)tree(dx*dist+dz*sign*7.78,4690+dz*dist-dx*sign*7.78,i%3,.89);
      }
    }
  }
  const frozen=footprints.length;
  for(let row=0;row<24;row++){
    const r=26.1+row*19.46,n=Math.floor(PI*(r-7.4)/14.31);
    for(let i=0;i<n;i++){
      const a=(i+.5)/n*PI-PI/2,rad=r+(rand()-.5)*.85,x=sin(a)*rad,z=4900-cos(a)*rad;
      const region=(Math.floor((a+PI/2)*3)+Math.floor(row*.32))%4;
      const w=11.03+rand()*1.83,d=10.6+rand()*2.49;
      if(blocked(x,z,.495*hypot(w,d),frozen))continue;
      const angle=-a+(row%2?0:PI),kitId=pick(blocks[region]);
      if(rand()<.064){
        tree(x-2.6,z,rand()<.5?0:3,1.28);
        tree(x+2.6,z+2.1,1,1.07);
        lamp(x,z-3.64);continue;
      }
      townhouse(kitId,x,z,angle,w,d,.81+rand()*.47,pick(washes));
      if(i%5===0)lamp(x+sin(angle)*(d/2+1.87),z+cos(angle)*(d/2+1.87),angle);
      if(i%7===0)districts.push({x:x+sin(angle)*(d/2+3.3),z:z+cos(angle)*(d/2+3.3)});
    }
  }
  // Secondary pockets along the cross streets are gardens and shaded refectories.
  for(let s of [-1,1]){
    for(let r=103;r<=381;r+=16.61){
      if(abs(r-144)<9||abs(r-273)<9)continue;
      for(let k of [-1,1]){
        const x=s*r,z=4702+k*8.19;
        let clear=true;
        for(let i=0;i<footprints.length;i++){
          const [X,Z,R]=footprints[i];if((x-X)**2+(z-Z)**2<(R+.92)**2){clear=false;break;}
        }
        if(clear)tree(x,z,Math.floor(r)%4,1.14);
      }
    }
  }
  
  // Spatially batched static architecture and pooled moving details.
  for(const {geo,mat,casts,key} of bake(groups)){
    const mesh=new THREE.Mesh(geo,mat);mesh.name='Capital '+key;
    mesh.castShadow=casts;mesh.receiveShadow=true;town.add(mesh);
  }
  const shadeGeo=new THREE.BufferGeometry();
  shadeGeo.setAttribute('position',new THREE.Float32BufferAttribute(shadeP,3));
  shadeGeo.setAttribute('color',new THREE.Float32BufferAttribute(shadeC,4));shadeGeo.setIndex(shadeI);
  town.add(new THREE.Mesh(shadeGeo,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})));
  finishKits();visibility({x:0,y:8,z:4690});
  const nearLights=Array.from({length:4},()=>{let lamp=new THREE.PointLight(0xffb458,0,16,2);scene.add(lamp);return lamp})
  let oldTime=0;
  const smokeGeo=new THREE.BufferGeometry(),puffs=168;
  const smokeCenters=new THREE.BufferAttribute(new Float32Array(puffs*3),3);
  const smokeColors=new THREE.BufferAttribute(new Float32Array(puffs*4),4);
  smokeGeo.setAttribute('position',smokeCenters);smokeGeo.setAttribute('color',smokeColors);
  const smoke=new THREE.Points(smokeGeo,new THREE.PointsMaterial({map:spriteTex,size:3.41,color:0xffefdf,vertexColors:true,transparent:true,opacity:.26,depthWrite:false}));
  smoke.frustumCulled=false;town.add(smoke);
  const closeCity=new THREE.Group(),centre={x:0,z:4680,y:5};
  closeCity.add(...town.children.slice());town.add(closeCity);
  const panorama=skyline(null);
  const scratch=new THREE.Vector3();
  function update(t,cam){
    const pos=cam?.position??cam??oldCam;
    lighting();let night=scene.userData.night===1
    const multiplier=1-Math.exp(-12*Math.min(.1,t-oldTime));oldTime=t
    if(night){
      for(let p of lanterns)p.distance=(pos.x-p.x)**2+(pos.z-p.z)**2
      lanterns.sort((a,b)=>a.distance-b.distance)
    }
    for(let l of nearLights){
     l.visible=night
     if(!night)continue
     let closest=lanterns.find(v=>!v.bound)
     let current=l.userData.at
     if(!current||closest&&current.distance>closest.distance+24&&l.intensity<.27){
      if(current)current.bound=false
      current=l.userData.at=closest
      if(!current)continue
      current.bound=true;l.position.copy(current)
     }
     const dst=closest&&current.distance>closest.distance+24?0:181+5*sin(7*t+current.z)
     l.intensity+=(dst-l.intensity)*multiplier
    }
    panorama.visible=farFrom(pos,centre);closeCity.visible=!panorama.visible;
    if(panorama.visible)return;
    visibility(cam);
    for(const {mesh,arr,phase} of standards){
      mesh.visible=(pos.x-mesh.position.x)**2+(pos.z-mesh.position.z)**2<450**2;
      if(!mesh.visible)continue;
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=arr[i*3],y=arr[i*3+1],m=sin(t*4.46-x*3.61+phase+y*.54);
        p.setXYZ(i,x,y+x*(m*.047-.135),x*.117*m);
      }
      p.needsUpdate=true;
    }
    const active=(pos.x**2+(pos.z-4702)**2)<310**2;
    effectRoot.visible=active;
    if(active){
      facet.rotation.y=t*.71;facet.position.y=8.16+.16*sin(t*1.47);
      for(let i=0;i<loops.length;i++)loops[i].rotation.set(.45+i*.57+.25*sin(t*.57+i),t*(.103+i*.047),i*.87);
      for(let i=0;i<gemAttr.count;i++){
        if(i<228){
          const a=i*5.983;
          jets[i%12].getPoint((t*.86+i*.07859)%1,scratch);
          gemAttr.setXYZ(i,scratch.x+.096*cos(a),scratch.y+.078*sin(a),scratch.z+.109*sin(a));
        }else{
          const a=i*2.399+t*.37,q=(t*.164+i*.273)%1,r=(1.95+sin(i*1.733))*(1.5-q);
          gemAttr.setXYZ(i,r*sin(a),q*6.73+4.48,r*cos(a));
        }
      }
      gemAttr.needsUpdate=true;
    }
    let n=0;
    for(let i=0;i<smokeFlues.length&&n<puffs;i++){
      const [x,y,z]=smokeFlues[i];
      if((x-pos.x)**2+(z-pos.z)**2>96**2)continue;
      for(let j=0;j<7;j++){
        const k=(i*.033+j/7+t*.191)%1,a=j*1.755+t*1.63;
        smokeCenters.setXYZ(n,x+3.67*k*k+k*.38*cos(a),y+5.1*k,z-.9*k+.6*k*sin(a));
        smokeColors.setXYZW(n++,.78,.76,.73,(1-k)*Math.min(1,k*16));
      }
    }
    smokeGeo.setDrawRange(0,n);smokeCenters.needsUpdate=smokeColors.needsUpdate=true;
  }
  return {root:town,update,districts,buildings:housePlots,monuments:heritage};
}