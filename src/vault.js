import * as T from 'three'

// Each key is a room. Adjacent rooms share a vaulted passage, '.' is solid rock.
// S return circle, X stair, K seal, C treasury, L archive, * encounter, B throne.
const plans = [
  ['初誓长廊','第一批筑塔人在岩层间发现了风。他们沿风声刻下石阶。','..X../CK*L./..S..'],
  ['引灯人之庭','引灯人的腰间有两串钥匙。一串通往上层，另一串交给后来者。','..*K./L.*../**+*X/.CS..'],
  ['眺望者的回廊','守夜人从彩窗辨别星辰。最暗的那一颗，总比钟声早到一刻。','L*.*X/.*+*./C+.*K/.S...'],
  ['旌旗议堂','各城的使者曾在这里交换旗帜。石柱顶部刻着他们离开的日期。','X**.K/..*.+/L*+**/..S.C'],
  ['失语钟楼','最后一口大钟落入水中。此后每逢涨潮，塔内便传来沉闷的回响。','K.L.X/**+**/+.C.+/**+**/..S..'],
  ['沉泉柱庭','从石缝里渗出的水带着咸味。老匠人说，底下曾经有海。','.K.+L/.*.*./.*+*X/.C.S.'],
  ['苔生祭室','巡礼者把种子塞入石墙，约定回程时来看。如今树根已长过两层石阶。','X*.*K/.+L+./.*.*C/.S...'],
  ['青铜水闸','水闸的手轮上刻着两行名字。一行是值守者，另一行是失踪的人。','L*..X/.+***/.*.C+/K**+./...S.'],
  ['倒映之殿','祭司在水面绘下塔的全图。一滴雨落下，图中便多了一间房。','C*+*X/.*.*./.*L+K/...S.'],
  ['无月潮汐','水退到了看不见的地方。岸边留下了第一块会发光的蓝晶。','..K../L*+*X/+.C.+/**+**/..S..'],
  ['晶脉前庭','采晶者把矿灯留在了入口。晶石会在脚步靠近时慢慢变亮。','X*.+K/.*.*./C+*+L/...S.'],
  ['寒星井','仰望井口的观测者，一生都在记录同一场流星雨。','.K*L./..*../C*+*X/..S..'],
  ['孤光回廊','一束光在两片晶面间往返了整整七年。人们用它校准钟表。','X..*K/**+*./L.*.+/..+*C/..S..'],
  ['裂镜迷宫','走在最前面的人举起右手。他在镜中看见的影子却转身离开了。','L+.*X/.*.*./.*+*./C+.*K/.S...'],
  ['群星秘藏','最古老的晶核中藏着一粒火。触及它的工匠听见了炉膛的呼吸。','X*.*K/.*C*./.+.*./L*+*./..S..'],
  ['余烬工坊','工匠们说，铸造门锁之前，必须先想好把钥匙交给谁。','K*..L/.*+*+/C+*.*/..+*X/..S..'],
  ['绯铜列柱','高温熔去了守卫们的名牌。此后他们只记得最后一道命令。','..X../C*+*K/.*.*./L+.*./...S.'],
  ['黑火圣所','守卫队长的手记停在半页。最后一行写着，王座后的风又吹起来了。','.L.+X/.*.*./K*+*./..*.C/..+*+/..S..'],
  ['王座门廊','铜门上的誓言被磨去了大半。依稀可辨的几个字是，永远为归来者留灯。','K+X+C/.*.*./.+L+./.*+*./..S..'],
  ['永燃王庭','塔顶的石碑没有记录胜者的名字。有人在背面画了一条回家的路。','B']
]
const themes = [
  {name:'誓约圣廊',fog:0x344253,key:0xffdbac,sky:0xaed4ff,low:0x906548,
    wall:0xe4d3ae,floor:0xada299,cap:0xffe6b0,trim:0xd5a15a,flag:0x1b4960,
    fire:0xff8830,glass:0x5fd7ff,night:0x223750,foes:['boar','wolf','wasp','sentinel']},
  {name:'镜潮遗庭',fog:0x173e43,key:0xb9f6e4,sky:0xb8e8ec,low:0x4a7976,
    wall:0x8caaa3,floor:0x819a94,cap:0xabc3af,trim:0xc3a06c,flag:0x285440,
    fire:0xffa551,glass:0x61ffe6,night:0x173c42,foes:['plant','wasp','stag','wolf']},
  {name:'星晶深窟',fog:0x232852,key:0xb9cfff,sky:0xbac8ff,low:0x885998,
    wall:0xa4a4c6,floor:0xa2abbb,cap:0xacbdde,trim:0xc9ae8d,flag:0x56358b,
    fire:0xb686ff,glass:0x6edeff,night:0x251c53,foes:['wasp','sentinel','stag','plant']},
  {name:'烬铜王庭',fog:0x48232a,key:0xffd3ba,sky:0xc7bfd7,low:0xa8432a,
    wall:0xa39087,floor:0xa69795,cap:0xdec5a7,trim:0xd1a461,flag:0x8d202a,
    fire:0xff5a16,glass:0xffad49,night:0x4e1919,foes:['sentinel','wolf','sentinel','stag']}
]
const {PI,sin,cos,abs,round,min,max,ceil,hypot,sqrt}=Math, TAU=PI*2, V=T.Vector3
const choice=(s,x,z)=>((Math.imul((x+257),48611)^Math.imul(z+7,109121)^Math.imul(s,3266489917))>>>0)%1024

// Data only. Physics, rendering, map and encounter positions use the same plan.
export function vaultPlan(n=1){
  n=min(20,max(1,Math.floor(Number(n)||1)))
  const [name,story,graph]=plans[n-1], rows=graph.split('/').map(s=>s.trim())
  const tier=Math.floor((n-1)/5), paint=themes[tier], throne=n===20
  const rooms=[],paths=[],enemies=[],obstacles=[],step=n===18?38:42
  let start,chest,seal,lore,exit
  if(throne){
    rooms.push({x:0,z:0,w:66,d:94,key:'B',doors:[0,0,0,0]})
    start=[0,37];exit=[0,-37];seal=[-22,-20];chest=[22,-20];lore=[21,26]
    enemies.push([0,-6,'boss'],[-8,8,'sentinel'],[8,8,'sentinel'])
  }else{
    for(let j=0;j<rows.length;j++)for(let i=0;i<rows[j].length;i++){
      const key=rows[j][i]
      if(key==='.')continue
      const x=(i-2)*step,z=(j-(rows.length-1)/2)*step
      const w=key==='S'?30:key==='X'?32:24+2*(choice(n,i,j)%5)
      const d=key==='S'?34:key==='X'?30:24+2*(choice(47+n,j,i)%5)
      const room={x,z,w,d,key,doors:[0,0,0,0]}
      rooms.push(room)
      if(key==='S')start=[x,z+4]
      if(key==='X')exit=[x,z-3]
      if(key==='K')seal=[x,z]
      if(key==='C')chest=[x,z]
      if(key==='L')lore=[x,z]
      if(key==='*'){
        let kind=paint.foes[(n+i+2*j)%4]
        enemies.push([x,z,kind])
      }
    }
    for(const r of rooms)for(const axis of [0,1]){
      const q=rooms.find(b=>b.x===r.x+axis*step&&b.z===r.z+(1-axis)*step)
      if(!q)continue
      const length=step-(axis?r.w+q.w:r.d+q.d)*.5
      const width=8+2*((n+r.key.charCodeAt(0))%2)
      r.doors[axis?1:2]=q.doors[axis?3:0]=width
      paths.push({x:r.x+axis*(r.w+length)/2,z:r.z+(1-axis)*(r.d+length)/2,
        w:axis?length:width,d:axis?width:length,axis,width,length})
    }
    while(enemies.length<min(7,3+Math.floor(n/4))){
      const roomsWithFoes=rooms.filter(q=>q.key==='*')
      const room=roomsWithFoes[enemies.length%roomsWithFoes.length]
      const same=enemies.filter(e=>hypot(e[0]-room.x,e[1]-room.z)<10).length
      enemies.push([room.x+(same%2?4:-4),room.z+2*(same%3),paint.foes[(n+enemies.length)%4]])
    }
    enemies.length=min(7,enemies.length)
  }
  const rects=rooms.concat(paths)
  const bounds={minX:min(...rooms.map(r=>r.x-r.w/2)),maxX:max(...rooms.map(r=>r.x+r.w/2)),
    minZ:min(...rooms.map(r=>r.z-r.d/2)),maxZ:max(...rooms.map(r=>r.z+r.d/2))}
  function inside(x,z){
    for(const b of rects)if(abs(x-b.x)<=b.w*.5&&abs(z-b.z)<=b.d*.5)return true
    return false
  }
  let indexed=0
  const bins=new Map()
  function walkable(x,z,r=.4){
    if(!inside(x,z))return false
    const edge=r+.32
    if(r>0&&(!inside(x+edge,z+edge)||!inside(x-edge,z-edge)||!inside(x+edge,z-edge)||!inside(x-edge,z+edge)))return false
    for(;indexed<obstacles.length;indexed++){
      const c=obstacles[indexed],a=c.r+2.5
      for(let i=Math.floor((c.x-a)/8);i<=Math.floor((c.x+a)/8);i++){
        for(let j=Math.floor((c.z-a)/8);j<=Math.floor((c.z+a)/8);j++){
          const key=i+128*j
          if(!bins.has(key))bins.set(key,[])
          bins.get(key).push(c)
        }
      }
    }
    const local=r>2.5?obstacles:bins.get(Math.floor(x/8)+128*Math.floor(z/8))
    if(!local)return true
    for(const c of local){
      const dx=x-c.x,dz=z-c.z
      if(dx*dx+dz*dz<(c.r+r)*(c.r+r))return false
    }
    return true
  }
  function drawMap(ctx){
    ctx.save();ctx.lineWidth=.9
    for(const pass of [0,1])for(const b of rects){
      const args=[b.x-b.w/2,b.z-b.d/2,b.w,b.d]
      if(pass===0){ctx.strokeStyle='#c3ac7d';ctx.strokeRect(...args)}
      else{ctx.fillStyle=b.key?'#39475a':'#303c4c';ctx.fillRect(...args)}
    }
    ctx.fillStyle='#17212c'
    for(const c of obstacles){ctx.beginPath();ctx.arc(c.x,c.z,c.r,0,TAU);ctx.fill()}
    ctx.restore()
  }
  return {n,tier,throne,name,story,theme:paint.name,fogColor:paint.fog,fogDensity:throne?.015:.020,
    start,exit,chest,lore,seal,enemies,rooms,paths,obstacles,bounds,walkable,drawMap}
}

