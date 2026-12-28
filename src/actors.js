import * as THREE from 'three';

// The model builder bakes every piece of each outfit into one mesh, including
// soft weights along the cloak. All distances here and in the rig are metres.
const TAU = 2 * Math.PI, {sin, cos, abs, max, min} = Math;
const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const humanoid=kind=>['hero','citizen','adventurer','sentinel','boss'].includes(kind);
const cache = new Map(), palette = new Map();
function pigment(c) {
  if (c.isColor) return c;
  if (!palette.has(c)) palette.set(c,new THREE.Color(c));
  return palette.get(c);
}
function generator(n) {
  let s = (n+2)*369121;
  return () => ((s = (Math.imul(s, 1664525)+1013904223)>>>0) / 4294967296);
}
const wool=[.9,.02,0], leather=[.56,.08,0], plate=[.29,.71,0], stone=[.2,.36,1.2];
const gold=0xeeb969, brass=0xa97542, bright=0xffe9b7, steel=0x859cb1, shine=0xcfdfeb, iron=0x344252;
const black=0x17212d, umber=0x543024, saddle=0x834b32, sea=0x56e9f8;

function buildRig(kind, seed, far) {
  const nodes=[], pos=[], idx=[], rgb=[], mat=[], joints=[], weights=[];
  const rng = generator(seed);
  // Each node is specified in its parent's rest space.
  function joint(name, parent, x=0,y=0,z=0) {
    let p = vec(x,y,z), base=p.clone();
    if (parent) base.add(parent.base);
    let j={i:nodes.length,name,parent:parent?.i,p,base}; nodes.push(j); return j;
  }
  function vertex(j,p,c,f,light=1,j2=j,mix=0) {
    const i=pos.length/3;
    pos.push(p.x+j.base.x,p.y+j.base.y,p.z+j.base.z);
    const tint=pigment(c);
    rgb.push(light*tint.r, light*tint.g, light*tint.b);
    mat.push(f[0],f[1],f[2]);
    joints.push(j.i,j2.i,0,0); weights.push(1-mix,mix,0,0);
    return i;
  }
  function surface(rows, closed=true, flip=false) {
    const n=rows[0].length;
    for(let i=1;i<rows.length;i++) for(let k=0;k<n-(closed?0:1);k++) {
      const a=rows[i-1][k], b=rows[i-1][(k+1)%n], c=rows[i][(k+1)%n], d=rows[i][k];
      if(flip) idx.push(a,c,b, a,d,c); else idx.push(a,b,c, a,c,d);
    }
    if (closed) for (let k=1;k<n-1;k++) {
      const a=rows[0], b=rows[rows.length-1];
      idx.push(a[0],a[k+1],a[k], b[0],b[k],b[k+1]);
    }
  }
  // Elliptic cross sections [axis position, width, depth, x offset, other offset].
  function form(j,c,f,sections,n=12,axisZ=false) {
    if(far) n=min(n,6);
    const rows=sections.map(([v,xr,zr,cx=0,cz=0],l)=>{
      const row=[];
      for(let i=0;i<n;i++){
        const x=cx+sin(TAU*i/n)*xr, z=cz+cos(TAU*i/n)*zr;
        const p=axisZ?vec(x,z,v):vec(x,v,z);
        row.push(vertex(j,p,c,f,.69+.31*(axisZ?(.5+.5*cos(TAU*i/n)):l/(sections.length-1))));
      }
      return row;
    });
    // Both rings run clockwise when viewed from +Y. Swap around Z.
    if(axisZ) rows.forEach(r=>r.reverse());
    surface(rows);
  }
  function oval(j,c,f,x,y,z,w,h,d,n=12) {
    const steps=far?4:max(4,Math.floor(n*.68)), a=[];
    for(let i=0;i<=steps;i++) {
      const t=(i/steps-.5)*Math.PI*.974;
      a.push([y+h*sin(t),w*cos(t),d*cos(t),x,z]);
    }
    form(j,c,f,a,n);
  }
  // Tapered piping and curved silhouettes. The first radius follows the local
  // normal, the second lets the same primitive form flattened feathers.
  function curve(j,c,f,line,n=8) {
    if(far) n=min(n,5);
    const pts=line.map(a=>vec(...a)), rows=[];
    let normal;
    for(let l=0;l<pts.length;l++) {
      const dir=pts[min(l+1,pts.length-1)].clone().sub(pts[max(0,l-1)]).normalize();
      if(!normal) normal=abs(dir.z)>.93?vec(0,1):vec(0,0,1);
      const side=dir.clone().cross(normal).normalize();
      normal=side.clone().cross(dir).normalize();
      const row=[];
      for(let k=0;k<n;k++){
        const pt=pts[l].clone().addScaledVector(normal,cos(k/n*TAU)*line[l][3]).addScaledVector(side,sin(k/n*TAU)*(line[l][4]??line[l][3]));
        row.push(vertex(j,pt,c,f,.96-.14*l/pts.length));
      }
      rows.push(row);
    }
    surface(rows);
  }
  function band(j,c,f,y,w,d,h,x=0,z=0){
    form(j,c,f,[[y-h/2,w,d,x,z],[y+h/2,w,d,x,z]],14);
  }
  const api={joint,vertex,surface,form,oval,curve,band,rng,far,kind,seed};
  lapidary(api);
  if (humanoid(kind)) human(api);
  else if(kind==='wasp') wasp(api);
  else if(kind==='plant') carnivore(api);
  else if(kind==='stag') stag(api);
  else creature(api);
  const geo=new THREE.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setAttribute('finish',new THREE.Float32BufferAttribute(mat,3));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  geo.computeVertexNormals();
  return {geo,nodes};
}

function costume(kind, seed) {
  const name=kind+seed;
  if (!cache.has(name)) {
    const {nodes,geo}=buildRig(kind,seed,false);
    const low=kind==='hero'?null:buildRig(kind,seed,true).geo;
    cache.set(name,{nodes,geo,low});
  }
  return cache.get(name);
}

const skinFinish=[.65,.01,0], hairFinish=[.48,.035,0], gilt=[.334,.77,0], opal=[.194,.27,2.15];
const quartz=0xbde9eb, amber=0xff8d31, indigo=0x162841, white=0xe6dfc7, ruby=0xa92731;
function tint(c,k){return pigment(c).clone().multiplyScalar(k)}

// Convex facets and chamfered insets set against the curved base of the armor.
// Each seam sits on the same bones as the plate immediately beneath it.
function lapidary(api) {
  const {surface,curve,vertex,far}=api;
  api.panel=(j,c,f,points,depth=.01,trim=null,edge=.003)=>{
    const p=points.map(a=>vec(...a)),mid=vec();
    for(const a of p) mid.add(a);
    mid.divideScalar(p.length);
    const offset=vec(...(Array.isArray(depth)?depth:[0,0,depth]));
    const ring=(w,h,col,l)=>p.map(pt=>vertex(j,mid.clone().lerp(pt,w).addScaledVector(offset,h),col,f,l));
    const levels=[ring(1,0,c,.65),ring(.81,.41,c,1.14),ring(.006,1,c,1.03)];
    for(const row of levels)row.push(row[0]);
    surface(levels,false);
    if(trim&&!far)curve(j,trim,gilt,[...points,points[0]].map(a=>[...a,edge]),5);
  };
  api.flow=(j,c,f,points,radius=.005,n=5)=>{
    curve(j,c,f,points.map(a=>[...a,radius]),n);
  };
  api.plume=(j,c,f,line,n=6)=>{
    // Interpolate both position and the two independent cross-section radii.
    const tube=[];
    for(let k=0;k<line.length-1;k++) {
      const a=line[max(k-1,0)],b=line[k],d=line[k+1],e=line[min(k+2,line.length-1)];
      for(let i=0;i<(far?1:2);i++){
        const t=i*.5;
        tube.push(b.map((v,l)=>i===0?v:.5*(2*v+t*((d[l]-a[l])+t*((2*a[l]-5*v+4*d[l]-e[l])+t*(-a[l]+3*v-3*d[l]+e[l]))))));
      }
    }
    tube.push(line[line.length-1]);curve(j,c,f,tube,n);
  };
  api.crescent=(j,c,f,x,y,z,rx,ry,w,angle=0,end=TAU,n=24)=>{
    const arc=[];
    for(let i=0;i<=n;i++){const t=angle+(end-angle)*i/n;arc.push([x+rx*cos(t),y+ry*sin(t),z,w]);}
    curve(j,c,f,arc,far?4:7);
  };
}

// One texture provides woven linen, pebble-grained leather, and age marks for
// metal. All channels tile, including at the seam of the actor's bind pose.
let finishes;
function finishMap() {
  if(finishes)return finishes;
  const size=384, pixels=new Uint8Array(size*size*4),rand=generator(7059);
  const dots=Array.from({length:84},()=>[rand()*size,rand()*size,rand()*32,rand()-.5]);
  const dye=new Float32Array(size*size);
  for(let [x0,y0,r,amount] of dots) {
    for(let y=-32;y<=32;y++)for(let x=-32;x<=32;x++) {
      const d=Math.hypot(x,y);
      if(d<r)dye[((Math.floor(y0)+y+size)%size)*size+(Math.floor(x0)+x+size)%size]+=(1-d/r)*amount;
    }
  }
  const clampByte=v=>min(255,max(0,v));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=x+y*size,h=dye[i],noise=rand()-.5,u=x*TAU/6,v=y*TAU/6;
    const fibre=cos(u+sin(v)*.71)*.46+sin(v)*.48+.37*sin((v+u)*.5);
    const striation=sin(5*v+.9*sin(u/4))+sin(v*1.5-.42*sin(u/8));
    pixels[4*i]=clampByte(125+fibre*74+h*125+noise*44);
    pixels[4*i+1]=clampByte(128+54*cos(u/2+cos(v*.5))*.57+58*sin(v*.5+sin(u))*.43+h*151+noise*103);
    pixels[4*i+2]=clampByte(121+striation*20+noise*84+h*143);
    pixels[4*i+3]=clampByte(132+noise*67+h*43);
  }
  for(let k=0;k<195;k++) {
    const x=rand()*size,y=rand()*size,a=rand()*TAU,n=2+rand()*25;
    for(let l=0;l<n;l++){
      const i=(Math.floor(x+sin(a)*l+size)%size)+size*(Math.floor(y+cos(a)*l+size)%size);
      pixels[i*4+2]=clampByte(pixels[i*4+2]+(k%4?93:-77)*sin(Math.PI*l/n));
    }
  }
  const tex=new THREE.DataTexture(pixels,size,size);
  tex.generateMipmaps=true;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.minFilter=THREE.LinearMipMapLinearFilter;tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  finishes=tex;return tex;
}
function fabric() {
  const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1,metalness:1});
  m.onBeforeCompile=shader=>{
    shader.uniforms.actorGrain={value:finishMap()};
    shader.vertexShader='attribute vec3 finish; varying vec3 vFinish,vRest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFinish=finish;vRest=position;');
    shader.fragmentShader='varying vec3 vFinish,vRest; uniform sampler2D actorGrain;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 qFabric=vec2(vRest.x+vRest.z*.58,vRest.y+vRest.z*.42);
        vec4 fibres=texture2D(actorGrain,qFabric*3.8)-.5;
        vec4 ageing=texture2D(actorGrain,qFabric*.48+vec2(.41,.28))-.5;
        float metalMix=smoothstep(.3,.65,vFinish.y);
        float skinMix=1.-smoothstep(.002,.045,abs(vFinish.x-.65));
        float weaveMix=smoothstep(.69,.87,vFinish.x);
        float weave=mix(mix(fibres.g,fibres.r,weaveMix),fibres.b,metalMix);
        float patina=ageing.g*.32+ageing.b*.68;
        float wash=mix(.34,.11,skinMix);
        float lint=weave+patina*.47;
        diffuseColor.rgb*=1.+lint*wash+ageing.a*.17;
        diffuseColor.rgb+=vec3(.115,.100,.087)*metalMix*max(0.,fibres.b-.16);
      `)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 dx=-dFdx(vViewPosition),dy=-dFdy(vViewPosition);
        vec3 ta=cross(dy,normal),tb=cross(normal,dx);
        float det=dot(ta,dx);
        float bump=lint*mix(.00053,.00012,skinMix);
        vec3 detail=sign(det)*(dFdx(bump)*ta+dFdy(bump)*tb);
        normal=normalize(max(abs(det),.00000001)*normal-detail);
      `)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(vFinish.x+lint*.18,.19,.98);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=vFinish.y;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFinish.z;');
  };
  m.customProgramCacheKey=()=>'skyreach-fabric-v2';
  return m;
}




