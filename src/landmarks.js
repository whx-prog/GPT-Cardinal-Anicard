import * as T from 'three'
import {sites, shrines, road, rng} from './atlas.js'
const {PI,sin,cos,abs,min,max,atan2,hypot}=Math,TAU=PI*2;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const nut=0x89502f,dark=0x522f1d,oak=0xb97645,tar=0x352829,linen=0xf5dfae,umber=0x64351b;
const cold=0xb5c5c3,rock=0xa39e92,marble=0xffefd2,slate=0x335168,oxide=0x487475;
const brass=0xbe8138,gold=0xffc869,scarlet=0x952638,ink=0x202b39,cyan=0x76f2e9,orange=0xff9538;

// Bake static objects per site and material, retaining local coordinates so
// fine trim and cloth stay stable at the edges of the world.
export function buildLandmarks(scene,ground,addCollider,materials) {
  const atlas=new T.Group();atlas.name='Waypoints';scene.add(atlas);
  const finishes={},swatch=new Map(),actors=[],lod=[];
  function surface(key,base,tile,gain,properties={}){
    const m=base&&materials[base]?materials[base].clone():new T.MeshStandardMaterial();
    Object.assign(m,{vertexColors:true,roughness:.84,side:T.DoubleSide},properties);
    finishes[key]={m,tile,gain};
  }
  surface('w','wood',2.3,2.12);surface('s','stone',3.45,2.72);surface('k','rock',3.25,1.52);
  surface('r','tile',3.01,2.25);surface('p','plaster',2.8,1.36);surface('d','paving',3.1,1.55);
  surface('t','bark',2.1,1.38);surface('c',null,1,1);surface('m',null,1,1,{roughness:.369,metalness:.63});
  surface('v',null,1,1,{roughness:.193,metalness:.28,emissive:new T.Color(0x2a1409)});
  finishes.l={m:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),tile:1,gain:2.15};
  const primitives=new Map();
  const unitBox=new T.BoxGeometry(),rockShape=new T.DodecahedronGeometry(1),jagged=new T.IcosahedronGeometry(1),gem=new T.OctahedronGeometry(1);
  const sphere=new T.SphereGeometry(1,11,7),tiny=new T.SphereGeometry(1,7,4);
  const Y=V(0,1,0),up=new T.Quaternion(),tr=new T.Matrix4(),nr=new T.Matrix3(),v=V(),n=V();
  const angle=(rx=0,ry=0,rz=0)=>new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
  function stock(key,build) {
    if(!primitives.has(key))primitives.set(key,build());
    return primitives.get(key)
  }
  function cylinder(segments=12,ratio=1){
    return stock('cy'+segments+'_'+ratio,()=>new T.CylinderGeometry(ratio,1,1,segments));
  }
  function hue(c){
    if(c.isColor)return c;
    if(!swatch.has(c))swatch.set(c,new T.Color(c));
    return swatch.get(c)
  }
  function tint(c,k){return hue(c).clone().multiplyScalar(k)}
  const makeBatch=parent=>({parent,buffers:new Map()});
  function stream(batch,key){
    const data=batch.buffers;
    if(!data.has(key))data.set(key,{p:[],n:[],uv:[],c:[],i:[]});
    return data.get(key);
  }
  function bake(batch) {
    for(const [key,b] of batch.buffers){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
      g.setIndex(b.i);g.computeBoundingSphere();
      const mesh=new T.Mesh(g,finishes[key].m);
      mesh.castShadow=key!=='l'&&key!=='v';mesh.receiveShadow=key!=='l';
      batch.parent.add(mesh)
    }
    batch.buffers.clear()
  }
  let frame=new T.Matrix4(),bucket,extras,root,group,site,rand;
  function emit(shape,key,color,x,y,z,w,h,d,rotation=up) {
    const b=stream(bucket,key),src=shape.attributes,first=b.p.length/3;
    const {tile,gain}=finishes[key],c=hue(color),size=src.position.count;
    tr.compose(V(x,y,z),rotation,V(w,h,d)).premultiply(frame);nr.getNormalMatrix(tr);
    const round=shape.type==='CylinderGeometry';
    for(let i=0;i<size;i++){
      n.fromBufferAttribute(src.normal,i);v.fromBufferAttribute(src.position,i);
      let u=src.uv.getX(i),q=src.uv.getY(i);
      const shadow=(.89+.11*min(1,max(-1,2*v.y)));
      if(round&&abs(n.y)<.97){u*=w*TAU;q*=h}
      else if(abs(n.z)>.72){u*=w;q*=h}
      else if(abs(n.y)>.69){u*=w;q*=d}
      else {u*=d;q*=h}
      v.applyMatrix4(tr);n.applyNormalMatrix(nr);
      const lum=gain*shadow*(key==='l'?1:.77+.23*min(1,max(0,v.y)*1.7));
      b.p.push(v.x,v.y,v.z);b.n.push(n.x,n.y,n.z);
      b.uv.push(u/tile,q/tile);b.c.push(c.r*lum,c.g*lum,c.b*lum);
    }
    if(shape.index){const index=shape.index.array;for(let i=0;i<index.length;i++)b.i.push(index[i]+first)}
    else for(let i=0;i<size;i++)b.i.push(i+first);
  }
  function sheet(key,color,points){
    const b=stream(bucket,key),first=b.p.length/3,{gain,tile}=finishes[key],rgb=hue(color);
    const p=points.map(q=>V(...q).applyMatrix4(frame));
    const tangent=p[1].clone().sub(p[0]).normalize();
    const norm=tangent.clone().cross(p[2].clone().sub(p[0])).normalize();
    const binormal=norm.clone().cross(tangent);
    for(let i=0;i<p.length;i++){
      const pt=p[i],dir=pt.clone().sub(p[0]);
      b.p.push(pt.x,pt.y,pt.z);b.n.push(norm.x,norm.y,norm.z);
      b.uv.push(dir.dot(tangent)/tile,dir.dot(binormal)/tile);
      b.c.push(rgb.r*gain,rgb.g*gain,rgb.b*gain);
      if(i>=2)b.i.push(first,i-1+first,i+first)
    }
  }
  const box=(key,c,x,y,z,w,h,d,ry=0,rx=0,rz=0)=>emit(unitBox,key,c,x,y,z,w,h,d,angle(rx,ry,rz));
  const cyl=(key,c,x,y,z,r,h,k=1,segments=16)=>emit(cylinder(segments,k),key,c,x,y,z,r,h,r);
  function ring(key,c,x,y,z,r,thickness,rx=0,ry=0,rz=0) {
    const ratio=+(thickness/r).toFixed(3);
    const shape=stock('ring'+ratio,()=>new T.TorusGeometry(1,ratio,7,36));
    emit(shape,key,c,x,y,z,r,r,r,angle(rx,ry,rz));
  }
  const ball=(key,c,x,y,z,r,h=r,d=r,hi=false)=>emit(hi?sphere:tiny,key,c,x,y,z,r,h,d);
  function beam(key,c,a,b,r,ratio=1,segments=7,rect=false) {
    const p=V(...a),q=V(...b),h=p.distanceTo(q);if(h<.0001)return;
    const rot=new T.Quaternion().setFromUnitVectors(Y,q.clone().sub(p).normalize());
    p.lerp(q,.5);emit(rect?unitBox:cylinder(segments,ratio),key,c,p.x,p.y,p.z,r,h,r,rot)
  }
  const post=(key,c,a,b,w)=>beam(key,c,a,b,w,1,4,true);
  function rope(key,c,pts,r,k=1){for(let i=1;i<pts.length;i++)beam(key,c,pts[i-1],pts[i],r,k,6)}
  function local(x,y,z,theta,fn) {
    const before=frame;
    frame=new T.Matrix4().makeRotationY(theta);frame.setPosition(x,y,z);frame.premultiply(before);
    fn();frame=before;
  }
  function detail(fn){const prev=bucket;bucket=extras;fn();bucket=prev}
  function animated(x,y,z,tilt,build,animate){
    const moving=new T.Group();
    const world=new T.Matrix4().makeRotationY(tilt);world.setPosition(x,y,z);world.premultiply(frame);
    world.decompose(moving.position,moving.quaternion,moving.scale);
    const fixed=frame,last=bucket;bucket=makeBatch(moving);frame=new T.Matrix4();
    build();bake(bucket);frame=fixed;bucket=last;
    last.parent.add(moving);const start=moving.quaternion.clone(),origin=moving.position.clone();
    actors.push({root,group,animate:t=>{moving.quaternion.copy(start);moving.position.copy(origin);animate(moving,t)}});
  }
  function obstacle(x,z,r,h=8){
    const p=V(x,0,z).applyMatrix4(frame);
    const radius=min(r,abs(p.x)-3.1,abs(p.z)-3.1,road(site.x+p.x,site.z+p.z)-1.65);
    if(radius>.09)addCollider(site.x+p.x,site.z+p.z,radius,h);
  }
  function footprint(w,d,h){
    const r=min(w,d)*.28;
    for(let x of [-1,1])for(let z of [-1,1])obstacle(x*(w/2-r),z*(d/2-r),r*1.18,h);
    obstacle(0,0,min(w,d)*.493,h);
  }
  function pin(x,z,fn,theta=atan2(-x,-z)){
    const y=ground(site.x+x,site.z+z)-root.position.y;
    local(x,y,z,theta,fn);
  }
  const good=(x,z,r)=>abs(x)>r+3.08&&abs(z)>r+3.08&&road(site.x+x,site.z+z)>r+1.98&&shrines.every(s=>hypot(s.x-site.x-x,s.z-site.z-z)>r+11);
  function rubble(c,x,y,z,r,h,d){
    emit(rockShape,'k',c,x,y,z,r,h,d,angle(rand()*.6,rand()*6,rand()*.44));
  }
  function crate(x,z,size=.87){
    local(x,0,z,.31*rand(),()=>{
      box('w',oak,0,size/2,0,size,size,size);
      for(const s of [-1,1]){
        for(const y of [.05,size-.05])box('w',dark,0,y,s*size*.51,size+.044,.099,.062);
        post('w',nut,[-size*.44,.085,s*size*.525],[size*.44,.91*size,s*size*.525],.08);
        for(const a of [-1,1])box('w',dark,s*size*.47,size/2,a*size*.511,.071,size,.074);
      }
    })
  }
  function barrel(x,z,s=1){
    for(let a of [.24,.72])cyl('w',oak,x,a*s,z,(a>.5?.385:.327)*s,.476*s,a>.5?.85:1.18,12);
    for(let a of [.096,.345,.629,.874])cyl('m',ink,x,s*a,z,s*(a>.18&&a<.81?.381:.35),s*.057,1,12);
    cyl('w',nut,x,.952*s,z,.322*s,.027,1,12)
  }
  function lamp(x,y,z,s=1){
    cyl('m',tar,x,y+.183*s,z,.194*s,.19*s,.25,6);
    cyl('l',0xffb25d,x,y,z,.112*s,.273*s,1,6);
    cyl('m',tar,x,y-.156*s,z,.134*s,.079*s,1,6);
    for(const a of [-1,1])box('m',tar,x+.089*s*a,y,z+.064*s,.024*s,.31*s,.024*s)
  }
  function fire(x,y,z,s=1){
    cyl('m',ink,x,y+.115*s,z,.462*s,.24*s,1.34,10);
    cyl('l',0xff7724,x,y+.258*s,z,.55*s,.022*s,1,10);
    animated(x,y+.247*s,z,0,()=>{
      for(let k=0;k<13;k++){
        const a=TAU*k/13,q=s*rand()*.369;
        beam('l',k%3===0?0xff6831:0xffba4a,[q*sin(a),0,q*cos(a)],[q*.71*sin(a+.48),s*(.47+rand()*.87),q*.52*cos(a)],.201*s,.02,6);
      }
    },(m,t)=>{m.scale.y=.89+.17*sin(t*13)+.067*cos(t*25);m.rotateY(t*.7)})
  }
  function banner(x,y,z,s,c){
    cyl('m',brass,x,y,z,.052,s*2.76,.75,8);
    beam('m',gold,[x-.72*s,y+s,z],[x+.72*s,y+s,z],.048);
    emit(gem,'m',gold,x,y+s*1.58,z,.128,.302,.128);
    animated(x,y+.932*s,z,0,()=>{
      sheet('c',c,[[-.548*s,0,0],[.548*s,0,0],[.515*s,-1.319*s,.057],[0,-1.774*s,.091],[-.515*s,-1.319*s,.057]]);
      for(const j of [-1,1]){
        post('c',gold,[.481*j*s,0,.017],[.472*j*s,-1.303*s,.078],.042);
        post('c',gold,[.481*j*s,-1.303*s,.078],[0,-1.71*s,.106],.042);
      }
      for(const dz of [-1,1])sheet('c',linen,[[0,-.286*s,.076*dz],[.218*s,-.73*s,.076*dz],[0,-1.286*s,.142*dz],[-.218*s,-.73*s,.076*dz]]);
    },(m,t)=>{m.rotateX(.12+.097*sin(t*2.93+x)+.031*cos(t*6))})
  }