function emitShape(kind){
  if(kind==='box')return new T.BoxGeometry(1,1,1)
  if(kind==='slab')return new T.PlaneGeometry(1,1)
  if(kind==='gem')return new T.OctahedronGeometry(.5)
  if(kind==='chunk')return new T.IcosahedronGeometry(.5)
  if(kind==='crystal')return new T.CylinderGeometry(.34,.5,1,6)
  if(kind==='spike')return new T.ConeGeometry(.5,1,6)
  if(kind==='column')return new T.CylinderGeometry(.455,.50,1,10)
  if(kind==='cup')return new T.CylinderGeometry(.5,.28,1,8)
  if(kind==='round')return new T.CylinderGeometry(.5,.5,1,12)
  if(kind==='medal')return new T.CircleGeometry(1,32)
  if(kind==='ring')return new T.RingGeometry(.952,1,48)
  if(kind==='hair')return new T.RingGeometry(.986,1,64)
  if(kind==='half')return new T.RingGeometry(.965,1,24,1,0,PI)
  if(kind==='crescent')return new T.CircleGeometry(1,24,0,PI)
  // The spandrel closes the space between the round arch and its lintel.
  const shape=new T.Shape()
  if(kind==='fascia'){
    shape.moveTo(-1,0);shape.lineTo(-1,1.1);shape.lineTo(1,1.1);shape.lineTo(1,0)
    shape.absarc(0,0,1,0,PI,false)
  }else{
    shape.absarc(0,0,1,0,PI,false)
    shape.absarc(0,0,.89,PI,0,true)
  }
  const g=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:12})
  g.translate(0,0,-.5)
  return g
}

const vertexUV=[
  '#include <uv_vertex>',
  '#ifdef USE_INSTANCING',
  '  vec3 sizes=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));',
  '  vec2 area=abs(normal.y)>.9?sizes.xz:abs(normal.x)>.90?sizes.zy:sizes.xy;',
  '  vec2 vaultUv=uv*area*uvPerMetre;',
  '  #ifdef USE_MAP','  vMapUv=vaultUv;','#endif',
  '  #ifdef USE_NORMALMAP','  vNormalMapUv=vaultUv;','#endif',
  '  #ifdef USE_ROUGHNESSMAP','  vRoughnessMapUv=vaultUv;','#endif',
  '#endif',
].join('\n')