function visage(api,head,skin,hair,lady,cloth) {
  const {seed,kind,far,joint,plume,curve,form,oval,band,vertex,surface,rng}=api;
  const hero=kind==='hero',civil=kind==='citizen',eyes=joint('eyes',head,0,.116,0),pony=joint('braid',head,0,.139,-.119);
  const profile=[
    [.009,.026,.032,.058],[.016,.043,.048,.048],[.029,lady?.05:.061,.064,.038],
    [.049,lady?.064:.074,.079,.029],[.068,.071,.091,.017],[.091,.086,.1,.0095],
    [.111,.087,.1,.006],[.127,.087,.102,.004],[.139,.088,.106,.003],
    [.169,.091,.109,.001],[.197,.084,.103,0],[.226,.068,.086,-.005],[.25,.039,.048,-.007],[.261,.004,.01,-.011]
  ];
  function anatomy(x,y) {
    const X=abs(x),d=(a,b,w,h)=>Math.exp(-((X-a)**2/(w*w)+(y-b)**2/(h*h)));
    return .006*d(.051,.089,.024,.026)-.0042*d(.039,.119,.021,.012)+.001*d(.019,.054,.029,.02)+.002*d(.035,.139,.028,.011);
  }
  function face(x,y) {
    let a=0;while(a<profile.length-2 && profile[a+1][0]<y)a++;
    const p=profile[a],q=profile[a+1],t=clamp((y-p[0])/(q[0]-p[0]));
    const rx=p[1]+(q[1]-p[1])*t,rz=p[2]+(q[2]-p[2])*t,z=p[3]+(q[3]-p[3])*t;
    return z+Math.sqrt(max(0,1-(x/rx)**2))*rz+anatomy(x,y);
  }
  const rows=[];
  for(const [y,w,d,z] of profile) {
    const row=[],n=far?8:42;
    for(let i=0;i<n;i++){
      const a=TAU*i/n,x=w*sin(a);
      const pt=vec(x,y,z+d*cos(a)+(cos(a)>0?anatomy(x,y):0));
      const warm=Math.exp(-((abs(x)-.049)**2/.00034+(y-.092)**2/.0007))*max(0,cos(a));
      const tint=pigment(skin).clone().lerp(pigment(0xdc785f),warm*.34);
      row.push(vertex(head,pt,tint,skinFinish,.74+.22*min(1,6*y)+.092*cos(a)));
    }rows.push(row);
  }surface(rows);
  if(!far){
    const pink=pigment(skin).clone().lerp(pigment(0x9f4431),.32);
    const lip=pigment(skin).clone().lerp(pigment(0x912d30),lady?.54:.37);
    for(const s of [-1,1]){
      oval(head,skin,skinFinish,s*.086,.101,.001,.015,.033,.022,10);
      oval(head,pink,skinFinish,s*.092,.106,.009,.009,.019,.015,9);
      plume(head,skin,skinFinish,[[s*.085,.127,.015,.003],[s*.097,.131,.003,.004],[s*.098,.096,.009,.004],[s*.09,.079,.016,.003]],5);
      if(lady||hero&&s===-1){
        oval(head,gold,gilt,.093*s,.078,.018,.005,.006,.005,7);
        oval(head,sea,stone,.094*s,.065,.018,.003,.009,.003,7);
      }
      const eyelids=[],lash=[],bottom=[],brow=[];
      for(let k=0;k<=14;k++){
        const t=k/14,x=(.0125+.047*t)*s,h=sin(Math.PI*t),y=.114+.004*t;
        const hi=y+.0063*h,lo=y-.0055*h;
        const f=(v,w=0)=>vec(x,v-.116,face(x,v)+w);
        const col=k<2?0xba9786:0xe8dcd0;
        eyelids.push([vertex(eyes,f(hi,.001),col,skinFinish),vertex(eyes,f(y,.0031*h+.001),col,skinFinish),vertex(eyes,f(lo,.001),col,skinFinish)]);
        lash.push([x,hi-.116,face(x,hi)+.0019,.0003+.00122*h]);
        bottom.push([x,lo-.116,face(x,lo)+.0012,.0003+.0006*h]);
        const yy=.133+.0055*sin(t*2.49)+.0017*t;
        brow.push([x,yy,face(x,yy)+.0019,.0007+.0011*h,.0005+(lady?.0024:.0037)*sin(Math.PI*(.85*t+.14))]);
      }
      surface(eyelids,false);
      const x=s*.035,y=.116,z=face(x,y)+.0042;
      oval(eyes,0x251b20,hairFinish,x,0,z,.0068,.0067,.0024,12);
      oval(eyes,hero?0x467a76:seed%3?0x6b4935:0x587981,hairFinish,x,-.0004,z+.0014,.0055,.0059,.002,12);
      oval(eyes,0x150f17,hairFinish,x,0,z+.0032,.0035,.004,.0016,10);
      oval(eyes,0xf3efdf,opal,x+.001,-.001,z+.0049,.00087,.00076,.0006,5);
      curve(eyes,tint(hair,.39),hairFinish,lash,5);
      curve(eyes,pink,skinFinish,bottom,5);
      curve(head,tint(hair,.63),hairFinish,brow,7);
      oval(head,skin,skinFinish,s*.0097,.080,.109,.0063,.0056,.0058,10);
      oval(head,tint(pink,.49),skinFinish,s*.0084,.078,.1129,.0036,.002,.0029,9);
    }
    form(head,skin,skinFinish,[[.075,.004,.003,0,.109],[.08,.009,.008,0,.115],[.085,.01,.01,0,.114],[.094,.0082,.0064,0,.111],[.134,.005,.004,0,.105]],14);
    const front=(x,y,d,w,h)=>[x,y,face(x,y)+d,w,h];
    plume(head,lip,skinFinish,[front(-.025,.053,.0006,.0008,.0002),front(-.008,.057,.0025,.0028,.0027),front(0,.055,.003,.003,.0028),front(.008,.057,.0024,.0027,.0026),front(.025,.053,.0006,.0008,.0002)]);
    plume(head,pink,skinFinish,[front(-.022,.052,.0007,.001,.001),front(0,.049,.0034,.003,.003),front(.022,.052,.0007,.001,.001)]);
    curve(head,tint(lip,.46),skinFinish,[front(-.025,.053,.0014,.001,.0005),front(0,.052,.005,.0009,.00088),front(.025,.053,.0014,.001,.0005)],5);
  }
  // Root cap is swept backwards under the hairline. Larger locks establish the
  // silhouette, then thinner split ends turn the same way with a small offset.
  oval(head,tint(hair,.72),hairFinish,0,.168,-.038,.103,.112,.112,14);
  const tied=hero || lady&&seed%3===1;
  for(let i=0,n=far?12:hero?46:23;i<n;i++){
    const a=TAU*i/n,front=cos(a),x=sin(a),high=max(0,front),back=max(0,-front);
    const k=.68+rng()*.71;
    const y=.095+.099*high-(lady?.134:.033)*back+.024*rng();
    const tilt=.014+.009*sin(i*6.37),w=far?.047:.026;
    const line=[
      [.022*x+.011,.27,.033*front-.014,.015,w],
      [.083*x+.006,.242,.089*front-.011,.028,w],
      [.098*x,.193+.021*high+.007*sin(i*4.39),.109*front-.016,.016,w],
      [.095*x-.003,.15*high+.118*(1-high),.114*front-.034,.011,.022],
      [.099*x+tilt,y,.136*front-.06,.0001,.0001]
    ];
    if(front>.49){
      line[3]=[.089*x-.017+.003*cos(i),.179+.028*x,.11*front+.004,.017,.019];
      line[4]=[.098*x-.027,.146+.031*rng()-.02*abs(x),.112*front+.014,.0002,.0002];
    }
    if(tied&&back>.21){
      line[3]=[.065*x,.161,.131*front-.016,.023,.025];line[4]=[.01*x,.135,-.151,.001,.001];
    }
    if(far)curve(head,hair,hairFinish,line,5);
    else {
      plume(head,tint(hair,k),hairFinish,line,6);
      if(hero||i%2===0){
        const extra=line.map(([xx,yy,zz,r,w],l)=>[xx+.008*x,yy+.006,zz+front*.011,l===4?.0001:.0013,l===4?.0001:.0017]);
        plume(head,tint(hair,k*1.53),hairFinish,extra,4);
      }
    }
  }
  if(tied){
    oval(pony,hair,hairFinish,0,.016,-.043,.051,.059,.048,10);
    band(pony,gold,gilt,-.005,.048,.037,.019,0,-.049);
    for(let k=0;k<(far?3:10);k++){
      const x=rng()-.5;
      plume(pony,tint(hair,.77+rng()*.54),hairFinish,[[x*.056,.005,-.05,.018,.021],[x*.079,-.058,-.075,.026,.027],[x*.073+.011,-.12,-.084,.021,.016],[x*.064-.027,-.167-.051*rng(),-.109,.001,.001]],6);
    }
  } else if(!lady&&civil&&seed%3!==0){
    for(let s of [-1,1]) {
      curve(head,hair,hairFinish,[[.08*s,.08,.046,.014],[.061*s,.038,.079,.024],[.033*s,.017,.092,.025],[0,-.017,.077,.012]]);
      if(!far)plume(head,hair,hairFinish,[[0,.068,.111,.004],[.018*s,.062,.111,.007],[.035*s,.049,.102,.002]]);
    }
  }
  if(civil&&seed%3===0){
    band(head,cloth,wool,.207,.132,.14,.036);
    oval(head,cloth,wool,.038,.233,-.017,.156,.073,.132,12);
    if(!far){
      band(head,white,wool,.191,.134,.141,.008);
      plume(head,white,wool,[[.121,.213,.039,.006,.009],[.152,.269,.035,.01,.024],[.161,.32,-.047,.001,.001]]);
    }
  }
}




