import {V,PI,TAU,sin,cos,hypot,max,min,clamp,mix,rng,noise,ground,lake,forest,townDist,hubAt,roadSamples,sites,hubs,shrines,road} from './atlas.js'
const names=['芙洛','佩里','伊芙','安铎','温蒂','索拉','米夏','罗兰','卡尔','蕾娜','希雅','诺亚','南娜','狄奥','菲尔','林恩','琪拉','莫尔','芬妮','米罗','妮可','露比','舒雅','雷米','阿夏','莉莉','亚兰','梵','泽西','黎安','阿蕾','白檀']
export const beasts={boar:['岩鬃猪',68],wolf:['灰鬃狼',84],stag:['银冠鹿',170],plant:['棘花藤',105],wasp:['疾风蜂',64],sentinel:['残垣卫士',142],boss:['守望者 · 诺铎',2860]}
const elite=['紫萼吞花','琥珀蜂后','苍银鹿王','永夜骑士']
export const posts=[
 [-5.7,4687,'书记官 · 弥尔','guild'],[35,4702,'穹顶档案馆','lore'],[-68,4702,'行会大厅','guild'],[-45,4714,'铁匠 · 罗瑟','smith'],[-47,4689,'药师 · 琳','apothecary'],[-35,4702,'中央集市','shop'],[4,4413,'驿车夫 · 米勒','coach']
]
export function populate(g){
 let r=rng(472)
 const person=(x,z,type,name,seed,role=null,path=null,step=0)=>{
  let a=g.actor(type,x,z,seed,name,165);a.path=path;a.pace=.78+r()*.83;a.step=step;a.wait=r()*2.6;a.base=a.pos.clone();a.role=role;a.dest=a.pos.clone();a.field=type==='adventurer'&&!hubAt(x,z)
  a.root.rotation.y=-PI*.27
  g.people.push(a);return a
 }
 for(let [i,[x,z,name,role]] of posts.entries())person(x,z,'citizen',name,i+10,role)
 let paths=[[[3,4683],[3,4634],[-3,4634],[-3,4683]],[[4,4649],[4,4500],[-4,4500],[-4,4649]],[[3,4495],[3,4396],[-3,4396],[-3,4495]],[[10,4702],[33,4702],[16,4702]], [[-9,4702],[-31,4702],[-16,4702]]]
 for(let side of [-1,1])for(let k=0;k<3;k++)paths.push([[side*(25+95*k),4690-(25+95*k)*190/300],[side*(110+k*95),4690-(110+k*95)*190/300]])
 const circle=Array.from({length:16},(_,i)=>[sin(i*PI/8)*11,4702+cos(i*PI/8)*11])
 paths.push(circle)
 let n=0
 for(let [j,path] of paths.entries()){
 let count=j===0?12:j<3?11:j<5?4:j===11?9:5
 for(let i=0;i<count;i++){
 let f=path.length*(i+.21)/count,k=Math.floor(f),b=(k+1)%path.length
 let x=mix(path[k][0],path[b][0],f-k),z=mix(path[k][1],path[b][1],f-k)
 let a=person(x+r()*1.9-.95,z+r()*1.6-.8,'citizen',names[n%names.length],n++,null,path,b)
 g.grid.push(a.pos)
 }}
 for(let h of hubs.slice(1,6)){
 let j=h.i,x=h.x,z=h.z,s=h.r*.76
 person(x+5,z+5,'citizen',['','林场药师 · 桑娅','渡船人 · 伊恩','信使 · 曼迪','矿工 · 瑟里','守夜人 · 莱汀'][j],8+j,'local'+j)
 for(let i=0;i<10;i++){
 let axis=i%2,side=i%4<2?1:-1,from=11+r()*(s-12),offset=(r()-.5)*7
 let path=axis?[[x+offset,z+side*10],[x+offset,z+side*s]]:[[x+side*10,z+offset],[x+side*s,z+offset]]
 person(x+(axis?offset:from*side),z+(axis?from*side:offset),'citizen',names[n%32],n++,null,path,i%2)
 }}
 let companions=[[3,4689,'塞恩'],[-4,4636,'艾黎'],[3,4419,'琥珀'],[-9,4326,'茵'],[22,4212,'路迦'],[-810,3210,'苍术'],[-1576,2298,'尤尔'],[1795,2091,'佩琳'],[-935,65,'梅'],[1086,-1305,'阿林'],[-145,-3230,'克洛'],[-327,-3988,'琴'],[10,-4566,'风铃']]
 for(let [j,[x,z,name]] of companions.entries())person(x,z,'adventurer',name,j+23)
 return n
}
function fieldKind(x,z,r){
 if(z>3150)return r<.62?'boar':r<.85?'wolf':'wasp'
 if(forest(x,z)>.5)return r<.47?'plant':r<.7?'wolf':'stag'
 if(lake(x,z)<1.73)return r<.72?'wasp':'plant'
 if(z<-800||Math.abs(z)<320)return r<.45?'sentinel':r<.72?'wolf':'stag'
 return r<.39?'wolf':r<.76?'boar':'wasp'
}
export function ecosystem(g){
 const index=new Map(),alive=new Map(),cache=new Map(),respawn=new Map()
 const id=(x,z)=>Math.floor(x/120)+Math.floor(z/120)*256
 let total=0,seed=rng(162846)
 function spawn(x,z,kind,lv,mark=-1){
  const k=id(x,z)
  if(!index.has(k))index.set(k,[])
  index.get(k).push({x,z,kind,lv,mark,uid:++total})
 }
 for(let s of shrines)spawn(s.x+3,s.z-9,s.kind,3+s.i,s.i)
 for(let [x,z,k] of [[-2,4332,'boar'],[7,4312,'wolf'],[-8,4264,'wasp'],[-17,4248,'boar']])spawn(x,z,k,1)
 for(let a of sites)for(let j=0;j<3;j++){let u=j*2.1;spawn(a.x+sin(u)*32,a.z+cos(u)*32,fieldKind(a.x,a.z,seed()),a.z>2600?1:a.z<0?4:2)}
 for(let p of roadSamples)for(let i=0;i<p.length;i+=3){
 const [x,z]=p[i]
 if(hubAt(x,z)||townDist(x,z)<545||lake(x,z)<1.05||z<-4530)continue
 let a=seed()*TAU,s=6+seed()*8
 spawn(x+sin(a)*s,z+cos(a)*s,fieldKind(x,z,seed()),clamp(1+Math.floor((4300-z)/1670),1,6))
 }
 for(let i=0;i<4300;i++){
 let x=seed()*9950-4975,z=seed()*9950-4975
 if(x*x+z*z>24750000||hubAt(x,z)||lake(x,z)<1.055||hypot(x,z+4770)<210)continue
 spawn(x,z,fieldKind(x,z,seed()),clamp(1+Math.floor((4300-z)/1670),1,6))
 }
 let sector='',tick=0
 function recycle(u){
  u.root.visible=u.sh.visible=false;u.inactive=true;u.wind=0
  if(u.hp<=0)respawn.set(u.uid,g.time+max(0,u.respawn||0))
  if(g.lock===u)g.lock=null
  if(!cache.has(u.kind))cache.set(u.kind,[])
  cache.get(u.kind).push(u)
 }
 function materialize(v){
  let {x,z,kind,lv,mark,uid}=v
  let [name,hp]=beasts[kind],boss=kind==='boss',eliteMode=mark>=0
  if(eliteMode){name=elite[mark];hp=Math.floor(302+mark*94)}
  else if(!boss)hp=Math.round(hp*(1+(lv-1)*.148))
  let u=cache.get(kind)?.pop()||g.actor(kind,x,z,uid,name,hp)
  u.pos.set(x,g.floor?5.08:ground(x,z)+.07,z)
  if(!g.floor)g.grid.push(u.pos,.66)
  Object.assign(u,{uid,mark,lv,slot:null,name,inactive:false,hp,maxhp:hp,dead:0,wind:0,stun:0,agro:0,boss,elite:eliteMode,turns:0,struck:false,wait:2,attack:0,hit:0,cd:.45,base:u.pos.clone(),dest:u.pos.clone(),speed:0})
  u.root.scale.setScalar(boss?2.26:(kind==='sentinel'?1.258:1)*(eliteMode?1.32:1))
  u.root.rotation.y=0
  if(boss)g.boss=u
  return u
 }
 function reset(){
  for(let a of g.enemies)recycle(a)
  g.enemies.length=0;g.boss=null;alive.clear();sector=''
 }
 function room(f){
  reset()
  f.enemies.forEach(([x,z,k],i)=>{
  if(g.data.fallen?.[f.n]&(1<<i)||g.data.cleared&(1<<(f.n-1))||g.data.won&&f.n===20)return
  const u=materialize({x,z,kind:k,lv:6+Math.floor(f.n*.55),mark:-1,uid:-1000-f.n*10-i});u.slot=i;g.enemies.push(u)
  })
 }
 function stream(){
  if(g.floor)return
  let x=g.p.x,z=g.p.z,k=id(x,z)
  if(k===sector&&tick>g.time)return
  tick=g.time+.54;sector=k
  const active=new Set()
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
   let records=index.get(k+a+b*256);if(!records)continue
   for(let v of records){
    if((v.x-x)**2+(v.z-z)**2>160**2||v.mark>=0&&(g.data.flags&(1<<v.mark))||respawn.get(v.uid)>g.time)continue
    active.add(v.uid)
    if(!alive.has(v.uid)){let u=materialize(v);alive.set(v.uid,u)}
   }
  }
  for(let [key,u] of alive)if(!active.has(key)){recycle(u);alive.delete(key)}
  g.enemies=[...alive.values()]
 }
 return {reset,stream,room,total}
}