import {farmAt} from './wayside.js'
import * as T from 'three'
import {V,PI,TAU,sin,cos,hypot,abs,min,max,sqrt,pow,clamp,mix,smooth,rng,noise,forest,townDist,lake,road,ground,batch,reserve} from './land.js'
const key=(x,z)=>x+4096*z
function leaf(tex,time,sway=.06){
 let mat=new T.MeshStandardMaterial({map:tex,roughness:.92,side:T.DoubleSide,alphaTest:.39})
 mat.onBeforeCompile=s=>{
 s.uniforms.tick=time
 s.vertexShader='uniform float tick;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vec3 base=(instanceMatrix*vec4(position,1.)).xyz;
 float gust=sin(base.x*.22+base.z*.34+tick*1.93)+.48*sin(base.x*1.74+tick*3.13);
 transformed.x+=${sway}*gust*uv.y*uv.y;
 `)
 s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;','normal=mix(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),.42);'))
 }
 mat.customProgramCacheKey=()=>''+sway;return mat
}
function lodTree(pine){
 const c=document.createElement('canvas');c.width=192;c.height=256
 const q=c.getContext('2d'),r=rng(55)
 q.fillStyle='#3c2d1f';q.fillRect(92,69,8,187)
 q.lineCap='round'
 function lump(x,y,s,color){
 q.fillStyle=color;q.beginPath();q.ellipse(x,y,s,s*.72,0,0,TAU);q.fill()
 }
 if(pine){
  for(let i=0;i<550;i++){
  let j=1-i/550,w=(j*.93+.05)*(r()-.5)*132,x=96+w,y=5+201*j+abs(w)*.37
  let l=30+24*r()-j*14
  q.strokeStyle='hsl(98,16%,'+l+'%)';q.lineWidth=r()*6+.5
  q.beginPath();q.moveTo(96,y-abs(w)*.42);q.lineTo(x,y);q.stroke();lump(x,y,1+r()*6,q.strokeStyle)
  }
 }else{
 for(let i=0;i<27;i++){
 let a=r()*TAU,d=r()*72,x=96+d*cos(a),y=87+d*sin(a)
 q.strokeStyle='#523728';q.lineWidth=3;q.beginPath();q.moveTo(96,201);q.lineTo(x,y);q.stroke()
 }
 for(let i=0;i<120;i++){
 let a=r()*TAU,d=r()**.47*66,x=96+d*cos(a),y=81+d*sin(a),v=76-y*.21+r()*10
 lump(x,y,16,'hsl(69,32%,'+v*.7+'%)')
 for(let j=0;j<36;j++)lump(x+r()*38-19,y+r()*32-18,2+r()*6,'hsl(70,27%,'+(v+r()*13)+'%)')
 }}
 let tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;let material=new T.MeshLambertMaterial({map:tx,alphaTest:.41,side:T.DoubleSide})
 material.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=normalize(vec3(position.x*.75,1.,0.));');s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''))}
 return material
}
function recycle(obj){
 obj.traverse(o=>{if(o.isInstancedMesh)o.dispose()})
 obj.removeFromParent()
}
function card(bend){
 const g=new T.PlaneGeometry(1,1,2,3),p=g.attributes.position
 for(let i=0;i<p.count;i++){let v=p.getY(i)+.5;p.setZ(i,bend*v*v+.16*p.getX(i)**2)}
 g.computeVertexNormals();return g
}
// Far groves are kept as irregular masses under the higher resolution rings of trees.
function horizonForest(scene){
 const crowns=new T.IcosahedronGeometry(1,0),p=crowns.attributes.position,tones=[]
 for(let i=0;i<p.count;i++){
  let u=p.getY(i),f=1.-.46*u,k=.51+.45*u
  p.setXYZ(i,p.getX(i)*f,u,p.getZ(i)*f);tones.push(k,k,k)
 }
 crowns.setAttribute('color',new T.Float32BufferAttribute(tones,3))
 const mat=new T.MeshLambertMaterial({vertexColors:true})
 const r=rng(92036),tiles=[]
 for(let x=-4800;x<4800;x+=480)for(let z=-4800;z<4800;z+=480){
  if(hypot(x+240,z+240)>5210)continue
  let buf=[]
  for(let j=0;j<27;j++)for(let k=0;k<27;k++){
   let a=x+(j+r())*17.7778,b=z+(k+r())*17.7778,f=forest(a,b)
   if(r()>.073+f*1.47+.31*smooth(.32,.91,noise(a*.013,b*.016))||a*a+b*b>24862000||farmAt(a,b)||reserve(a,b)||lake(a,b)<1.05||road(a,b)<8.8)continue
   let y=ground(a,b),h=(5+r()*6)*(1+f*.43),w=h*(.67+.37*r()),pine=b<-3000||y>47
   let col=new T.Color().setHSL(pine?.27+r()*.056:.198+r()*.071,.24+r()*.28,.27+r()*.18)
   buf.push([a,y+h*.56,b,w,h*(pine?1.27:1),w,r()*TAU,col])
  }
  if(buf.length)tiles.push({x:x+240,z:z+240,obj:batch(scene,crowns,mat,buf,false,false)})
 }
 return (p,q)=>{
  let border=[300,410,640,780][q]
  for(let a of tiles){
   let d=max(abs(p.x-a.x),abs(p.z-a.z))
   a.obj.visible=(d>border||p.y>910)&&d<max(2400,9*p.y+500)
  }
 }
}
export function flora(scene,mat,tex){
 const distant=horizonForest(scene)
 let tm={value:0},can=document.createElement('canvas');can.width=can.height=64
 let ctx=can.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'#fff');g.addColorStop(.35,'#ffffffac');g.addColorStop(1,'#ffffff00')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 const blob=new T.MeshBasicMaterial({map:new T.CanvasTexture(can),color:0x1d1b10,transparent:true,depthWrite:false,opacity:.5})
 const broad=leaf(tex.oak,tm,.018),needle=leaf(tex.spruce,tm,.022),wild=leaf(tex.bent,tm,.081),fern=leaf(tex.fern,tm,.045)
 const far=[lodTree(false),lodTree(true)],plane=new T.PlaneGeometry(),bough=card(.21),herb=card(.12)
 const trunk=new T.CylinderGeometry(.36,1,1,7),rock=new T.DodecahedronGeometry(1,0)
 const pink=new T.MeshLambertMaterial(),petal=new T.OctahedronGeometry(.865)
 const flowerColors=[0xffebbf,0xe7c4f1,0xa190ef,0xffde6b,0xffad79]
 const pool=new Map(),grassPool=new Map(),obstacles=new Map()
 function index(px,pz,r,list){
  const o={x:px,z:pz,r,h:r*1.35};list.push(o)
  for(let i=Math.floor((px-r-2)/8);i<=Math.floor((px+r+2)/8);i++)for(let j=Math.floor((pz-r-2)/8);j<=Math.floor((pz+r+2)/8);j++){
   let k=key(i,j);if(!obstacles.has(k))obstacles.set(k,[]);obstacles.get(k).push(o)
  }
 }
 function drop(entry){
  for(let o of entry.list){
  for(let i=Math.floor((o.x-o.r-2)/8);i<=Math.floor((o.x+o.r+2)/8);i++)for(let j=Math.floor((o.z-o.r-2)/8);j<=Math.floor((o.z+o.r+2)/8);j++){
   let k=key(i,j),ar=obstacles.get(k);if(ar){ar.splice(ar.indexOf(o),1);if(!ar.length)obstacles.delete(k)}
  }}
  recycle(entry.root)
 }
 const treePalette=[0xb9bd65,0xa4b663,0x95ab4d,0xa2b459,0xe4bb57,0x879b51].map(v=>new T.Color(v))
 function treeCell(ix,iz,detail){
 let id=key(ix,iz),r=rng(34237+Math.imul(id,5317)),g=new T.Group(),list=[]
 let fir=[],oak=[],bark=[],dist=[[],[]],rocks=[],shade=[],shrubs=[]
 const add=(geo,m,buf,cast=true,rec=true)=>{if(buf.length)batch(g,geo,m,buf,cast,rec)}
 for(let i=0;i<196;i++){
 let x=ix*120+(i%14+r())*120/14,z=iz*120+(Math.floor(i/14)+r())*120/14
 let f=forest(x,z),a=noise(x*.018,z*.018),test=r(),K=r(),size=r(),rot=r()*TAU,seed=r()*4294967295|0
 if(test>.052+.74*f+.35*smooth(.25,.79,a)||x*x+z*z>24878000||farmAt(x,z)||reserve(x,z)||road(x,z)<6.65||lake(x,z)<1.03)continue
 let y=ground(x,z),pine=K<.15+smooth(18,60,y)*.56+(z<-3000?.74:0),h=(pine?11:8)*(size+.82)*(.95+.32*f)
 let v=rng(seed),warm=x<-300&&z>2800,scale=h/(pine?13:9)
 let tint=treePalette[warm?4:Math.floor(v()*6)].clone().multiplyScalar(.88+v()*.41)
 if(pine)tint.setHSL(.295+v()*.061,.29,.34+v()*.11)
 if(!detail){
 for(let j=0;j<2;j++)dist[+pine].push([x,y+h*.48,z,h*(pine?.64:.82),h*1.06,h,rot+j*PI*.5,tint])
 continue
 }
 let trunkH=h*(pine?.91:.74);bark.push([x,y+trunkH*.485,z,.325*scale,trunkH*1.045,.325*scale,rot])
 index(x,z,.32*scale,list);shade.push([x,y+.14,z,h*.61,h*.61,1,rot,null,-PI/2])
 if(pine){
 for(let j=0;j<24;j++){
 let a=rot+j*2.4,u=j/24,d=(1-u*.82),k=h*d*.29
 let col=new T.Color().setRGB(.58+u*.49,.82+u*.59,.74+u*.36)
 fir.push([x+sin(a)*k*.4,y+(u*.74+.221)*h,z+cos(a)*k*.4,k*1.8,k*1.34,k,a,col,1.83+v()*.37,.09])
 }
 fir.push([x,y+h*.89,z,h*.21,h*.29,h*.22,rot,new T.Color(0xcaffbf)])
 }else{
 for(let j=0;j<11;j++){
 let a=rot+j*2.4,u=j/11,d=(1-u*.77)*h*.267,h1=h*(.59+u*.29),y0=y+h*(.24+u*.33)
 let px=x+d*sin(a),pz=z+d*cos(a),k=h*(.275+.13*v())
 bark.push([mix(x,px,.5),.5*(y0+y+h1),mix(z,pz,.5),.135*scale,hypot(d,y+h1-y0),.135*scale,a,null,Math.atan2(d,y+h1-y0)])
 for(let m=0;m<3;m++){
 let col=tint.clone().multiplyScalar(1.52+u*.95+v()*.72)
 if(!warm)col.b*=1.42
 oak.push([px,y+h1,pz,k,k,k,a+2.1*m,col,m===1?1.4:1.13*v(),v()-.5])
 }}
 }
 }
 let sr=rng(id*17321+31)
 for(let i=0;i<(detail?86:18);i++){
 let x=(ix+sr())*120,z=(iz+sr())*120,y=ground(x,z),s=.3+sr()**2*(i<18?2.3+smooth(25,82,y)*8:.83)
 if(reserve(x,z)||x*x+z*z>24990000||road(x,z)<4+s||lake(x,z)<1.002)continue
 let c=new T.Color(0xacb0af).multiplyScalar(.88+sr()*.64)
 rocks.push([x,y-.25*s,z,s,s*(.5+sr()*.84),s*(.66+sr()*.53),sr()*TAU,c,sr(),sr()])
 if(detail&&s>.7)index(x,z,s*.88,list)
 }
 if(detail){
 add(trunk,mat.bark,bark);add(bough,broad,oak);add(bough,needle,fir)
 add(plane,blob,shade,false,false)
 }else{for(let i=0;i<2;i++)add(plane,far[i],dist[i],false,false)}
 add(rock,mat.rock,rocks,detail,detail)
 scene.add(g);return {id,root:g,list,ix,iz,detail}
 }
 function grassCell(ix,iz){
 let id=key(ix,iz),s=rng(824745+Math.imul(id,1759)),root=new T.Group(),blades=[],flowers=[],herbs=[]
 if(townDist(ix*24+12,iz*24+12)>484)for(let i=0;i<752;i++){
 let x=(ix+s())*24,z=(iz+s())*24,d=road(x,z)
 if(d<3.5+s()*1.5||x*x+z*z>24959000||farmAt(x,z)||reserve(x,z)||lake(x,z)<1.005)continue
 let y=ground(x,z),n=noise(x*.089,z*.089),f=forest(x,z),h=.24+s()*.42+.19*n
 if(f>.48&&s()<.64){
 if(s()<.16)for(let j=0;j<3;j++)herbs.push([x,y+h*.35,z,h*1.84,h*1.13,h,s()*TAU,new T.Color(.63,.84,.72),.62*s()])
 continue}
 let a=s()*PI,c=new T.Color(.63+n*.15,.78+n*.11,.44)
 for(let j=0;j<2;j++)blades.push([x,y+h*.41-.018,z,h*1.97,h,h,a+j*PI/2,c])
 if(n>.31&&s()<.23){
 const color=flowerColors[Math.floor(2.49*(1+noise(x*.019,z*.019)))]
 for(let v=0;v<4;v++)flowers.push([x+s()*.38,y+h*(.69+s()*.28),z+s()*.31,.063,.101,.063,s()*6,color,s()*.45,s()*.34])
 }}
 if(blades.length)batch(root,herb,wild,blades,false,true)
 if(herbs.length)batch(root,herb,fern,herbs,false,true)
 if(flowers.length)batch(root,petal,pink,flowers,false,true)
 scene.add(root);return {ix,iz,root}
 }
 let stamp='',treesTodo=[],grassTodo=[]
 function stream(t,cam,q=2){
 tm.value=t
 distant(cam.position,q)
 let p=cam.position,dx=Math.floor(p.x/120),dz=Math.floor(p.z/120),gx=Math.floor(p.x/24),gz=Math.floor(p.z/24)
 const aerial=p.y-ground(p.x,p.z)>250,high=p.y>950
 let changed=[gx,gz,+aerial,+high,q].join('|')
 if(changed!==stamp){
 stamp=changed;treesTodo=[];grassTodo=[]
 let radius=[4,5,7,8][q],gRadius=[1,2,2,3][q]
 for(let [k,o] of pool)if(high||max(abs(o.ix-dx),abs(o.iz-dz))>radius){drop(o);pool.delete(k)}
 for(let [k,o] of grassPool)if(aerial||max(abs(o.ix-gx),abs(o.iz-gz))>gRadius){recycle(o.root);grassPool.delete(k)}
 if(!high)for(let x=dx-radius;x<=dx+radius;x++)for(let z=dz-radius;z<=dz+radius;z++){
 let k=key(x,z),u=pool.get(k),d=max(abs(x-dx),abs(z-dz)),detail=d<=(q===3?2:1)&&!aerial
 if(!u||u.detail!==detail)treesTodo.push({k,x,z,detail,d})
 }
 treesTodo.sort((a,b)=>a.d-b.d)
 if(!aerial)for(let x=gx-gRadius;x<=gx+gRadius;x++)for(let z=gz-gRadius;z<=gz+gRadius;z++){
 let k=key(x,z);if(!grassPool.has(k))grassTodo.push({k,x,z,d:hypot(x-gx,z-gz)})
 }
 grassTodo.sort((a,b)=>a.d-b.d)
 }
 let start=performance.now()
 for(let i=0;i<14&&treesTodo.length;i++){
 let a=treesTodo.shift(),o=pool.get(a.k);if(o)drop(o)
 pool.set(a.k,treeCell(a.x,a.z,a.detail))
 if(performance.now()-start>4.7)break
 }
 for(let i=0;i<3&&grassTodo.length;i++){let a=grassTodo.shift();grassPool.set(a.k,grassCell(a.x,a.z));if(performance.now()-start>7)break}
 }
 return {blob,update:stream,at:(x,z)=>obstacles.get(key(Math.floor(x/8),Math.floor(z/8)))}
}