function windowAt(x,y,z,w=1,h=1.48){
    box('w',dark,x,y,z,w+.224,h+.217,.133);
    box('v',0xdfa35e,x,y,z+.079,w,h,.048);
    for(let a of [-1,1]){
      box('w',nut,x+a*(w*.5+.046),y,z+.12,.088,h+.26,.097);
      box('w',oak,x,y+a*(h*.5+.059),z+.118,w+.329,.099,.18);
      box('m',ink,x,y+h*.156*a,z+.107,w,.027,.034);
    }
    box('w',dark,x,y,z+.106,.056,h,.054);
  }
  function framedDoor(x,y,z,w=1.41,h=2.32){
    local(x,y,z,0,()=>{
      box('w',dark,0,h/2,0,w+.229,h,.221);
      for(let i=0;i<7;i++)box('w',i%2?nut:oak,(i-3)*w/7,h*.483,.129,w/7-.012,h*.964,.054);
      for(let a of [-1,1]){
        box('s',rock,a*(w*.5+.104),h/2,.061,.211,h,.311);
        box('m',tar,0,h*(.489+.295*a),.17,w*.992,.091,.062);
        for(let k=0;k<5;k++)ball('m',brass,w*(k-2)*.201,h*(.489+.295*a),.202,.023);
      }
      box('s',cold,0,h,.07,w+.582,.253,.419);
      ball('m',gold,w*.347,1.111,.216,.074);
      box('s',rock,0,.103,.292,w+.294,.204,.73);
    })
  }
  function gable(w,d,y,h,col){
    const a=atan2(h,w*.5),l=hypot(h,w*.5);
    for(let s of [-1,1]) {
      sheet('p',linen,[[-w*.5,y,s*d*.5],[w*.5,y,s*d*.5],[0,y+h,s*d*.5]]);
      box('r',col,w*.258*s,y+.48*h,0,l+.69,.224,d+.884,0,0,-s*a);
      box('w',dark,s*(w*.5+.261),y-.105,0,.171,.253,d+.952);
      detail(()=>{
        for(let j of [-1,1]){
          const z=j*(d*.5+.367);
          post('w',nut,[0,y+h+.056,z],[s*(w*.5+.388),y-.236,z],.226);
          post('w',dark,[s*w*.5,y-.232,z-.312*j],[0,y+h,z-.312*j],.148);
        }
        for(let k=-2;k<=2;k++)box('w',dark,s*(w*.5+.109),y-.152,k*d*.22,.541,.141,.127);
      })
    }
    box('w',dark,0,y+h+.096,0,.319,.24,d+1.123)
  }
  function cottage(floors=1,col=scarlet,barn=false){
    const w=barn?5.96:7.12,d=barn?5.4:6.03,h=3.536+(floors-1)*2.916,H=barn?2.66:3.183;
    footprint(w,d,h+H);
    box('s',rock,0,.254,0,w+.18,1.027,d+.179);
    box(barn?'w':'p',barn?nut:linen,0,(h+.53)/2,0,w,h-.53,d);
    for(let y of [.814,3.402,h])box('w',dark,0,y,0,w+.211,.246,d+.248);
    for(let s of [-1,1])for(let t of [-1,1])box('w',dark,s*w*.49,h*.509,t*d*.493,.256,h,.24);
    gable(w,d,h,H,col);
    if(!barn) {
      box('s',cold,1.976,h+1.348,-1.366,.867,H+1.248,.847);
      for(let y of [3.16,3.46])box('s',marble,1.976,h+y,-1.366,1.061,.182,1.03);
      cyl('r',scarlet,1.976,h+3.757,-1.366,.302,.521,.824,8);
    }
    const front=d/2;
    framedDoor(0,0,front,barn?2.871:1.433,barn?3.042:2.38);
    if(!barn){
      const roundY=h+H*.41;
      ring('w',nut,0,roundY,front+.142,.536,.102);
      ring('m',brass,0,roundY,front+.146,.423,.038);
      beam('v',0xb37336,[0,roundY,front+.085],[0,roundY,front+.137],.45,1,22);
      for(let a=0;a<3;a++){
        const u=.439*cos(a*PI/3),v=.439*sin(a*PI/3);
        post('w',dark,[-u,roundY-v,front+.188],[u,roundY+v,front+.188],.042)
      }
      for(let a of [-1,1]){
        box('w',dark,1.668*a,1.41,front+.907,.15,2.82,.16);
        post('w',oak,[1.668*a,2.164,front+.907],[1.032*a,2.861,front+.907],.095);
      }
      box('r',col,0,2.946,front+.723,3.979,.186,1.824,0,.284);
      box('w',nut,0,2.64,front+1.489,4.023,.19,.172);
      lamp(-1.188,2.18,front+.19,1.23);
    }
    detail(()=>{
      for(let a of [-1,1]){
        const z=a*(front+.028);
        box('w',dark,0,h+H*.491,z,.172,H,.107);
        for(let s of [-1,1]) {
          const xx=s*w*.211;
          box('w',dark,xx,h*.5+.111,z,.154,h-.182,.119);
          post('w',nut,[0,h+.06,z],[s*w*.262,h+H*.437,z],.132);
          for(let j=0;j<floors;j++)if(!barn||a<0){
            const wX=s*w*.34,y=j*2.874+2.102;
            local(wX,y,z,a<0?PI:0,()=>{
              windowAt(0,0,0,1.036,1.297);
              for(let t of [-1,1])box('w',oxide,t*.781,0,.046,.331,1.483,.09);
              box('w',oak,0,-.86,.233,1.539,.293,.569);
              for(let k=0;k<12;k++){
                const x=rand()*1.361-.681;
                ball('c',0x496938,x,-.638,.253,.163,.133,.176);
                ball('c',k%2?0xc62e44:0xe8c77c,x,-.511,.328,.068)
              }
            })
          }
        }
        if(floors===2)local(0,5.019,z,a<0?PI:0,()=>windowAt(0,0,0,1.506,1.742));
        local(a*w*.5,0,0,a*PI/2,()=>{
          for(let s of [-1,1]) {
            const x=s*d*.227;
            for(let j=0;j<floors;j++)windowAt(x,j*2.912+2.101,.017,.952,1.392);
            box('w',dark,s*d*.343,h*.517,.029,.145,h,.136);
          }
          box('w',dark,0,h*.514,.04,.121,h,.154);
          for(let i=0;i<2;i++)post('w',nut,[0,.96+i*1.31,.046],[(i===0?1:-1)*d*.176,2.683,.046],.103);
        })
      }
      barrel(w*.41,front+.54,1.067);crate(w*.308,front+.803,.663)
    });
  }
  function enclosure(x,z,sheep){
    pin(x,z,()=>{
      const r=3.163;
      for(let a of [-1,1])for(let i=0;i<4;i++){
        const s=(i-1.5)*r*.665;
        for(const [x1,z1] of [[a*r,s],[s,a*r]]){
          box('w',nut,x1,.558,z1,.143,1.229,.151);
          obstacle(x1,z1,.163,1.2);
        }
      }
      for(let a of [-1,1])for(let y of [.397,.886]) {
        box('w',oak,0,y,a*r,2*r,.124,.102);
        box('w',oak,a*r,y,0,.121,.12,2*r)
      }
      if(sheep){
        for(let i=0;i<5;i++){
          local((rand()-.5)*4,.036,(rand()-.5)*4,rand()*TAU,()=>{
            ball('c',linen,0,.637,0,.431,.427,.664,true);
            ball('c',tar,0,.827,.596,.213,.241,.279);
            for(let s of [-1,1]){
              ball('c',dark,s*.195,.918,.501,.128,.081,.095);
              for(let j of [-1,1])cyl('c',tar,.192*s,.241,.314*j,.066,.479,.87,6)
            }
            detail(()=>{for(let k=0;k<19;k++){
              const a=rand()*TAU;
              ball('c',tint(linen,.85+rand()*.27),.329*sin(a),.677+rand()*.18,.474*cos(a),.211)
            }})
          })
        }
      }else{
        box('w',dark,0,.028,0,5.996,.106,5.996);
        detail(()=>{
          for(let i=0;i<540;i++){
            const x=rand()*5.454-2.72,z=rand()*5.415-2.711,h=.709+rand()*.419,k=i%3===0?0xcd9b4a:0xffcd60;
            sheet('c',k,[[x-.034,.07,z],[x+.034,.07,z],[x+.108,h,z+.043],[x+.04,h,z+.043]]);
            emit(gem,'c',k,x+.084,h,z+.043,.039,.136,.052)
          }
        })
      }
    },0)
  }
  function windmill(granary){
    const radius=granary?3.18:2.801,y=granary?10.947:12.215;
    obstacle(0,0,radius,y+3);
    cyl('s',cold,0,y*.36-.102,0,radius,y*.72+.23,.719,16);
    cyl('p',linen,0,y*.806,0,radius*.792,y*.312,.913,16);
    for(const k of [.096,.489,.701,.773,.977])cyl('w',dark,0,y*k,0,radius*(1.071-.241*k),.28,1,16);
    cyl('r',granary?scarlet:slate,0,y+1.01,0,2.84,3.241,.01,16);
    cyl('m',brass,0,y+2.89,0,.119,1.276,.218,10);
    framedDoor(0,0,radius-.064);
    detail(()=>{
      for(let i=0;i<12;i++){
        local(0,0,0,i*TAU/12,()=>{
          box('w',nut,0,y*.825,radius*.759,.179,y*.261,.162);
          if(i%3===0)windowAt(0,y*.549,radius*.851,.663,1.343);
          post('w',nut,[0,y*.581,2.341],[0,y*.675,3.423],.159);
          box('w',oak,0,y*.716,3.319,.085,1.13,.102);
          post('w',nut,[0,y*.75,3.349],[1.674,y*.75,2.9],.101)
        })
      }
      cyl('w',oak,0,y*.668,0,3.639,.211,1,12);
      for(let k=0;k<4;k++)barrel(-1.676-k*.45,2.664-k*.56,.781+.349*rand())
    });
    const hub=y*.804;
    beam('w',dark,[0,hub,1.31],[0,hub,3.896],.313,1,10);
    animated(0,hub,3.829,0,()=>{
      for(let i=0;i<4;i++){
        const a=i*PI/2;
        const p=(x,y,z)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z];
        post('w',dark,p(0,.085,0),p(0,6.976,0),.193);
        sheet('c',linen,[p(.113,1.562,0),p(1.154,1.562,0),p(1.121,6.683,0),p(.094,6.683,0)]);
        for(let k=0;k<=9;k++){
          const y=1.56+k*.57;
          post('w',oak,p(-.092,y,.041),p(1.208,y,.048),.069)
        }
        post('w',dark,p(1.172,1.546,.039),p(1.172,6.697,.059),.084);
        sheet('c',granary?scarlet:0x3d748a,[p(.114,5.498,.021),p(1.15,5.498,.021),p(1.131,6.041,.021),p(.114,6.041,.021)])
      }
      ball('m',brass,0,0,0,.496,.496,.347,true)
    },(m,t)=>m.rotateZ(t*(granary?.27:.39)))
  }
