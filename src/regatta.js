import * as T from 'three'
import {TAU,PI,sin,cos,hypot,rng,buoys,clamp} from './atlas.js'

export function sailing(scene,mat,add){
 const oak=mat.wood.clone(),gold=new T.MeshStandardMaterial({color:0xf1be62,roughness:.32,metalness:.52}),hull=mat.wood.clone()
 oak.color.setRGB(.87,.71,.51);hull.color.setRGB(.38,.44,.56)
 const cloth=mat.plaster.clone();cloth.side=T.DoubleSide;cloth.color.setRGB(1.27,1.26,1.21)
 const rose=new T.MeshStandardMaterial({color:0x912331,side:T.DoubleSide}),blue=new T.MeshStandardMaterial({color:0x16465e,side:T.DoubleSide})
 const vessels=[],signals=[],cylinder=new T.CylinderGeometry(1,1,1,8)
 const put=(g,geo,m,x,y,z)=>{let obj=new T.Mesh(geo,m);obj.position.set(x,y,z);obj.castShadow=true;obj.receiveShadow=true;g.add(obj);return obj}
 function beam(g,a,b,r,m=oak){
 const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A),p=A.clone().lerp(B,.5)
 const s=put(g,cylinder,m,p.x,p.y,p.z);s.scale.set(r,v.length(),r)
 s.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
 }
 function ship(x,z,a,size,paint){
 let g=new T.Group();scene.add(g);g.rotation.order='YXZ';g.rotation.y=a;g.position.set(x,3,z);g.scale.setScalar(size)
 vessels.push(g)
 for(let i=-2;i<=2;i++)add(x+sin(a)*i*3*size,z+cos(a)*i*3*size,(i===0?3.42:2.68)*size,14)
 const sections=[[-9,.12,2.91],[-7,2.02,2.18],[-4,3.01,1.73],[0,3.31,1.61],[4,3.1,1.77],[7,1.94,2.13],[10,.13,2.83]]
 let points=[],idx=[],uv=[]
 for(let i=0;i<sections.length;i++){
 const [Z,W,H]=sections[i]
 for(let [j,[xx,y]] of [[-W,H],[-W*.95,.63],[-W*.58,-.54],[W*.58,-.54],[W*.95,.63],[W,H],[-W,H]].entries()){
 points.push(xx,y,Z);uv.push(j*.54,i*.85);let k=i*7+j;if(i*j)idx.push(k-8,k-1,k,k,k-7,k-8)
 }
 if(i===0)continue
 let [z0,w0,h0]=sections[i-1]
 for(let s of [-1,1]){
 for(let h of [.04,.72])beam(g,[s*W,H+h,Z],[s*w0,h0+h,z0],h<.1?.139:.076,h<.1?gold:oak)
 beam(g,[s*W,H,Z],[s*W,H+.8,Z],.095)
 }
 }
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();hull.side=T.DoubleSide;put(g,geo,hull,0,0,0)
 for(let k=-4;k<=4;k++)put(g,new T.BoxGeometry(.63,.13,12-Math.abs(k)*1.12),oak,k*.62,1.81,0)
 beam(g,[0,1,0],[0,19.6,0],.223)
 for(let sign of [-1,1])for(let z of [-5,5])beam(g,[sign*2.41,2.52,z],[0,16.82,0],.04)
 for(let [h,w,d] of [[14,6.94,9.6],[18.19,4.96,3.82]]){
 beam(g,[-w*.61,h,0],[w*.61,h,0],.15)
 const flag=new T.PlaneGeometry(w,d,16,22),p=flag.attributes.position
 for(let i=0;i<p.count;i++){
 let u=p.getX(i)/w,v=.5-p.getY(i)/d
 p.setXYZ(i,u*w*(1.+.29*v),-d*v+.56*u*u-1.76*v*u*u,.18+d*.19*sin(v*PI)*(1.-2.7*u*u)+.08*sin(u*19.))
 }
 flag.computeVertexNormals();put(g,flag,cloth,0,h,0)
 for(let s of [-1,1]){
 const edge=flag.clone(),arr=edge.attributes.position
 for(let j=0;j<arr.count;j++){let o=Math.floor(j/17)*17+(s===1?16:0),k=(s===1?-1:1)*(j%17)/8
 let t=o+Math.trunc(k)
 arr.setXYZ(j,p.getX(t),p.getY(t),p.getZ(t)+.042)}
 put(g,edge,paint,0,h,0)
 }
 if(d>4){
 let decal=put(g,new T.TorusGeometry(1.23,.12,5,52),gold,0,h-4.8,2.1)
 put(g,new T.OctahedronGeometry(1),paint,0,h-4.77,2.11).scale.set(.69,1.73,.13)
 }
 }
 let pennant=new T.BufferGeometry()
 pennant.setAttribute('position',new T.Float32BufferAttribute([0,19.66,0,0,18.44,0,-4,19.15,-1],3));pennant.computeVertexNormals()
 put(g,pennant,paint,0,0,0)
 }
 for(let [i,[x,z,a,size]] of [[2054,1892,-.89,1.45],[2129,1815,2.01,.68],[2040,1689,-.44,1.03],[2452,1670,1.23,1],[2402,2104,1.18,.67],[2800,1519,.29,1.25],[1620,906,2.87,.89],[1940,980,-.45,1.1]].entries())ship(x,z,a,size,i%2?rose:blue)
 let goldLight=new T.MeshBasicMaterial({color:new T.Color(3.6,1.53,.37)})
 for(let b of buoys){
  let g=new T.Group();scene.add(g);g.position.copy(b.pos)
  put(g,new T.TorusGeometry(3.91,.1,6,72),goldLight,0,4,0)
  put(g,new T.TorusGeometry(4.19,.071,6,72),gold,0,4,0)
  let gem=put(g,new T.OctahedronGeometry(1),goldLight,0,4,0);gem.scale.set(.66,1.76,.66)
  for(let j=0;j<12;j++){
   let a=j*TAU/12,xx=4.3*sin(a),y=4+4.3*cos(a)
   put(g,new T.OctahedronGeometry(.235),gold,xx,y,0).scale.y=1.46
  }
  signals.push(g)
 }
 let wake=new T.Group();scene.add(wake)
 for(let i=0;i<17;i++){
 let obj=put(wake,new T.RingGeometry(.941,1,64),new T.MeshBasicMaterial({color:0x9eefff,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}),0,0,0);obj.rotation.x=-PI/2;obj.castShadow=false;obj.visible=false
 }
 let last=0,k=0
 return (t,cam,g)=>{
 let p=cam.position
 for(let i=0;i<vessels.length;i++){
 let a=vessels[i];a.visible=a.position.distanceToSquared(p)<1600**2
 a.rotation.z=.039*sin(t*1.8+i);a.rotation.x=.014*cos(t+i);a.position.y=3+.13*sin(t*1.54+i)
 }
 for(let [i,o] of signals.entries()){
 o.visible=!(g.data.lanterns&(1<<i))&&o.position.distanceToSquared(p)<1340**2
 if(o.visible){o.rotation.y=Math.atan2(p.x-o.position.x,p.z-o.position.z);o.children[2].rotation.y=t;o.position.y=3.16+.17*sin(t)}
 }
 if(g.afloat&&t-last>(g.hero.speed>3?.043:.21)){
 let v=wake.children[k++%17];v.position.set(g.p.x,3.11,g.p.z);v.userData.born=last=t;v.visible=true
 }
 for(let v of wake.children)if(v.visible){let u=1.51*(t-v.userData.born);v.visible=u<1;v.scale.setScalar(.29+u*2.42);v.material.opacity=(1-u)*.34}
 }
}