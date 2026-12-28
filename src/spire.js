import * as T from 'three'
import {V,PI,TAU,sin,cos,abs,hypot,clamp,smooth,ground,batch} from './land.js'
import {hubs,shrines,roadSamples} from './atlas.js'
function kit(scene,mat){
 let list=new Map()
 const block=new T.BoxGeometry(),pole=new T.CylinderGeometry(1,1,1,16),spire=new T.CylinderGeometry(.03,1,1,8),gem=new T.OctahedronGeometry(),circle=new T.TorusGeometry(1,.014,6,72)
 let gold=new T.MeshStandardMaterial({color:0xe8bb6e,roughness:.36,metalness:.71}),blue=new T.MeshStandardMaterial({color:0x264555,roughness:.45,metalness:.54}),ink=new T.MeshStandardMaterial({color:0x101722}),glow=new T.MeshBasicMaterial({color:new T.Color(.51,2.4,2.67)}),stone=mat.stone.clone()
 stone.color.setRGB(.64,.71,.81)
 function put(g,m,x,y,z,w,h,d,a=0,rx=0,rz=0){
 let k=g.id+'-'+m.id;if(!list.has(k))list.set(k,[g,m,[]]);list.get(k)[2].push([x,y,z,w,h,d,a,null,rx,rz])
 }
 const bar=(m,...v)=>put(block,m,...v)
 function col(m,x,y,z,r,h,g=pole){put(g,m,x,y,z,r,h,r)}
 function seal(x,y,z,r,m=gold){put(circle,m,x,y,z,r,r,r,0,PI/2)}
 function flush(){
 for(let [geo,m,a] of list.values())batch(scene,geo,m,a,m!==glow,true)
 }
 return {bar,put,col,seal,flush,block,pole,spire,gem,circle,gold,blue,ink,glow,stone}
}
function labyrinth(scene,mat,add){
 const root=new T.Group();root.position.set(0,12,-4770);scene.add(root)
 const {bar,put,col,seal,flush,block,pole,spire,gem,circle,gold,blue,ink,glow,stone}=kit(root,mat)
 function drum(s,r,y,h,a=0){
 let u=new T.CylinderGeometry(r,r,h,192,1),uv=u.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.round(TAU*r/8),uv.getY(i)*h/7)
 let obj=new T.Mesh(u,s);obj.position.y=y;root.add(obj);obj.receiveShadow=obj.castShadow=true
 }
 drum(stone,141,47,104);drum(blue,145,6,14)
 for(let y of [8,21,41,69,94,99]){
 drum(blue,145,y,2.6);drum(gold,145.28,y+.93,.39);drum(ink,144,y-2.2,.8)
 }
 for(let i=0;i<96;i++){
 let a=i*TAU/96
 function polar(m,w,h,d,y,r,angle=a,rot=0){bar(m,sin(angle)*r,y,cos(angle)*r,w,h,d,angle,0,rot)}
 let odd=i%2
 polar(stone,odd?2.4:4.75,101,odd?5.7:8.7,48,143)
 polar(blue,odd?.9:3,68,3.82,54,odd?144:146)
 polar(gold,.37,54,3.82,54,odd?144.3:146.24)
 polar(gold,odd?2.6:4.8,1,7.4,17,144)
 polar(stone,6,3.5,6,83,143)
 for(let y of [28,53,79]){
 polar(ink,5.42,14,1.5,y,141,a+.032)
 for(let t of [-1,0,1])polar(t?blue:glow,.37,11,1.73,y,141.25,a+.032+t*.01)
 for(let t of [-1,1])polar(gold,.42,3.47,1.94,y+7,141.3,a+.032+t*.008,t*.77)
 }
 if(i%4===0){
 col(stone,144*sin(a),27,144*cos(a),6,55)
 for(let y of [6,12,49,55])col(blue,144*sin(a),y,144*cos(a),6.5,1.25)
 col(blue,144*sin(a),63,144*cos(a),6.8,16,spire)
 }
 add(145*sin(a),-4770+145*cos(a),6.09)
 }
 // Front portal
 bar(ink,0,17,150,21,36,4)
 for(let i=-5;i<=5;i++)bar(blue,i*1.64,15,152.5,1.44,31,1)
 for(let k of [-1,1]){
 bar(blue,19*k,18,151,9,40,5)
 bar(gold,19*k,37.9,151.4,10,.5,6)
 put(gem,gold,19*k,18,153.9,3.45,10,.36)
 put(gem,ink,19*k,18,154.24,1.79,6,.35)
 for(let j=0;j<3;j++){
 let x=k*(9+j*2.07)
 col(stone,x,14,153,1.19,29)
 for(let y of [1,3,24,28])col(gold,x,y,153,1.31,.44)
 }
 }
 for(let i=0;i<=36;i++){
 let a=i*PI/36
 for(let j=0;j<5;j++){
 let rad=9+1.53*j
 bar([gold,blue,stone,gold,stone][j],cos(a)*rad,28+sin(a)*rad,153-j*.46,1.61,.087*rad,3.51,0,0,a)
 }}
 for(let s of [5,6.4,7.5])put(circle,gold,0,17,153.35,s,s,s)
 for(let i=0;i<7;i++)put(gem,gold,0,17,153.73,.34,8,.32,0,0,PI*i/7)
 put(gem,glow,0,17,154.26,2.1,5,.38)
 for(let i=0;i<12;i++)add((i-5.5)*3,-4615,2.3)
 for(let k=0;k<5;k++){
 let p=mat.court.clone(),size=51-4*k
 p.map=p.map.clone();p.map.repeat.set(size/4,(size+9)/4);p.map.needsUpdate=true
 p.normalMap=p.normalMap.clone();p.normalMap.repeat.copy(p.map.repeat);p.normalMap.needsUpdate=true
 let s=new T.Mesh(block,p);s.scale.set(size,.18,size+9);s.position.set(0,-.09+k*.019,173);s.receiveShadow=true;root.add(s)
 }
 for(let i=0;i<6;i++)for(let sign of [-1,1]){
 let x=sign*12,z=163+i*6
 col(stone,x,2,z,1.47,4);col(gold,x,4.07,z,1.6,.31);put(gem,glow,x,5,z,.49,1.56,.49)
 add(x,z-4770,1.47)
 }
 seal(0,.125,180,6);seal(0,.125,180,5.4,glow)
 flush()
 return root
}
function upper(scene,materials){
 const root=new T.Group();scene.add(root)
 const {bar,put,col,seal,flush,gem,glow,stone,blue,ink,gold}=kit(root,materials)
 // Open ribs of the next level. The underside diffuses daylight.
 let disk=new T.Mesh(new T.CircleGeometry(4950,180),new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{night:{value:0},evening:{value:0}},vertexShader:`varying vec3 p; void main(){vec4 wp=modelMatrix*vec4(position,1.);p=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`,fragmentShader:`
 varying vec3 p;uniform float evening,night;
 void main(){
 float rad=length(p.xz),a=atan(p.x,p.z);float dist=distance(cameraPosition,p);
 float web=abs(sin(a*48.))*rad/48.;
 float ring=abs(mod(rad+170.,340.)-170.);
 float ribs=min(ring,web),w=clamp(fwidth(ribs),.09,1.65);
 float line=1.-smoothstep(4.3-w,4.85+w,ribs);
 float trim=1.-smoothstep(.1,.34+w,min(abs(ribs-4.6),abs(ribs-3.3)));
 float band=abs(mod(rad+12.,24.)-12.);
 float cuts=1.-smoothstep(.18,.4+w,band);
 float arc=abs(length(vec2(ring,web))-17.);
 float medallion=1.-smoothstep(.25,1.2+w,arc);
 float cross=1.-smoothstep(.3,.53+w,abs(web+ring-26.));
 float rim=smoothstep(4810.,4910.,rad);
 vec3 sky=mix(vec3(.22,.43,.64),vec3(.55,.37,.25),evening);
 vec3 col=mix(sky,vec3(.034,.073,.108),line*.7+rim*.3);
 col=mix(col,vec3(.038,.049,.083),line*(.32+.56*cuts));
 col=mix(col,vec3(.92,.67,.28),max(trim,medallion)*.74);
 gl_FragColor=vec4(col*mix(vec3(1.),vec3(.132,.195,.36),night),(.091+.21*line+.22*trim+.2*max(medallion,cross)+.4*rim)*(1.-smoothstep(280.,890.,dist)));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}))
 disk.rotation.x=PI/2;disk.position.y=113;root.add(disk)
 for(let i=0;i<144;i++){
 let a=i*PI/72
 let x=4990*sin(a),z=4990*cos(a)
 if(abs(x)<560&&z>4200||abs(x)<180&&z<-4700)continue
 col(stone,x,44,z,9.8,150)
 for(let h of [22,87,98,110])col(h===87?blue:gold,x,h,z,13.5,2.4)
 put(gem,glow,x-10.3*sin(a),61,z-10.3*cos(a),1.6,9,1.6)
 }
 for(let i=0;i<288;i++){
 let a=i*PI/144
 bar(blue,4958*sin(a),112,4958*cos(a),110,26,52,a)
 bar(gold,4958*sin(a),99,4958*cos(a),110,1.4,54,a)
 }
 flush()
 root.traverse(m=>m.castShadow=false)
 return (cam,show)=>{root.visible=show&&cam.position.y<108;disk.material.uniforms.night.value=scene.userData.night||0;disk.material.uniforms.evening.value=scene.userData.sunset||0}
}
export function monuments(scene,mat,add){
 let main=labyrinth(scene,mat,add),canopy=upper(scene,mat),markers=[]
 for(let h of [...hubs.slice(1,6),hubs[7],...shrines]){
 let root=new T.Group();scene.add(root)
 let {col,seal,flush,bar,put,circle,spire,gem,gold,blue,stone}=kit(root,mat)
 let {x,z,y}=h
 let beacon=!!h.kind
 let light=new T.MeshBasicMaterial({color:0x89fcff})
 col(stone,x,y+.06,z,1.6,.27);col(blue,x,y+.43,z,1.08,.81)
 col(gold,x,y+.9,z,1.23,.21);add(x,z,1.26)
 seal(x,y+.098,z,4.35,gold);seal(x,y+.098,z,4.03,light)
 let crystal=new T.Mesh(gem,light);crystal.scale.set(.69,1.48,.69);crystal.position.set(x,y+3.06,z);root.add(crystal)
 let halo=new T.Mesh(new T.TorusGeometry(1.96,.044,8,64),gold);root.add(halo)
 halo.position.copy(crystal.position)
 for(let i=0;i<10;i++){
 let a=i*TAU/10,b=beacon?2.65:1.91
 bar(gold,x+sin(a)*3.31,y+.08,z+cos(a)*3.31,.13,.045,.84,a)
 if(i%5===0)continue
 let xx=x+sin(a)*5.6,zz=z+cos(a)*5.6
 col(stone,xx,y+b*.5,zz,.35,b);col(gold,xx,y+b,zz,.43,.18)
 col(blue,xx,y+b+.61,zz,.51,1.05,spire);add(xx,zz,.4)
 }
 flush();markers.push({root,crystal,light,halo,h})
 }
 return (t,cam,bits,show)=>{
 canopy(cam,show);main.visible=cam.position.y>350||cam.position.z<-2500
 for(let {root,crystal,light,halo,h} of markers){
 root.visible=crystal.position.distanceToSquared(cam.position)<1350**2
 crystal.rotation.y=t;crystal.position.y=h.y+3.04+sin(t*1.7)*.22;halo.rotation.y=t*.71
 let on=!h.kind||!!(bits&(1<<h.i))
 if(on)light.color.setRGB(.08,2.51,2.15);else light.color.setRGB(2.63,1.13,.135)
 }
 }
}