function aegis(api,hips,chest,head) {
  const {kind,seed,far,plume,flow,curve,band,oval,form,joint,panel,crescent}=api;
  const boss=kind==='boss', guard=kind==='sentinel'||boss, hero=kind==='hero';
  const color=guard?amber:0x7afcfa, deep=guard?0x352132:indigo, edge=guard?brass:gold;
  if(!far){
    for(const s of [-1,1]){
      panel(chest,deep,gilt,[[0,.365,.151],[s*.168,.381,.114],[s*.207,.319,.084],[s*.156,.258,.129],[s*.045,.201,.154],[0,.239,.162]],.031,edge,.005);
      panel(chest,steel,plate,[[.017*s,.326,.17],[.163*s,.354,.132],[.137*s,.311,.155],[.052*s,.279,.177]],.012,edge,.003);
      plume(chest,bright,gilt,[[s*.019,.256,.179,.003],[s*.103,.28,.164,.006],[s*.177,.311,.134,.002]],5);
      flow(chest,gold,gilt,[[0,.015,.143],[.127*s,.093,.133],[s*.168,.193,.079],[s*.201,.289,.047]],.004);
      for(let k=0;k<4;k++){
        const y=.119+.031*k;
        flow(chest,brass,gilt,[[s*.025,y,.162],[s*.091,y+.029,.15],[s*.126,y+.065,.137]],.0022);
      }
      for(let k=0;k<6;k++)oval(hips,k%2===0?gold:brass,plate,s*(.062+.018*k),.087,.139-k*.008,.004,.005,.004,5);
    }
    panel(chest,gold,gilt,[[0,.357,.172],[.045,.297,.183],[0,.204,.174],[-.045,.297,.183]],.029);
    panel(chest,color,opal,[[0,.335,.202],[.018,.297,.209],[0,.245,.202],[-.018,.297,.209]],.01);
    const sash=joint('sash',hips,0,.044,.126);
    const fall=guard?.69:.441;
    const cloth=[[0,-fall,.076],[.091,-fall+.097,.066],[.071,-.008,.03],[-.071,-.008,.03],[-.091,-fall+.097,.066]];
    panel(sash,guard?ruby:0x144968,wool,cloth,.016,gold,.004);
    panel(sash,white,wool,[[0,-fall+.067,.082],[.047,-fall+.118,.081],[0,-fall+.211,.079],[-.047,-fall+.118,.081]],.006);
    panel(sash,deep,wool,[[0,-fall+.086,.089],[.022,-fall+.118,.089],[0,-fall+.17,.089],[-.022,-fall+.118,.089]],.003);
  }else joint('sash',hips,0,.044,.126);
  if(guard){
    // The brass visor has no exposed face. Inlaid slots catch the same light
    // as the sun disc borne on the back of the final guardian.
    form(head,deep,plate,[[.004,.059,.084],[.035,.104,.108],[.147,.132,.141],[.236,.115,.132],[.274,.083,.092],[.296,.039,.047]],16);
    band(head,brass,gilt,.171,.136,.142,.019);
    for(let s of [-1,1]){
      panel(head,iron,plate,[[0,.121,.147],[s*.116,.159,.082],[s*.112,.026,.079],[s*.024,-.004,.129]],.035,edge,.007);
      panel(head,brass,gilt,[[0,.138,.153],[s*.081,.208,.132],[s*.147,.196,.094],[s*.111,.169,.096]],.017);
      curve(head,color,opal,[[s*.013,.128,.173,.008],[s*.052,.14,.161,.009],[s*.114,.161,.091,.006]]);
      curve(head,gold,gilt,[[s*.076,.155,.087,.029],[s*.135,.265,.026,.041],[s*.159,.356,-.025,.017],[s*.143,.399,-.049,.002]]);
      if(!far)for(let k=0;k<5;k++){
        const x=(k*.015+.021)*s;
        flow(head,black,plate,[[x,.043,.169-k*.007],[x+.005*s,.092,.171-k*.008]],.003);
      }
      if(boss){
        for(let k=0;k<3;k++) {
          const pts=[[.106*s,.102+k*.044,.042,.031],[s*(.243-.02*k),.176+.061*k,.02,.046],[s*(.356-.042*k),.297+.086*k,-.062,.03],[s*(.318-.054*k),.43+.081*k,-.152,.001]];
          plume(head,k===1?gold:brass,gilt,pts);
        }
      }
    }
    panel(head,gold,gilt,[[0,.296,.106],[.051,.203,.144],[0,.059,.18],[-.051,.203,.144]],.019);
    oval(head,color,opal,0,.206,.163,.019,.043,.013,7);
    if(!boss)plume(head,ruby,wool,[[0,.241,.018,.041,.039],[0,.38,-.039,.053,.041],[0,.311,-.224,.059,.044],[.02,.064,-.238,.009,.005]]);
  }
  if(hero||boss){
    for(let s of [-1,1]) {
      const wing=joint('pinion'+s,chest,.156*s,.32,-.175), outer=joint('flight'+s,wing,.486*s,.205,0);
      const frame=boss?gold:shine, feather=boss?0x26243a:0x20667f;
      plume(wing,frame,gilt,[[0,0,0,.079,.068],[s*.169,.169,-.064,.068,.088],[s*.386,.257,-.044,.055,.066],[s*.578,.229,0,.024,.037]]);
      plume(outer,frame,gilt,[[-s*.117,.019,-.025,.047],[s*.284,.047,.047,.032],[s*.778,.225,.137,.004]]);
      for(let i=0;i<(boss?14:9);i++){
        if(far&&i%2)continue;
        const a=i/(boss?13:8);
        const x=s*(-.027+.61*a),dx=s*(.052+a*.593), y=.031+.101*a,dy=-(1.11-.894*a),z=-.039+.141*a;
        const p=[[x-.082*s,y,z],[x+.026*s,y+.021,z],[x+dx*.681+.08*s,y+dy*.64,z+.038],[x+dx,y+dy,z+.028],[x+dx*.7-.09*s,y+dy*.68,z-.015]];
        const tone=tint(feather,.74+a*.82);
        panel(outer,tone,plate,p,.05,i%3===0?frame:null,.009);
        if(!far){
          plume(outer,i%4?frame:color,i%4?plate:stone,[[x,y,z+.042,.011],[x+dx*.527,y+dy*.517,z+.067,.008],[x+dx*.958,y+dy*.951,z+.041,.001]],5);
          flow(outer,frame,gilt,[[x+dx*.66-.049*s,y+dy*.67,z+.035],[x+dx*.797,y+dy*.796,z+.058],[x+dx*.66+.057*s,y+dy*.687,z+.059]],.005);
        }
      }
      for(let i=0;i<5;i++){
        const x=.1+i*.077;
        const p=[[s*(x-.089),x*.46,0],[s*x,x*.546,-.014],[s*(x+.13),x*.36-.33,-.017],[s*(x+.029),x*.38-.54,.001],[s*(x-.067),x*.44-.29,0]];
        panel(wing,tint(feather,1.112),plate,p,.037,frame,.005);
      }
      oval(wing,frame,gilt,.433*s,.228,.005,.097,.098,.079);
      oval(wing,color,opal,.433*s,.228,.055,.069,.072,.061,8);
    }
  }
  if(boss){
    const halo=joint('halo',chest,0,.576,-.37);
    crescent(halo,gold,gilt,0,0,0,.558,.558,.025,0,TAU,56);
    crescent(halo,brass,gilt,0,0,0,.643,.643,.009,0,TAU,56);
    crescent(halo,amber,stone,0,0,0,.51,.51,.006,0,TAU,56);
    for(let i=0;i<24;i++){
      const a=TAU*i/24,x=sin(a),y=cos(a);
      const face=(r,offset)=>[r*x+offset*y,r*y-offset*x,.021];
      panel(halo,i%2?brass:gold,gilt,[face(.471,0),face(.569,-.043),face(i%3?.736:.87,0),face(.569,.043)],.047);
      if(!far)oval(halo,amber,opal,x*.55,y*.55,.083,.016,.016,.017,7);
    }
  }
}

function platework(api,s,arm,fore,hand,thigh,calf) {
  const {kind,seed,far,form,curve,plume,panel,oval,flow}=api;
  const boss=kind==='boss',guard=boss||kind==='sentinel',hero=kind==='hero';
  const teal=guard?amber:quartz;
  const base=guard?0x302538:0x223d55;
  if(guard){
    for(let k=0;k<(boss?5:2);k++){
      const l=.081*k;
      panel(arm,k%2?iron:brass,gilt,[
        [s*.051,-.061,.131],[s*(.21+.64*l),.023,.097-l*.52],
        [s*(.274+.557*l),.108+l,.04-l*.58],[s*.015,.032,-.061]],.068,gold,.008);
    }
    if(s===1){
      const r=boss?.388:.294;
      const pts=[];
      for(let k=0;k<12;k++){
        const a=k*TAU/12;
        pts.push([s*.144,cos(a)*r,sin(a)*r*.91]);
      }
      panel(fore,iron,plate,pts,[.069,0,0],gold,.012);
      for(let k=0;k<6;k++) {
        const a=k*TAU/6;
        curve(fore,brass,gilt,[[.21,0,0,.028],[.194,.17*cos(a),.17*sin(a),.017],[.154,r*cos(a),r*.91*sin(a),.009]]);
      }
      oval(fore,teal,opal,.207,0,0,.03,.059,.059,8);
    }
  }
  if(far)return;
  // Nested scales with raised borders along the moving outer shoulder.
  const width=hero?1.2:1;
  for(let k=0;k<3;k++){
    const x=width*s*(.108-.009*k),y=-.032-.041*k;
    const edge=[[x*.48,y+.051,.091],[x,y+.073,0],[x*.48,y+.058,-.104],
      [x*.74,y-.021,-.096],[x*1.04,y-.064,.001],[x*.74,y-.024,.089]];
    panel(arm,k%2===1?steel:base,plate,edge,[.025*s,0,0],k%2===1?brass:gold,.004);
  }
  for(const sign of [-1,1]){
    panel(arm,base,plate,[[0,.076,.066*sign],[s*.081,.041,.084*sign],[s*.104,-.044,.086*sign],[s*.052,-.075,.111*sign],[s*-.061,-.047,.099*sign]],[0,0,sign*.028],gold,.003);
    for(let i=0;i<3;i++){
      const x=.016+i*.016;
      curve(arm,gold,gilt,[[s*x,.022,sign*.112,.003],[s*(x+.019),-.006,sign*.131,.006],[s*(x-.018),-.041,sign*.125,.001]],5);
    }
  }
  oval(arm,gold,gilt,s*.115*width,-.017,0,.022,.035,.035,12);
  oval(arm,teal,stone,s*.133*width,-.017,0,.014,.023,.023,8);
  for(let i=0;i<4;i++){
    const y=-.086-i*.04;
    panel(fore,i%2===0?iron:base,plate,[[s*.031,y+.04,.056],[s*.067,y+.065,.009],[s*.054,y+.013,-.037],[s*.052,y-.045,-.029],[s*.06,y-.063,.014],[s*.029,y-.039,.056]],[s*.024,0,0],i%3?steel:gold,.002);
  }
  for(let i=0;i<3;i++){
    const p=(x,y,z)=>[x*s,.041+y-i*.063,z];
    panel(thigh,i===0?steel:base,plate,[p(.012,.003,.119),p(.092,.004,.104),p(.125,-.029,.031),p(.144,-.091,.023),p(.074,-.111,.108),p(.013,-.087,.123)],.011,gold,.003);
  }
  for(let k=0;k<3;k++) {
    const y=-.052-.061*k;
    panel(calf,k%2===0?base:iron,plate,[[-.056,y,.069],[0,y+.03,.103],[.056,y,.069],[.048,y-.056,.079],[0,y-.101,.096],[-.048,y-.056,.079]],.013,brass,.0025);
    flow(calf,shine,plate,[[0,y+.031,.11],[0,y-.081,.103]],.0025);
  }
}



function cloak(api,chest,color,hero) {
  const {joint,vertex,surface,far}=api;
  // A tapered, pleated cloak falls from the collar over the back. All the
  // embroidered details use the exact skin weights of the underlying cloth.
  const bones=[joint('fold0',chest,0,.425,-.119)];
  const len=hero?1.246:1.09;
  for(let i=1;i<=4;i++) bones.push(joint('fold'+i,bones[i-1],0,-len/4,0));
  function stitch(x,y,c,off=0) {
    const w=.176+.199*y+.043*sin(y*Math.PI), hem=max(0,(y-.76)/.24);
    const amp=.012+.038*y, fold=.79*sin(16*x+1.6*y)+.21*sin(27*x-2.72*y);
    const h=-len*y+(.188*x*x+.087*(.5+.5*cos(3*Math.PI*x))+.067*(.5+.5*cos(5*Math.PI*x)))*hem*hem;
    const z=-.102*sin(min(1,y*3)*1.57)-y*.079+amp*fold+.037*x*x*(1-y*.57)-off;
    const i=min(3,Math.floor(y*4));
    const pt=vec(x*w,h+len*i/4,z);
    return vertex(bones[i],pt,c,wool,(.81+.22*cos(16*x+1.6*y))*(1.38-.68*y),bones[i+1],y*4-i);
  }
  function panel(x1,x2,y1,y2,c,d=0) {
    const a=[],ny=max(1,Math.ceil((y2-y1)*(far?6:42))),nx=max(1,Math.ceil((x2-x1)*(far?4:27)));
    for(let i=0;i<=ny;i++){
      const r=[];
      for(let k=0;k<=nx;k++) r.push(stitch(x1+(x2-x1)*k/nx,y1+(y2-y1)*i/ny,c,d));
      a.push(r);
    }
    surface(a,false);
  }
  panel(-1,1,0,1,color);
  if(far) return;
  for(const a of [-1,1]) {
    panel(.93*a,.977*a,0,.994,gold,.004);
    panel(.889*a,.9*a,.012,.966,brass,.004);
  }
  panel(-1,1,.948,.982,brass,.005);
  panel(-1,1,.945,.954,bright,.007);
  panel(-1,1,.927,.935,gold,.006);
  // Heraldry. The split star is worked into the cape rather than a texture.
  function seam(x0,y0,x1,y1,w0,w1,c=gold) {
    const rows=[], n=max(4,Math.ceil(abs(x0-x1)*22+abs(y0-y1)*25));
    for(let k=0;k<=n;k++){
      const t=k/n,w=(w0+(w1-w0)*t),x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;
      rows.push([stitch(x-w,y,c,.008),stitch(x+w,y,c,.008)]);
    }
    surface(rows,false);
  }
  const enamel=hero?0xffedbd:0xe8cca4;
  for(const s of [-1,1]){
    seam(s*.016,.115,s*.19,.242,.01,.029,enamel);
    seam(s*.19,.242,s*.013,.345,.029,.008,enamel);
    seam(s*.13,.262,s*.68,.153,.082,.001);
    seam(s*.15,.287,s*.55,.221,.063,.001,enamel);
    seam(s*.11,.318,s*.41,.28,.052,.001);
    seam(s*.22,.372,s*.61,.306,.02,.001);
    seam(s*.023,.513,s*.75,.368,.012,.002);
  }
  seam(0,.167,0,.232,.001,.081,enamel);
  seam(0,.232,0,.289,.081,.001,enamel);
  seam(0,.303,0,.495,.031,.001,enamel);
  seam(0,.521,0,.556,.042,.001);
  if(hero) {
    // The hem echoes the mountain skyline. Anchoring each end on the same
    // lattice as the cloth keeps fine thread aligned while the cloak billows.
    for(let i=-4;i<=4;i++){
      const x=i*.185, y=.884-.064*(1-abs(i)*.25);
      seam(x-.092,.924,x,y,.009,.004,brass);
      seam(x+.092,.924,x,y,.009,.004,brass);
      seam(x,y-.03,x,y-.014,.001,.018,enamel);
      seam(x,y-.014,x,y-.001,.018,.001,enamel);
    }
    for(const s of [-1,1]){
      seam(s*.142,.542,s*.146,.655,.018,.001,brass);
      seam(s*.001,.695,s*.122,.61,.001,.009,brass);
    }
  }
}