function buildFloor(scene,materials,f){
  const {n,tier,throne,obstacles}=f,p=themes[tier]
  let state=(91273*n+7)|0
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)|0)>>>0)/4294967296
  const root=new T.Group()
  root.name='Vault '+n+' • '+f.name;root.position.y=5;scene.add(root)
  // Bake broad indirect light and contact occlusion into one floor-space atlas.
  // The direct point lights move between the nearest visible sconces.
  const w=576,scale=w/320
  const field=new Uint8Array(w*w*4)
  for(let i=3;i<field.length;i+=4)field[i]=255
  const bake=new T.DataTexture(field,w,w)
  bake.magFilter=bake.minFilter=T.LinearFilter
  bake.needsUpdate=true
  const geometries={},mats={},batches=new Map(),anim=[],sparks=[],fires=[],lanterns=[],shafts=[],pulse={value:0}
  const sectors=f.rooms.concat(f.paths),packs=[]
  let sector=-1,lastView=''
  const M=new T.Matrix4(),Q=new T.Quaternion(),A=new T.Euler(),P=new V(),S=new V(),C=new T.Color()
  let frame=new T.Matrix4(),parent=root
  function at(x,z,yaw,callback,up=0){
    const saved=frame
    frame=saved.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x,up,z))
    callback()
    frame=saved
  }
  function moving(x,y,z,yaw,callback){
    const oldParent=parent, oldFrame=frame
    const group=new T.Group()
    group.position.set(x,y,z).applyMatrix4(frame)
    group.rotation.setFromRotationMatrix(frame);group.rotateY(yaw)
    oldParent.add(group)
    parent=group;frame=new T.Matrix4()
    callback();parent=oldParent;frame=oldFrame
    return group
  }
  function mark(x,z,r,color=0,power=.5){
    const pos=P.set(x,0,z).applyMatrix4(frame),px=w/2+pos.x*scale,pz=w/2+pos.z*scale
    const rad=max(1.7,r*scale),rr=1/(rad*rad)
    C.set(color)
    for(let j=max(0,Math.floor(pz-rad));j<=min(w-1,ceil(pz+rad));j++)for(let i=max(0,Math.floor(px-rad));i<=min(w-1,ceil(px+rad));i++){
      const q=1-((i-px)**2+(j-pz)**2)*rr
      if(q<0)continue
      const index=(j*w+i)*4,k=power*q*q
      if(!color)field[index+3]*=1-min(.96,k)
      else{
        field[index]=min(255,field[index]+k*128*C.r)
        field[index+1]=min(255,field[index+1]+k*128*C.g)
        field[index+2]=min(255,field[index+2]+k*128*C.b)
      }
    }
  }
  function block(x,z,r){
    const q=P.set(x,0,z).applyMatrix4(frame)
    obstacles.push({x:q.x,z:q.z,r})
    mark(x,z,r+1.38,0,.94)
  }
  function surface(key,texture,gain,uv,hints={}){
    const m=mats[key]=materials[texture]?.clone()||new T.MeshStandardMaterial()
    m.vertexColors=false;m.color.setScalar(gain)
    Object.assign(m,hints)
    m.onBeforeCompile=shader=>{
      shader.uniforms.vaultField={value:bake}
      shader.uniforms.uvPerMetre={value:uv}
      shader.vertexShader='uniform float uvPerMetre; varying vec3 vaultPos;\n'+shader.vertexShader
        .replace('#include <uv_vertex>',vertexUV)
        .replace('#include <project_vertex>','#include <project_vertex>\nvaultPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;')
      shader.fragmentShader='uniform sampler2D vaultField; varying vec3 vaultPos;\n'+shader.fragmentShader
        .replace('#include <opaque_fragment>',[
          'vec4 bounce=texture2D(vaultField,vaultPos.xz/320.+.5);',
          'float rise=max(vaultPos.y-5.,0.);',
          'outgoingLight+=diffuseColor.rgb*bounce.rgb*(.32+.88*exp(-.14*rise));',
          'outgoingLight*=mix(bounce.a,1.,smoothstep(.15,3.4,rise));',
          '#include <opaque_fragment>'
        ].join('\n'))
    }
  }
  surface('wall','stone',1.18,.213)
  surface('roof','stone',1.05,.22,{side:T.DoubleSide})
  surface('floor','paving',1.04,.202,{roughness:tier===1?.38:.62})
  surface('cap','plaster',materials.plaster?1.23:.57,.29,{roughness:.68})
  surface('rock','rock',1.36,.21)
  surface('wood','wood',1.24,.47)
  surface('metal',null,.93,.5,{metalness:.49,roughness:.34})
  surface('silk',null,.84,.5,{side:T.DoubleSide})
  surface('quartz',null,1.35,.5,{roughness:.21,metalness:.34,flatShading:true})
  // Light catches on the fractured crystal faces. The wave phase is evaluated
  // in world space so that adjacent faces share their internal bands.
  const quartz=mats.quartz,compileQuartz=quartz.onBeforeCompile
  quartz.customProgramCacheKey=()=> 'vault-quartz'
  quartz.onBeforeCompile=shader=>{
    compileQuartz(shader)
    shader.uniforms.clock=pulse
    shader.fragmentShader='uniform float clock;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',[
      'vec3 wp=vaultPos;',
      'float angle=dot(normal,vec3(.36,.53,.64));',
      'float seam=sin(wp.y*6.9+wp.x*3.7+wp.z*5.6+sin(wp.y*2.64));',
      'float mist=.5+.5*sin(wp.y*1.7+wp.x*.9+sin(wp.z*1.8)+clock*.34);',
      'float rim=pow(abs(1.-abs(dot(normal,normalize(vViewPosition)))),2.);',
      'vec3 base=mix(vec3(.037,.02,.12),vec3(.103,.38,.91),mist);',
      'outgoingLight=outgoingLight*(.13+.12*angle)+base*(.33+.57*angle)+',
      ' vec3(.064,.67,1.53)*(rim+.11*smoothstep(.8,.99,seam));',
      '#include <opaque_fragment>'
    ].join('\n'))
  }
  const weave=mats.silk,compileSilk=weave.onBeforeCompile
  weave.customProgramCacheKey=()=> 'vault-cloth'
  weave.onBeforeCompile=shader=>{
    compileSilk(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',[
      'vec3 cloth=vaultPos*vec3(61.,58.,64.);',
      'float threads=sin(cloth.x+cloth.z)*sin(cloth.y+cloth.z*.67);',
      'outgoingLight*=.97+.10*threads+.032*cos(cloth.z*.59+cloth.x*.14);',
      '#include <opaque_fragment>'
    ].join('\n'))
  }
  const water=tier===1
  if(water||tier===3){
    const stream=mats.stream=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})
    stream.customProgramCacheKey=()=> 'vault-flow-'+tier
    stream.onBeforeCompile=shader=>{
      shader.uniforms.clock=pulse
      shader.vertexShader='varying vec3 streamPos;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nstreamPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;')
      shader.fragmentShader='varying vec3 streamPos; uniform float clock;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',[
        'vec3 v=streamPos;',
        'float stream=v.x*17.+v.z*14.;',
        'float wave=v.y*7.+v.x*2.+v.z*3.+clock*'+(water?'6.1;':'1.55;'),
        'float s=sin(wave+cos(stream*.33)+sin(wave*.39-stream*.75));',
        'float e=smoothstep(.25,1.,s)*(.73+.27*sin(stream*1.88));',
        water?'outgoingLight=vec3(.012,.13,.157)+vec3(.18,.58,.75)*e;':
          'outgoingLight=vec3(.66,.043,.015)+vec3(3.5,.54,.052)*e;',
        '#include <opaque_fragment>'
      ].join('\n'))
    }
  }
  for(const key of ['lit','bright','gate','spirit','shard']){
    const m=mats[key]=new T.MeshBasicMaterial({vertexColors:false,side:T.DoubleSide})
    m.color.setScalar(key==='bright'?5.7:key==='lit'?1.24:2.35)
  }
  function piece(kind,mat,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
    const id=parent.id+' '+kind+' '+mat
    let b=batches.get(id)
    if(!b)batches.set(id,b={kind,mat,parent,matrix:[],color:[],groups:[]})
    let span=b.groups[b.groups.length-1]
    if(!span||span.sector!==sector){
      span={sector,first:b.color.length/3,length:0}
      b.groups.push(span)
    }
    span.length++
    Q.setFromEuler(A.set(rx,ry,rz,'YXZ'))
    M.compose(P.set(x,y,z),Q,S.set(sx,sy,sz)).premultiply(frame)
    M.toArray(b.matrix,b.matrix.length)
    C.set(color).toArray(b.color,b.color.length)
  }
  const box=(...a)=>piece('box',...a)
  const flat=(mat,col,x,y,z,a,b,ang=0)=>piece('slab',mat,col,x,y,z,a,b,1,-PI/2,ang)
  const circle=(kind,mat,col,x,y,z,r,h=r,ground=false)=>piece(kind,mat,col,x,y,z,r,h,1,ground?-PI/2:0)
  const post=(kind,mat,col,x,y,z,r,h)=>piece(kind,mat,col,x,y,z,r,h,r)
  function visual(bucket,x,y,z,size,col,style=0){
    const q=P.set(x,y,z).applyMatrix4(frame)
    bucket.push({x:q.x,y:q.y,z:q.z,size,col,style,phase:random()*TAU})
  }
  function light(x,y,z,col,power=1){
    const q=P.set(x,y,z).applyMatrix4(frame)
    lanterns.push({x:q.x,y:q.y,z:q.z,col,power,phase:random()*TAU})
  }
  function batch(){
    for(const b of batches.values()){
      const g=geometries[b.kind]||=emitShape(b.kind)
      const m=new T.InstancedMesh(g,mats[b.mat],b.color.length/3)
      m.instanceMatrix.array.set(b.matrix)
      m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(b.color),3)
      m.receiveShadow=mats[b.mat].isMeshStandardMaterial===true
      m.castShadow=m.receiveShadow&&b.mat!=='floor'&&b.mat!=='roof'&&b.kind!=='slab'&&b.kind!=='vault'
      m.name=b.mat+'/'+b.kind
      b.parent.add(m)
      if(b.groups.length>1){
        m.computeBoundingSphere()
        packs.push({m,spans:b.groups,matrix:m.instanceMatrix.array.slice(),colors:m.instanceColor.array.slice()})
      }
    }
    batches.clear()
  }

  // Walk rays through the actual room and doorway rectangles. Keep complete
  // instance ranges for the visible sectors. A new buffer upload is only
  // necessary when the set changes, never for a camera rotation in place.
  const cells=sectors.map((v,id)=>({
    id,x0:v.x-v.w*.5,x1:v.x+v.w*.5,z0:v.z-v.d*.5,z1:v.z+v.d*.5
  }))
  const contains=(c,x,z)=>x>=c.x0&&x<=c.x1&&z>=c.z0&&z<=c.z1
  for(const c of cells)c.near=cells.filter(v=>v!==c&&c.x0<=v.x1&&c.x1>=v.x0&&c.z0<=v.z1&&c.z1>=v.z0)
  const rays=Array.from({length:196},(_,i)=>{
    const a=TAU*(i+.5)/196
    return {dx:cos(a),dz:sin(a)}
  })
  let lastX=-1e6,lastZ=1e6
  function visibility(x,z){
    if(throne||Math.abs(x-lastX)+Math.abs(z-lastZ)<.13)return
    lastX=x;lastZ=z
    const here=cells.find(c=>contains(c,x,z))
    const on=new Set([-1])
    if(here){
      on.add(here.id)
      for(const c of here.near)on.add(c.id)
      for(const {dx,dz} of rays){
        let c=here
        for(let i=0;i<7;i++){
          const a=dx>0?c.x1:c.x0,b=dz>0?c.z1:c.z0
          const t=min((a-x)/dx,(b-z)/dz)+.01
          if(t>107)break
          const u=x+t*dx,v=z+t*dz
          let next=null
          for(const q of c.near)if(contains(q,u,v)){next=q;break}
          if(!next)break
          on.add(next.id)
          c=next
        }
      }
    }else for(const c of cells)on.add(c.id)
    const key=[...on].sort((a,b)=>a-b).join(',')
    if(key===lastView)return
    lastView=key
    for(const {m,spans,matrix,colors} of packs){
      let count=0
      for(const span of spans)if(on.has(span.sector)){
        const end=span.first+span.length
        m.instanceMatrix.array.set(matrix.subarray(span.first*16,end*16),count*16)
        m.instanceColor.array.set(colors.subarray(span.first*3,end*3),count*3)
        count+=span.length
      }
      m.visible=count>0;m.count=count
      m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
    }
  }


  const basalt=0x41434b, bronze=0x8c6038,black=0x25232b,ivory=0xf6deab
  function brazier(x,z,y=0,r=1){
    const hh=y+r*1.74
    post('round','cap',basalt,x,y+r*.22,z,r*.93,r*.44)
    post('round','metal',bronze,x,y+r*.13,z,r*.95,r*.073)
    post('column','metal',bronze,x,y+r*.77,z,r*.46,r*.94)
    for(const a of [-1,1])post('round','metal',p.trim,x,y+r*(.789+a*.224),z,r*.56,r*.092)
    post('round','metal',p.trim,x,y+r*1.14,z,r*.59,r*.14)
    post('cup','metal',basalt,x,y+r*1.39,z,r*1.12,r*.38)
    post('round','metal',p.trim,x,y+r*1.60,z,r*1.15,r*.09)
    post('cup','bright',p.fire,x,y+r*1.62,z,r*.98,r*.1)
    for(let i=0;i<5;i++){
      const angle=TAU*i/5
      const px=x+.471*r*cos(angle),pz=z+.471*r*sin(angle)
      piece('gem','metal',bronze,px,y+r*1.576,pz,.159*r,.61*r,.146*r)
    }
    visual(fires,x,hh+.38*r,z,1.18*r,p.fire,1)
    visual(sparks,x,hh+.20*r,z,4.65*r,p.fire,0)
    for(let i=0;i<4;i++)visual(sparks,x,hh+.05*r,z,.08*r,p.fire,2)
    light(x,hh+.42*r,z,p.fire,r)
    mark(x,z,7.4*r,p.fire,.97)
    mark(x,z,3*r,p.fire,.74)
    if(y<.3)block(x,z,r*.57)
  }
  function pillar(x,z,h,r=1){
    const width=r*1.91
    block(x,z,1.13*r)
    box('cap',basalt,x,.16,z,width*1.12,.32,width*1.12)
    box('cap',p.cap,x,.41,z,width,.19,width)
    post('round','cap',p.wall,x,.84,z,r*1.75,.7)
    post('round','metal',p.trim,x,1.2,z,r*1.88,.10)
    post('round','cap',p.cap,x,1.37,z,r*1.71,.22)
    post('column','wall',p.cap,x,h*.5+.32,z,r*1.45,h-2.22)
    for(let i=0;i<4;i++){
      const a=i*PI/2+PI/4
      post('column','cap',p.cap,x+r*.69*cos(a),h*.5+.32,z+r*.69*sin(a),r*.28,h-2.17)
    }
    for(const fy of [1.63,h-1.35])post('round','metal',p.trim,x,fy,z,r*1.72,.17)
    post('cup','cap',p.cap,x,h-.91,z,r*2.28,.71)
    box('cap',p.cap,x,h-.33,z,width*1.16,.47,width*1.16)
    box('metal',p.trim,x,h-.058,z,width*1.18,.102,width*1.18)
  }
  function arch(x,y,z,r,h,depth=.95,rich=true){
    piece('vault','wall',p.cap,x,y,z,r,h,depth)
    if(!rich)return
    for(const sign of [-1,1]){
      piece('half','metal',p.trim,x,y,z+sign*(depth*.5+.012),r*.933,h*.933,1)
    }
    for(let j=1;j<10;j++){
      const a=j*PI/10
      box(j===5?'metal':'cap',j===5?p.trim:p.cap,x+r*.954*cos(a),y+h*.954*sin(a),z,
        j===5?.56:.18,h*(j===5?.235:.153),depth+.155,0,0,a-PI/2)
    }
  }
  function banner(x,y,z,w,h){
    box('metal',p.trim,x,y,z,w+.53,.11,.13)
    for(let i=-1;i<=1;i+=2)post('gem','metal',p.trim,x+i*(w/2+.29),y,z,.26,.49)
    for(let j=-2;j<=2;j++){
      const len=h-abs(j)*w*.13
      box('silk',j%2===0?p.flag:new T.Color(p.flag).multiplyScalar(.74),x+j*w*.2,y-len/2,z+.02*cos(j),w*.202,len,.052)
    }
    const cy=y-h*.52
    for(const s of [-1,1]){
      box('metal',p.trim,x+s*w*.45,y-h*.5+w*.14,z+.056,.05,h-w*.31,.02)
      box('metal',p.trim,x,cy,z+.084,.087,w*.85,.026,0,0,s*PI*.21)
      box('metal',p.trim,x+s*w*.15,cy-w*.27,z+.084,.075,w*.51,.024,0,0,s*PI*.2)
    }
    box('metal',ivory,x,cy+w*.23,z+.08,.121,h*.55,.02)
    box('metal',p.trim,x,cy,z+.097,w*.22,w*.22,.02,0,0,PI*.25)
  }
  function rosette(x,y,z,r,large=false){
    circle('medal','cap',basalt,x,y,z,r*1.13)
    circle('medal','lit',p.night,x,y,z+.03,r)
    for(const rad of [.26,.83,1])circle('ring','metal',p.trim,x,y,z+.065,r*rad)
    const count=large?16:tier===3?12:10
    for(let i=0;i<count;i++){
      const a=TAU*i/count,rx=x+r*.55*sin(a),ry=y+r*.55*cos(a)
      box('metal',bronze,rx,ry,z+.08,r*.033,r*.92,.066,0,0,-a)
      piece('gem','lit',i%2?p.glass:p.fire,rx,ry,z+.108,r*.192,r*.60,.057,0,0,-a)
      if(large||tier===0)piece('gem','metal',bronze,rx,ry,z+.145,r*.106,r*.378,.072,0,0,-a)
      if(large||tier===0)piece('gem','lit',i%2?p.fire:p.glass,rx,ry,z+.193,r*.041,r*.253,.047,0,0,-a)
      if(large)piece('gem','bright',p.glass,x+r*.91*sin(a),y+r*.91*cos(a),z+.106,r*.15,r*.105,.075,0,0,-a)
    }
    circle('medal','bright',p.glass,x,y,z+.095,r*.19)
    visual(sparks,x,y,z+.3,3.1*r,p.glass)
  }
  function crystal(x,z,h,slope=0){
    const r=h*(.14+random()*.09)
    const mat=tier===2?0x7d62cd:tier===3?0xe45313:0x3daca3
    const px=x-h*.42*sin(slope),py=h*.42*cos(slope)
    piece('crystal','quartz',mat,px,py,z,r*1.8,h*.84,r*1.8,0,0,slope)
    piece('spike','lit',p.glass,x-h*.92*sin(slope),h*.92*cos(slope),z,r*1.23,h*.16,r*1.23,0,0,slope)
    for(const i of [-1,1])piece('gem','lit',p.glass,px+i*r*.69*cos(slope),py+i*r*.69*sin(slope),z+r*.35,.068,h*.83,.07,0,0,slope)
    visual(sparks,x-h*.86*sin(slope),h*.86*cos(slope),z,1.63*r,p.glass)
  }
  function cluster(x,z,h){
    for(let i=0;i<4;i++){
      const a=TAU*i/4
      crystal(x+sin(a)*.79,z+cos(a)*.81,h*(i===0?1:.36+random()*.43),-sin(a)*.44)
    }
    for(let i=0;i<5;i++)piece('chunk','rock',p.wall,x+random()*3-1.5,.24,z+random()*2.8-1.4,
      random()+.64,.6+random(),random()+.77,0,random()*3,random())
    block(x,z,1.86)
    mark(x,z,8,p.glass,1.4)
    light(x,2.7,z,p.glass,1.32)
  }
  function vine(x,y,z,h){
    const sway=.15*sin(x*3)
    box('wood',0x495b20,x+.12,y-h*.5,z,.044,h,.056,0,0,sway)
    for(let j=0;j<9;j++){
      const t=j/9*h
      piece('gem','silk',j%2?0x679d4e:0x3b772d,x+.12+sway*(t-h*.5)+.13*(j%2?1:-1),y-t,z+.05,
        .32,.75,.086,-.22,.35,j%2?.75:-.75)
    }
  }
  function blind(x,w,height){
    const r=w*.45,h=min(6.7,height*.52)
    box('wall',basalt,x,h*.51,.16,2*r,h,.24)
    circle('crescent','wall',basalt,x,h,.29,r*.955,r*.97)
    arch(x,h,.42,r,r,.57,false)
    for(const s of [-1,1]){
      box('cap',p.wall,x+s*(r-.14),h*.5,.46,.39,h,.42)
      box('metal',p.trim,x+s*(r-.14),h-.06,.49,.58,.23,.56)
    }
    if(tier===1||tier===3){
      flat('stream',p.night,x,1.16,1.71,w*.76,2.38)
      box('wall',p.cap,x,.57,1.6,w*.90,1.14,2.74)
      box('cap',basalt,x,1.1,2.98,w*.91,.327,.29)
      for(const s of [-1,1])box('cap',basalt,x+s*w*.426,1.1,1.64,w*.086,.303,2.52)
      for(let j=-1;j<=1;j++){
        const sx=x+j*w*.081
        const top=3.45-(j===0?0:.56)
        box('cap',basalt,sx,top,.732,.53,.51,.56)
        box('stream',p.glass,sx,(top+1.16)/2,1.03,.285,top-1.16,.114)
        visual(sparks,sx,1.33,1.15,2.7,p.glass)
      }
      for(let i=-1;i<=1;i++)block(x+i*w*.29,1.67,1.43)
      if(tier===1)for(let i=-3;i<=3;i++)vine(x+.267*r*i,h+r*.83,1.03,2.7+random()*4.61)
    }
    const eyeY=h-.32
    rosette(x,eyeY,.66,r*.69)
    if(tier===0)banner(x,max(eyeY-r*.73,5.05),.99,w*.24,2.25)
    mark(x,.75,7.82,p.glass,1.26)
    if(tier===2)cluster(x,2.12,r*1.53)
    if(tier===3){
      for(let i=-1;i<=1;i++){
        const sx=x+i*r*.56
        post('spike','metal',bronze,sx,8.64,1.21,.86,2.96)
        post('round','metal',basalt,sx,6.16,1.21,.19,3.11)
      }
    }
  }
  function wall(w,h,door){
    const y=4.35
    const section=(center,length)=>{
      if(length<=0)return
      box('wall',p.wall,center,h/2,-.56,length,h,1.12)
      for(const [a,b,c] of [[.41,.82,.56],[.98,.21,.73],[h-1.05,.67,.8]])
        box('cap',a===.41?basalt:p.cap,center,a,0,length,b,c)
      box('metal',p.trim,center,1.17,.248,length,.063,.18)
      for(let j=-length*.5+1;j<length*.5;j+=2.34)mark(center+j,0,3.24,0,.46)
    }
    if(door){
      for(const s of [-1,1])section(s*(w+door)*.25,(w-door)/2)
      const r=door/2
      box('wall',p.wall,0,(h+y+r*1.1)*.5,-.56,door,h-y-r*1.1,1.12)
      piece('fascia','wall',p.wall,0,y,-.56,r,r,1.12)
      arch(0,y,.38,r*1.12,r*1.12,.95)
      for(const s of [-1,1]){
        const bx=s*(r+.47)
        box('wall',p.cap,bx,y*.5,.29,.99,y,1.03)
        box('cap',basalt,bx,.41,.34,1.26,.82,1.36)
        box('metal',p.trim,bx,y-.12,.36,1.31,.27,1.34)
        banner(s*(w+door)*.25,8.96,.67,2.32,5.7)
        brazier(s*(r+1.56),1.63,0,.9)
      }
      if(h>13)rosette(0,y+r+2.35,.41,1.53)
    }else{
      section(0,w)
      const count=max(2,round(w/10))
      for(let j=0;j<count;j++)blind((j-(count-1)/2)*w/count,w/count-.39,h)
      if(tier!==2)for(let j=1;j<count;j++)brazier((j-count*.5)*w/count,1.91,0,.81)
    }
  }


  function inlay(x,z,r,glow=false,steps=12){
    const metal=glow?'lit':'metal'
    const trim=glow?p.glass:p.trim
    circle('medal','cap',basalt,x,.019,z,r*1.03,r*1.03,true)
    circle('medal','floor',p.floor,x,.026,z,r*.93,r*.93,true)
    for(const a of [.53,.59,.905,.977])
      circle('hair',metal,trim,x,.033,z,r*a,r*a,true)
    for(let i=0;i<steps;i++){
      const a=TAU*i/steps
      flat(metal,trim,x+r*.753*sin(a),.038,z+r*.753*cos(a),r*.012,r*(i%3?.13:.265),a)
      flat(metal,trim,x+r*.89*sin(a),.041,z+r*.89*cos(a),r*.057,r*.057,a+PI/4)
    }
    for(let j=0;j<2;j++){
      const a=j*PI/4
      for(let i=0;i<4;i++){
        const b=i*PI/2+a
        flat(metal,trim,x+r*.364*sin(b),.034+j*.002,z+r*.364*cos(b),r*.732,.038,b)
      }
    }
  }
  function pavement(w,d,aisle=true){
    flat('floor',p.floor,0,0,0,w,d)
    if(aisle){
      const dye=n%3===0?p.night:p.flag
      flat('silk',dye,0,.008,0,4.31,d)
      for(const s of [-1,1]){
        flat('metal',p.trim,s*1.98,.013,0,.043,d)
        flat('metal',bronze,s*1.89,.013,0,.055,d)
        for(let j=-d*.5+1;j<d*.5-.3;j+=1.08){
          flat('metal',p.trim,s*1.71,.014,j,.146,.146,PI*.25)
        }
      }
    }
    for(const s of [-1,1]){
      for(const gap of [1.12,1.48]){
        flat('cap',basalt,s*(w*.5-gap),.003,0,.163,d)
        flat('cap',basalt,0,.004,s*(d*.5-gap),w,.163)
      }
    }
  }
  function passage(path){
    const {x,z,axis,width:w,length:d}=path
    at(x,z,axis?PI/2:0,()=>{
      pavement(w,d,n%3!==2)
      const wallHeight=4.35+w*.56
      for(const s of [-1,1]){
        box('wall',p.wall,s*(w*.5+.61),wallHeight*.5,0,1.22,wallHeight,d)
        box('cap',basalt,s*w*.5,.48,0,.62,.96,d)
        box('metal',p.trim,s*(w*.5-.29),1.11,0,.13,.083,d)
        for(let j=-d*.5+2;j<d*.5;j+=2.6)mark(s*w*.5,j,3.55,0,.58)
        brazier(s*(w*.5-.99),0,0,.85)
      }
      piece('vault','wall',basalt,0,4.35,0,w*.56,w*.56,d)
      const count=d>13?3:1
      for(let i=0;i<count;i++){
        const az=(i-(count-1)/2)*d/(count+1)
        arch(0,4.35,az,w*.515,w*.515,.51,false)
        for(const s of [-1,1])box('cap',p.wall,s*(w*.5-.07),2.16,az,.49,4.35,.66)
      }
      flat('cap',basalt,0,wallHeight+.1,0,w,d)
      for(let i=0;i<13;i++)visual(sparks,(random()-.5)*w,random()*4.3,(random()-.5)*d,
        random()*.058+.03,p.glass,2)
    })
  }
  function chains(x,z,y,h){
    post('round','metal',bronze,x,y+h/2,z,.089,h)
    for(let i=1;i<7;i++)post('round','metal',p.trim,x,y+i*.57,z,.195,.16)
  }
  function guardian(x,z,yaw){
    at(x,z,yaw,()=>{
      block(0,0,1.59)
      box('wall',basalt,0,.35,0,2.61,.7,2.28)
      box('cap',p.cap,0,.82,0,2.38,.32,2.13)
      post('column','cap',p.cap,0,2.21,0,1.62,2.48)
      post('cup','cap',p.cap,0,3.86,0,1.48,1.25)
      post('round','metal',p.trim,0,3.41,0,1.46,.16)
      piece('chunk','cap',p.cap,0,4.96,0,1.18,1.47,1.21)
      piece('gem','cap',basalt,0,4.88,.424,.83,1.18,.68)
      piece('gem','lit',p.glass,0,4.87,.76,.092,.451,.062)
      circle('ring','metal',p.trim,0,5.21,-.61,1.317)
      circle('hair','lit',p.glass,0,5.21,-.62,1.509)
      for(let i=-2;i<=2;i++){
        const a=i*PI/6
        post('column','cap',p.wall,.696*sin(a),2.23,.696*cos(a),.22,2.48)
        piece('gem','metal',p.trim,.437*sin(a),5.556,.437*cos(a),.156,.72-.15*abs(i),.152)
      }
      for(const s of [-1,1]){
        piece('chunk','cap',p.cap,s*.793,4.13,0,.924,1.37,1.19)
        piece('column','cap',p.cap,s*.69,3.82,.633,.47,1.39,.47,.99,0,s*.65)
        for(let j=0;j<6;j++){
          piece('gem','cap',j%2?p.cap:p.wall,s*(1.13+j*.22),4.42-j*.233,-.76,.663,4.42,.57,
            -.28,-s*.14,-s*(.29+.113*j))
        }
      }
      piece('gem','bright',p.glass,0,3.73,1.16,.58,.933,.58)
      visual(sparks,0,3.73,1.48,4.6,p.glass)
      mark(0,1.27,6,p.glass,.86)
    })
  }
  function crate(x,z,a){
    at(x,z,a,()=>{
      block(0,0,1.08)
      box('wood',0x99633b,0,.824,0,1.64,1.649,1.64)
      for(const s of [-1,1]){
        box('wood',0xc69355,0,.824,.83*s,.13,2.12,.072,0,0,.746)
        box('wood',0xc69355,.83*s,.824,0,.072,2.12,.13,.746)
        for(const i of [-1,1]){
          box('metal',bronze,0,.824+.74*s,.86*i,1.76,.163,.091)
          box('metal',bronze,.86*i,.824+.74*s,0,.091,.163,1.76)
        }
      }
    })
  }
  function lantern(x,z,h,a=1){
    const y=7.21
    chains(x,z,y+.34,h-y-.34)
    post('cup','metal',bronze,x,y+.09,z,a*2.94,.44)
    post('round','metal',p.trim,x,y+.35,z,a*3.08,.14)
    post('gem','bright',p.glass,x,y-.56,z,a*.83,1.58)
    for(let i=0;i<8;i++){
      const angle=TAU*i/8
      const px=x+1.29*a*sin(angle),pz=z+1.29*a*cos(angle)
      post('round','metal',p.trim,px,y+.59,pz,.133,.61)
      post('gem','bright',p.fire,px,y+.99,pz,.21,.53)
    }
    visual(sparks,x,y-.56,z,7.27,p.glass)
    const q=P.set(x,y-.52,z).applyMatrix4(frame)
    shafts.push(q.clone())
    mark(x,z,11,p.glass,.77)
    light(x,y-.75,z,p.glass,1.46)
  }
  function chapel(room){
    const {x,z,w,d,doors,key}=room
    at(x,z,0,()=>{
      const royal=key==='B',h=royal?31:16.7+choice(n,x,z)%4,dh=royal?15.6:8.4
      const side=royal?18:w/2-5.2,half=royal?33:d/2-5.4
      pavement(w,d,key==='S'||royal||key==='X'||key==='*'&&n%3===1)
      if(key==='S'||royal)inlay(0,royal?0:-5.48,royal?15.46:4.89,false,royal?36:16)
      else if(key!=='X')inlay(0,0,4.38,key==='K',16)
      for(let i=0;i<4;i++){
        const turn=-i*PI/2
        at(i===1?w*.5:i===3?-w*.5:0,i===0?-d*.5:i===2?d*.5:0,turn,
          ()=>wall(i%2?d:w,h,doors[i]))
      }
      // Cross-vaults spring from the full-height compound piers.
      const rows=royal?[-33,-17,0,17,33]:[-half,half]
      for(let j=0;j<rows.length;j++){
        const zz=rows[j]
        for(const s of [-1,1]){
          pillar(s*side,zz,dh,royal?1.66:1)
          if(royal){
            banner(s*(side-.13),13.71,zz+1.86,3.2,8.31)
            brazier(s*(side-2.91),zz+1.29,0,1.63)
            if(j<rows.length-1){
              const gap=rows[j+1]-zz
              at(s*side,zz+gap/2,PI/2,()=>arch(0,dh,0,gap*.54,8.13,1.5))
            }
          }else if(j===0){
            at(s*side,0,PI/2,()=>arch(0,dh,0,half+.58,h-dh-.28,1.04))
          }
        }
        arch(0,dh,zz,side+(royal?1.6:.76),h-dh-.18,royal?2:1.1)
      }
      piece('vault','wall',p.wall,0,dh,0,side+(royal?3.46:1.97),(h-dh)*1.113,d)
      box('roof',basalt,0,h+.39,0,w,.77,d)
      // The coffers flank the raised central vault.
      for(const s of [-1,1]){
        const ext=w*.5-side
        box('roof',p.wall,s*(side+ext*.5),dh+1.95,0,ext,.65,d)
        for(let j=-d/2+2;j<d/2;j+=4){
          box('roof',p.cap,s*(side+ext*.5),dh+1.52,j,ext,.49,.37)
        }
      }
      if(royal){
        for(const s of [-1,1]){
          for(const q of [-1,1])guardian(s*25,q*8.5,-s*1.3)
          at(s*28,0,0,()=>rosette(0,16,0,4.5,true))
          for(const i of [-1,1])cluster(s*27,i*33,8.81)
          lantern(0,23*s,h,1.92)
          for(const i of [-1,0,1])brazier(s*9.93,25+i*6,0,1.41)
          for(const i of [-1,0,1])brazier(s*9.93,-25+i*6,0,1.41)
        }
        rosette(0,16,-45.7,9.61,true)
        for(let i=0;i<3;i++){
          const radius=5.32+i*1.31
          const axle=moving(0,16,-43.63+i*.76,0,()=>{
            circle('ring','metal',p.trim,0,0,0,radius)
            for(let j=0;j<20;j++){
              const a=j*PI/10
              box('metal',p.trim,radius*cos(a),radius*sin(a),0,1.02,.5,.33,0,0,a)
              box('bright',p.fire,radius*cos(a),radius*sin(a),.21,.14,.19,.08,0,0,a)
            }
          })
          anim.push(t=>axle.rotation.z=t*(i===1?-.092:.056))
        }
      }else{
        if(key!=='X')lantern(0,key==='S'?-5.48:0,h)
        if(key==='K'||key==='X'||key==='+'&&n%2===1){
          for(const s of [-1,1])guardian(s*(side+.45),0,-s*1.26)
        }
        if(key==='C'){
          for(const s of [-1,1]){
            crate(s*(side+.91),1.53,s*.29)
            crate(s*(side-.86),-.69,-s*.44)
            crate(s*(side+1.11),-1.12,s*.07)
          }
        }
        if(tier===2||tier===1&&key==='+'){
          for(const s of [-1,1])cluster(s*(w*.5-3.19),s*(d*.5-3.3),5+random()*3)
        }
        if((key==='+'||key==='*')&&tier!==2&&n%2===0){
          for(let k=0;k<4;k++){
            const sx=k%2?1:-1,sz=k<2?-1:1
            const px=sx*(w*.5-3.11),pz=sz*(d*.5-3.11)
            for(let j=0;j<4;j++)piece('chunk','rock',p.wall,px+random()*2-1,.61,pz+random()*2-1,
              1.8+random(),1.7+random()*2,1.2+random(),random(),random()*2,random())
            block(px,pz,1.78)
          }
        }
      }
      for(let i=0;i<(royal?340:41);i++)visual(sparks,(random()-.5)*w,random()*7.4,(random()-.5)*d,
        random()*.084+.035,tier===3?p.fire:p.glass,2)
      for(let i=0;i<(royal?96:17);i++){
        let sx=(random()>.5?1:-1)*(w*.5-2.58-random()*2.73),sz=(random()-.5)*d
        piece('chunk','rock',p.wall,sx,.046,sz,.23+random()*.4,random()*.25,.26+random()*.28,0,random()*PI,random())
      }
    })
  }
  for(const room of f.rooms){sector++;chapel(room)}
  for(const path of f.paths){sector++;passage(path)}
  sector=-1


  // The return circle is flat so the default third-person camera never
  // crosses the back of a portal. The far gate rises beyond the trigger.
  at(...f.start,0,()=>{
    inlay(0,0,2.97,true)
    mark(0,0,5.3,p.glass,.43)
    for(const s of [-1,1])brazier(s*3.72,.47,0,1.14)
    for(let i=0;i<16;i++)visual(sparks,sin(i*PI/8)*2.74,random()*.78,cos(i*PI/8)*2.74,.088,p.glass,2)
  })
  at(...f.exit,0,()=>{
    const r=throne?4.24:3.11
    for(let i=0;i<9;i++){
      const z=-1.32-.554*i
      box('wall',p.cap,0,.093*(i+1),z,r*2.16,.186*(i+1),.57)
      box('metal',p.trim,0,.186*(i+1)-.04,z+.275,r*2.16,.056,.042)
      flat('silk',p.flag,0,.186*(i+1)+.01,z,r*.84,.562)
    }
    box('cap',p.wall,0,.837,-6.91,r*2.16,1.674,2.86)
    for(let i=0;i<3;i++)for(let s=-2;s<=2;s++)block(s*r*.47,-2.52-i*2.18,1.23)
    for(const s of [-1,1]){
      pillar(s*(r+1.04),-5.91,6.74,1.14)
      brazier(s*(r+.43),-.29,0,1.49)
      banner(s*(r+1.05),6.08,-4.73,1.42,3.67)
    }
    arch(0,6.71,-5.9,r+1.8,r+.74,1.58)
    const cy=r+1.84
    circle('medal','cap',0x141421,0,cy,-5.31,r*1.11)
    circle('medal','gate',0x383838,0,cy,-5.18,r*.926)
    for(const a of [.51,.92,1.02])circle('ring','gate',0xffffff,0,cy,-5.11,r*a)
    const wheel=moving(0,cy,-4.99,0,()=>{
      for(let i=0;i<24;i++){
        const a=TAU*i/24,rad=r*(i%3?.78:.73)
        box('gate',0xffffff,rad*cos(a),rad*sin(a),0,r*(i%3?.105:.27),.083,.072,0,0,a)
      }
    })
    const gate=moving(0,cy,-4.89,0,()=>{
      piece('gem','gate',0xffffff,0,0,0,r*.52,r*.82,r*.39)
      for(const s of [-1,1])
        piece('gem','gate',0xffffff,s*r*.31,0,0,r*.076,r*.43,r*.29)
    })
    light(0,cy-1.2,-4.79,p.glass,1.56)
    mark(0,-4.23,8,p.glass,.8)
    inlay(0,1.06,1.91,false,12)
    anim.push((t,state)=>{
      wheel.rotation.z=t*(state.unlocked?.29:-.065)
      gate.rotation.y=t*.92
      mats.gate.color.set(state.unlocked?0x67ffff:0xf87230).multiplyScalar(state.unlocked?3.1:1.36)
    })
  })
  at(...f.chest,0,()=>{
    const z=-1.78
    block(0,z,1.05)
    box('wood',0xa46d3d,0,.482,z,2.02,.96,1.16)
    for(const s of [-1,1]){
      box('metal',p.trim,.804*s,.485,z,.138,1.007,1.267)
      box('metal',p.trim,0,.485+s*.424,z,2.14,.122,1.262)
    }
    const lid=moving(0,1,z-.58,0,()=>{
      for(let i=-3;i<=3;i++){
        const a=i*.3927
        box('wood',0xad7241,0,.46*cos(a),.58+.59*sin(a),2.04,.105,.288,a,0)
      }
      for(const s of [-1,1]){
        piece('crescent','metal',bronze,1.02*s,0,.58,.64,.48,1,0,s*PI/2)
        for(let i=-3;i<=3;i++){
          const a=i*.3927
          box('metal',p.trim,.815*s,.51*cos(a),.58+.628*sin(a),.177,.106,.317,a,0)
        }
      }
      box('metal',p.trim,0,.02,1.25,.43,.49,.107,0,0,PI/4)
      piece('gem','bright',0xffb935,0,.02,1.33,.237,.282,.12)
    })
    const cache=moving(0,.97,z,0,()=>{
      flat('bright',0xffb331,0,.018,0,1.98,1.17)
      for(let i=0;i<19;i++)piece('chunk','metal',0xffc036,.71*(random()*2-1),.044,.42*(random()*2-1),.293,.238,.319)
    })
    let open=0
    anim.push((t,state,dt)=>{
      open+=((state.opened?1:0)-open)*(1-Math.exp(-dt*7.8))
      lid.rotation.x=-open*1.91;cache.visible=open<.76
    })
    mark(0,z,5,0xffb841,1.07)
    for(const s of [-1,1])brazier(s*3.06,z-.67,0,.94)
  })
  at(...f.seal,0,()=>{
    const z=-1.72
    block(0,z,.981)
    post('round','cap',basalt,0,.22,z,2.37,.44)
    post('round','metal',p.trim,0,.483,z,2.11,.09)
    post('column','wall',p.cap,0,.92,z,1.32,.83)
    post('cup','metal',p.trim,0,1.472,z,1.73,.37)
    post('round','spirit',0xffffff,0,1.691,z,1.66,.08)
    const spire=moving(0,3,z,0,()=>{
      piece('gem','spirit',0xffffff,0,0,0,1.03,2.02,1.04)
      for(let i=0;i<3;i++){
        const a=TAU*i/3
        piece('gem','metal',p.trim,1.17*sin(a),0,1.17*cos(a),.32,1.16,.32)
      }
    })
    for(let i=0;i<2;i++){
      const ring=moving(0,3,z,0,()=>circle('ring',i?'spirit':'metal',i?0xffffff:p.trim,0,0,0,1.59+i*.33))
      anim.push(t=>{ring.rotation.x=t*(i?-.46:.41);ring.rotation.y=t*.47})
    }
    light(0,2,z,p.glass,1.19)
    mark(0,z,6,p.glass,1.27)
    anim.push((t,state)=>{
      spire.rotation.y=t*.71;spire.position.y=3+sin(t*1.23)*.205
      mats.spirit.color.set(state.activated?0x79ffca:0xa88cff).multiplyScalar(state.activated?3.5:1.44)
    })
  })
  at(...f.lore,0,()=>{
    block(0,-1.86,1.14)
    box('cap',basalt,0,.18,-1.86,2.15,.36,1.05)
    box('wall',p.cap,0,1.72,-1.86,1.84,2.97,.72)
    box('cap',p.cap,0,3.21,-1.86,2.15,.26,.91)
    rosette(0,3.41,-1.62,.75)
    box('metal',basalt,0,1.73,-1.44,1.46,2.41,.11)
    for(let i=0;i<8;i++){
      for(let j=-3;j<=3;j++){
        if(random()<.22)continue
        box('lit',p.glass,j*.157,2.41-i*.2,-1.348,.031,.125,.021,0,0,(i+j)%3*.38)
      }
    }
    mark(0,-1.5,5,p.glass,1.13)
    for(const s of [-1,1]){
      at(s*3.43,-2.86,-s*.39,()=>{
        box('wood',0x75412e,0,1.92,0,2.71,3.84,.44)
        for(let i=0;i<6;i++){
          box('wood',0xa66a3e,0,.23+.6*i,.14,2.87,.12,.73)
          for(let j=0;j<11;j++){
            const h=.21+random()*.264
            box('silk',[0x84413b,0x3f735d,0x9e7745,0x6a5954][(j+i)%4],(j-5)*.221,.29+.6*i+h/2,.345,
              .191,h,.246,0,0,(j%4===1?.12:0))
            box('metal',p.trim,(j-5)*.221,.24+.6*i+h,.477,.15,.037,.021)
          }
        }
        for(const a of [-1,1])block(a*.78,.14,.78)
      })
      brazier(s*1.72,-1.32,0,.79)
    }
  })
  batch()


  // Camera-facing, depth-tested flames, sparks and soft incandescent halos.
  // A single draw call covers all the braziers, including the distant ones.
  const fieldFx={
    time:{value:0},haze:{value:f.fogDensity}
  }
  function particles(){
    const geo=new T.BufferGeometry()
    const pos=[],tint=[],data=[],uv=[],index=[]
    for(const item of sparks.concat(fires)){
      const k=pos.length/3
      C.set(item.col)
      for(let j=0;j<4;j++){
        pos.push(item.x,item.y,item.z);tint.push(C.r,C.g,C.b)
        data.push(item.size,item.style,item.phase)
        uv.push(j===0||j===3?-1:1,j<2?-1:1)
      }
      index.push(k,k+1,k+2,k+2,k+3,k)
    }
    for(const [key,values,dim] of [['position',pos,3],['tint',tint,3],['info',data,3],['corner',uv,2]]){
      geo.setAttribute(key,new T.Float32BufferAttribute(values,dim))
    }
    geo.setIndex(index)
    const mat=new T.ShaderMaterial({
      uniforms:fieldFx,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      vertexShader:[
        'attribute vec3 tint,info; attribute vec2 corner; uniform float time,haze;',
        'varying vec2 q; varying vec3 colorOut; varying float phase,kind;',
        'void main(){',
        'q=corner;phase=info.z;kind=info.y;',
        'vec3 v=position;',
        'if(kind>1.5){ v.y+=mod(time*.39+phase*1.7,2.3);v.x+=.19*sin(time*.8+phase); }',
        'vec4 mv=modelViewMatrix*vec4(v,1.);',
        'float wave=.83+.12*sin(time*6.+phase)+.05*sin(time*9.+phase);',
        'mv.xy+=corner*info.x*.5*(kind>.5&&kind<1.5?vec2(.81,1.37*wave):vec2(1.));',
        'float vis=exp(-pow(max(0.,-mv.z*haze),2.));',
        'colorOut=tint*vis*wave*smoothstep(.02,.84,-mv.z);',
        'gl_Position=projectionMatrix*mv;',
        '}'
      ].join('\n'),
      fragmentShader:[
        'uniform float time; varying vec2 q; varying vec3 colorOut;varying float phase,kind;',
        'void main(){',
        'float d=length(q);vec3 radiance;',
        'if(kind<.5){',
        ' radiance=colorOut*(.41*pow(max(1.-d,0.),3.)+.16*exp(-38.*d*d));',
        '}else if(kind>1.5){',
        ' float life=sin(mod(time*.39+phase*1.7,2.3)*1.36591);',
        ' radiance=colorOut*max(1.-d,0.)*2.75*life;',
        '}else{',
        ' float t=time*6.1+phase, y=q.y*.5+.5;',
        ' float x=q.x+.3*y*sin(t-7.*y)+.12*y*sin(2.7*t-16.*y);',
        ' float w=(1.-y)*(.81+.11*sin(y*12.-t)+.097*sin(t*1.4-19.*y));',
        ' float edge=smoothstep(.0,.21,y)*(1.-smoothstep(.13,.98,y));',
        ' float tongue=1.-smoothstep(.16,1.,abs(x)/(w+.025));',
        ' radiance=colorOut*(2.9*tongue*edge+.93*max(1.-d,0.));',
        ' radiance+=sqrt(colorOut)*3.7*tongue*tongue*edge*edge;',
        '}',
        'gl_FragColor=vec4(radiance,1.);',
        '#include <tonemapping_fragment>',
        '#include <colorspace_fragment>',
        '}'
      ].join('\n')
    })
    const mesh=new T.Mesh(geo,mat);mesh.renderOrder=4
    root.add(mesh)
    geometries.particles=geo;mats.particles=mat
  }
  particles()
  if(shafts.length){
    const geo=geometries.beam=new T.CylinderGeometry(.21,4.85,6.76,24,1,true)
    const mat=mats.beam=new T.ShaderMaterial({
      transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
      uniforms:{...fieldFx,beam:{value:new T.Color(p.glass)}},
      vertexShader:[
        'varying vec3 v,n; varying vec2 st;',
        'void main(){',
        ' v=(modelViewMatrix*instanceMatrix*vec4(position,1.)).xyz;',
        ' n=normalMatrix*normal;st=uv;',
        ' gl_Position=projectionMatrix*vec4(v,1.);',
        '}'
      ].join('\n'),
      fragmentShader:[
        'uniform float time,haze;uniform vec3 beam;varying vec3 v,n;varying vec2 st;',
        'void main(){',
        ' float fade=pow(abs(dot(normalize(n),normalize(v))),1.65);',
        ' float line=sin(st.x*81.68+time*.14)+cos(st.x*131.95-time*.28);',
        ' float d=length(v);',
        ' float alpha=fade*st.y*(.164+line*.038)*smoothstep(.1,2.,d)*exp(-d*d*haze*haze);',
        ' gl_FragColor=vec4(beam,alpha);',
        '#include <tonemapping_fragment>',
        '#include <colorspace_fragment>',
        '}'
      ].join('\n')
    })
    const shaftsMesh=new T.InstancedMesh(geo,mat,shafts.length)
    shafts.forEach((v,i)=>shaftsMesh.setMatrixAt(i,M.makeTranslation(v.x,v.y-3.38,v.z)))
    root.add(shaftsMesh)
  }
  const hemi=new T.HemisphereLight(p.sky,p.low,.66)
  const sun=new T.DirectionalLight(p.key,1.03)
  sun.castShadow=true
  sun.shadow.mapSize.set(1536,1536)
  sun.shadow.normalBias=.035;sun.shadow.bias=-.00016;sun.shadow.radius=2
  Object.assign(sun.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:.5,far:79})
  sun.shadow.camera.updateProjectionMatrix()
  root.add(hemi,sun,sun.target)
  const local=[]
  for(let i=0;i<4;i++){
    const source=new T.PointLight(p.fire,0,16,1.86)
    local.push(source);root.add(source)
  }
  const fill=new T.PointLight(p.sky,19,12,1.75)
  root.add(fill)
  const dir=new V()
  let previous=null
  function update(t,cam,status={}){
    const dt=previous===null?1:min(.1,max(0,t-previous));previous=t
    pulse.value=fieldFx.time.value=t
    for(const tick of anim)tick(t,status,dt)
    cam.getWorldDirection(dir)
    const {x,y,z}=cam.position
    visibility(x,z)
    const cx=x+dir.x*5.14,cz=z+dir.z*5.14
    const size=46/1536
    sun.target.position.set(round((cx+dir.x*5)/size)*size,1,round((cz+dir.z*5)/size)*size)
    sun.position.copy(sun.target.position).add(dir.set(12.5,33,-11.2))
    fill.position.set(cx*.58+x*.42,max(2.84,y-4.31),cz*.58+z*.42)
    for(const b of lanterns)b.dist=(b.x-cx)**2+(b.z-cz)**2+(b.y-2)**2*.46
    lanterns.sort((a,b)=>a.dist-b.dist)
    for(const source of local){
      if(source.userData.lamp){
        const lamp=source.userData.lamp
        if(lamp.dist>lanterns[3].dist*1.35+3)lamp.leave=true
      }
    }
    for(const source of local){
      let b=source.userData.lamp
      if(!b||b.leave&&source.intensity<.31){
        if(b){b.bound=false;b.leave=false}
        b=lanterns.find(c=>!c.bound);b.bound=true
        source.userData.lamp=b
        source.position.set(b.x,b.y,b.z)
        source.color.set(b.col)
      }
      const wanted=b.leave?0:b.power*(25+4*sin(t*6+b.phase)+1.4*sin(t*15.1+b.phase))
      source.intensity+=(wanted-source.intensity)*(1-Math.exp(-dt*(b.leave?25:7)))
    }
  }
  function dispose(){
    scene.remove(root)
    root.traverse(node=>{if(node.isInstancedMesh)node.dispose()})
    sun.shadow.dispose()
    bake.dispose()
    for(const g of Object.values(geometries))g.dispose()
    for(const m of Object.values(mats))m.dispose()
    root.clear()
  }
  return {update,dispose}
}

export function createVault(scene,materials={}){
  let current=null
  function unload(){current?.dispose();current=null}
  return {
    load(n=1){
      unload()
      const plan=vaultPlan(n)
      current=buildFloor(scene,materials,plan)
      return plan
    },
    unload,
    update(t,cam,state){current?.update(t,cam,state)}
  }
}