function tower(i){
    const sea=i===21,bronze=i===8,raven=i===12,fort=i===5;
    const levels=sea?6:bronze?3:raven?5:4,h=levels*3.9,r=3.312;
    const bands=sea?scarlet:raven?slate:fort?scarlet:oxide;
    const masonry=raven?0x707986:sea?marble:cold;
    obstacle(0,0,3.251,h+3.48);
    for(let k=0;k<levels;k++){
      const y=k*3.9,R=r-k*.124;
      cyl(sea&&k%2===1?'p':'s',sea&&k%2===1?scarlet:masonry,0,y+1.894,0,R,4.105,1-.119/R,16);
      cyl('s',rock,0,y+.169,0,R+.234,.404,.96,16);
      if(k>0)for(let m=0;m<4;m++)local(0,y,0,m*PI/2+(k%2)*PI/4,()=>{
        box('v',0x392e2c,0,1.969,R-.044,.482,1.756,.147);
        detail(()=>{
          for(let a of [-1,1]){
            box('s',cold,.289*a,1.956,R+.021,.096,1.996,.188);
            box('s',cold,0,1.969+.907*a,R+.049,.872,.136,.248)
          }
          box('m',ink,0,1.94,R+.116,.042,1.716,.048)
        })
      })
    }
    cyl('s',rock,0,h-.334,0,3.28,.823,1.196,16);
    cyl('d',marble,0,h+.091,0,4.123,.259,1,16);
    for(let k=0;k<16;k++){
      local(0,h,0,k*PI/8,()=>{
        box('s',masonry,0,-.412,3.363,.527,1.404,.661,0,.362);
        if(fort||raven)box('s',k%2?rock:cold,0,.836,3.665,1.127,1.271,.621);
        else {
          box('m',brass,0,.727,3.823,.098,1.182,.103);
          post('m',brass,[0,1.297,3.823],[1.46,1.297,3.536],.095)
        }
        if(!sea&&k%2===1)post('s',rock,[0,.091-h,3.336],[0,-.819,2.912],.431)
      })
    }
    if(sea){
      cyl('m',ink,0,h+.277,0,2.263,.553);
      cyl('v',0xb6cae1,0,h+2.513,0,1.672,4.194);
      for(let k=0;k<8;k++)local(0,h,0,PI*k/4,()=>box('m',brass,0,2.667,1.94,.111,4.412,.176));
      cyl('r',scarlet,0,h+6.116,0,2.734,2.999,.022,16);
      animated(0,h+2.396,0,0,()=>{
        box('l',0xffda82,0,0,1.716,1.313,1.919,.063);
        ring('m',gold,0,0,1.8,.813,.049)
      },(m,t)=>m.rotateY(t*.9))
    }else if(bronze)armillary(0,h+4.849,0,3.82);
    else if(raven||i===18){
      cyl('w',nut,0,h+1.019,0,2.813,2.864,1,12);
      cyl('r',raven?slate:oxide,0,h+5.312,0,4.024,5.927,.008,12);
      for(let k=0;k<12;k++)local(0,h,0,k*PI/6,()=>{
        box('v',0xf1aa60,0,1.51,2.662,1.239,1.221,.285);
        box('w',dark,0,1.51,2.816,.139,1.389,.138)
      });
      cyl('m',gold,0,h+8.49,0,.168,1.773,.12,8);
    }else{
      cyl('s',rock,0,h+.687,0,1.793,1.248,1.144,10);
      fire(0,h+1.288,0,3.04)
    }
    framedDoor(0,0,r-.014,1.735,2.741);
    for(let a of [-1,1]){
      banner(1.894*a,h-2.991,3.063,1.413,bands);
      lamp(1.382*a,2.478,r-.034,1.46)
    }
    detail(()=>{barrel(-2.165,2.81);crate(2.38,2.793,1.074)});
  }
  function armillary(x,y,z,s){
    local(x,y,z,0,()=>{
      ring('m',brass,0,0,0,s,.039*s);
      ring('m',gold,0,0,0,s*.874,.021*s,PI/2.8,0,.192);
      animated(0,0,0,0,()=>{
        ring('m',gold,0,0,0,s*.737,.031*s,PI*.234);
        ring('m',brass,0,0,0,s*.696,.024*s,PI*.774);
        ring('l',cyan,0,0,0,s*.476,.007*s,0,.128);
        for(let i=0;i<10;i++)emit(gem,'m',gold,s*.552*sin(TAU*i/10),s*.552*cos(TAU*i/10),0,s*.023,s*.04,s*.03);
        emit(gem,'l',cyan,0,0,0,s*.121,s*.281,s*.121)
      },(m,t)=>{m.rotateY(t*.39);m.rotateZ(t*.16)});
      for(let i=0;i<24;i++){
        const a=i*PI/12,r=.933*s;
        beam('m',gold,[sin(a)*r,cos(a)*r,0],[sin(a)*1.056*s,cos(a)*1.056*s,0],i%3?.024*s:.051*s,.04,6)
      }
    })
  }
  function tent(col){
    const w=2.733,h=3.778,d=2.492;
    footprint(4.911,4.38,h);
    for(let a of [-1,1]){
      for(let b of [-1,1]){
        beam('w',dark,[a*w,.012,b*d],[0,h+.122,b*d],.078);
        beam('w',oak,[a*w*.787,h*.24,b*d],[a*(w+.492),0,b*(d+.183)],.026);
        cyl('w',nut,a*(w+.492),.183,b*(d+.183),.076,.434,.83,6)
      }
      for(let i=0;i<6;i++){
        const z=-d+i*d/3;
        sheet('c',i%2===0?col:tint(col,.83),[[a*w,0,z],[a*w,.017,z+d/3],[0,h,z+d/3],[0,h,z]]);
        if(i%2===0)post('c',linen,[a*w,.037,z],[0,h,z],.045)
      }
      sheet('c',linen,[[a*w,0,d],[a*.983,0,d+.279],[0,h,d]]);
      sheet('c',col,[[a*w,0,d],[a*1.69,0,d+.319],[0,h,d+.017]]);
      post('w',nut,[a*.88,.023,d+1.194],[a*.88,2.202,d+1.194],.084)
    }
    box('w',dark,0,h,0,.207,.194,d*2+.847);
    // A woven pattern follows the slope of both tent flaps.
    for(let sign of [-1,1]){
      const pt=(s,z)=>[sign*(w*(1-s)+.013),h*s,z];
      for(let i=0;i<5;i++){
        const z0=-1.951+i*.959;
        const tone=i%2?linen:0xdeb25d;
        sheet('c',tone,[pt(.213,z0),pt(.423,z0-.317),pt(.636,z0),pt(.423,z0+.317)]);
        const inset=(s,z)=>{const a=pt(s,z);a[0]+=.012*sign;return a};
        sheet('c',col,[inset(.304,z0),inset(.425,z0-.178),inset(.544,z0),inset(.425,z0+.178)])
      }
      for(let k of [.109,.141,.721,.761]){
        sheet('c',k>.71?linen:brass,[pt(k,-d),pt(k,d),pt(k+.014,d),pt(k+.014,-d)])
      }
    }
    const flag=site.i===15?0x4d678a:site.i===14?0xb63947:0x32705e;
    banner(0,h+.91,-d+.331,.706,flag);
    sheet('c',col,[[-w,0,-d],[w,0,-d],[0,h,-d]]);
    box('c',0x2a1e1c,0,.066,0,4.887,.119,4.698);
    box('c',linen,0,2.474,d+.467,2.317,.069,1.87,0,.448);
    detail(()=>{
      box('w',oak,0,.381,0,2.812,.536,.923);
      barrel(-1.811,d+.545,.831);crate(1.728,d+.598,.742);
      lamp(1.921,1.168,d+.329);
    })
  }
  function campfire(){
    cyl('k',tar,0,.035,0,1.067,.17,.92,11);
    for(let k=0;k<11;k++)rubble(rock,cos(k*TAU/11),.047,sin(k*TAU/11),.309,.308,.307);
    for(let j=0;j<5;j++){
      const a=TAU*j/5;
      beam('t',dark,[cos(a)*.682,.148,sin(a)*.682],[0,.499,0],.119)
    }
    fire(0,.219,0,1.131);obstacle(0,0,.716,1.48);
    for(let a of [-1,1]){
      post('w',nut,[1.033*a,.045,0],[a*.81,1.723,0],.133);
      beam('t',nut,[a*1.937,.22,-.938],[a*1.937,.22,.961],.222)
    }
    post('w',nut,[-1.111,1.682,0],[1.111,1.682,0],.125);
    beam('m',ink,[0,1.669,0],[0,1.216,0],.031);
    ball('m',ink,0,1.077,0,.407,.261,.407)
  }
  function mine(iron){
    const tint=iron?0x937b6e:0x7a8384;
    obstacle(0,-1.879,2.585,7.25);
    for(let side of [-1,1]){
      obstacle(side*2.58,.495,1.474,6.22);
      for(let k=0;k<6;k++){
        const x=(2.791+.517*rand())*side,y=k*1.218;
        rubble(tint,x,y,.286+rand()*.723,1.321+.765*rand(),1.324,2.252)
      }
    }
    for(let k=0;k<9;k++)rubble(tint,rand()*4.9-2.45,rand()*6.69,-2.073,2.231,2.334,2.309);
    for(let i=0;i<5;i++)rubble(tint,i*1.18-2.36,5.173+.98*rand(),1.03,1.709,1.534,2.268);
    box('c',0x131318,0,2.159,.328,4.15,4.648,.092);
    for(let s of [-1,1]){
      post('w',dark,[1.573*s,.021,2.533],[1.477*s,4.111,2.513],.387);
      post('w',nut,[1.487*s,2.661,2.557],[.463*s,3.844,2.594],.262);
      lamp(1.227*s,2.228,2.904,1.531);
      for(let i=0;i<7;i++){
        const x=(rand()*.981+1.865)*s,y=rand()*.81,z=2.713+rand()*.422;
        beam('k',tint,[x*.943,-.08,z-.263],[x,y+.091,z],.452,.635,6);
        beam('m',iron?0xcc6a45:0x388596,[x,y,z],[x+s*.182,y+.616,z+.092],.223,.817,5);
        beam('l',iron?orange:cyan,[x+s*.182,y+.616,z+.092],[x+s*.298,y+.874,z+.138],.181,.014,5)
      }
    }
    box('w',dark,0,4.152,2.556,4.929,.486,.518);
    if(iron){
      for(let s of [-1,1])box('m',ink,.471*s,.097,2.641,.081,.133,4.599);
      for(let i=0;i<7;i++)box('w',nut,0,.044,.678+i*.654,1.531,.094,.188);
      detail(()=>{
        for(let j=0;j<3;j++)box('w',oak,.032,.483+j*.222,3.612,1.162+.084*j,.206,1.461+j*.189);
        for(let s of [-1,1])for(let t of [-1,1])beam('m',tar,[s*.424,.301,3.66+t*.537],[s*.711,.301,3.66+t*.537],.277);
        for(let k=0;k<7;k++)rubble(rock,rand()-.493,1.08,3.626+rand()-.502,.242,.241,.186)
      })
    }else detail(()=>{crate(-2.926,3.287,.926);barrel(2.507,3.201,.869)});
  }
