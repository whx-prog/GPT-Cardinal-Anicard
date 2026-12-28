import * as T from 'three'
import {V,PI,TAU,sin,cos,hypot,abs,min,max,sqrt,pow,clamp,mix,smooth,rng,noise,forest,townDist,lake,rim,road,ground,length2} from './atlas.js'
export * from './atlas.js'
function surface(tex){
 const mat=new T.MeshStandardMaterial({map:tex.grass,normalMap:tex.grass_n,normalScale:new T.Vector2(.47,.47),vertexColors:true,roughness:.93})
 mat.onBeforeCompile=s=>{
 let imports=''
 for(let name of ['road','rock','forest','road_n','rock_n']){
 s.uniforms['u_'+name]={value:tex[name]};imports+='uniform sampler2D u_'+name+';\n'
 }
 s.fragmentShader=imports+'varying float varTint;varying vec3 pLand;\n'+s.fragmentShader
 s.vertexShader='attribute float tint; varying float varTint;varying vec3 pLand;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npLand=position;varTint=tint;')
 s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
 vec2 p=pLand.xz;
 float d=length(pLand-cameraPosition);
 float local=1.-smoothstep(69.,260.,d);
 float remote=smoothstep(300.,2200.,d);
 vec3 mottled=texture2D(map,p/55.).rgb;
 vec3 wood=texture2D(u_forest,p/4.2).rgb;
 vec3 field=diffuseColor.rgb*vec3(1.48,1.46,2.08);
 field=mix(field,texture2D(map,p/14.).rgb*vec3(1.84,1.59,2.3),.29+.5*(1.-local));
 float macro=(varTint-.5)*.51;
 field*=.96+1.29*mottled.r+macro; field*=mix(vec3(.57,.87,1.16),vec3(1.27,1.,.72),varTint);
 field*=mix(vec3(.79,1.,1.3),vec3(1.45,1.02,.83),smoothstep(.02,.19,mottled.r));
 float dirt=clamp(vColor.r*1.07+local*(wood.g-.07)*.45,0.,1.);
 float shale=clamp(vColor.b+smoothstep(.05,.27,mottled.r)*vColor.b,0.,1.);
 vec3 gravel=texture2D(u_road,p/4.35).rgb;
 vec3 rock=texture2D(u_rock,p/9.5).rgb;
 vec3 canopy=mix(vec3(.032,.082,.035),vec3(.174,.236,.051),varTint);vec3 bed=mix(field,mix(wood*vec3(.85,1.04,1.08),canopy,smoothstep(105.,820.,d)),vColor.g);
 bed=mix(bed,rock*.88,shale);
 diffuseColor.rgb=mix(bed,gravel*vec3(1.12,1.11,1.19),dirt);
 diffuseColor.rgb*=.78+.41*varTint;
 diffuseColor.rgb*=1.-.28*remote*vColor.g;
 `)
 s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
 vec3 N=texture2D(normalMap,vNormalMapUv).xyz;
 N=mix(N,texture2D(u_rock_n,pLand.xz/9.5).xyz,vColor.b);
 N=mix(N,texture2D(u_road_n,pLand.xz/4.35).xyz,vColor.r);
 N=N*2.-1.; N.xy*=normalScale*(1.-smoothstep(25.,180.,distance(cameraPosition,pLand)));normal=normalize(tbn*N + normal*.015);`)
 }
 return mat
}
function patch(ax,az,n,edge,high=false){
 const g=new T.BufferGeometry(),size=(n+1)*(n+1)+4*(n+1),pos=new Float32Array(size*3),color=new Float32Array(size*3),uv=new Float32Array(size*2),tint=new Float32Array(size),ids=[]
 let step=edge/n,a=0
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
 let x=ax+i*step,z=az+j*step,y=ground(x,z),d=road(x,z),f=forest(x,z),l=lake(x,z)
 let w=high?.42:1.7
 tint[a]=clamp(.5+.358*noise(x*.0021,z*.0024)+.192*noise(x*.008,z*.008)+.109*noise(x*.0247,z*.025)+.083*noise(x*.084,z*.081))
 let path=smooth(5.42+w,2.96-w,d+noise(x*.29,z*.29)*.56+noise(x*.056,z*.056)*.85)
 pos[a*3]=x;pos[a*3+1]=y;pos[a*3+2]=z;uv[a*2]=x/3.17;uv[a*2+1]=z/3.17
 color[a*3]=max(smooth(1.094,1.014,l),path);color[a*3+1]=smooth(.29,.89,f)
 color[a*3+2]=clamp(smooth(41,78,y)+.37*noise(x*.021,z*.021)*smooth(24,62,y))
 if(i&&j&&x*x+z*z<=25050025)ids.push(a-n-2,a-1,a,a,a-n-1,a-n-2)
 a++
 }
 // Vertical skirts close cracks at mixed resolutions.
 for(let b=0;b<4;b++)for(let j=0;j<=n;j++){
 let k=[j*(n+1),n*(n+1)+j,n+(n-j)*(n+1),n-j][b]
 pos.set(pos.subarray(k*3,k*3+3),a*3);pos[a*3+1]-=7;uv.set(uv.subarray(k*2,k*2+2),a*2);color.set(color.subarray(k*3,k*3+3),a*3)
 tint[a]=tint[k];let prev=k-[(n+1),1,-(n+1),-1][b]
 if(j&&pos[a*3]**2+pos[a*3+2]**2<24999999)ids.push(prev,a-1,k,k,a-1,a,k,a-1,prev,a,a-1,k)
 a++
 }
 for(let [k,q,s] of [['position',pos,3],['color',color,3],['uv',uv,2]])g.setAttribute(k,new T.BufferAttribute(q,s))
 g.setAttribute('tint',new T.BufferAttribute(tint,1));g.setIndex(ids);g.computeVertexNormals()
 let normals=g.attributes.normal
 for(let j=(n+1)**2;j<size;j++)normals.setXYZ(j,0,1,0)
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)if(!i||!j||i===n||j===n)normals.setXYZ(i+j*(n+1),0,1,0)
 return g
}
export function buildLand(scene,materials,tex){
 let mat=surface(tex),r=rng(4447),coarse=[],finest=new Map()
 for(let x=-5000;x<5000;x+=250)for(let z=-5000;z<5000;z+=250){
 if(length2(x+125,z+125)>5180)continue
 let tile=new T.Mesh(patch(x,z,20,250),mat);scene.add(tile);tile.receiveShadow=true
 coarse.push({x,z,k:x*20000+z,tile,g:tile.geometry})
 }
 const BORDER=1280,verts=[],cols=[],indices=[],uv=[]
 for(let i=0;i<=BORDER;i++){
 let a=i*TAU/BORDER,x=cos(a)*5000,z=sin(a)*5000
 for(let j=0;j<9;j++){
 let rad=[4970,5005,5006,5012,5012,4996,4988,4960,4690][j]
 verts.push(rad*cos(a),j===0?ground(x,z)-1:j===1?ground(x,z)-.2:[0,0,-6,-10,-24,-28,-117,-225,-370][j],rad*sin(a))
 let u=[1,.95,.8,1,.56,.9,.6,.39,.22][j]*(.84+.18*r());cols.push(u*.51,u*.6,u*.67);uv.push(i*.55,j*3)
 let k=i*9+j;if(i*j)indices.push(k-10,k-1,k,k,k-9,k-10)
 }}
 const wall=new T.BufferGeometry()
 for(let [key,arr,size] of [['position',verts,3],['color',cols,3],['uv',uv,2]])wall.setAttribute(key,new T.Float32BufferAttribute(arr,size))
 wall.setIndex(indices);wall.computeVertexNormals()
 let shell=materials.stone.clone();shell.side=T.DoubleSide;shell.vertexColors=true
 scene.add(new T.Mesh(wall,shell))
 const mirror=new T.WebGLRenderTarget(896,504,{type:T.HalfFloatType,depthBuffer:true})
 const virtual=new T.PerspectiveCamera(),surfacePlane=new T.Plane(),mirrorMatrix=new T.Matrix4()
 const look=new V(),up=new V(),clip=new T.Vector4(),corner=new T.Vector4()
 const waterMat=new T.ShaderMaterial({uniforms:{viewMirror:{value:mirrorMatrix},mirrorMap:{value:mirror.texture},useMirror:{value:0},clock:{value:0},night:{value:0},sky:{value:tex.sky}},vertexShader:`
 varying vec3 wp;attribute float basin;varying float shore;
 void main(){shore=basin;wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
 fragmentShader:`varying vec3 wp;varying float shore;
 uniform float clock,night,useMirror;uniform sampler2D sky,mirrorMap;uniform mat4 viewMirror;
 void main(){
 vec2 p=wp.xz;float t=clock;
 p+=.18*vec2(sin(p.x*.87+p.y*.54+t),sin(p.y*1.3+p.x*.5+t));float wave=sin(p.y*5.+t*1.9+sin(1.9*p.x+t))+sin(p.x*2.+p.y*9.-t*2.4)+.46*sin(p.x*11.+p.y*16.+t*3.);
 vec3 n=normalize(vec3(.032*sin(p.x*4.+t+p.y*7.)+.017*wave,1.,.038*wave));
 n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(75.,535.,length(wp-cameraPosition))*.87));
 vec3 v=normalize(cameraPosition-wp), refl=reflect(-v,n);
 vec2 uv=vec2(.5+atan(refl.z,refl.x)/6.2832,.5+asin(refl.y)/3.14159);
 vec3 sk=texture2D(sky,uv).rgb;
 float shoreMist=smoothstep(.75,1.,shore+.018*wave);
 vec3 shallow=mix(vec3(.008,.109,.151),vec3(.041,.47,.41),shoreMist);
 vec3 water=mix(shallow,sk,.16+.78*pow(1.-max(0.,dot(v,n)),3.));
 water+=vec3(.33,.43,.4)*smoothstep(.969,1.,shore+.009*wave)*(.52+.48*sin(shore*265.-t*2.+wave));
 water+=vec3(3.,2.2,1.)*pow(max(0.,dot(refl,normalize(vec3(.64,.81,-.49)))),230.);
 water*=mix(vec3(1.),vec3(.084,.18,.34),night);
 if(useMirror>.5){
   vec4 q=viewMirror*vec4(wp,1.);
   vec2 ref=q.xy/q.w*.5+.5;
   ref+=n.xz*vec2(.149,.26)*(.48+.52*smoothstep(3.,62.,distance(wp,cameraPosition)));
   float blend=smoothstep(0.,.08,min(min(ref.x,1.-ref.x),min(ref.y,1.-ref.y)));
   vec3 reflection=texture2D(mirrorMap,ref).rgb;
   water=mix(water,reflection*vec3(.79,.91,1.02),(1.-smoothstep(80.,515.,length(wp-cameraPosition)))*blend*(.127+.65*pow(1.-max(0.,dot(v,n)),3.)));
 }
 water+=night*vec3(.4,.69,1.3)*pow(max(0.,dot(refl,normalize(vec3(.36,.39,-.89)))),300.);
 gl_FragColor=vec4(mix(water,mix(vec3(.62,.78,.87),vec3(.03,.08,.14),night),smoothstep(140.,2150.,distance(wp,cameraPosition))*.34),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})

 const basin=new T.PlaneGeometry(2390,2940,320,396);basin.rotateX(-PI/2);basin.translate(2300,3,1080)
 let heights=basin.attributes.position,idx=basin.index.array,inside=[],depth=[]
 for(let i=0;i<heights.count;i++)depth.push(lake(heights.getX(i),heights.getZ(i)))
 for(let i=0;i<idx.length;i+=3)if(depth[idx[i]]<1.14)inside.push(idx[i],idx[i+1],idx[i+2])
 basin.setAttribute('basin',new T.Float32BufferAttribute(depth,1));basin.setIndex(inside)
 let water=new T.Mesh(basin,waterMat);scene.add(water)
 let tick=0
 // Oblique near plane rejects submerged geometry in the second, mirrored pass.
 function reflect(cam,renderer,stage,quality){
  let p=cam.position
  waterMat.uniforms.useMirror.value=0
  if(quality<2||p.y<3.13||p.y>142||lake(p.x,p.z)>1.73||!renderer)return
  virtual.position.set(p.x,6-p.y,p.z)
  cam.getWorldDirection(look);look.y*=-1
  up.set(0,1,0).applyQuaternion(cam.quaternion);up.y*=-1
  virtual.up.copy(up);virtual.lookAt(look.add(virtual.position));virtual.updateMatrixWorld()
  let matrix=virtual.projectionMatrix.copy(cam.projectionMatrix),e=matrix.elements
  surfacePlane.normal.set(0,1,0);surfacePlane.constant=-3.015;surfacePlane.applyMatrix4(virtual.matrixWorldInverse)
  const n=surfacePlane.normal;clip.set(n.x,n.y,n.z,surfacePlane.constant)
  corner.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14])
  let den=clip.dot(corner)
  if(den<.001)return
  clip.multiplyScalar(2/den)
  e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w
  virtual.projectionMatrixInverse.copy(matrix).invert()
  mirrorMatrix.multiplyMatrices(matrix,virtual.matrixWorldInverse)
  water.visible=false
  const prev=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
  renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(mirror);renderer.render(stage,virtual)
  renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=auto;water.visible=true
  waterMat.uniforms.useMirror.value=1
 }
 return (t,cam,renderer,stage,quality)=>{
 waterMat.uniforms.clock.value=t;waterMat.uniforms.night.value=scene.userData.night||0
 const p=cam.position,high=p.y>260
 let nearest=Infinity,choice=null
 for(let a of coarse){
 let d=max(abs(p.x-a.x-125),abs(p.z-a.z-125))
 a.tile.visible=d<max(2600,p.y*9+500)
 if(d>498||high){
 if(a.tile.geometry!==a.g)a.tile.geometry=a.g
 }else if(d<370){
 let entry=finest.get(a.k)
 if(entry){entry.last=t;a.tile.geometry=entry.g}
 else if(d<nearest){choice=a;nearest=d}
 }}
 if(choice){
 let geo=patch(choice.x,choice.z,160,250,true);choice.tile.geometry=geo
 finest.set(choice.k,{g:geo,last:t})
 }
 reflect(cam,renderer,stage,quality)
 if(finest.size>26)for(let [k,a] of finest)if(t-a.last>2){a.g.dispose();finest.delete(k)}
 }
}
export function batch(scene,geometry,material,instances,cast=true,receive=true){
 let mesh=new T.InstancedMesh(geometry,material,instances.length),dummy=new T.Object3D()
 instances.forEach(([x,y,z,sx,sy,sz,ry=0,color,rx=0,rz=0],i)=>{
 dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(sx,sy,sz);dummy.updateMatrix()
 mesh.setMatrixAt(i,dummy.matrix);if(color)mesh.setColorAt(i,color.isColor?color:new T.Color(color))
 });mesh.castShadow=cast;mesh.receiveShadow=receive;scene.add(mesh);return mesh
}
export function skyWorld(scene,tex){
 const sky=new T.Mesh(new T.SphereGeometry(16600,64,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{atlas:{value:tex.sky},night:{value:0},dusk:{value:0}},vertexShader:`varying vec3 d;
 void main(){ d=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D atlas;uniform float dusk,night;varying vec3 d;
 float hash(vec2 p){vec3 h=fract(vec3(p.xyx)*.1031);h+=dot(h,h.yzx+33.33);return fract((h.x+h.y)*h.z);}
 void main(){
 vec3 n=normalize(d);
 float u=.5+atan(n.z,n.x)/6.283185+.183;
 vec3 cloud=texture2D(atlas,vec2(fract(u),.5+asin(abs(n.y)*.94)/3.14159)).rgb;
 vec3 col=mix(vec3(.78,.91,1.03),cloud*vec3(1.35,1.46,1.53),smoothstep(-.08,.22,n.y));
 float glow=pow(max(0.,dot(n,normalize(vec3(.64,.81,-.49)))),11.);
 col+=vec3(.93,.56,.19)*glow;
 if(dusk>.5){float beam=max(0.,dot(n,normalize(vec3(.64,.31,-.49))));vec3 duskCloud=cloud*mix(vec3(1.89,.87,.37),vec3(.43,.36,.56),smoothstep(.0,.68,n.y));col=mix(vec3(1.,.51,.27),duskCloud,smoothstep(-.1,.23,n.y));col+=vec3(1.7,.93,.37)*(pow(beam,12.)+.93*pow(beam,160.)+3.*pow(beam,1950.));}
 if(n.y<0.) col=mix(col,mix(vec3(.73,.87,1.),vec3(1.37,.68,.31),dusk),smoothstep(.01,.12,-n.y));
 if(night>.5){
 vec3 dir=normalize(vec3(.36,.39,-.89));
 float h=length(n-dir);
 vec2 grid=n.xz/(1.+abs(n.y))*367.;
 float star=hash(floor(grid));
 float spots=(1.-smoothstep(.001,.208,length(fract(grid)-.5)))*smoothstep(.978,1.,star);
 vec3 stars=vec3(.82,.89,1.)*spots*6.8*smoothstep(.01,.38,n.y);
 vec3 vapor=cloud*vec3(.023,.037,.084);
 vec3 halo=vec3(.22,.41,.81)*(.36*exp(-5.9*h)+.63*exp(-23.*h));
 vec3 moon=vec3(1.51,1.91,2.31)*(1.-smoothstep(.043,.045,h));
 col=mix(vec3(.043,.078,.164),vapor+stars+halo+moon,smoothstep(-.06,.136,n.y));
 }
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}))
 sky.renderOrder=-1000;scene.add(sky)
 const N=256,r=rng(438),cloudTex=new T.DataTexture(Uint8Array.from({length:N*N},()=>r()*255),N,N,T.RedFormat)
 cloudTex.wrapS=cloudTex.wrapT=T.RepeatWrapping;cloudTex.magFilter=T.LinearFilter;cloudTex.minFilter=T.LinearFilter;cloudTex.needsUpdate=true
 const cloudMat=new T.ShaderMaterial({
  uniforms:{cloudTex:{value:cloudTex},night:{value:0},dusk:{value:0},tm:{value:0}},
  vertexShader:`varying vec3 coord;
  void main(){coord=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(coord,1.);}`,
  fragmentShader:`uniform sampler2D cloudTex;
  uniform float dusk,tm,night;
  varying vec3 coord;
  float noise(vec2 p){vec2 a=fract(p);return texture2D(cloudTex,(floor(p)+a*a*(3.-2.*a)+.5)/256.).r;}
  float mist(vec2 p){
   float s=0.,k=.56;
   for(int i=0;i<6;i++){s+=k*noise(p);p=mat2(1.76,-1.11,1.11,1.76)*p+vec2(7.,4.);k*=.52;}
   return s;
  }
  void main(){
   vec2 p=coord.xz*.00094+tm*.006;
   float ds=distance(coord,cameraPosition);
   float cover=mist(p),dx=mist(p+vec2(.083,-.063));
   float lit=smoothstep(.18,.9,cover+.9*(cover-dx));
   vec3 shadow=mix(vec3(.19,.39,.6),vec3(.36,.27,.36),dusk);
   vec3 glow=mix(vec3(1.3,1.42,1.5),vec3(1.86,1.15,.69),dusk);
   vec3 col=mix(shadow,glow,lit);
   col=mix(col,mix(vec3(.73,.87,1.),vec3(1.37,.68,.31),dusk),smoothstep(6200.,16100.,ds));
   gl_FragColor=vec4(col*mix(vec3(1.),vec3(.045,.078,.139),night),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 })
 let blanket=new T.Mesh(new T.PlaneGeometry(50000,50000),cloudMat);blanket.rotation.x=-PI/2;blanket.position.y=-348;scene.add(blanket)
 return (cam,t)=>{sky.position.copy(cam.position);sky.material.uniforms.night.value=cloudMat.uniforms.night.value=scene.userData.night||0;sky.material.uniforms.dusk.value=cloudMat.uniforms.dusk.value=scene.userData.sunset||0;cloudMat.uniforms.tm.value=t||0}
}