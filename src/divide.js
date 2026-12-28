import * as T from 'three'
import {V,PI,TAU,sin,cos,hypot,abs,min,max,clamp,mix,smooth,rng,noise,forest,lake,road,ground,batch,reserve} from './land.js'

// Four fractured rock profiles. UVs follow the rising strata around each cliff.
function crag(seed){
 const r=rng(seed),n=10,pts=[],col=[],uv=[],tri=[]
 let edge=Array.from({length:n},(_,i)=>[TAU*(i+r()*.42)/n,.77+r()*.38,r()*.14])
 let s=r()*.22-.11
 for(let [j,[y,w]] of [[-.34,1.12],[.01,1],[.28,.91],[.34,1],[.57,.78],[.86,.66],[.96,.55],[1,.29],[1.035,.00001]].entries()){
  for(let i=0;i<=n;i++){
   let [a,d,b]=edge[i%n],k=w*d,h=y+b*(j>5?.83:.47)
   pts.push(k*sin(a)+s*y,h,k*cos(a))
   let c=[.34,.45,.6,.47,.68,.71,.93,.86,.92][j]*(.96+.1*cos(a*3))
   col.push(c*.97,c,c*1.08);uv.push(i*1.19,h*5.1)
   let v=i+j*(n+1)
   if(i*j)tri.push(v-n-2,v-n-1,v,v-n-2,v,v-1)
  }
 }
 let geo=new T.BufferGeometry()
 for(let [k,v,l] of [['position',pts,3],['color',col,3],['uv',uv,2]])geo.setAttribute(k,new T.Float32BufferAttribute(v,l))
 geo.setIndex(tri);geo.computeVertexNormals()
 return geo
}
export function divide(scene,mat,add){
 const r=rng(348952),parts=[],stone=mat.rock.clone(),cliffs=Array.from({length:4},(_,i)=>crag(i*237+637))
 stone.vertexColors=true;stone.flatShading=true;stone.normalScale.set(.67,.67)
 for(let z=-4480;z<3560;z+=480)for(let x=-4600;x<4600;x+=480){
  if((z>-620&&abs(x)<2180)||hypot(x+240,z+240)>5250)continue
  let root=new T.Group(),list=cliffs.map(()=>[])
  for(let i=0;i<31;i++){
   let a=x+r()*480,b=z+r()*480
   if(a*a+b*b>24530000||ground(a,b)<44||road(a,b)<42||reserve(a,b)||lake(a,b)<1.28)continue
   let height=clamp((103-ground(a,b))*.89,5,51),count=Math.floor(6+r()*10),angle=TAU*r(),phase=r()
   for(let k=0;k<count;k++){
    let dx=(k/count-.5)*99,dz=noise(k*.37,phase)*24
    let u=a+dx*cos(angle)-dz*sin(angle),v=b+dz*cos(angle)+dx*sin(angle),g=ground(u,v)
    let w=5+r()*9,h=min((104-g)*.89,height*(.34+r()*.72)*(1-.6*abs(2*k/count-1)))
    if(g<26||h<6||road(u,v)<w+10||u*u+v*v>24700900||reserve(u,v)||lake(u,v)<1.17)continue
    list[k%4].push([u,g-1,v,w,h,w*(.8+r()*.36),phase+r()*.7,new T.Color(.9+r()*.34,.94+r()*.22,.96+r()*.19)])
    add(u,v,w*.9,h)
   }
  }
  let made=false
  for(let i=0;i<4;i++)if(list[i].length){batch(root,cliffs[i],stone,list[i],true,true);made=true}
  if(made){scene.add(root);parts.push({root,x:x+240,z:z+240})}
 }
 // Broken colonnades lining the two passes and the lake.
 let ivory=mat.stone.clone(),blocks=new T.BoxGeometry(1,1,1),gold=new T.MeshStandardMaterial({color:0xb3824d,roughness:.54,metalness:.55})
 ivory.color.set(0xded9cb)
 const ivy=new T.MeshStandardMaterial({color:0x49592a,roughness:.97})
 for(let [cx,cz,count,heading,lift,gaps] of [
  [-225,-2765,24,.036,77,[3,5,6,21]],
  [132,-1440,20,.26,80,[9,12,13,14]],
  [-37,2912,11,-.18,52,[0,2,3,7,10]],
  [1065,830,9,-.68,58,[0,5,6]],
  [-2685,1188,13,.37,68,[5,6,7,11]]
 ]){
  let root=new T.Group(),bricks=[],bands=[],vines=[],poles=[],trim=[]
  const uv=(x,z=0)=>[cx+x*cos(heading)+z*sin(heading),cz-x*sin(heading)+z*cos(heading)]
  function put(arr,x,y,z,w,h,d,rot=0,c=null){let [u,v]=uv(x,z);arr.push([u,y,v,w,h,d,heading,c,0,rot])}
  for(let i=0;i<=count;i++){
   let x=(i-count*.5)*27,[u,v]=uv(x),y=ground(u,v),open=road(u,v)<9||reserve(u,v)||lake(u,v)<1.036
   if(open)continue
   let top=lift-(gaps.includes(i)?r()**.29*27:0)
   if(top-y<8)continue
   add(u,v,3.6,top-y)
   const n=Math.ceil((top-y)/4.25),h=(top-y+4)/n
   for(let j=0;j<n;j++)put(bricks,x,y-4+h*(j+.5),0,5.7-j/n,h+.01,6.3-j/n,0,new T.Color().setScalar(.76+.26*r()))
   for(let j of [y+1,top-3,top-.5])put(bricks,x,j,0,6.32,1,6.78)
   put(bands,x,top-1.48,0,5.41,.48,5.78)
   for(let sign of [-1,1])put(bricks,x,top-5.63,3*sign,3.07,3.07,.48,.785)
   if(i===count||gaps.includes(i)||gaps.includes(i+1))continue
   let [a,b]=uv(x+27)
   if(road(a,b)<9||reserve(a,b)||lake(a,b)<1.036||ground(a,b)>lift-9)continue
   for(let j=0;j<21;j++){
    let ang=(j+.5)*PI/21
    put(bricks,x+13.5+cos(ang)*12.25,lift+sin(ang)*12.25,0,2.5,2.02,5.1,ang,new T.Color().setScalar(.77+.24*r()))
    put(bands,x+13.5+cos(ang)*11.07,lift+sin(ang)*11.07,0,.36,1.73,5.25,ang)
   }
   for(let j=0;j<7;j++)put(bricks,x+(j+.5)*27/7,lift+14,0,27/7,2.4,5.8)
   put(bands,x+13.5,lift+14.36,0,27,.41,6.17)
   for(let j=0;j<44;j++){
    let len=r()**3*6+.6
    put(vines,x+r()*27,lift+15.3-len*.5,r()>.5?3.01:-3.01,.41+r()*.69,len,.62,r()*.26-.13)
   }
  }
  if(bricks.length)batch(root,blocks,ivory,bricks)
  if(bands.length)batch(root,blocks,gold,bands)
  if(vines.length)batch(root,new T.IcosahedronGeometry(.86,0),ivy,vines)
  scene.add(root);parts.push({root,x:cx,z:cz})
 }
 return cam=>{
  let p=cam.position,view=max(2080,8*p.y)
  for(let a of parts)a.root.visible=max(abs(a.x-p.x),abs(a.z-p.z))<view
 }
}
