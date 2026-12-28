import * as T from 'three'
import {V,PI,TAU,sin,cos,hypot,abs,min,max,sqrt,clamp,mix,rng,ground} from './land.js'
export class Effects{
 constructor(scene,cam){
 this.scene=scene;this.cam=cam;this.parts=[];this.anims=[];this.labels=[];this.warnings=new Map()
 this.sparks=new T.InstancedMesh(new T.OctahedronGeometry(),new T.MeshBasicMaterial({blending:T.AdditiveBlending,depthWrite:false,transparent:true}),600)
 this.sparks.frustumCulled=false;this.sparks.count=0;scene.add(this.sparks)
 this.dummy=new T.Object3D()
 this.track=[];this.sigils=[];this.sigRoot=new T.Group();scene.add(this.sigRoot)
 let strip=new T.BufferGeometry(),n=32,idx=[]
 for(let i=1;i<n;i++){let k=i*2;idx.push(k-2,k-1,k,k,k-1,k+1)}
 strip.setIndex(idx);for(let name of ['position','color'])strip.setAttribute(name,new T.BufferAttribute(new Float32Array(n*6),3))
 this.ribbon=new T.Mesh(strip,new T.MeshBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,side:T.DoubleSide,transparent:true,depthWrite:false}));this.ribbon.frustumCulled=false
 scene.add(this.ribbon)
 const dust=new T.BufferGeometry(),r=rng(88),pos=[]
 for(let i=0;i<830;i++)pos.push(r()*100-50,r()*18-6,r()*100-50)
 dust.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 const disc=document.createElement('canvas');disc.width=disc.height=48
 let ctx=disc.getContext('2d'),grad=ctx.createRadialGradient(24,24,0,24,24,24)
 grad.addColorStop(0,'white');grad.addColorStop(.2,'rgba(255,245,215,.83)');grad.addColorStop(1,'rgba(250,219,160,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,48,48)
 this.motes=new T.Points(dust,new T.PointsMaterial({map:new T.CanvasTexture(disc),size:.09,color:0xffe4a3,transparent:true,opacity:.86,blending:T.AdditiveBlending,depthWrite:false}))
 scene.add(this.motes)
 this.birds=[]
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([0,0,-.21,0,0,.24,.65,.23,.12,.65,.23,.12,.41,.14,.18,1,.29,.33],3))
 let m=new T.MeshBasicMaterial({color:0x352d29,side:T.DoubleSide})
 for(let i=0;i<31;i++){
 let b=new T.Group()
 for(let sign of [-1,1]){let w=new T.Mesh(g,m);w.scale.x=sign;b.add(w)}
 scene.add(b);this.birds.push(b)
 }}
 conjure(marks){
 for(let a of this.sigils)a.root.visible=false
 for(let [i,mark] of marks.entries()){
 let orb=this.sigils[i]
 if(!orb){
 const root=new T.Group(),uniforms={t:{value:0},tone:{value:new T.Color()}}
 const mat=new T.ShaderMaterial({transparent:true,uniforms,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 v;uniform float t;uniform vec3 tone;
 float line(float r,float b,float w){return 1.-smoothstep(w,w+.009,abs(r-b));}
 void main(){
 vec2 p=(v-.5)*2.;float r=length(p),a=atan(p.x,p.y)+t*1.67;
 float crescent=cos(6.283185/8.)/cos(mod(a,6.283185/8.)-3.141593/8.);
 float lines=line(r,.983,.005)*1.8+line(r,.805,.014)+line(r,crescent*.758,.006)+line(r,.691-.159*abs(sin(a*4.)),.005);
 lines+=line(r,.914,.05)*smoothstep(.81,.92,cos(a*32.))+.12;
 lines+=line(r,t,.018)*2.+smoothstep(.47,1.,t)*(.5+.5*cos(a*12.))*(1.-r);
 gl_FragColor=vec4(tone*lines*1.84,1.-smoothstep(.99,1.,r));}`})
 const circle=new T.Mesh(new T.PlaneGeometry(2,2),mat);circle.rotation.x=-PI/2;root.add(circle)
 const lance=new T.Mesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
 const halo=new T.Mesh(new T.TorusGeometry(.52,.012,6,48),lance.material)
 root.add(lance,halo);this.sigRoot.add(root)
 orb={root,lance,halo,circle,uniforms};this.sigils.push(orb)
 }
 const k=mark.t/mark.d,{lance,root,halo,circle,uniforms}=orb
 root.visible=true;root.position.copy(mark.pos)
 circle.scale.setScalar(mark.rad)
 uniforms.t.value=k;uniforms.tone.value.set(mark.color)
 lance.material.color.copy(uniforms.tone.value).multiplyScalar(2.3)
 lance.position.y=6.4-6.1*k**4;lance.scale.set(.13+.13*k,1.05+2.2*k*k,.13+.13*k)
 lance.rotation.y=9*k;halo.rotation.set(k*PI,3*k,1);halo.position.copy(lance.position)
 }
 }
 trail(g,dt){
 this.conjure(g.marks)
 const att=g.att,tip=g.hero.tip,shape=this.ribbon.geometry
 for(let pt of this.track)pt.life-=dt
 this.track=this.track.filter(pt=>pt.life>0)
 if(att&&tip&&att.t>.16&&att.t<.83){
 const head=tip.getWorldPosition(new V()),tail=tip.parent.getWorldPosition(new V())
 this.track.unshift({head,tail,life:.167,col:new T.Color(att.type==='R'?0xffd48a:att.type==='Q'?0x55faff:0xaffaff)})
 }
 const n=min(32,this.track.length)
 shape.setDrawRange(0,max(0,n-1)*6);this.ribbon.visible=n>1
 for(let i=0;i<n;i++){
 let {head,tail,life,col}=this.track[i],v=2*i,w=clamp(life*6)
 tail=tail.clone().lerp(head,1-.71*w);let intensity=w*w*2.8
 shape.attributes.position.setXYZ(v,head.x,head.y,head.z);shape.attributes.position.setXYZ(v+1,tail.x,tail.y,tail.z)
 shape.attributes.color.setXYZ(v,col.r*intensity,col.g*intensity,col.b*intensity);shape.attributes.color.setXYZ(v+1,0,0,0)
 }
 shape.attributes.position.needsUpdate=shape.attributes.color.needsUpdate=true
 }
 text(pos,msg,color,size){
 const el=document.createElement('div');el.className='damage';el.style.color=color;el.style.fontSize=size+'px';el.textContent=msg;document.getElementById('float').append(el)
 let p=pos.clone();p.y+=1.4;p.x+=Math.random()-.5;this.labels.push({p,el,t:0})
 }
 burst(p,color,n){
 for(let i=0;i<n;i++){
 let a=Math.random()*TAU,v=Math.random()*5
 this.parts.push({p:p.clone().add(new V(0,.7,0)),v:new V(cos(a)*v,Math.random()*6-1,sin(a)*v),life:.26+Math.random()*.57,c:new T.Color(color).multiplyScalar(1+Math.random()*3)})
 }}
 arc(p,color,radius,start,end,yaw,combo){
 let g=new T.RingGeometry(.955,1,66,1,start,end-start),m=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),obj=new T.Mesh(g,m)
 obj.position.copy(p);obj.position.y+=combo==null?.24:1
 obj.rotation.order='YXZ';obj.rotation.y=yaw;obj.rotation.x=PI/2+(combo==null?0:[-.13,.22,-.04][combo]);this.scene.add(obj)
 this.anims.push({obj,t:0,radius,d:combo==null?.51:.21})
 }
 ring(p,color,r){this.arc(p,color,r,0,TAU,0,null)}
 slash(p,yaw,color,n,r){this.arc(p,color,min(r,3.7),-.04,3.33,yaw,n)}
 warn(u,r){
 let m=this.warnings.get(u)
 if(!m){
 m=new T.Group()
 for(let i of [0,1]){
 let k=new T.Mesh(new T.RingGeometry(i?.026:.958,1,72),new T.MeshBasicMaterial({color:0xff3716,opacity:i?.19:.81,side:T.DoubleSide,transparent:true,depthWrite:false}))
 k.rotation.x=-PI/2;m.add(k)
 }
 this.scene.add(m);this.warnings.set(u,m)
 }
 m.visible=true;m.position.copy(u.pos);m.position.y+=.15;m.scale.setScalar(r)
 m.children[1].scale.setScalar(clamp((u.cycle-u.wind)/(u.cycle-.24)))
 }
 update(dt,t,player){
 this.motes.position.copy(player);this.motes.rotation.y=t*.021
 this.birds.forEach((b,i)=>{
 let j=i%10,c=i<11?[0,4623,59]:i<21?[1860,2050,31]:[-104,-3292,54]
 let a=t*.11+j*.081+sin(t*.307+j*1.87)*.13,k=93+j*4.7;b.position.set(c[0]+cos(a)*k,c[2]+sin(a*3+j*3)*4+j*.74,c[1]+sin(a)*k);b.rotation.y=-a;b.children[0].rotation.z=sin(t*5+i)*.42;b.children[1].rotation.z=-b.children[0].rotation.z})
 for(let [u,w] of this.warnings)w.visible=u.wind>.23&&u.hp>0
 for(let i=this.anims.length-1;i>=0;i--){
 let a=this.anims[i],p=clamp((a.t+=dt)/a.d)
 a.obj.scale.setScalar(a.radius*(.18+.82*(1-(1-p)**2)));a.obj.material.opacity=1-p
 if(p>=1){this.scene.remove(a.obj);a.obj.geometry.dispose();a.obj.material.dispose();this.anims.splice(i,1)}
 }
 this.parts=this.parts.filter(a=>(a.life-=dt)>0).slice(-600)
 this.sparks.count=this.parts.length
 this.parts.forEach((a,i)=>{
 a.v.y-=dt*10;a.p.addScaledVector(a.v,dt);this.dummy.position.copy(a.p);this.dummy.scale.set(.036,a.life*.23,.036);this.dummy.rotation.set(a.v.x,a.v.y,a.v.z);this.dummy.updateMatrix()
 this.sparks.setMatrixAt(i,this.dummy.matrix);this.sparks.setColorAt(i,a.c)
 })
 this.sparks.instanceMatrix.needsUpdate=true;if(this.sparks.instanceColor)this.sparks.instanceColor.needsUpdate=true
 for(let i=this.labels.length-1;i>=0;i--){
 let a=this.labels[i];a.t+=dt;a.p.y+=dt*1.75
 project(a.el,a.p,this.cam);a.el.style.opacity=clamp(2.2-a.t*2.85)
 if(a.t>.8){a.el.remove();this.labels.splice(i,1)}
 }
 }}
const screen=new V()
export function project(el,p,cam){
 screen.copy(p).project(cam)
 if(abs(screen.x)>1.1||abs(screen.y)>1.15||abs(screen.z)>=1){el.hidden=true;return}
 el.hidden=false;el.style.left=(screen.x+1)*50+'%';el.style.top=(1-screen.y)*50+'%'
}