// The canopy is made of dozens of small cutout sprays. The same texture is
  // reused on ivy in the ruined gardens and on the golden orchard trees.
  function foliageMap(){
    const N=192,leafRand=rng(942),data=new Uint8Array(N*N*4);
    for(let i=0;i<231;i++){
      const a=leafRand()*TAU,r=Math.sqrt(leafRand())*78;
      const cx=96+r*sin(a),cy=96+r*cos(a),b=leafRand()*TAU;
      const l=4+leafRand()*6,w=2+leafRand()*2.75;
      const color=119+leafRand()*115;
      for(let y=-11;y<=11;y++)for(let x=-11;x<=11;x++){
        const u=(x*sin(b)+y*cos(b))/l,v=(x*cos(b)-y*sin(b))/w;
        if(abs(u)+v*v>1)continue;
        const k=4*(Math.floor(cx+x)+N*Math.floor(cy+y));
        const brightness=color*(.88+v*.26+.11*(1-u*u));
        data[k]=brightness*.986;data[k+1]=min(255,brightness);data[k+2]=brightness*.849;data[k+3]=255
      }
    }
    const tex=new T.DataTexture(data,N,N);
    tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
    return tex
  }
  surface('f',null,1,1.42,{map:foliageMap(),alphaTest:.447,roughness:.94});
  function spray(x,y,z,s,color,count=4){
    const b=stream(bucket,'f'),basis=hue(color);
    for(let k=0;k<count;k++){
      const normal=V(.52*(rand()-.5),.394+rand()*.48,rand()-.5).normalize();
      const a=TAU*k/count+rand()*.27,tilt=angle(.385+rand()*1.37,a,rand()*PI);
      const first=b.p.length/3;
      for(let [u,q] of [[0,0],[1,0],[1,1],[0,1]]){
        const p=V((u-.5)*s,(q-.5)*s,0).applyQuaternion(tilt).add(V(x,y,z)).applyMatrix4(frame);
        const lum=1.18+.262*q;
        b.p.push(p.x,p.y,p.z);b.n.push(normal.x,normal.y,normal.z);b.uv.push(u,q);
        b.c.push(basis.r*lum,basis.g*lum,basis.b*lum)
      }
      b.i.push(first,first+1,first+2,first,first+2,first+3)
    }
  }
  function tree(s=1,autumn=false,bare=false){
    const bark=bare?0x58483a:0x95644b;
    const canopy=autumn?[0xd99738,0xdf8d35,0xffd059]:[0x729b3f,0x7d9e40,0x408449];
    const count=s>1?4:3;
    obstacle(0,0,s*1.061,s*8.723);
    const trunk=[[0,-.421,0,1.03],[.173,1.539,-.243,.742],[-.31,3.512,.071,.619],[.156,5.137,.131,.416],[.675,6.813,.062,.241]];
    for(let i=1;i<trunk.length;i++){
      const p=trunk[i-1],q=trunk[i];
      beam('t',bark,p.slice(0,3).map(v=>v*s),q.slice(0,3).map(v=>v*s),p[3]*s,q[3]/p[3],11);
      ball('t',bark,q[0]*s,q[1]*s,q[2]*s,q[3]*s*1.04,q[3]*s*1.15,q[3]*s*1.042,true)
    }
    for(let k=0;k<9;k++){
      const a=TAU*k/9,x=sin(a)*s,z=cos(a)*s;
      beam('t',bark,[.08*x,1.417*s,.138*z],[x*1.193,.203*s,z*1.284],.367*s,.596);
      beam('t',bark,[x*1.193,.203*s,z*1.284],[2.147*x,-.196,2.379*z],.226*s,.093);
    }
    for(let k=0;k<(s>1?12:7);k++){
      const a=TAU*k/7+rand()*.335,x=sin(a)*s,z=cos(a)*s,h=s*(2.674+k*.308),l=2.376+rand()*1.725;
      const start=[k>9?.376*s:0,h,0],middle=[x*l*.543,h+1.618*s,z*l*.542];
      beam('t',bark,start,middle,.258*s,.715);
      for(let j=0;j<count;j++){
        const dir=a+(j-count*.5)*.437;
        const end=[middle[0]+sin(dir)*l*.406*s,middle[1]+s*(.663+rand()*1.822),middle[2]+cos(dir)*l*.451*s];
        beam('t',bark,middle,end,.127*s,.264);
        if(!bare){
          const c=canopy[(k+j)%3];
          spray(...end,(2.175+2.415*rand())*s,c,s>1?7:4);
          detail(()=>spray(end[0]+x*.416,end[1]+.461*s,end[2],2.33*s,c,4))
        }else if(j===1)emit(gem,'l',cyan,...end,.12,.311,.118)
      }
      if(s>1&&k%2===0){
        detail(()=>{
          const [x,y,z]=middle;
          const a=[x,y,z],b=[x+.163,y-1.743,z+.267],c=[x+.422,y-3.628,z+.073];
          rope('c',0x375c35,[a,b,c],.022);
          for(let n=0;n<5;n++)spray(x+.089*n,y-n*.751,z+.115,.682,0x789341,2);
          lamp(c[0],c[1]-.122,c[2],.89)
        })
      }
    }
  }

  function column(x,z,y,h,w,broken=false){
    const top=y+h;
    obstacle(x,z,w*1.17,h);
    cyl('s',rock,x,y+.135,z,w*1.49,.332,1,8);
    cyl('s',marble,x,y+.495,z,w*1.378,.37,.78,12);
    cyl('s',cold,x,y+(h+.507)*.5,z,w,h-.474,.834,12);
    if(!broken){
      cyl('s',marble,x,top-.38,z,w*1.077,.473,1.36,12);
      box('s',cold,x,top-.079,z,w*3.07,.285,w*3.07);
    }
    detail(()=>{
      for(let k=0;k<10;k++){
        const a=k*PI/5,rx=cos(a),rz=sin(a);
        beam('s',marble,[x+w*.959*rx,y+.77,z+w*.959*rz],[x+w*.781*rx,top-.482,z+w*.781*rz],w*.09,.914,6)
      }
      for(const yy of [y+.564,y+.837,top-.601])cyl('m',brass,x,yy,z,w*1.11,.083,1,12)
    })
  }
  function arch(large=false){
    const r=large?3.203:2.613,h=large?6.502:4.193,w=large?.692:.516;
    for(let s of [-1,1]){
      column(s*r,0,0,h,w);
      box('s',cold,r*s,h+.413,0,w*2.74,.913,1.566);
    }
    for(let i=0;i<15;i++){
      const a=(i+.5)*PI/15;
      box('s',i%2?cold:marble,r*cos(a),h+r*sin(a),0,.929,i===7?1.003:.691,i===7?1.465:1.139,0,0,a);
      if(i===7){
        box('m',brass,0,h+r,.778,.717,.717,.171,0,0,PI/4);
        emit(gem,'l',cyan,0,h+r,.91,.196,.336,.112)
      }
    }
    detail(()=>{
      for(let i=0;i<13;i++){
        const a=PI*(.158+.689*rand()),x=r*cos(a),y=h+r*sin(a);
        spray(x,y+.481,.107,1.269,0x598441,3);
        if(i%3===0) {
          rope('c',0x48532d,[[x,y,.527],[x-.07,y-.813,.713],[x-.266,y-2.386,.941]],.019);
          for(let j=0;j<5;j++)spray(x-.064*j,y-.443*j,.831,.562,0x72933b,2)
        }
      }
    })
  }
  function monument(i){
    const light=i===20?cyan:i===10?0x9bfea2:orange;
    for(let k=0;k<3;k++)cyl('d',cold,0,.173*k,0,3.072-.34*k,.207,1,12);
    obstacle(0,0,1.241,5.91);
    if(i===10) {
      cyl('s',rock,0,.986,0,1.278,.836,.777,10);
      armillary(0,3.977,0,2.671);
      for(let s of [-1,1])column(s*2.187,-1.008,.382,4.673,.431);
    }else if(i===7){
      cyl('s',marble,0,.892,0,1.808,.635,1.25,12);
      cyl('v',0x3ca5be,0,1.241,0,1.99,.045,1,16);
      cyl('s',rock,0,2.017,0,.626,1.713,.71,10);
      cyl('s',marble,0,2.887,0,.622,.459,1.943,10);
      for(let k=0;k<10;k++){
        const a=TAU*k/10,arc=[];
        for(let j=0;j<8;j++){
          let u=j/7,r=1.15+.659*u;
          arc.push([r*cos(a),3.092+.33*u-2.113*u*u,r*sin(a)])
        }rope('v',0x8cebff,arc,.041)
      }
    }else{
      for(let k=0;k<7;k++){
        const a=k*TAU/7,R=k===0?0:1.253,h=k===0?6.116:2.22+2.41*rand();
        const x=cos(a)*R,z=sin(a)*R;
        beam('m',i===20?slate:oxide,[x,.367,z],[1.3*x,h,1.3*z],k===0?.826:.478,.64,6);
        beam('l',light,[1.3*x,h,1.3*z],[1.5*x,h+.883,1.5*z],k===0?.532:.327,.003,6);
      }
      ring('m',gold,0,4.813,0,2.433,.081,.138,.31);
    }
    animated(0,1.322,0,0,()=>{
      for(let k=0;k<35;k++){
        const a=TAU*k/35,r=1.52+rand()*1.312;
        emit(gem,'l',light,cos(a)*r,.447+rand()*3.115,sin(a)*r,.022,.05,.022)
      }
    },(m,t)=>{m.rotateY(.276*t);m.position.y+=.34*sin(t*1.83)})
  }
  function grave(iron){
    const h=iron?3.956:3.103;
    obstacle(0,0,1.147,h+1.522);
    box('s',rock,0,.266,0,2.179,.61,2.176);
    box('s',cold,0,.788,0,1.749,.479,1.714);
    cyl('s',iron?0x626f7b:marble,0,1+h*.5,0,1.123,h,.683,4);
    emit(gem,'m',iron?ink:brass,0,h+1.157,0,.961,1.479,.961);
    ring('m',brass,0,h+1.708,0,1.377,.116);
    for(let s of [-1,1])for(let k=0;k<5;k++) {
      const L=1.987-k*.197;
      sheet('m',iron?ink:brass,[[0,h+1.581,.188],[s*L,h+2.776-k*.491,.179],[s*L*.791,h+2.014-k*.489,.219],[0,h+.871,.197]])
    }
    detail(()=>{
      for(let k=0;k<5;k++)box('m',brass,0,1.731+k*.191,.757,.297+rand()*.397,.049,.076);
      for(let s of [-1,1]){
        lamp(s*.881,.991,.829,.971);
        spray(1.09*s,.574,.63,1.21,0x628049,4)
      }
    })
  }
  function library() {
    for(let a of [-1,1])column(3.364*a,0,0,a>0?5.399:7.122,.596,a>0);
    box('s',rock,0,2.456,-.471,6.319,5.15,1.305);
    box('w',dark,0,2.326,.243,5.265,4.636,.581);
    for(let k=-2;k<=2;k++)box('w',nut,k*1.324,2.471,.541,.109,4.759,.342);
    for(let k=0;k<=6;k++)box('w',oak,0,.258+.73*k,.561,5.561,.113,.691);
    obstacle(0,0,2.661,5);
    detail(()=>{
      const colors=[0x6b3126,0x7d6445,0x436356,0xa64034,0x2d3c49,0xc4a45a];
      for(let i=0;i<4;i++)for(let k=0;k<6;k++){
        let x=i*1.326-2.536;
        for(let j=0;j<8;j++){
          const h=.343+.235*rand(),w=.104+rand()*.037;
          box('c',colors[Math.floor(rand()*6)],x,.329+.73*k+h*.5,.668,w,h,.348,0,0,.028*rand());
          box('m',brass,x,.419+.73*k,.845,w*.96,.029,.011);
          x+=w+.008;
        }
      }
      for(let i=0;i<11;i++)rubble(cold,rand()*7-3.5,.31,1.187+rand()*1.931,.42,.537,.722)
    })
  }


  function dryDock(){
    const water=0x296379;
    box('w',dark,0,.191,0,7.181,.641,5.621);
    for(let i=-8;i<=8;i++)box('w',i%3===0?oak:nut,i*.419,.497,0,.404,.154,5.579);
    for(let a of [-1,1])for(let s of [-1,1]){
      cyl('t',dark,3.413*a,.835,2.56*s,.183,2.036,.926,8);
      for(let i=0;i<4;i++)cyl('c',linen,3.413*a,1.228+i*.067,2.56*s,.198,.041,.988,8)
    }
    footprint(6.91,5.487,2.2);
    for(let s of [-1,1]){
      const bulwark=[];
      for(let j=0;j<=12;j++){
        const a=PI*j/12,x=-3.391*cos(a),z=1.313*sin(a),y=1.707+.661*cos(a)**4;
        bulwark.push([x,y,z*s]);
        if(j<12)continue;
        for(let k=0;k<12;k++){
          const p=bulwark[k],q=bulwark[k+1];
          const low=m=>[m[0]*.863,.653,m[2]*.571];
          sheet('w',nut,[low(p),p,q,low(q)]);
          post('w',dark,p,q,.176);
          post('w',oak,low(p),p,.118)
        }
      }
      rope('c',linen,[[s*3.311,2.294,0],[s*1.587,4.711,.209],[0,9.722,0]],.031);
    }
    beam('w',oak,[0,.637,0],[0,10.746,0],.147,.488,9);
    banner(0,10.731,0,.74,water);
    for(let i=0;i<2;i++){
      const w=i===0?2.847:2.117,y=i===0?3.484:6.874;
      post('w',dark,[-w,y+2.948,0],[w,y+2.948,0],.128);
      for(let j=0;j<11;j++){
        const a=j/11,b=(j+1)/11;
        const p=(s,u)=>[s*w*(.909+.061*u),y+u*2.873,.228+.431*sin(u*PI)];
        sheet('c',j===1?water:linen,[p(-1,a),p(1,a),p(1,b),p(-1,b)])
      }
      sheet('c',water,[[-.52,y+1.663,.732],[0,y+2.215,.731],[.52,y+1.663,.732],[0,y+.716,.731]])
    }
    detail(()=>{barrel(2.001,3.017,1.21);crate(-2.106,3.341,.998);lamp(-3.413,2.026,2.537,1.244)})
  }
  function signalCart(){
    footprint(2.834,3.546,2.78);
    box('w',dark,0,1.096,0,2.723,.234,3.348);
    for(let a of [-1,1]){
      for(let y of [1.326,1.567,1.82])box('w',nut,a*1.279,y,0,.119,.217,3.342);
      for(let s of [-1,1]){
        const x=a*1.321,z=1.047*s;
        ring('w',dark,x,.711,z,.62,.112,0,PI*.5);
        for(let k=0;k<6;k++)post('w',oak,[x,.731,z],[x,.731+.639*sin(k*PI/3),z+.629*cos(k*PI/3)],.068);
        ball('m',brass,x,.731,z,.168)
      }
    }
    for(let k=0;k<5;k++)beam('t',nut,[rand()*1.521-.76,1.572+rand()*.286,-1.897],[rand()*1.641-.82,1.46+rand()*.329,1.841],.187,.93,9);
  }
  function crossbridge(){
    footprint(2.09,5.35,1.2);
    for(let s of [-1,1]){
      const path=[];
      for(let j=0;j<12;j++){
        const z=(j-5.5)*.446,y=1.576-.411*cos(z*.681);
        path.push([s*1.223,y,z]);
        if(j%2===0)beam('w',oak,[s*1.223,y-1.061,z],[s*1.223,y,z],.057);
        if(s===1)box('w',j%2?nut:oak,0,y-1.099,z,2.483,.171,.409);
      }
      rope('c',linen,path,.041);
      for(let side of [-1,1])cyl('w',nut,side*1.219,1.299,s*2.579,.169,2.839,.991,9)
    }
  }
  // Four diagonal plots keep both central paths and the chest interaction
  // point clear. Where a road crosses a plot, use the widest free corner.
  function plots(big) {
    const list=[];
    for(let sx of [-1,1])for(let sz of [-1,1]){
      let best;
      for(const x of big?[10.749,13.391,15.891]:[7.774,8.316,8.941])for(const z of big?[10.119,12.557,14.619]:[7.772,8.414,8.881]){
        const xx=x*sx,zz=z*sz;
        let clearance=min(x-3.18,z-3.18,road(site.x+xx,site.z+zz)-1.711);
        for(let s of shrines)clearance=min(clearance,hypot(site.x+xx-s.x,site.z+zz-s.z)-12.11);
        const score=clearance-.14*abs(x-z)-.18*max(0,hypot(x,z)-(big?18.9:11.77));
        if(!best||score>best.score)best={x:xx,z:zz,score,clearance}
      }
      list.push(best)
    }
    return list.sort((a,b)=>b.score-a.score)
  }
  function setup(){
    const {i,type}=site;
    const big=type==='farm'||type==='ruin',plotsForSite=plots(big);
    const [main,other,last,tail]=plotsForSite;
    function lay(q,r,fn,facing=true){
      if(q.clearance<r)return false;
      pin(q.x,q.z,fn,facing?atan2(-q.x,-q.z):0);return true
    }
    switch(type){
      case 'farm':
        lay(main,4.413,()=>cottage(i===23?2:1,i===13?slate:scarlet));
        if(i===23)lay(other,4.063,()=>cottage(1,0x586047,true));
        else if(other.clearance>4.59)enclosure(other.x,other.z,i===13);
        if(i===0&&last.clearance>4.27)enclosure(last.x,last.z,true);
        else lay(last,2.033,()=>tree(.948,i===23));
        lay(tail,2.271,signalCart);
        for(let sx of [-1,1])for(let sz of [-1,1]){
          const x=sx*6.781,z=sz*17.147;
          if(good(x,z,1.111))pin(x,z,()=>tree(.53,i===23))
        }
        break;
      case 'mill':
        lay(main,3.61,()=>windmill(i===16));
        lay(other,2.317,signalCart);
        lay(last,1.972,()=>tree(.793,true));
        break;
      case 'camp':
        lay(main,3.101,()=>tent(i===2?oxide:i===14?scarlet:slate));
        if(!lay(other,1.24,campfire)){
          const x=main.x*.629,z=main.z*.629;
          if(good(x,z,1.08))pin(x,z,campfire)
        }
        lay(last,2.17,i===14?crossbridge:i===15?()=>tent(0x89542f):signalCart);
        break;
      case 'cave':
        lay(main,3.83,()=>mine(i===11));
        lay(other,2.15,signalCart);
        lay(last,1.225,campfire);
        break;
      case 'tower':
        lay(main,3.811,()=>tower(i));
        lay(other,1.923,()=>tree(i===8?.727:.894,i===18,i===12));
        lay(last,1.699,i===5?campfire:signalCart);
        break;
      case 'grove':
        lay(main,2.356,i===3?()=>tree(1.886):()=>monument(i));
        lay(other,2.212,i===3?()=>monument(i):()=>tree(1.32,false,i===20));
        lay(last,1.243,()=>column(0,0,0,3.11,.701,true));
        break;
      case 'ruin':
        lay(main,4.492,i===17?library:i===22||i===19?()=>grave(i===22):()=>arch(true));
        lay(other,4.121,i===7?()=>monument(i):()=>arch(false));
        lay(last,3.911,i===9?()=>arch(false):i===17?()=>monument(i):()=>tree(1.11,false,i===22));
        lay(tail,2.138,()=>column(0,0,0,5.71,.798,true));
        for(const x of [-19.9,-6.49,6.49,19.9])for(let z of [-13.8,-7.1,7.1,13.8]) {
          if(!good(x,z,1.64)||hypot(x,z)>24.52||plotsForSite.some(a=>hypot(a.x-x,a.z-z)<5.39))continue;
          pin(x,z,()=>{
            if(i===19||i===22){
              const h=1.459+rand()*1.869;
              box('s',rock,0,.156,0,1.487,.457,1.334);
              box('s',cold,0,.5*h,0,.859,h,.541,0,.107*rand());
              cyl('m',brass,0,h,0,.484,.123,1,8);
              obstacle(0,0,.655,h)
            }else column(0,0,0,i===9?6.294:1.849+rand()*3.172,.541,i!==9||rand()>.741)
          })
        }
        break;
      case 'pier':
        lay(main,3.996,dryDock);
        lay(other,2.919,()=>tent(0x377694));
        lay(last,1.273,()=>{barrel(.381,0);crate(-.479,.326);obstacle(0,0,.738,1)});
        break;
    }
    // Props at the entrance stay low and offset from the road to keep a clear
    // view of the point of interest even when approached on foot.
    for(let j=0;j<(big?39:15);j++){
      const a=rand()*TAU,r=(big?16:11)+(big?8:4)*rand(),x=r*sin(a),z=r*cos(a);
      if(!good(x,z,1.527)||plotsForSite.some(p=>hypot(x-p.x,z-p.z)<4.811))continue;
      pin(x,z,()=>detail(()=>{
        const s=.21+rand()*.53;
        rubble(tint(rock,.65+rand()*.73),0,-.044,0,s*.96,s*.474,s);
        if(type!=='cave'||rand()>.7)spray(.258,.26,.229,1.211+rand()*.65,0x728642,3)
      }))
    }
  }
  for(const s of sites) {
    site=s;rand=rng(61591+site.i*407);
    root=new T.Group();root.name=site.name;root.position.set(site.x,ground(site.x,site.z),site.z);
    group=new T.Group();group.name='Fittings';
    root.add(group);atlas.add(root);
    bucket=makeBatch(root);extras=makeBatch(group);
    const center=root.position.clone();center.y+=5;
    lod.push({root,group,center,wide:site.type==='tower'||site.type==='mill'});
    setup();
    bake(bucket);bake(extras);
  }
  for(const shape of [unitBox,rockShape,jagged,gem,sphere,tiny,...primitives.values()])shape.dispose();
  return {
    root:atlas,
    update(t,cam){
      for(let item of lod) {
        const d2=item.center.distanceToSquared(cam.position);
        item.root.visible=d2<(item.wide?870**2:674**2);
        item.group.visible=d2<130**2;
      }
      for(let motion of actors)if(motion.root.visible)motion.animate(t)
    }
  }
}