import * as T from 'three'
import {V,cos,sin,clamp,mix,PI,TAU} from './land.js'
export async function createView(canvas,progress){
 const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(57,1,.12,23000)
 scene.fog=new T.FogExp2(0xbad4e7,.00261)
 const tex={},mat={},manager=new T.TextureLoader()
 const manifest=Object.keys(window.textures);let loaded=0
 await Promise.all(manifest.map(async key=>{
 let tx=tex[key]=await manager.loadAsync(window.textures[key])
 if(!key.endsWith('_n'))tx.colorSpace=T.SRGBColorSpace
 tx.wrapS=tx.wrapT=key==='sky'?T.RepeatWrapping:T.MirroredRepeatWrapping;tx.anisotropy=key=='sky'?2:12
 progress(++loaded/manifest.length*.41)
 }))
 for(let k of ['stone','paving','rock','tile','wood','plaster','court','bark','grass','forest','road'])mat[k]=new T.MeshStandardMaterial({map:tex[k],normalMap:tex[k+'_n']||null,normalScale:new T.Vector2(.88,.88),roughness:.82})
 let env=tex.sky.clone();env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
 scene.environment=env;scene.environmentIntensity=.48
 const sun=new T.DirectionalLight(0xffdfad,3.44)
 sun.castShadow=true
 let shadow=sun.shadow;shadow.mapSize.set(4096,4096);shadow.normalBias=.033;shadow.bias=-.000081;shadow.radius=2.3
 shadow.camera.near=2;shadow.camera.far=860
 const ambient=new T.HemisphereLight(0xd7eaff,0xc6a689,.97);scene.add(sun,sun.target,ambient)
 let rim=new T.DirectionalLight(0xbce2ff,.54);rim.position.set(-2,1,1);scene.add(rim)
 const target=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,samples:4})
 target.depthTexture=new T.DepthTexture(8,8,T.UnsignedIntType)
 let fxscene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 let uniforms={beamPos:{value:new T.Vector2()},strength:{value:0},tint:{value:new T.Color()},nearClip:{value:.12},src:{value:target.texture},depth:{value:target.depthTexture},size:{value:new T.Vector2()},vigor:{value:0},glare:{value:0},ao:{value:1}}
 const fx=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:`
 varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}
 `,fragmentShader:`
 varying vec2 p;
 uniform sampler2D src,depth;
 uniform vec2 size,beamPos;uniform float strength;uniform vec3 tint;
 uniform float vigor,glare,ao,nearClip;
 float dist(vec2 q){return nearClip/(1.-texture2D(depth,q).x*(1.-nearClip/23000.));}
 void main(){
 vec3 col=texture2D(src,p).rgb;
 float z=dist(p),shade=0.;
 vec3 spread=vec3(0.);
 float rad=clamp(size.y*.37/z,2.,46.);
 vec2 axis=vec2(.92,.39);
 for(int i=0;i<12;i++){
  axis=mat2(-.737,-.676,.676,-.737)*axis;
  vec2 dir=axis/size;
  float distf=(float(i)+1.)/12.;
  vec2 off=dir*(rad*distf);
  float v1=z-dist(p+off),v2=z-dist(p-off);
  float d=.05+.74*distf;
  float oc=clamp((v1+v2-.027*z*.08)*3.2/d,0.,1.);
  shade+=oc*(1.-smoothstep(d*.09,d*2.1,max(abs(v1),abs(v2))));
  vec3 b=texture2D(src,p+dir*(1.+distf*distf*23.)).rgb;
  spread+=clamp(b-.86,0.,3.);
 }
 col*=1.-ao*.061*shade*(1.-smoothstep(45.,127.,z));
 col+=spread*.026;
 if(strength>.001){
  vec2 ray=beamPos-p;
  vec2 adjust=vec2(size.x/size.y,1.);
  float dRay=length(ray*adjust);
  float dust=fract(dot(vec2(0.06711056,0.00583715),floor(p*size)));
  dust=fract(52.982*dust);
  float illum=0.;
  for(int i=0;i<24;i++){
   float f=(float(i)+dust)/24.;
   vec2 x=p+ray*f*.84;
   illum+=smoothstep(485.,2900.,dist(x))*(1.-.53*f);
  }
  col+=tint*strength*illum*.0091*exp(-1.86*dRay);
  float flare=exp(-10.*dRay)+.46*exp(-22.*abs(ray.y)-4.*dRay);
  col+=tint*strength*flare*.42*smoothstep(500.,5100.,dist(clamp(beamPos,vec2(.001),vec2(.999))));
 }
 vec2 q=p-.5;
 float g=dot(q,q);
 col*=1.06-.61*g;
 col+=vec3(.011,.022,.033)*exp(-col*6.);
 col+=vec3(.74,.49,.23)*glare;
 col=mix(col,vec3(.63,.015,.018),smoothstep(.06,.5,g)*vigor);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor.rgb=clamp((gl_FragColor.rgb-.5)*1.102+.482,0.,1.);
 }`})
 fxscene.add(new T.Mesh(new T.PlaneGeometry(2,2),fx))
 let quality=2
 function size(){
 const h=innerHeight,w=innerWidth,pix=Math.min(Math.max(devicePixelRatio,[.74,1,1,1.45][quality]),[.74,1,1.3,1.75][quality],[810,1120,1512,2160][quality]/h)
 cam.aspect=w/h;cam.updateProjectionMatrix();renderer.setPixelRatio(pix);renderer.setSize(w,h,false)
 const sx=Math.floor(w*pix),sy=Math.floor(h*pix)
 target.samples=[0,2,4,4][quality];target.setSize(sx,sy);uniforms.size.value.set(sx,sy)
 }
 window.addEventListener('resize',size);size()
 function setQuality(q){
 quality=q;uniforms.ao.value=q===0?0:1
 shadow.mapSize.setScalar([1536,2048,4096,4096][q]);if(shadow.map){shadow.map.dispose();shadow.map=null}
 size()
 }
 let indoors=false
 const direction=new V(),projected=new V(),offset=new V(.64,.81,-.49).normalize().multiplyScalar(395)
 function atmosphere(mode){
 let evening=mode===1,night=mode===2
 sun.color.set(evening?0xffb361:0xffdfad)
 sun.intensity=evening?4.14:3.44
 offset.set(.64,evening?.31:.81,-.49).normalize().multiplyScalar(395)
 scene.environmentIntensity=evening?.38:.51
 ambient.intensity=evening?.81:1.05
 ambient.color.set(evening?0xffdcba:0xd7eaff)
 rim.color.set(evening?0x92aeef:0xbce2ff)
 scene.fog.color.set(evening?0xe4b799:0xb9d3e2)
 scene.userData.sunset=evening?1:0
 scene.userData.night=night?1:0
 uniforms.tint.value.set(night?0x90ceff:evening?0xffb36b:0xffebc9)
 if(night){
 sun.color.set(0x9cc8ff);sun.intensity=1.25
 ambient.color.set(0x7895ce);ambient.intensity=.63
 offset.set(.36,.39,-.89).normalize().multiplyScalar(395)
 rim.color.set(0x6a88d7);scene.environmentIntensity=.12
 scene.fog.color.set(0x334971)
 }
 }
 function draw(focus,extent=69,hurt=0,flash=0){
 sun.castShadow=extent<1400
 const step=extent*2/shadow.mapSize.width
 sun.target.position.copy(focus).divideScalar(step).round().multiplyScalar(step)
 sun.position.copy(sun.target.position).add(offset)
 Object.assign(shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});shadow.camera.updateProjectionMatrix()
 const beam=direction.copy(offset).normalize().dot(cam.getWorldDirection(projected))
 uniforms.strength.value=indoors||quality<2||beam<.53||cam.position.y>300?0:clamp((beam-.53)*2.5)*(.86-.46*scene.userData.night)
 if(uniforms.strength.value){
  projected.copy(cam.position).add(offset).project(cam)
  uniforms.beamPos.value.set(.5+.5*projected.x,.5+.5*projected.y)
 }
 uniforms.nearClip.value=cam.near;uniforms.vigor.value=hurt;uniforms.glare.value=flash
 renderer.setRenderTarget(target);renderer.render(scene,cam);renderer.setRenderTarget(null);renderer.render(fxscene,ortho)
 }
 const outdoorFog=scene.fog
 function interior(floor){
  indoors=!!floor
  for(let l of [sun,ambient,rim])l.visible=!floor
  scene.fog=floor?new T.FogExp2(floor.fogColor,floor.fogDensity):outdoorFog
  scene.background=floor?new T.Color(floor.fogColor):null
  scene.environmentIntensity=floor?.045:scene.userData.night?.12:scene.userData.sunset?.38:.51
  renderer.toneMappingExposure=floor?1.12:1.08
 }
 return {scene,cam,tex,mat,renderer,draw,setQuality,atmosphere,interior}
}