function human(api) {
  const {joint,form,band,oval,curve,rng,far,kind,seed}=api;
  const hero=kind==='hero', civ=kind==='citizen',guard=kind==='boss'||kind==='sentinel';
  const lady=!hero&&!guard&&seed%2===1;
  const hues=[0x205577,0x853941,0x356558,0x965827,0x5c4173,0x647a82,0x476284,0x734036,0x91834a,0x3e666c];
  const skin=guard?black:hero?0xe1a47e:[0xd69b78,0xf3bc97,0xb57a5a,0xe2ae85,0x9f6549][(seed*3+1)%5];
  const hair=hero?0x35221d:[0x42261e,0x934726,0x503629,0xb38548,0x251b1c,0x563120][(seed*5)%6];
  const cloth=hero?0x183548:hues[seed%hues.length];
  const cape=guard?0x792035:hero?0x164d63:hues[(seed+3)%hues.length];
  const neck=guard?0x532333:hero?0x942e28:(civ?0xe0c9a4:cape);
  const shirt=civ?0xe6d1aa:black;
  const hips=joint('hips',null,0,.941), chest=joint('chest',hips,0,.127), head=joint('head',chest,0,.484);
  const w=guard?.217:lady?.153:.176;
  form(hips,civ?cloth:black,wool,[[-.125,.173,.126],[.052,.19,.121],[.145,.144,.103]]);
  form(chest,cloth,wool,[[-.05,w-.01,.122],[.101,w-.032,.103],[.247,w+.008,.139],[.344,w+.036,.129],[.39,w+.023,.108],[.435,.079,.082]],18);
  if(!civ){
    form(chest,iron,plate,[[.13,w-.019,.129],[.215,w+.009,.149],[.31,w+.027,.155],[.363,w+.025,.134],[.39,w-.015,.127]],16);
    if(!far){
      for(let k=0;k<3;k++) {
        const y=.05+.049*k;
        form(chest,k===2?steel:iron,plate,[[y,w+.006*k,.137+k*.006],[y+.055,w-.015+.008*k,.13+.006*k]],16);
        band(chest,k===2?gold:steel,plate,y+.005,w+.004+.006*k,.14+k*.006,.009);
      }
      for(const a of [-1,1]){
        curve(chest,gold,plate,[[a*.173,.338,.11,.009],[a*.104,.28,.144,.007],[0,.222,.154,.004]]);
        curve(chest,steel,plate,[[a*.14,.244,.122,.006],[a*.072,.216,.145,.005],[0,.173,.145,.002]]);
      }
      oval(chest,gold,plate,0,.282,.159,.037,.047,.013,8);
      oval(chest,sea,stone,0,.284,.169,.019,.027,.01,6);
    }
    cloak(api,chest,cape,hero);
    aegis(api,hips,chest,head);
  } else {
    wardrobe(api,hips,chest,head,cloth,lady);
  }
  band(hips,umber,leather,.095,.191,.139,.094);
  if(!far) {
    band(hips,saddle,leather,.138,.194,.142,.012);
    band(hips,saddle,leather,.053,.194,.142,.009);
    oval(hips,gold,plate,0,.093,.138,.051,.04,.016,8);
    oval(hips,umber,leather,0,.093,.151,.034,.022,.008,8);
    oval(hips,saddle,leather,.166,.047,.082,.063,.074,.046,10);
    band(hips,umber,leather,.081,.061,.046,.03,.166,.082);
    oval(hips,brass,plate,.167,.061,.127,.013,.013,.01,6);
    if(!civ){
      for(const a of [-1,1]) {
        form(hips,cloth,wool,[[-.283,.08,.11,a*.164,-.035],[.04,.072,.119,a*.144,-.011]],9);
        curve(hips,gold,plate,[[a*.198,.036,.091,.006],[a*.211,-.264,.058,.005],[a*.13,-.282,.072,.003]]);
      }
    }
  }
  // A collar and layered scarf overlap the neck to hide the turning joint.
  band(chest,skin,wool,.464,.069,.073,.126);
  form(chest,neck,wool,[[.358,.131,.163],[.419,.177,.148],[.479,.135,.124],[.496,.104,.105]],16);
  if(!far){
    for(let k=0;k<3;k++){
      const y=.392+k*.031;
      curve(chest,neck,wool,[[-.143,y+.016,.023,.024],[-.074,y-.006,.12,.026],[.011,y-.012,.14,.028],[.117,y+.017,.08,.024]]);
    }
    if(!civ){
      curve(chest,neck,wool,[[-.153,.417,-.063,.029],[-.119,.411,-.123,.053],[.006,.407,-.153,.052],[.15,.415,-.093,.044]]);
      curve(chest,neck,wool,[[-.153,.434,-.043,.031],[-.106,.448,-.104,.044],[.038,.44,-.147,.038],[.137,.44,-.097,.034]]);
      for(const a of [-1,1]) {
        oval(chest,gold,plate,.166*a,.4,-.117,.033,.033,.024,10);
        oval(chest,steel,plate,.166*a,.4,-.135,.025,.025,.014,9);
        oval(chest,sea,stone,.166*a,.4,-.148,.013,.013,.007,6);
        curve(chest,gold,plate,[[a*.16,.385,-.146,.006],[a*.119,.366,-.178,.005],[a*.051,.349,-.19,.004],[0,.344,-.198,.004]],6);
      }
      oval(chest,gold,plate,0,.346,-.198,.017,.024,.007,8);
      oval(chest,sea,stone,0,.346,-.205,.008,.015,.005,6);
    }
  }

  if(!guard){visage(api,head,skin,hair,lady,cloth);splitLocks(api,head,hair);}
  for(const s of [-1,1]) {
    const thigh=joint('thigh'+s,hips,s*.106,-.018), calf=joint('calf'+s,thigh,0,-.422), foot=joint('foot'+s,calf,0,-.408);
    const arm=joint('arm'+s,chest,s*(w+.025),.344);
    const fore=joint('fore'+s,arm,0,-.298);
    const hand=joint('hand'+s,fore,0,-.295);
    if(!(lady&&civ))form(thigh,black,wool,[[-.446,.066,.073],[-.351,.079,.092],[-.186,.09,.102],[-.061,.096,.116],[.023,.071,.082]]);
    form(calf,umber,leather,[[-.413,.056,.058],[-.311,.059,.071],[-.155,.08,.089,0,-.012],[-.03,.066,.073],[.021,.063,.067]]);
    form(foot,umber,leather,[[-.08,.076,.149,0,.068],[-.035,.073,.152,0,.071],[.021,.066,.108,0,.025],[.066,.062,.063]],12);
    if(!far) {
      band(foot,black,leather,-.076,.077,.154,.023,0,.069);
      for(const y of [-.319,-.279,-.093])band(calf,saddle,leather,y,y<-.1?.066:.081,y<-.1?.08:.092,.026,0,-.008);
      if(!civ){
        oval(calf,iron,plate,0,-.177,.046,.062,.162,.049);
        oval(calf,steel,plate,0,-.014,.064,.074,.091,.046);
        oval(calf,iron,plate,0,-.005,.084,.059,.078,.036);
        curve(calf,brass,plate,[[0,-.306,.077,.002],[0,-.15,.098,.008],[0,-.088,.092,.009]]);
        band(thigh,umber,leather,-.223,.098,.109,.053);
        band(thigh,brass,plate,-.202,.099,.11,.009);
        oval(foot,iron,plate,0,-.035,.145,.074,.047,.081);
        band(calf,iron,plate,-.307,.071,.076,.037,0,-.007);
        band(calf,brass,plate,-.293,.072,.082,.012,0,-.007);
        oval(calf,brass,plate,0,-.005,.113,.032,.044,.007,6);
        oval(calf,steel,plate,0,-.005,.119,.021,.033,.006,6);
        for(const z of [-1,1]) {
          curve(calf,steel,plate,[[.051*z,-.13,.048,.008],[.049*z,-.183,.052,.009],[.036*z,-.259,.069,.005]],6);
          curve(calf,brass,plate,[[.051*z,-.13,-.066,.006],[.029*z,-.186,-.091,.009],[.001*z,-.259,-.08,.003]],6);
        }
        band(arm,iron,plate,-.217,.081,.086,.052);
        band(arm,brass,plate,-.207,.082,.087,.011);
        oval(fore,iron,plate,0,-.025,-.031,.071,.069,.055);
      }
    }
    form(arm,shirt,wool,[[-.325,.054,.058],[-.25,.068,.071],[-.12,.078,.083],[-.02,.085,.086],[.052,.064,.058]]);
    form(fore,civ?shirt:umber,wool,[[-.303,.044,.046],[-.213,.049,.054],[-.091,.067,.066],[.016,.056,.057]]);
    if(!civ) {
      form(arm,iron,plate,[[-.094,.099,.118,s*.016],[-.012,.105,.115,s*.012],[.052,.084,.095],[.089,.034,.057]]);
      form(fore,iron,plate,[[-.245,.053,.062],[-.126,.066,.069],[-.064,.071,.073]]);
      if(!far) {
        form(arm,steel,plate,[[-.162,.085,.092,s*.006],[-.125,.096,.106,s*.012],[-.06,.086,.109,s*.014]]);
        band(arm,gold,plate,-.083,.102,.121,.016,s*.019);
        band(arm,brass,plate,-.157,.087,.096,.011,s*.007);
        oval(arm,steel,plate,s*.016,.041,0,.086,.052,.098);
        oval(arm,gold,plate,s*.113,-.025,0,.012,.029,.029);
        
        for(const y of [-.24,-.211,-.082]) {
          const r=y<-.2?.056:.072;
          band(fore,y===-.211?saddle:gold,plate,y,r,r+.007,.013);
        }
        curve(fore,steel,plate,[[s*.052,-.233,.023,.008],[s*.061,-.14,.031,.016],[s*.067,-.023,.008,.001]]);
      }
    } else if(!far) {
      band(arm,cloth,wool,-.245,.072,.076,.041);
      band(fore,cloth,wool,-.264,.053,.056,.042);
    }
    oval(hand,civ?skin:umber,leather,0,-.012,0,.053,.063,.064,10);
    if(!far){
      oval(hand,civ?skin:saddle,leather,s*-.039,-.009,.035,.023,.033,.028,8);
      if(!civ){
        oval(hand,steel,plate,s*.04,-.006,0,.021,.05,.039);
        for(let k=0;k<4;k++){
          oval(hand,umber,leather,-.012,-.048,.044-k*.029,.037,.031,.018,7);
          oval(hand,iron,plate,s*.02,-.045,.044-k*.029,.024,.027,.014,7);
        }
      }
    }
    if(!civ)platework(api,s,arm,fore,hand,thigh,calf);
    if(!civ&&s===-1) {
      joint('tip',hand,0,0,1.204);
      curve(hand,umber,leather,[[0,0,-.226,.023],[0,0,.149,.023]]);
      oval(hand,gold,plate,0,0,-.219,.037,.037,.052,8);
      curve(hand,gold,plate,[[-.191,0,.191,.004],[-.103,0,.138,.018],[0,0,.133,.035],[.103,0,.138,.018],[.191,0,.191,.004]]);
      form(hand,shine,plate,[[.143,.042,.017],[.204,.066,.019],[.264,.055,.019],[1.034,.035,.014],[1.224,.001,.001]],4,true);
      if(!far) {
        for(const z of [-.172,-.136,-.099,.096])curve(hand,gold,plate,[[0,0,z,.025],[0,0,z+.009,.025]]);
        form(hand,iron,plate,[[.192,.031,.023],[.264,.032,.021],[.962,.014,.018],[1.135,.001,.01]],4,true);
        form(hand,sea,stone,[[.198,.004,.025],[.309,.006,.025],[1.091,.002,.015]],4,true);
        oval(hand,gold,plate,0,0,.147,.058,.033,.091,8);
        for(const s of [-1,1]) {
          oval(hand,sea,stone,0,.034*s,.151,.024,.012,.035,6);
          curve(hand,brass,plate,[[s*.105,0,.145,.009],[s*.069,0,.187,.012],[s*.048,0,.289,.001]]);
        }
      }
    }
  }
}


