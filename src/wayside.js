import * as T from 'three';
import {ground as height,road,roadSamples,hubs,sites,shrines,lake,townDist,rng} from './atlas.js';

const {sin,cos,abs,hypot,PI}=Math,TAU=2*PI,rand=rng(742033);
const plots=[],index=new Map(),cell=(x,z)=>Math.floor(x/48)+Math.floor(z/48)*1024;
const protectedPoints=[...sites.map(p=>[p.x,p.z,41]),...shrines.map(p=>[p.x,p.z,24]),
  ...hubs.slice(1).map(p=>[p.x,p.z,p.r+6]),[-9,4326,5],[22,4212,5],[-2,4332,5],[7,4312,5],[-8,4264,5],[-17,4248,5]];
function overlap(p,x,z,pad){
  const i=x-p.x,j=z-p.z;
  return abs(i*p.c-j*p.s)<p.w+pad&&abs(i*p.s+j*p.c)<p.d+pad;
}
// The static spatial index is ready before terrain vegetation starts streaming.
export function farmAt(x,z){
  const ar=index.get(cell(x,z));if(!ar)return false;
  for(let i=0;i<ar.length;i++)if(overlap(ar[i],x,z,1.13))return true;
  return false;
}
const half={wheat:[11.8,16.4],vines:[9.2,13.2],orchard:[10,13],farm:[9.4,8.6],freight:[4.6,6.4],sign:[1.45,1.31],logs:[4.6,5.8],wall:[1.7,8.8]};
function plot(type,x,z,a=0){
  const [w,d]=half[type],c=cos(a),s=sin(a),radius=hypot(w,d);
  if(hypot(x,z)>4850||townDist(x,z)<515+radius||hypot(x,z+4770)<305+radius)return false;
  for(const [u,v,r] of protectedPoints){
    const X=Math.max(0,abs((u-x)*c-(v-z)*s)-w),Z=Math.max(0,abs((u-x)*s+(v-z)*c)-d);
    if(X*X+Z*Z<r*r)return false;
  }
  let lo=Infinity,hi=-Infinity;
  const n=type==='sign'?1:3;
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
    const X=x+w*i*c/n+d*j*s/n,Z=z-w*i*s/n+d*j*c/n,Y=height(X,Z);
    if(road(X,Z)<6.47||lake(X,Z)<1.19||Y<3.7||farmAt(X,Z))return false;
    lo=Math.min(lo,Y);hi=Math.max(hi,Y);
  }
  if(hi-lo>({farm:2.7,freight:1.01,logs:1.88,sign:1.02}[type]??7.25))return false;
  const p={type,x,z,a,c,s,w,d};plots.push(p);
  for(let i=Math.floor((x-radius-2)/48);i<=Math.floor((x+radius+2)/48);i++)
    for(let j=Math.floor((z-radius-2)/48);j<=Math.floor((z+radius+2)/48);j++){
      const k=i+j*1024;if(!index.has(k))index.set(k,[]);index.get(k).push(p);
    }
  return true;
}
for(const p of [
  ['freight',12.6,4342],['sign',-8.3,4344],['wheat',-29,4321],['wheat',-55,4322],['farm',34,4334,-PI/2],
  ['vines',21,4301],['wall',-9.1,4291],['orchard',45,4298],['farm',-39,4285,PI/2],
  ['logs',-22,4286],['freight',-13.6,4303],['wall',9.1,4326],['vines',-26,4354],['logs',-45,4354],['wheat',30,4266],['sign',9,4275],['sign',-10.8,4277],['sign',5,4237],
  ['wheat',-45,4242,.36],['wheat',-70,4251,.36],['freight',-24,4231,.36],['farm',51,4265,-PI/2],['logs',23,4231,-1.02],['wall',-31,4212,.36],['farm',-52,4202,PI/2+.36],
  ['vines',-10,4186,.38],['wheat',-63,4165,.36],['wheat',-87,4174,.36],['freight',-47,4150,.4],
  ['orchard',76,4241,-1.1],['wheat',86,4190,-1.03],['freight',47,4214,-1.02],['wheat',96,4227,-1.1],['farm',123,4218,-1.1]
])plot(...p);
const variants=['wheat','farm','vines','orchard','logs','freight','wall','sign'];
for(const route of roadSamples){
  let distance=0;
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i],[px,pz]=route[i-1];
    distance+=hypot(x-px,z-pz);
    if(distance<(z>3690?52:125)+rand()*71)continue;
    distance=0;
    const a=Math.atan2(x-px,z-pz),side=rand()<.5?-1:1;
    let type=variants[Math.floor(rand()*variants.length)];
    if(z<2000&&type==='wheat')type=z<-1500?'logs':'vines';
    if(z<-2000&&type==='orchard')type='freight';
    const offset=side*(half[type][0]+7.8+rand()*4.5);
    const X=x+offset*cos(a),Z=z-offset*sin(a);
    plot(type,X,Z,a);
    if(z>2700&&rand()<.49)plot(rand()>.5?'farm':'wheat',X+side*26*cos(a),Z-side*26*sin(a),a);
  }
}
export function buildWayside(scene,ground,add,mat){
  const root=new T.Group();root.name='Harvest roads';scene.add(root);
  const random=rng(80031),pick=ar=>ar[Math.floor(random()*ar.length)];
  const leather=0x815133,oak=0x94613c,dark=0x533928,brass=0xc18c47,iron=0x313238,linen=0xe9dbb8,
    rock=0xc5b89f,red=0xb94830,blue=0x2b5a69,honey=0xdbac56;
  const wind={value:0},materials={},kinds=[];
  for(const [id,base] of Object.entries({stone:mat.stone,plaster:mat.plaster,wood:mat.wood,roof:mat.tile,
      neutral:new T.MeshStandardMaterial({roughness:.82,side:T.DoubleSide}),
      glass:new T.MeshStandardMaterial({color:0xffcd95,emissive:0xc36622,roughness:.22})})){
    const m=base.clone();m.vertexColors=true;
    materials[id]=m;
  }
  // All cartwheels, beams and farm details are baked once. Each local kit is
  // submitted as one instance batch per material, independent of the route count.
  let buckets;
  const cube=new T.BoxGeometry(),shapes=new Map(),vx=new T.Vector3(),M=new T.Matrix4(),scale=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
  function take(g,id,c,m){
    let b=buckets.get(id);if(!b)buckets.set(id,b={p:[],u:[],t:[],i:[]});
    const col=new T.Color(c).multiplyScalar(id==='wood'?2.66:id==='roof'?2.17:id==='stone'||id==='plaster'?1.87:1);
    const start=b.p.length/3,P=g.attributes.position,U=g.attributes.uv;
    for(let j=0;j<P.count;j++){
      vx.fromBufferAttribute(P,j).applyMatrix4(m);
      b.p.push(vx.x,vx.y,vx.z);b.t.push(col.r,col.g,col.b);
      if(U){
        const e=m.elements;
        const horizontal=g===cube?Math.max(1,hypot(e[0],e[1],e[2])/3):1;
        const vertical=g===cube?Math.max(1,hypot(e[8],e[9],e[10])/3):1;
        b.u.push(U.getX(j)*horizontal,U.getY(j)*vertical);
      }else b.u.push(vx.x,vx.y);
    }
    if(g.index)for(let i of g.index.array)b.i.push(start+i);
    else for(let i=0;i<P.count;i++)b.i.push(start+i);
  }
  function object(g,id,c,x,y,z,w,h,d,rz=0,ry=0,rx=0){
    q.setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
    take(g,id,c,M.compose(vx.set(x,y,z),q,scale.set(w,h,d)));
  }
  function box(id,c,x,y,z,w,h,d,rz=0,ry=0,rx=0){object(cube,id,c,x,y,z,w,h,d,rz,ry,rx);}
  function beam(c,p1,p2,r,id='wood'){
    const p=new T.Vector3(...p1),v=new T.Vector3(...p2).sub(p),h=v.length();
    p.addScaledVector(v,.5);q.setFromUnitVectors(up,v.normalize());
    take(cube,id,c,M.compose(p,q,scale.set(r,h,r)));
  }
  function column(id,c,x,y,z,r,s,h,n=8,rz=0,rx=0){
    const key=[s/r,n].join(':');
    if(!shapes.has(key))shapes.set(key,new T.CylinderGeometry(s/r,1,1,n));
    object(shapes.get(key),id,c,x,y,z,r,h,r,rz,0,rx);
  }
  const ball=new T.IcosahedronGeometry(1,0);
  function blob(c,x,y,z,r,s=r,d=r){object(ball,'neutral',c,x,y,z,r,s,d);}
  function kit(name,range,fn){
    buckets=new Map();fn();
    const type={name,range,items:[],parts:[]};kinds.push(type);
    for(const [key,b] of buckets){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(b.u,2));
      g.setAttribute('color',new T.Float32BufferAttribute(b.t,3));
      g.setIndex(b.i);g.computeVertexNormals();type.parts.push({g,key});
    }
    return type;
  }
  const barrel=(x,z)=>{
    column('wood',oak,x,.51,z,.39,.38,.99,10);
    for(let h of [.17,.77])column('neutral',iron,x,h,z,.406,.406,.079,10);
  };
  function crate(x,y,z,s){
    box('wood',oak,x,y+.5*s,z,s,s,s);
    for(let j of [-1,1]){
      box('wood',dark,x+j*s*.404,y+.51*s,z,.082,s+.03,s+.061);
      box('wood',dark,x,y+s*.5,z+j*.51*s,s*.94,.069,.074,PI/4);
    }
  }
  const wagon=kit('Waxed canvas freight cart',225,()=>{
    box('wood',oak,0,.89,0,1.94,.19,4.02);
    for(let s of [-1,1]){
      for(let k of [-1,1]){
        const x=1.216*s,z=1.31*k;
        column('wood',oak,x,.677,z,.168,.168,.42,9,PI/2);
        for(let i=0;i<14;i++){
          const a=i*TAU/14,b=(i+1)*TAU/14;
          const start=[x,.677+.639*cos(a),z+.639*sin(a)],end=[x,.677+.639*cos(b),z+.639*sin(b)];
          beam(dark,start,end,.118);
          beam(iron,[x+s*.058,start[1],start[2]],[x+s*.058,end[1],end[2]],.052,'neutral');
          if(i%2===0)beam(oak,[x,.677,z],start,.053);
        }
      }
      for(let j=0;j<3;j++)box('wood',j===1?oak:leather,s*.956,1.066+j*.217,0,.134,.197,4.07);
      for(let z of [-1.85,-.8,.8,1.85])box('wood',dark,s*.984,1.317,z,.166,.818,.164);
      box('wood',leather,s*.64,.737,3.11,.137,.14,3.88);
      box('wood',dark,0,.753,s*1.31,2.44,.142,.17);
    }
    for(let j=0;j<12;j++){
      const a=(j+.5)*PI/12;
      box('neutral',linen,cos(a)*1.08,1.64+sin(a)*1.19,-.34,.31,.077,3.39,a-PI/2);
      for(let z of [-2.02,-.86,.4,1.33])box('neutral',z===1.33||z===-2.02?blue:dark,cos(a)*1.117,1.64+sin(a)*1.226,z,.32,.081,.083,a-PI/2);
    }
    crate(.44,.97,-1.58,.81);crate(-.41,.97,-1.36,.77);
    box('wood',oak,0,1.19,1.82,1.87,.19,.44);
    barrel(-2.17,-1.53);crate(1.96,0,-.9,.84);crate(2.63,0,.19,1.05);crate(2.32,.91,-.31,.83);
  });
  const stack=kit('Cordwood shelter',245,()=>{
    for(let s of [-1,1]){
      box('roof',blue,1.89*s,4.07,0,4.25,.21,7.83,-s*.37);
      box('wood',dark,3.51*s,3.32,0,.29,.28,7.6);
      for(let z of [-3.21,0,3.21]){
        box('wood',oak,s*3.33,1.51,z,.26,3.77,.31);
        beam(dark,[s*3.4,2.14,z],[s*2.33,3.74,z],.18);
      }
    }
    for(let j=0;j<5;j++)for(let i=0;i<10-j;i++){
      const x=(i-(9-j)/2)*.595,y=.27+j*.513;
      column('wood',dark,x,y,0,.31,.31,6.55,8,0,PI/2);
      for(let s of [-1,1])column('neutral',pick([0xc59162,0xb38c68,0xc5976b]),x,y,3.297*s,.262,.261,.062,8,0,PI/2);
    }
    barrel(-3.91,3.62);
  });
  const cottages=[0xa74e31,0x35536a].map((roof,k)=>kit('Farmstead '+k,710,()=>{
    box('stone',rock,0,.56,0,9.47,3.17,10.91);
    box('plaster',linen,0,3.24,0,9.09,3.34,10.6);
    for(let s of [-1,1]){
      box('roof',roof,s*2.58,6.51,0,6.39,.27,12.07,-s*.61);
      box('wood',dark,0,4.78,s*5.33,9.64,.29,.28);
      box('wood',dark,s*4.54,4.79,0,.29,.28,10.97);
      for(let j=-4;j<=4;j++){
        const h=(4.71-abs(j))*.694;
        box('wood',pick([oak,dark]),j,4.84+h*.5,s*5.34,1.03,h,.23);
      }
      for(let x of [-4.44,-1.51,1.51,4.44])box('wood',dark,x,2.41,s*5.355,.251,4.84,.204);
      for(let z of [-4.02,-1.39,1.39,4.02]){
        box('wood',dark,4.61*s,2.97,z,.18,1.74,1.62);
        box('glass',0xffdd90,4.74*s,2.97,z,.091,1.51,1.38);
        box('wood',dark,4.81*s,2.97,z,.071,1.52,.091);
        box('wood',dark,4.81*s,2.97,z,.073,.072,1.38);
      }
      for(let k of [-1,1]){
        beam(dark,[s*5.21,4.63,k*5.99],[0,8.43,k*5.99],.23);
        box('wood',dark,s*3,2.94,k*5.36,1.52,1.83,.174);
        box('glass',0xf0e1c8,s*3,2.94,k*5.5,1.29,1.59,.064);
        box('wood',dark,s*3,2.94,k*5.568,.09,1.62,.073);
        box('wood',dark,s*3,2.94,k*5.568,1.32,.082,.071);
      }
    }
    box('wood',dark,0,1.63,5.57,2.12,3.31,.13);
    box('wood',leather,0,1.56,5.659,1.81,3.05,.081);
    for(let y of [.45,2.43])box('neutral',iron,0,y,5.721,1.84,.12,.061);
    blob(brass,.57,1.53,5.77,.084);
    for(let s of [-1,1]){
      beam(dark,[3.99*s,4.99,5.53],[1.19*s,6.84,5.53],.178);
      box('wood',oak,3*s,2.08,5.69,1.95,.21,.51);
      for(let k=0;k<10;k++)blob(k%3===0?0xc9482b:0x648035,s*3-.79+.17*k,2.26+.084*cos(k),5.81,.174);
    }
    box('roof',roof,0,3.42,6.41,3.58,.18,2.35,0,0,.19);
    for(let s of [-1,1])box('wood',dark,s*1.47,1.51,7.32,.17,3.31,.17);
    box('stone',0xa57753,-2.31,7.62,-2.41,1.08,4.34,1.05);
    box('stone',rock,-2.31,9.81,-2.41,1.33,.28,1.31);
    column('stone',0xd9b68b,6.52,2.86,-2.11,1.8,1.74,7.47,13);

    column('roof',roof,6.52,7.49,-2.11,2.01,.012,1.88,13);
    barrel(3.62,6.21);crate(2.73,0,6.55,.92);crate(-3.35,0,6.31,1.34);
  }));

  const stoneWall=kit('Dressed dry stone',264,()=>{
    box('stone',rock,0,.32,0,.646,1.14,2.59);
    box('stone',0xe8d8bb,0,.92,0,.81,.14,2.61);
    box('stone',0xb59c7e,0,.44,-1.13,.78,1.52,.47);
    box('stone',linen,0,1.21,-1.13,.87,.17,.63);
  });
  const scarecrow=kit('Red scarf straw guardian',173,()=>{
    box('wood',dark,0,1.43,0,.13,3.16,.13);
    box('wood',oak,0,2.13,0,2.7,.098,.113,.087);
    column('neutral',blue,0,1.73,0,.49,.281,1.14,8);
    box('neutral',blue,0,2.07,0,1.87,.29,.291,.087);
    blob(honey,0,2.64,0,.33,.38,.32);column('neutral',honey,0,2.97,0,.564,.531,.09,11);
    column('neutral',oak,0,3.16,0,.344,.19,.38,10);
    column('neutral',red,0,2.37,0,.334,.319,.181,8);
    box('neutral',red,.541,2.32,-.16,.84,.135,.046,.08);
    for(let j of [-1,1])blob(iron,j*.126,2.69,.282,.042);
    for(let j=0;j<23;j++){
      const a=j*TAU/23;
      beam(honey,[.32*cos(a),1.41,.32*sin(a)],[.443*cos(a),.96+random()*.22,.432*sin(a)],.066,'neutral');
    }
  });
  const grape=kit('Trellis and grapes',189,()=>{
    for(let s of [-1,1]){
      box('wood',oak,0,.91,1.44*s,.117,2.26,.122);
      box('wood',oak,0,1.52,0,.06,.046,3.09);
      box('wood',dark,.2*s,1.87,0,.081,.081,3.09);
    }
    for(let j=0;j<9;j++){
      const z=-1.44+j*.36;
      blob(pick([0x546d22,0x728432,0x91a23f]),.27*sin(j),1.93,z,.427,.273,.382);
      if(j%2===0)blob(0x683555,.332*cos(j),1.65,z,.116,.23,.112);
    }
  });
  const fruitTree=kit('Red apple orchard',286,()=>{
    column('wood',dark,0,1.22,0,.19,.133,2.86,7);
    for(let i=0;i<6;i++){
      const a=i*TAU/6,X=cos(a),Z=sin(a);
      beam(oak,[0,1.38,0],[X,2.83,Z],.125);
      blob(pick([0x3a632c,0x63852e,0x718735]),X,2.91+random()*.4,Z,1.05,1.17,1.024);
      for(let j=-1;j<=1;j++)blob(j===1?0xc93b21:0xf4af3f,1.79*X+.27*j,2.88+random()*.53,1.73*Z+.27*j,.107);
    }
    blob(0x668933,0,3.78,0,1.53,1.24,1.33);
  });
  const sheaf=kit('Harvest stacks',102,()=>{
    for(let [x,z] of [[0,0],[-.73,.5],[.64,.58]]){
      column('neutral',0xcf9b4a,x,.48,z,.51,.247,.98,9);
      column('neutral',0xe4b958,x,1.22,z,.246,.359,.55,9);
      column('neutral',oak,x,.94,z,.292,.287,.11,9);
      for(let i=0;i<12;i++){
        const a=i*PI/6;
        beam(i%2?0xaa7d37:0xf3ca69,[x+.478*cos(a),.09,z+.48*sin(a)],[x+.178*cos(a),1.54+.121*sin(i),z+.23*sin(a)],.047,'neutral');
      }
    }
  });
  const post=kit('Fingerpost',225,()=>{
    box('wood',dark,0,1.64,0,.19,3.47,.19);
    column('stone',rock,0,.26,0,.38,.25,.79);
    column('neutral',brass,0,3.51,0,.16,.001,.37);
    for(let s of [-1,1]){
      const y=s>0?2.88:2.3;
      box('wood',oak,.51*s,y,.141,1.91,.41,.103);
      box('wood',oak,1.47*s,y,.144,.29,.29,.101,PI/4);
      for(let k of [-1,1]){
        box('neutral',linen,1.37*s,y+k*.06,.211,.19,.041,.034,-s*k*.71);
        box('neutral',linen,1.37*s,y+k*.06,.073,.19,.041,.034,-s*k*.71);
      }
      for(let j=0;j<4;j++){
        const h=.079+random()*.117;
        box('neutral',s===1?linen:honey,(.32+j*.184)*s,y,.217,.09,h,.019);
        box('neutral',s===1?linen:honey,(.32+j*.184)*s,y,.074,.09,h,.019);
      }
    }
    box('neutral',iron,0,1.97,0,.237,.083,.229);
    box('neutral',red,-.13,1.3,0,.28,.79,.151,.16);
  });
  // A hand-painted stalk atlas is reused on short crossed rows. The grain tips
  // bend in coherent travelling waves, anchored to the sampled ground height.
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=192;
  const brush=canvas.getContext('2d');
  for(let i=0;i<188;i++){
    const x=2+random()*379,y=6+random()*62,lean=(random()-.5)*24;
    brush.strokeStyle=pick(['#ba8130','#ecd383','#cd9a3e','#f1c85d']);brush.lineWidth=2.5;
    brush.beginPath();brush.moveTo(x,192);brush.quadraticCurveTo(x+lean*.41,100,x+lean,y+21);brush.stroke();
    brush.fillStyle=pick(['#ebc154','#efd688','#e2a13a','#f7df8d']);
    for(let k=0;k<6;k++){brush.beginPath();brush.ellipse(x+lean+(k%2?2:-2),y+k*4.8,2.73,6,(k%2?-.43:.41),0,TAU);brush.fill();}
  }
  const wheatMap=new T.CanvasTexture(canvas);wheatMap.colorSpace=T.SRGBColorSpace;wheatMap.anisotropy=4;
  const wheatMaterial=new T.MeshStandardMaterial({map:wheatMap,alphaTest:.36,roughness:.85,side:T.DoubleSide});
  wheatMaterial.onBeforeCompile=shader=>{
    shader.uniforms.elapsed=wind;
    shader.vertexShader='uniform float elapsed;\n'+shader.vertexShader.replace('#include <begin_vertex>',String.raw`
      vec3 transformed=position;
      vec3 anchor=instanceMatrix[3].xyz;
      float swing=sin(dot(anchor.xz,vec2(.293,.18))+elapsed*2.27);
      transformed.x+=uv.y*uv.y*(.14*swing+.04*sin(3.1*elapsed+anchor.x));
      transformed.z+=uv.y*.078*swing;
    `);
  };
  const tuft=new T.PlaneGeometry(2.29,1.21,1,1);tuft.translate(0,.58,0);
  const tuftMesh=new T.InstancedMesh(tuft,wheatMaterial,10240);tuftMesh.receiveShadow=true;tuftMesh.frustumCulled=false;
  tuftMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(tuftMesh);
  const fields=[],groundP=[],groundI=[],groundC=[],groundUV=[],bedRanges=[];
  // Continuous narrow earth strips and cart ruts follow all four corner heights.
  function strip(p,x0,z0,x1,z1,c,dy,steps){
    const rgb=new T.Color(c);
    for(let j=0;j<=steps;j++){
      const z=z0+(z1-z0)*j/steps;
      for(let x of [x0,x1]){
        const X=p.x+x*p.c+z*p.s,Z=p.z-x*p.s+z*p.c;
        groundP.push(X,ground(X,Z)+dy,Z);groundC.push(rgb.r,rgb.g,rgb.b);groundUV.push(X*.3,Z*.3);
      }
      const m=groundP.length/3-4;
      if(j)groundI.push(m,m+2,m+1,m+1,m+2,m+3);
    }
  }
  function position(p,x,z){const X=p.x+x*p.c+z*p.s,Z=p.z-x*p.s+z*p.c;return [X,ground(X,Z),Z];}
  function set(p,type,x=0,z=0,angle=0,dy=0,s=1){
    const [X,Y,Z]=position(p,x,z);
    const m=new T.Matrix4().makeRotationY(p.a+angle);
    m.scale(vx.set(s,s,s));m.setPosition(X,Y+dy,Z);type.items.push({x:X,y:Y,z:Z,m});
  }
  function solid(p,x,z,r,h=5){
    const X=p.x+x*p.c+z*p.s,Z=p.z-x*p.s+z*p.c;
    if(road(X,Z)>r+6)add(X,Z,r,h);
  }
  for(const p of plots){
    const w=p.w,d=p.d,start=groundI.length;
    if(p.type==='wheat'){
      const color=pick([0xd4a44c,0xcb9031,0xdaa448,0xe3b357]);
      fields.push(p);
      set(p,sheaf,w*.72,-d*.81);solid(p,w*.72,-d*.81,.83,1.62);
      for(let i=-7;i<=7;i++){
        const x=i*1.49;
        strip(p,x-.69,-15.87,x+.69,15.87,i%2?color:0xca9334,.088,21);
        strip(p,x-.722,-15.87,x-.63,15.87,0x865820,.08,21);
      }
      set(p,scarecrow,-w*.61,3.8,.17);solid(p,-w*.61,3.8,.19,2.7);
      for(let j=-5;j<=5;j++){
        if(j===0||j===1)continue;
        set(p,stoneWall,p.s>0?w:-w,j*2.54);
        solid(p,p.s>0?w:-w,j*2.54,.66,1.2);
      }
    }else if(p.type==='vines'){
      for(let i=-3;i<=3;i++){
        strip(p,i*2.39-.46,-12.31,i*2.39+.46,12.31,0x735031,.074,18);
        for(let j=-3;j<=3;j++){
          set(p,grape,i*2.39,j*3.12);
          solid(p,i*2.39,j*3.12-1.44,.14,2);
        }
      }
    }else if(p.type==='orchard'){
      for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++){
        const X=i*5.9,Z=j*5.43;
        set(p,fruitTree,X,Z,random()*TAU,0,.84+random()*.28);solid(p,X,Z,.217);
      }
    }else if(p.type==='farm'){
      set(p,pick(cottages));solid(p,6.52,-2.11,1.8,8);set(p,sheaf,-6.46,4.32);solid(p,-6.46,4.32,.94,1.66);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)solid(p,i*2.97,j*3.61,2.03,8);
      for(let s of [-1,1])solid(p,1.47*s,7.32,.14,3.61);
    }else if(p.type==='logs'){
      set(p,stack);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)solid(p,i*2.21,j*2.16,1.67,4);
    }else if(p.type==='freight'){
      set(p,wagon);for(let z of [-1.29,0,1.29])solid(p,0,z,1.08,2.83);
      solid(p,2.22,-.38,.86,1.52);solid(p,-2.17,-1.53,.36,1.14);
      for(let s of [-1,1])strip(p,s*1.19-.113,-5.97,s*1.19+.112,5.97,0x754932,.087,11);
    }else if(p.type==='wall'){
      for(let i=-3;i<=3;i++){set(p,stoneWall,0,i*2.54);solid(p,0,i*2.54,.67,1.18);}
    }else{set(p,post);solid(p,0,0,.253,3.14);}
    if(start<groundI.length)bedRanges.push({x:p.x,z:p.z,start,end:groundI.length});
  }
  for(const k of kinds)if(k.items.length)for(const part of k.parts){
    const m=new T.InstancedMesh(part.g,materials[part.key],k.items.length);
    m.name=k.name;m.castShadow=true;m.receiveShadow=true;m.count=0;m.frustumCulled=false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);part.mesh=m;root.add(m);
  }
  const bed=new T.BufferGeometry();
  for(const [name,data,width] of [['position',groundP,3],['color',groundC,3],['uv',groundUV,2]])bed.setAttribute(name,new T.Float32BufferAttribute(data,width));
  bed.setIndex(groundI);bed.computeVertexNormals();
  const furrows=new T.Mesh(bed,materials.neutral);furrows.receiveShadow=true;root.add(furrows);
  const fullBed=bed.index.array.slice();bed.index.setUsage(T.DynamicDrawUsage);
  const previous=new T.Vector3(1e5,1e5,1e5);
  function update(t,cam){
    wind.value=t;
    const p=cam?.position??cam;if(!p||previous.distanceToSquared(p)<6.25)return;
    previous.copy(p);
    for(const k of kinds){
      let n=0;
      for(const item of k.items){
        if((item.x-p.x)**2+(item.y-p.y)**2+(item.z-p.z)**2>k.range*k.range)continue;
        for(const part of k.parts)part.mesh.setMatrixAt(n,item.m);
        n++;
      }
      for(const part of k.parts)if(part.mesh){
        part.mesh.count=n;part.mesh.visible=n>0;part.mesh.instanceMatrix.needsUpdate=true;
      }
    }
    let n=0;
    for(const f of fields){
      if((p.x-f.x)**2+(p.z-f.z)**2+p.y**2>145**2)continue;
      if(!f.grain){
        f.grain=[];
        const seed=rng((f.x*313+f.z*93)|0);
        for(let i=-5;i<=5;i++)for(let j=-21;j<=21;j++){
          const X=i*1.93+seed()*.3,Z=j*.724+seed()*.23,[x,y,z]=position(f,X,Z);
          for(let angle of [0,PI*.426]){
            const m=new T.Matrix4().makeRotationY(f.a+angle+seed()*.179);
            m.scale(vx.set(1,.83+seed()*.32,1));m.setPosition(x,y,z);f.grain.push(m);
          }
        }
      }
      for(const m of f.grain)if(n<10240)tuftMesh.setMatrixAt(n++,m);
    }
    tuftMesh.count=n;tuftMesh.visible=n>0;tuftMesh.instanceMatrix.needsUpdate=true;
    let length=0;
    if(p.y<650)for(const r of bedRanges)if((p.x-r.x)**2+(p.z-r.z)**2<610**2){
      bed.index.array.set(fullBed.subarray(r.start,r.end),length);length+=r.end-r.start;
    }
    bed.setDrawRange(0,length);bed.index.needsUpdate=true;furrows.visible=length>0;
  }
  update(0,{x:0,y:5,z:4690});
  return {root,update,plots};
}