function creature(api) {
  const {joint,form,oval,curve,band,rng,far,kind,seed}=api;
  const wolf=kind==='wolf';
  const hide=wolf?0x546476:0x734b39;
  const dark=wolf?0x263348:0x41211e;
  const mane=wolf?0x99a9b7:0x976649;
  const fur=wolf?0xd1cabc:0xb78764;
  const fire=0xffab36;
  const hips=joint('hips',null,0,.846);
  const head=joint('head',hips,0,wolf?.24:.106,.621);
  const jaw=joint('jaw',head,0,-.164,.225);
  const tail=joint('tail',hips,0,.127,-.773);
  const b=wolf?.79:1;
  form(hips,hide,wool,[[-.899,.108,.171,0,.007],[-.71,.324*b,.371*b],[-.41,.369*b,.402*b],[-.156,.348*b,.392*b],[.16,.401*b,.459*b],[.423,.458*b,.508*b,0,.057],[.689,.363*b,.432*b,0,.107],[.819,.222*b,.315*b,0,.147]],16,true);
  form(head,hide,wool,[[-.146,.168*b,.217*b],[.055,.358*b,.372*b],[.214,.317*b,.3*b,0,-.055],[.349,.201*b,.231*b,0,-.103],[.535,.159*b,.145*b,0,-.139],[.714,.131*b,.11*b,0,-.142]],16,true);
  oval(head,dark,leather,0,-.143,.7,.151*b,.115*b,.075);
  form(jaw,fur,wool,[[0,.18*b,.1*b,0,-.126],[.201,.147*b,.083*b,0,-.126],[.422,.108*b,.041*b,0,-.121]],10,true);
  if(wolf) {
    api.plume(tail,hide,wool,[[0,0,0,.076],[0,-.093,-.313,.124],[0,-.323,-.576,.129],[0,-.362,-.81,.077],[0,-.34,-.949,.002]]);
    if(!far)api.plume(tail,fur,wool,[[0,-.334,-.61,.13],[0,-.367,-.821,.077],[0,-.34,-.95,.004]]);
  } else {
    curve(tail,dark,wool,[[0,0,0,.044],[0,-.127,-.19,.036],[0,-.334,-.22,.024],[0,-.505,-.238,.014]]);
    oval(tail,hide,wool,0,-.506,-.238,.058,.084,.049,8);
  }
  for(const s of [-1,1]) {
    curve(head,hide,wool,[[s*.166,.14,.047,.096,.11],[s*.213,.266,.047,.085,.1],[s*(wolf?.244:.38),wolf?.52:.366,.041,.003]]);
    oval(head,dark,wool,s*.182*b,.013,.341,.08,.05,.036);
    oval(head,fire,stone,s*.183*b,.006,.369,.041,.024,.021,9);
    curve(head,dark,wool,[[s*.066,.022,.402,.019],[s*.181,.09,.329,.05],[s*.259,.116,.115,.06],[s*.306,.106,-.038,.003]]);
    if(!wolf) {
      api.plume(jaw,bright,leather,[[s*.103,-.121,.294,.068],[s*.222,-.091,.354,.067],[s*.336,-.014,.406,.047],[s*.382,.127,.456,.029],[s*.352,.212,.476,.002]],11);
    }
    if(!far) {
      oval(head,black,wool,s*.05,-.138,.765,.025,.035,.011,8);
      oval(head,dark,wool,s*.184*b,.004,.39,.009,.017,.006,8);
      for(const z of [.342,.24,.14]){
        curve(jaw,bright,wool,[[s*.115,-.129,z,.021],[s*.117,-.032,z+.022,.001]],6);
      }
      curve(head,bright,wool,[[s*.097,-.222,.59,.025],[s*.102,-.334,.56,.001]],7);
    }
    for(const front of [0,1]) {
      const key=s+'_'+front;
      const leg=joint('leg'+key,hips,s*(front?.271:.231)*b,-.063,front?.479:-.543);
      const knee=joint('knee'+key,leg,0,-.347,front?-.089:.138);
      const paw=joint('paw'+key,knee,0,-.337,front?.031:-.19);
      const d=front?-.089:.138;
      form(leg,hide,wool,[[-.412,.082*b,.102,0,d],[-.337,.121*b,.127,0,d],[-.117,.165*b,.216],[.11,.176*b,.209],[.245,.083*b,.104]]);
      form(knee,dark,wool,[[-.377,.071*b,.061,0,front?.031:-.19],[-.182,.092*b,.098,0,front?.01:-.119],[.01,.113*b,.114],[.077,.068,.063]]);
      oval(paw,dark,leather,0,-.03,.034,.115*b,.067,.142,10);
      if(!far)for(const a of [-1,0,1]) {
        oval(paw,hide,wool,.062*a*b,-.053,.114,.041*b,.045,.067);
        curve(paw,wolf?bright:dark,leather,[[.062*a*b,-.051,.153,.023],[.062*a*b,-.08,.214,.002]],6);
      }
    }
  }
  pelt(api,hips,head,wolf,hide,mane,dark);
}
const clamp=x=>max(0,min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
function poseHuman(b,kind,t,a,m,r,atk,dodge,hit,dead,guard,combo,speed) {
  const fighter=kind!=='citizen', c=sin(a), q=cos(a), inhale=sin(2.57*t), roll=sin(dodge*Math.PI);
  const prep=smooth(atk/.249), strike=smooth((atk-.21)/.37), recovery=1-smooth((atk-.58)/.42);
  const swing=prep*recovery, cut=(2*strike-1), strength=max(guard,swing);
  const mirrored=combo===1?-1:1, heavy=combo===2?1:0;
  const brace=strength*.13+roll*.24;
  const bob=(.5-c*c)*m*(.052-.158*r)+.005*inhale;
  b.hips.position.y=.93+bob-(.028+.025*r)*m-.34*brace-.235*roll-.728*dead;
  b.hips.position.z=.049*strike*swing;
  b.hips.rotation.set((dodge*TAU)+m*(.041+.061*r)-dead*1.41,.108*c*m+strength*.088,.038*m*c+.47*dead);
  b.chest.rotation.set(.012*inhale+.058*m+.139*m*r+.38*roll-.27*hit+(.15+.22*cut)*swing+.09*guard,
    -.189*c*m+(-.123*guard+(.19+.59*mirrored*cut)*(1-heavy*.73)*swing),-.04*m*q+.09*cut*swing);
  b.head.rotation.set(-.047-.11*m*r-.036*inhale+.61*roll+.22*dead,-.57*b.chest.rotation.y+.19*cos(.907*t)*(1-m)*(1-strength),.035*sin(1.03*t));
  for(const s of [-1,1]){
    // Place each ankle at ground level for the stance phase. Two-link IK
    // handles the changing distance between the pelvis and the planted foot.
    const stance=.568-.224*r, phase=(a/TAU+(s===1?.5:0)+stance/2)%1;
    const span=min(.89,speed*TAU*stance/(5.75+1.42*speed));
    const air=clamp((phase-stance)/(1-stance));
    const reach=(phase<stance?.5-phase/stance:smooth(air)-.5)*span;
    const lift=(.094+.227*r)*sin(Math.PI*air)*m;
    const height=b.hips.position.y-.102-lift;
    const knee=Math.acos(clamp((reach*reach+height*height-.422*.422-.408*.408)/(.844*.408)))+.54*roll+1.06*brace;
    const step=s*c*m*(.48+.31*r);
    const l=b['thigh'+s], k=b['calf'+s], f=b['foot'+s];
    l.rotation.set(-Math.atan2(reach,max(.14,height))-.49*knee-(.041+.061*r)*m-.37*roll-.26*s*strength-.4*dead,0,s*(.077+brace-.026*m+.186*dead));
    k.rotation.x=knee+.436*dead;
    f.rotation.set(-.51*knee+Math.atan2(reach,max(.14,height))+lift*(1-air)*2.72+.434*roll,s*.116,0);
    const arm=b['arm'+s], fore=b['fore'+s], hand=b['hand'+s];
    const elbow=.134+.054*(1-m)*sin(t*1.741+.312*s)+(.16+.623*r+.20*s*q)*m;
    let ax=step+.078+.17*r*m+.038*cos(2.01*t), ay=0, az=.116*s;
    let ex=-elbow, wx=.04, wy=0, wz=0;
    if (fighter && s===-1) {
      ax=.067+.246*step+.42*r*m;
      ay=-.4;
      az=-.186-.13*r*m;
      ex=-.391-.27*r*m;
      wx=-.42-.36*r*m; wy=-2.39-.06*m;
      if (guard>.001) {
        ax+=(-.666-ax)*guard; ay+=(.44-ay)*guard; ex+=(-1.05-ex)*guard; wx+=(.865-wx)*guard; wy+=(.73-wy)*guard; az+=(-.113-az)*guard; wz=.61*guard;
      }
      if(swing>0) {
        const yaw=mirrored*(-1.362+2.69*strike)*(1-heavy*.82);
        ax+=(-2.046+.931*strike-.477*heavy*(1-strike)-ax)*swing;
        ay+=(yaw-ay)*swing;
        az+=(-.34-.126*cut-az)*swing;
        ex+=(-.413+.32*strike-ex)*swing;
        wx+=(1.553+(.242-.129*heavy)*cut-wx)*swing;
        wy+=(-.21*mirrored*(1-strike)-wy)*swing;
        wz=.864*mirrored*swing;
      }
    } else if(fighter) {
      ax-=.47*guard;
      ex-=.76*guard;
      ax+=swing*(.4+.72*cut);
      az+=.51*swing;
      ex-=swing*(.64-.34*cut);
    }
    arm.rotation.set(ax-.796*roll,ay,az+s*(.24*roll+.82*dead),'YXZ');
    fore.rotation.x=ex-1.094*roll-.21*dead;
    hand.rotation.set(wx,wy,wz,'XYZ');
  }
  if (fighter) {
    for(let k=0;k<5;k++) {
      const breeze=sin(t*(2.48+m*2)-k*.95), pulse=sin(2*a-k*.5);
      b['fold'+k].rotation.set((k===0?.038+.25*m+.253*r*m+.32*roll:.014+.042*m)+(.024+.068*m)*breeze+.037*pulse*m+(.12-.034*k)*swing,
        .046*sin(t*2.8-k*.73)+.041*m*cut*swing,
        .052*sin(t*1.921-.523*k)+.041*m*c-.047*swing*mirrored);
    }
  }
}
function poseBeast(b,kind,t,a,m,r,atk,hit,dead) {
  const wolf=kind==='wolf', hop=.056*m*sin(2*a), bite=sin(Math.PI*atk), rush=smooth(atk*2.3)*(1-smooth((atk-.52)/.48));
  b.hips.position.set(0,.846+hop+.016*sin(3.06*t)-dead*.478+(.12*rush-.096*bite),.314*rush-.192*bite);
  b.hips.rotation.set(.052*m*cos(a)+.31*rush-.203*bite-.186*hit,0,.045*m*sin(a)+dead*1.49);
  b.head.rotation.set(.063*sin(2.16*t)+.05*cos(a)*m+.33*bite-.51*rush,.19*cos(1.32*t)*(1-m)+.081*m*sin(a),.068*sin(1.84*t)+.32*hit);
  b.jaw.rotation.x=.039+.086*abs(sin(3.73*t))+.568*bite;
  b.tail.rotation.set(.14*cos(6.3*t)-m*.24,(wolf?.52:.29)*sin(4.19*t+sin(a)*m),0);
  for(const s of [-1,1])for(const front of [0,1]){
    const key=s+'_'+front, p=a+(front?Math.PI:0)+(s===1?Math.PI*(1-.8*r):0);
    const up=max(0,-cos(p))*m;
    b['leg'+key].rotation.x=(-sin(p)*(.548+.23*r)-.25*up)*m-(front?.592:-.1)*bite;
    b['leg'+key].rotation.z=s*(.038+.28*dead);
    b['knee'+key].rotation.x=.72*up+.48*bite*front;
    b['paw'+key].rotation.x=-.336*up+.224*sin(p)*m;
  }
}

export function makeActor(kind,seed=0) {
  const human=humanoid(kind);
  const boss=kind==='boss';
  const {nodes,geo,low}=costume(kind,kind==='citizen'||kind==='adventurer'?(seed>>>0)%10:0);
  const root=new THREE.Group(), body=new THREE.LOD(), mat=fabric(), b={}, bones=[];
  root.name=kind; root.add(body);
  for(const n of nodes){
    const bone=new THREE.Bone();
    bone.name=n.name;
    bone.position.copy(n.p);
    bones.push(bone);
    b[n.name]=bone;
    (bones[n.parent]||root).add(bone);
  }
  root.updateMatrixWorld(true);
  const skeleton=new THREE.Skeleton(bones);
  function level(geometry,distance){
    const mesh=new THREE.SkinnedMesh(geometry,mat);
    mesh.castShadow=distance===0;
    mesh.receiveShadow=true;
    mesh.bind(skeleton,new THREE.Matrix4());
    mesh.boundingSphere=new THREE.Sphere(vec(0,1.1),kind==='stag'?4.25:3.11);
    body.addLevel(mesh,distance,.085);
  }
  level(geo,0); if (low) level(low,boss?64:human?18:24);
  if(boss)root.scale.setScalar(2.26);
  if(kind==='sentinel')root.scale.setScalar(1.258);
  if(kind==='citizen')root.scale.setScalar(.925+((seed>>>0)%7)*.019);
  
  // The animation state is per instance, independent from the shared costume.
  let phase=(seed%37)*1.317,glide=0,pace=0,guard=0,turn=0,air=0;
  let yaw=root.rotation.y;

  function animate(t,dt,state={}) {
    
    const inputSpeed=min(10,abs(state.speed||0)), tStep=min(max(dt||0,.00001),.087);
    const damping=1-Math.exp(-tStep*19);
    pace+=(inputSpeed-pace)*damping;
    const speed=pace<.015?0:pace;
    const release=state.dodge||state.dead||state.attack||state.dash;
    guard+=((state.block&&!release?1:0)-guard)*damping;
    const da=root.rotation.y-yaw;
    const spin=Math.atan2(sin(da),cos(da));
    turn+=(min(1,max(-1,spin/tStep*.135))-turn)*(1-Math.exp(-tStep*8.3));
    yaw=root.rotation.y;
    air+=((state.air&&!state.dodge?1:0)-air)*(1-Math.exp(-tStep*15));

    glide+=((state.dash&&!state.attack&&!state.dodge?1:0)-glide)*(1-Math.exp(-min(.08,dt)*15));
    const r=clamp((speed-2.3)/3.65), m=clamp(speed/1.36);
    const dead=clamp(state.dead||0), hit=clamp(state.hit||0), atk=clamp(state.attack||0);
    phase+=min(dt,.1)*m*(human?(5.75+speed*1.42):(4.61+speed*1.51));
    mat.emissive.setRGB(hit*.92,hit*.229,hit*.102);
    if(human){
      poseHuman(b,kind,t+seed*.613,phase,m,r,atk,clamp(state.dodge||0),hit,dead,guard,(state.combo||0)%3,speed);
      motion(b,kind,t+seed*.61,phase,m,r,atk,hit,dead,state,glide);
      const lean=turn*(1-dead)*m;
      b.chest.rotation.z-=.162*lean;
      b.head.rotation.y+=.296*lean;
      if(b.fold0) {
        b.fold0.rotation.z+=.278*lean;
        b.fold1.rotation.z+=.129*lean;
        b.fold2.rotation.y-=.19*lean;
        b.fold0.rotation.x+=.14*air;
      }
      if(air>.005) {
        b['thigh1'].rotation.x+=(-.92-b['thigh1'].rotation.x)*air;
        b['calf1'].rotation.x+=(1.01-b['calf1'].rotation.x)*air;
        b['thigh-1'].rotation.x+=(.062-b['thigh-1'].rotation.x)*air;
        b['calf-1'].rotation.x+=(1.18-b['calf-1'].rotation.x)*air;
        b['arm1'].rotation.z+=.58*air;
        b['arm-1'].rotation.z-=.42*air;
      }

    }else if(kind==='wasp'||kind==='plant'||kind==='stag') poseWild(b,kind,t+seed*.613,phase,m,r,atk,hit,dead);
    else poseBeast(b,kind,t+seed*.29,phase,m,r,atk,hit,dead);
  }
  animate(0,0);
  return {root,animate,tip:b.tip,dispose(){skeleton.dispose();mat.dispose()}};
}



function motion(b,kind,t,phase,m,r,atk,hit,dead,state,glide){
  const hero=kind==='hero',boss=kind==='boss',guard=boss||kind==='sentinel';
  const wind=sin(1.83*t),cycle=sin(phase),idle=1-m;
  const front=smooth(atk/.23)-smooth((atk-.47)/.48),follow=sin(Math.PI*atk);
  const weight=.024*idle*sin(t*1.32)+.025*cycle*m;
  b.hips.position.x=weight;
  b.chest.rotation.z-=.49*weight;
  b.head.rotation.z-=.4*weight;
  b.head.rotation.y+=idle*.069*sin(1.13*t)*sin(t*1.51);
  if(b.eyes) {
    const f=(t+.22*sin(t*.89))%3.623;
    b.eyes.scale.y=1-.94*Math.exp(-((f-.87)**2/.0021));
    b.braid.rotation.set(.08+.19*m+.073*sin(5*t)+.1*r*cycle,.13*wind+.164*m*cos(phase),.052*sin(5*t));
  }
  if(b.sash) {
    b.sash.rotation.set(-.22-.095*wind-.27*m-.25*abs(cycle)*m-.13*front,-.077*cycle,.097*wind+.06*m*cycle);
    for(let i=1;i<5;i++)b['fold'+i].rotation.y+=.047*sin(t*3.73-i*.97)+.091*m*sin(phase*2-i*.86);
  }
  if(hero) {
    for(const s of [-1,1]) {
      const wing=b['pinion'+s],outer=b['flight'+s];
      wing.scale.setScalar(.0001+glide*.91);
      wing.rotation.set(1.04+.074*wind,s*(.38+.23*wind),.083*s*sin(2.2*t));
      outer.rotation.set(.075+.124*sin(t*2),s*.34,.081*s*cos(t*2.2));
      if(glide>.01) {
        const blend=(x,y)=>x+(y-x)*glide;
        const arm=b['arm'+s],fore=b['fore'+s],hand=b['hand'+s];
        arm.rotation.x=blend(arm.rotation.x,.68+.078*wind);
        arm.rotation.z=blend(arm.rotation.z,.81*s);
        fore.rotation.x=blend(fore.rotation.x,-.25);
        hand.rotation.y=blend(hand.rotation.y,-2.96);
        hand.rotation.x=blend(hand.rotation.x,-.82);
        const thigh=b['thigh'+s],calf=b['calf'+s];
        thigh.rotation.x=blend(thigh.rotation.x,s<0?.13:-.53);
        calf.rotation.x=blend(calf.rotation.x,s<0?.57:1.21);
        b['foot'+s].rotation.x=blend(b['foot'+s].rotation.x,.18);
      }
    }
    b.hips.position.y+=glide*(.265+.048*sin(4.2*t));
    b.chest.rotation.x+=glide*.26;
    b.head.rotation.x-=glide*.21;
    b.fold0.rotation.x+=glide*.021;
  }
  if(guard) {
    const rise=smooth(atk/.51)-smooth((atk-.61)/.23),slam=smooth((atk-.56)/.24)*(1-smooth((atk-.87)/.13));
    b.hips.position.y+=boss?(.055+.026*wind+.12*rise-.13*slam):.012*wind;
    b.chest.rotation.x+=-.29*rise+.31*slam;
    b.chest.rotation.y-=.45*rise;
    b.head.rotation.x+=.081+.13*rise;
    for(const s of [-1,1]){
      const arm=b['arm'+s],fore=b['fore'+s],hand=b['hand'+s];
      const wave=sin(t*1.79+s);
      if(s===-1) {
        arm.rotation.set(.112-2.68*rise-.96*slam+.23*cycle*m,-.266*rise+.23*slam,-.34-.69*rise-.05*wave,'YXZ');
        fore.rotation.x=-.36-.218*rise-.17*slam;
        hand.rotation.set(-.311+1.96*rise+1.59*slam,-2.14+2.09*rise+2.06*slam,.39*rise);
      } else {
        arm.rotation.set(-.38-.22*cycle*m-.67*rise-.84*slam,-.59+.34*rise,.35+.67*rise+.18*slam,'YXZ');
        fore.rotation.x=-.89-.04*wind-.26*rise;
      }
      if(boss){
        arm.scale.setScalar(1.16);
        b['pinion'+s].rotation.set(.117*wind,s*(.54-.19*rise+.22*dead),s*(.39+.101*wind+.47*rise-.456*slam-.91*dead));
        b['flight'+s].rotation.set(.23+.083*wave,s*(.36-.35*rise),s*(.084*sin(1.83*t-.67)-.21*slam));
      }
    }
    if(boss)b.halo.rotation.z=t*.137+follow*.44;
  }
}




function wasp(api){
  const {joint,far,oval,form,curve,plume,flow,panel,rng}=api;
  const thorax=joint('thorax',null,0,1.31),abdomen=joint('abdomen',thorax,0,.012,-.184),head=joint('head',thorax,0,.025,.218);
  const shell=0x262336,tar=0x121728,honey=0xf3a52d,horn=0xbb7138,crystal=0xa5e6ec;
  oval(thorax,shell,plate,0,0,0,.23,.23,.273,16);
  for(let k=0;k<7;k++){
    const t=k/6,r=.064+.193*sin(Math.PI*(.058+.934*t)),z=-.118*k-.043;
    form(abdomen,k%2?honey:tar,k%2?leather:plate,[[z-.101,r*.78,r*.74],[z-.059,r,.97*r],[z+.061,r*.78,r*.77]],16,true);
    if(!far)form(abdomen,brass,gilt,[[z-.065,r+.006,r*.99],[z-.053,r+.006,r*.99]],14,true);
  }
  curve(abdomen,brass,gilt,[[0,0,-.754,.073],[0,-.058,-.887,.044],[0,-.18,-1.09,.001]]);
  form(head,tar,plate,[[-.159,.104,.113],[-.078,.233,.182],[.068,.234,.191],[.177,.144,.144],[.225,.077,.084]],16,true);
  for(let s of [-1,1]){
    oval(head,0xd87a25,gilt,s*.164,.037,.114,.106,.139,.08,14);
    oval(head,0xce3a1e,stone,s*.176,.037,.128,.093,.129,.079,14);
    if(!far){
      for(let i=0;i<31;i++){
        const a=rng()*TAU,r=Math.sqrt(rng())*.94;
        oval(head,i%3===0?0x812035:0xe04d2d,leather,s*.176+.091*r*cos(a),.037+.124*r*sin(a),.128+.078*Math.sqrt(1-r*r),.014,.014,.004,5);
      }
    }
    plume(head,tar,leather,[[s*.061,.174,.105,.027],[s*.12,.334,.23,.017],[s*.209,.358,.278,.013],[s*.247,.314,.303,.009]]);
    oval(head,honey,gilt,s*.247,.314,.303,.016,.023,.016,6);
    curve(head,horn,gilt,[[s*.127,-.101,.086,.044],[s*.109,-.169,.238,.038],[s*.021,-.203,.32,.008]]);
    for(let q=0;q<2;q++){
      const wing=joint('wing'+s+'_'+q,thorax,s*.113,.148,q?-.089:.058);
      const tip=q?.786:1.15,z=q?-.602:.094;
      const rim=[[0,0,0],[tip*.209*s,.038,z*.32+.057],[tip*.83*s,.017,z*.74+.063],[tip*s,.032,z],[tip*.886*s,.019,z-.105],[tip*.584*s,.016,z*.72-.17],[tip*.301*s,.009,z*.39-.12]];
      panel(wing,crystal,[.337,.51,.12],rim,[0,.016,0],brass,.006);
      if(!far){
        for(let k=0;k<5;k++){
          const edge=rim[k+1];
          curve(wing,quartz,leather,[[0,.006,0,.006],[tip*.42*s,.055,z*.4,.004],[edge[0],edge[1]+.008,edge[2],.002]],5);
        }
        flow(wing,gold,plate,[[s*.086,.059,0],[s*.348,.061,z*.44],[s*tip*.746,.033,z*.853-.076],[s*tip*.886,.03,z-.107]],.005);
      }
    }
    for(let k=0;k<3;k++){
      const leg=joint('claw'+s+'_'+k,thorax,s*.137,-.071,.135-k*.12);
      const z=.176-.159*k;
      const path=[[0,0,0,.047],[s*.126,-.058,z*.42,.034],[s*.192,-.198,z,.036],[s*.176,-.382,1.391*z,.019],[s*.117,-.486,z*1.27,.011],[s*.076,-.503,z*1.12,.002]];
      curve(leg,tar,plate,path,7);
      oval(leg,honey,leather,s*.191,-.198,z,.035,.039,.037,7);
    }
    plume(thorax,honey,leather,[[s*.025,.171,.164,.023],[s*.107,.215,.046,.037],[s*.159,.154,-.088,.031],[s*.117,.116,-.214,.002]],6);
  }
}

function carnivore(api){
  const {joint,far,curve,plume,flow,panel,oval,rng}=api;
  const pod=joint('pod',null,0,.142),root=joint('root',pod),stalk=joint('stalk',root,0,.574),head=joint('head',stalk,0,.698,.04);
  const dark=0x1f4d3e,leaf=0x53843f,stem=0x579151,lit=0xb4cf6c,pink=0xad375a,berry=0x482047;
  oval(pod,dark,wool,0,.016,0,.421,.23,.441);
  for(let i=0;i<11;i++){
    if(far&&i%2===0)continue;
    let a=TAU*i/11,x=sin(a),z=cos(a);
    const p=(r,y,w=0)=>[r*x+z*w,y,r*z-x*w];
    const h=.29+.248*rng();
    plume(pod,dark,leather,[[0,.031,0,.105],[x*.377,.068,z*.377,.09],[x*.544,-.017,z*.544,.044],[x*.77,-.164,z*.77,.01]]);
    panel(pod,i%2?stem:leaf,leather,[p(.081,.02),p(.412,h*.73,.142),p(.631,h*.69,.12),p(.883,h*.84),p(.564,h,-.13),p(.329,h*.89,-.118)],[0,.087,0],lit,.004);
    if(!far)flow(pod,lit,leather,[p(.138,.13),p(.447,h*.92),p(.873,h*.842)],.012);
  }
  for(const j of [root,stalk]){
    const a=j===root?.577:.712;
    plume(j,dark,leather,[[0,-.031,0,.147],[.034,.212,-.082,.135],[-.014,.406,-.027,.1],[0,a,.023,.124]],12);
    if(!far)for(let k=0;k<6;k++){
      let path=[];
      for(let i=0;i<12;i++){
        const t=i/11,angle=TAU*k/6+3.5*t;
        path.push([.13*sin(angle),t*a,.129*cos(angle)-.052*sin(t*3),.025]);
      }
      curve(j,k%2?stem:leaf,leather,path,5);
    }
  }
  for(let s of [-1,1]){
    const frond=joint('frond'+s,stalk,0,.23,.018);
    plume(frond,stem,leather,[[0,0,0,.056],[s*.246,.041,.147,.046],[s*.451,.267,.076,.039],[s*.652,.258,.17,.012]]);
    const p=[[.173*s,.012,.068],[.416*s,.221,.016],[s*.612,.364,.128],[.796*s,.477,.281],[.721*s,.282,.365],[.464*s,.128,.254]];
    panel(frond,leaf,leather,p,.096,lit,.011);
  }
  oval(head,dark,leather,0,.012,-.125,.363,.334,.291);
  for(let k=0;k<12;k++){
    const t=k*TAU/12,x=sin(t),y=cos(t),p=(r,z,w=0)=>[x*r-y*w,y*r+x*w,z];
    const len=.65+.166*rng();
    panel(head,k%2?pink:0xcc5346,leather,[p(.161,-.227),p(.39,-.117,-.135),p(.56,-.099,-.11),p(len,-.201),p(.562,-.095,.091),p(.39,-.13,.12)],.192,k%2?gold:0xe07955,.009);
    if(!far){
      curve(head,lit,leather,[[...p(.28,.062),.018],[...p(.496,.036),.026],[...p(len,-.2),.003]],6);
      oval(head,amber,stone,...p(.528,.041),.021,.02,.021,7);
    }
  }
  for(let s of [-1,1]){
    const jaw=joint('petal'+s,head,0,s*.022,-.026);
    const jawRows=[];
    const steps=far?9:25;
    for(let i=0;i<=steps;i++){
      const t=i/steps*Math.PI,x=-.41*cos(t),h=sin(t),z=.125+.493*h;
      const p=[[x*.75,0,-.061],[x,.17*s*h,z*.37],[x,s*.316*h,z*.586],[x,.243*h*s,z*.856],[x,.087*h*s,z],[x,0,z],[x,0,z*.74],[x*.6,.018*s*h,z*.33]];
      jawRows.push(p.map((pt,k)=>api.vertex(jaw,vec(...pt),k>4?berry:k===4?bright:k%2===1?0x952e4c:pink,leather,.74+.21*h)));
    }
    api.surface(jawRows,false);
    for(let i=1;i<=9;i++){
      const a=i*Math.PI/10,x=-.387*cos(a),z=.132+.462*sin(a);
      curve(jaw,bright,plate,[[x,s*.033,z,.039],[x*.981,-.037*s,z+.007,.034],[.933*x,-s*(.117+.05*sin(a)),z-.039,.002]],7);
    }
    if(!far){
      for(let k=0;k<21;k++){
        const a=rng()*2.6+.27,h=sin(a),x=-.41*cos(a),z=.125+.493*h;
        const r=.019+rng()*.019;
        oval(jaw,0xf48759,leather,x,.301*s*h,z*.646,r,r,r,6);
      }
    }
  }
  plume(head,0xf06864,leather,[[0,-.042,.069,.059],[0,-.061,.288,.069],[.048,-.076,.431,.021]]);
}


function stag(api){
  const {joint,far,form,curve,plume,oval,panel,flow,crescent,rng}=api;
  const coat=0x503732,fur=0xa56d41,neck=0x355350,light=0xd9bf87,dark=0x231923;
  const body=joint('body',null,0,1.352),neckBone=joint('neck',body,0,.219,.571);
  const head=joint('head',neckBone,0,.816,.413),tail=joint('tail',body,0,.143,-.864);
  form(body,coat,wool,[[-.94,.116,.164],[-.769,.338,.372],[-.54,.39,.416],[-.286,.346,.331],[.129,.377,.425],[.432,.421,.529],[.752,.354,.541,0,.043],[.94,.164,.262,0,.101]],22,true);
  plume(neckBone,neck,wool,[[0,-.169,-.046,.345,.316],[0,.194,.154,.359,.31],[0,.46,.269,.246,.21],[0,.761,.399,.175,.153],[0,.867,.41,.144,.135]],14);
  form(head,coat,wool,[[-.209,.132,.179],[-.05,.211,.232],[.129,.186,.183,0,-.055],[.322,.116,.119,0,-.142],[.522,.111,.105,0,-.212]],17,true);
  oval(head,dark,leather,0,-.212,.513,.12,.084,.097,12);
  oval(head,light,wool,0,-.142,.277,.129,.132,.232,10);
  plume(tail,light,wool,[[0,0,0,.046],[0,.044,-.287,.097],[0,-.089,-.469,.081],[0,-.137,-.526,.002]]);
  const crown=joint('crown',head,0,.157,0);
  for(let s of [-1,1]){
    // Broad antler beams and outward tines, each tapering into an ivory point.
    const x=v=>v*s;
    const main=[[x(.122),0,.02,.089],[x(.191),.146,.041,.092],[x(.367),.318,.052,.074],[x(.667),.474,-.113,.056],[x(.867),.702,-.388,.047],[x(.918),.923,-.546,.032],[x(.887),1.13,-.542,.002]];
    plume(crown,light,leather,main,11);
    for(let i=0;i<5;i++){
      const [sx,y,z]=main[i+1],h=.41+.279*sin(i*.815);
      const beam=[[sx,y,z,.056-i*.004],[sx-.031*s,y+.162,z+.09,.05-i*.002],[sx-s*.118,y+h*.63,z+.05,.027],[sx-s*.118,y+h,z-.009,.001]];
      plume(crown,i%2?gold:bright,gilt,beam,8);
      if(i<4){
        const bx=sx+.169*s;
        plume(crown,light,leather,[[sx,y+.066,z,.039],[bx,y+.128,z+.033,.036],[bx+.13*s,y+.321,z-.127,.003]],7);
      }
      if(!far){
        oval(crown,gold,gilt,sx,y+.047,z,.086,.067,.084,8);
        oval(crown,sea,stone,sx,y+.051,z+.061,.039,.043,.037,8);
      }
    }
    plume(head,fur,wool,[[x(.092),.069,.026,.08,.079],[x(.259),.166,-.048,.077,.113],[x(.397),.204,-.174,.004,.002]],9);
    panel(head,light,wool,[[x(.155),.123,.033],[x(.25),.201,.024],[x(.376),.205,-.104],[x(.249),.148,-.016]],.033);
    oval(head,dark,leather,x(.153),.002,.141,.059,.048,.059,12);
    oval(head,sea,stone,x(.169),.014,.174,.037,.031,.036,10);
    plume(head,gold,gilt,[[x(.029),.024,.187,.005],[x(.142),.077,.177,.023],[x(.229),.109,.095,.003]]);
    plume(head,light,wool,[[x(.018),-.11,.379,.011],[x(.059),-.061,.258,.014],[x(.09),-.015,.192,.001]],5);
    if(!far)for(let k=0;k<17;k++){
      const t=k/17,y=t*.713,z=.13+.46*t,w=.279-.14*t;
      const pts=[[x(w*.46),y,z,.061],[x(w),y-.023,z+.067,.074],[x(w*1.13),y-.116,z+.102,.039],[x(w*1.09),y-.238-rng()*.095,z+.174,.001]];
      curve(neckBone,k%2?light:fur,wool,pts,6);
    }
    for(let front of [0,1]){
      const key=s+'_'+front;
      const leg=joint('leg'+key,body,s*.251,-.049,front?.603:-.587);
      const shin=joint('shin'+key,leg,0,-.534,front?-.05:.153);
      const ankle=joint('ankle'+key,shin,0,-.434,front?.026:-.196);
      const hoof=joint('hoof'+key,ankle,0,-.244,.034);
      const z=front?-.05:.153;
      form(leg,fur,wool,[[-.597,.063,.07,0,z],[-.509,.077,.087,0,z],[-.376,.093,.119,0,z*.76],[-.148,.153,.24],[.083,.169,.233],[.262,.101,.128]],14);
      plume(shin,coat,wool,[[0,.038,0,.071],[0,-.171,front?.017:-.06,.079],[0,-.357,front?.019:-.165,.052],[0,-.434,front?.026:-.196,.054]],9);
      plume(ankle,dark,wool,[[0,.033,0,.064],[0,-.061,0,.055],[0,-.198,.009,.046],[0,-.25,.031,.055]],9);
      form(hoof,dark,leather,[[-.088,.089,.129,0,.047],[-.031,.077,.109,0,.027],[.035,.053,.067]],10);
      if(!far){
        api.band(ankle,gold,gilt,-.041,.065,.069,.029);
        api.band(ankle,gold,gilt,-.089,.061,.067,.019);
        for(let k=0;k<12;k++){
          const a=rng()*1.6-.8;
          oval(leg,light,wool,s*(.144+.024*cos(a)),.157*rng()-.066,.174*sin(a),.008,.019,.021,7);
        }
      }
    }
    plume(neckBone,gold,gilt,[[x(.288),.116,-.071,.029],[x(.311),.05,.151,.036],[x(.216),-.057,.398,.038],[0,-.122,.526,.017]]);
    plume(neckBone,light,wool,[[x(.124),.566,.431,.031],[x(.102),.356,.496,.053],[0,.029,.576,.014]]);
  }
  panel(head,gold,gilt,[[0,.259,.158],[.074,.132,.234],[0,-.059,.273],[-.074,.132,.234]],.053);
  panel(head,sea,opal,[[0,.195,.261],[.027,.124,.284],[0,.041,.282],[-.027,.124,.284]],.031);
  crescent(neckBone,gold,gilt,0,-.116,.539,.118,.153,.019);
  oval(neckBone,sea,stone,0,-.119,.536,.071,.124,.056,8);
}

function poseWild(b,kind,t,a,m,r,attack,hit,dead){
  const breathe=sin(3.29*t),charge=smooth(attack/.49)*(1-smooth((attack-.56)/.228));
  const lunge=smooth((attack-.528)/.19)*(1-smooth((attack-.759)/.241));
  if(kind==='wasp'){
    b.thorax.position.set(.065*sin(t*3.1),1.31+.121*breathe+.285*charge-.327*lunge-dead*1.11,.043*sin(t*4.12)-.33*charge+.56*lunge);
    b.thorax.rotation.set(.076*breathe+.26*m-.28*hit-.41*charge+.428*lunge,.065*sin(t*2.46),.134*sin(t*2.8)+dead*1.87);
    b.head.rotation.set(.24-.23*m+.111*breathe,.167*sin(4.23*t),0);
    b.abdomen.rotation.set(-.32+.112*breathe+.16*m-.69*charge+.329*lunge,.16*sin(2.17*t),0);
    for(let s of [-1,1]){
      for(let k=0;k<2;k++)b['wing'+s+'_'+k].rotation.set(.31,s*(.24+.4*m),s*(.35+.795*sin(t*57-k*.71))*(1-dead));
      for(let k=0;k<3;k++)b['claw'+s+'_'+k].rotation.set(.23+.359*sin(t*5+k+.71*s)+.51*m-lunge*(1.375-k*.32),s*.04,s*(.18+.221*sin(t*3+k)+.251*charge));
    }
  }else if(kind==='plant'){
    b.pod.position.y=.14+.019*breathe+.122*m*abs(cos(a));
    b.pod.rotation.z=.158*m*sin(a)+1.26*dead;
    b.root.rotation.set(.081*breathe-.551*charge+.429*lunge+.168*m-.171*hit,.121*sin(3.2*t),.109*sin(2.8*t));
    b.stalk.rotation.set(-.054*breathe-.253*charge+.58*lunge+.43*dead,.04*sin(t*2.76),-.178*sin(t*2.1));
    b.head.rotation.set(.056+.126*sin(4.5*t)+.287*charge-.592*lunge,.208*sin(2.24*t),.16*breathe);
    for(const s of [-1,1]){
      b['petal'+s].rotation.x=-s*(.296+.066*sin(4.38*t)+.673*charge-.204*lunge);
      b['frond'+s].rotation.z=s*(.29*sin(t*2.4+s)+.793*charge-.42*lunge);
    }
  }else{
    b.body.position.set(0,1.352+.018*breathe-.064*charge+.038*cos(a*2)*m-.932*dead,.27*lunge-.127*charge);
    b.body.rotation.set(-.063*hit+.066*m*cos(a)-.147*charge+.254*lunge,0,1.537*dead);
    b.neck.rotation.set(.073*sin(1.94*t)-.39*charge+.48*lunge-.16*hit+.217*m,.103*sin(2.16*t),.06*breathe);
    b.head.rotation.set(.066+.074*breathe+.333*charge+.423*lunge,.199*sin(t*1.3),.048*sin(t*2.37));
    b.tail.rotation.set(-.462+.145*breathe+.262*m,.27*sin(t*3.72),0);
    for(let s of [-1,1])for(let front of [0,1]){
      const key=s+'_'+front,p=a+Math.PI*(front+(s>0?1-.836*r:0));
      const lift=max(0,cos(p))*m;
      const step=m*sin(p)*(.34+.356*r);
      b['leg'+key].rotation.set(-step-lift*.4-.332*front*charge,0,.035*s);
      b['shin'+key].rotation.x=lift*.69+.18*step+.29*front*charge;
      b['ankle'+key].rotation.x=.132*step+.34*lift;
      b['hoof'+key].rotation.x=.68*step-.49*lift;
    }
  }
}



function wardrobe(api,hips,chest,head,cloth,lady) {
  const {panel,form,plume,curve,oval,flow,band,crescent,seed,far,surface,vertex}=api;
  const linen=[0xe3d1b0,0xe5c99c,0xe3dfcd,0xc6b393][seed%4],hat=seed%3;
  // Spun skirts are generated ring by ring including stitched, fluted hems.
  if(lady) {
    const rows=[];
    const levels=[[-.674,.332,.319,cloth],[-.661,.334,.321,linen],[-.648,.33,.314,cloth],[-.622,.317,.301,cloth],[-.616,.317,.301,linen],[-.601,.314,.298,cloth],[-.423,.278,.263,cloth],[-.317,.267,.241,cloth],[-.182,.247,.214,cloth],[.031,.181,.133,cloth],[.092,.171,.121,cloth]];
    for(const [y,w,d,c] of levels){
      let row=[],n=far?12:72;
      for(let i=0;i<n;i++){
        const a=i*TAU/n,amp=(.013+.013*abs(y))*clamp((.035-y)*6),k=amp*(sin(a*17+y)+.32*cos(a*8+2.4*y));
        row.push(vertex(hips,vec((w+k)*sin(a),y+.008*sin(a*8),(d+k)*cos(a)),c,wool,.82+.14*cos(a*17+y)+.19*y));
      }rows.push(row)
    }surface(rows);
  }else{
    form(hips,cloth,wool,[[-.193,.241,.181],[-.149,.237,.184],[-.048,.223,.165],[.032,.187,.131],[.116,.167,.131]],18);
    band(hips,linen,wool,-.16,.248,.191,.015);
  }
  if(far)return;
  const r=seed%5;
  if(lady){
    const apron=r===1||r===3?linen:tint(cloth,1.38);
    const border=r===2||r===4?white:saddle;
    const rows=[];
    for(let j=0;j<=18;j++){
      const row=[];
      for(let i=-10;i<=10;i++){
        const x=i/10,t=j/18,y=.051-t*.601;
        const w=.078+.091*t,z=.158+t*.33-t*t*.146-.022*x*x+.007*sin(x*10.2+t)*t;
        row.push(vertex(hips,vec(x*w,y+x*x*t*.057,z),j===17||abs(i)===9?border:apron,wool,.83+.101*cos(x*10.2+t)));
      }rows.push(row)
    }surface(rows,false);
    for(let s of [-1,1]){
      flow(chest,linen,wool,[[s*.132,.401,.118],[s*.119,.259,.13],[s*.107,.111,.089],[s*.072,.009,.123]],.019,7);
      oval(chest,brass,gilt,s*.129,.311,.128,.012,.012,.01,8);
      for(let k=0;k<4;k++){
        const y=.073+.031*k;
        flow(chest,saddle,leather,[[s*.073,y,.118],[-s*.073,y+.031,.123]],.003);
      }
    }
    if(r===1||r===2){
      oval(head,cloth,wool,.016,.201,-.096,.117,.093,.112,12);
      plume(head,linen,wool,[[.089,.184,.039,.021],[.075,.262,-.019,.021],[0,.285,-.012,.018],[-.079,.237,.008,.021],[-.095,.159,.021,.02]]);
      for(let i=0;i<6;i++){
        const a=TAU*i/6;
        oval(head,white,wool,.104+.004*sin(a),.226+.017*cos(a),.021+.019*sin(a),.007,.009,.01,6);
      }
      oval(head,amber,gilt,.107,.226,.021,.009,.011,.011,7);
    }
  }else{
    if(r===0||r===2){
      form(chest,saddle,leather,[[.015,.169,.129],[.211,.2,.151],[.349,.211,.151],[.379,.133,.131]],18);
      for(let s of [-1,1]){
        flow(chest,umber,leather,[[.135*s,.382,.095],[.079*s,.317,.147],[.038*s,.225,.159],[.036*s,.064,.148]],.017);
        for(let k=0;k<4;k++)oval(chest,gold,gilt,.037*s,.09+k*.041,.163,.006,.009,.004,6);
      }
    }else{
      plume(chest,saddle,leather,[[-.148,.391,.103,.011,.032],[0,.249,.154,.011,.032],[.161,.046,.067,.017,.033]]);
      for(const y of [.16,.22,.28,.34]) oval(chest,brass,plate,0,y,.142,.009,.01,.008,7);
    }
    if(r===4||r===3){
      form(chest,saddle,leather,[[-.049,.179,.058,0,-.182],[.031,.184,.083,0,-.201],[.344,.181,.081,0,-.206],[.375,.138,.072,0,-.186]],12);
      for(const s of [-1,1]){
        plume(chest,umber,leather,[[s*.112,.046,-.277,.018],[s*.117,.258,-.281,.021],[s*.115,.394,-.191,.024],[s*.114,.421,.031,.022],[s*.158,.292,.103,.023],[s*.197,.117,.046,.02]]);
        oval(chest,gold,gilt,s*.116,.139,-.281,.018,.024,.009,7);
      }
      curve(chest,linen,wool,[[-.243,.374,-.209,.068],[.243,.374,-.209,.068]],13);
    }
  }
  for(let s of [-1,1]){
    const x=s*.169;
    panel(chest,cloth,wool,[[x,.41,.046],[x*.352,.367,.144],[x*.57,.276,.132],[x*1.063,.357,.086]],.022,linen,.003);
  }
}
function splitLocks(api,head,hair){
  const {far,plume,rng,seed,kind}=api;
  if(far)return;
  const hero=kind==='hero';
  const choice=hero?1:seed%3;
  for(let side of [-1,1]){
    const x=side*.079;
    for(let i=0;i<(hero?5:2);i++){
      const line=[[x*.71,.231,.051,.011,.013],[x,.184,.071,.011,.017],[x*1.08,.139,.063,.006,.011],[x*(.96+rng()*.12),.109-.027*rng(),.076,.001,.0005]];
      for(let k=0;k<4;k++){line[k][2]+=i*.006;line[k][0]+=rng()*.005;}
      plume(head,tint(hair,.89+i*.091),hairFinish,line,5);
    }
  }
  if(choice!==2){
    for(let i=0;i<8;i++){
      const x=(i-3)*.009;
      const h=.116+rng()*.036;
      const path=[[x+.026,.251,.066,.016,.017],[x+.003,.221,.099,.02,.022],[x-.022,.18,.115,.008,.012],[x-.049,h,.113-.14*abs(x),.0006,.0004]];
      plume(head,tint(hair,.84+rng()*.51),hairFinish,path,6);
    }
  }
  if(hero){
    for(let i=0;i<16;i++){
      const a=TAU*i/16,s=sin(a),c=cos(a);
      plume(head,tint(hair,.88+rng()*.58),hairFinish,[[.027*s,.239,.042*c,.015,.017],[.067*s,.272,.072*c,.009,.011],[.101*s,.248,.091*c-.014,.012,.019],[.117*s,.167+rng()*.029,.108*c-.04,.001,.001]],5);
    }
  }
}




function pelt(api,hips,head,wolf,coat,mane,dark){
  const {far,vertex,surface,panel,plume,curve,oval,rng}=api;
  const b=wolf?.79:1;
  const body=[[-.836,.227,.258,0],[-.71,.324,.371,0],[-.41,.369,.402,0],[-.156,.348,.392,0],[.16,.401,.459,0],[.423,.458,.508,.057],[.689,.363,.432,.107],[.819,.222,.315,.147]];
  const p=(z,a,m)=>{
    const i=max(0,body.findIndex(v=>v[0]>z)-1);
    const k=clamp((z-body[i][0])/(body[i+1][0]-body[i][0]));
    const lerp=n=>body[i][n]+k*(body[i+1][n]-body[i][n]);
    return vec((b*lerp(1)+m)*sin(a),(b*lerp(2)+m)*cos(a)+lerp(3),z);
  };
  // Overlapping tapered clumps are laid along the fall of the coat. Keeping
  // their roots inside the body makes a continuous silhouette at oblique views.
  if(!far)for(let i=0;i<1180;i++){
    const z=-.604+rng()*1.41,a=(rng()-.5)*4.14,h=.018+rng()*.04+(z>.14?.056:0);
    const drift=.105*sin(a)+.062*(rng()-.5),w=.023+rng()*.112;
    const fur=(a*a<.135?dark:coat);
    const c=tint(fur,.72+.48*rng());
    if(a*a>1.83)c.lerp(pigment(mane),.16+.23*rng());
    const row=(z,theta,width,offset,col,gain)=>[-1,0,1].map(k=>vertex(hips,p(z,theta+width*k,offset-.009*abs(k)),col,wool,gain-.108*abs(k)));
    surface([row(z,a,w,-.011,c,.74),row(z-h*.701,a+drift*.4,w*.76,h*.43,c,.96),row(z-h*1.87,a+drift,.001,h*.41,c,1.164)],false);
  }
  for(const s of [-1,1]){
    const x=v=>s*v*b;
    panel(head,dark,wool,[[s*.143,.167,.158],[s*(wolf?.238:.332),wolf?.445:.321,.082],[s*.273,.197,.088]],.014,mane,.005);
    if(!far) {
      const c=wolf?0xa5b3b8:0x94644c;
      for(let i=0;i<44;i++){
        const y=.154-.0077*i+.037*rng(),z=.011+.178*rng(),r=.053+.034*rng();
        const f=tint(i%4?coat:c,.76+.39*rng());
        const len=.111+rng()*.093;
        curve(head,f,wool,[[x(.238),y,z,.042,.034],[x(.31),y-.047,z-.053,r,r*.841],[x(.376),y-.104,z-.093,r*.427,.043],[x(.412),y-len,z-.14,.001,.001]],5);
      }
      plume(head,dark,wool,[[x(.147),.044,.379,.013],[x(.201),.074,.33,.021],[x(.233),.071,.226,.01]]);
      plume(head,c,wool,[[x(.138),-.003,.396,.011],[x(.2),-.031,.356,.019],[x(.251),-.041,.288,.006]]);
      if(wolf) {
        for(let k=0;k<5;k++){
          const z=.411+rng()*.173,y=-.144+.016*k;
          curve(head,mane,wool,[[x(.128),y,z,.0027],[x(.238),y-.016,z-.136,.0011]],4);
        }
      }
      oval(head,0xfff4c9,stone,x(.17),.014,.389,.006,.007,.004,5);
    }
  }
}

