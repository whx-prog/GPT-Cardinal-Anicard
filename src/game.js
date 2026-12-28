import * as T from 'three'
import {V,PI,TAU,sin,cos,hypot,abs,min,max,sqrt,pow,clamp,mix,smooth,rng,noise,townDist,lake,rim,road,ground} from './land.js'
import {shrines,hubs,sites,hubAt,buoys,seaLevel} from './atlas.js'
import {populate,ecosystem} from './living.js'
import {makeActor} from './actors.js'
export const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z),toward=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z),delta=(a,b)=>Math.atan2(sin(b-a),cos(b-a))
export const point=(x,z)=>new V(x,ground(x,z)+.08,z)
export const places=shrines.map(s=>({...s,pos:point(s.x,s.z)}))
export const castle={pos:point(0,-4590),name:'北境迷宫',portal:true}
export const fountain={pos:point(0,4702),name:'转移广场',spring:true}
export const stations=hubs.map(a=>({...a,pos:point(a.x,a.z),coach:true}))
export const saveKey='skyreach-world-v2'
export const jobs=[
 {name:'失落的信筒',desc:'在地表找到三只旅人宝箱，带回其中的信件。',check:d=>Math.min(3,count(d.chests)),need:3,prize:90},
 {name:'给林场的解药',desc:'在深林或湖区击败三只棘花藤，收集花蜜。',check:d=>Math.min(3,d.hunts.plant||0),need:3,prize:110},
 {name:'水面上的阴影',desc:'击败四只疾风蜂，让渡船重新通航。',check:d=>Math.min(4,d.hunts.wasp||0),need:4,prize:135},
 {name:'穿越群山的驿路',desc:'抵达六个有人居住的城镇，修复驿路名册。',check:d=>count(d.visited&63),need:6,prize:140},
 {name:'铁之回音',desc:'在山地、遗迹或迷宫击败五名残垣卫士。',check:d=>Math.min(5,d.hunts.sentinel||0),need:5,prize:180},
 {name:'归途上的灯',desc:'在迷宫内找到三份不同的旧时代记录。',check:d=>Math.min(3,count(d.logs)),need:3,prize:220},
 {name:'湖上万家灯',desc:'从涟湖渡往东北掠水而行，穿过五盏浮标。',check:d=>count(d.lanterns),need:5,prize:260}
]
export function count(n){let k=0;while(n){k++;n&=n-1}return k}
export class Grid{
 constructor(){this.grid=new Map()}
 add=(x,z,r,h=10)=>{
 if(!Number.isFinite(x+z+r))return
 let c={x,z,r,h}
 for(let i=Math.floor((x-r-1.9)/8);i<=Math.floor((x+r+1.9)/8);i++)for(let j=Math.floor((z-r-1.9)/8);j<=Math.floor((z+r+1.9)/8);j++){
 let k=i+j*4096;if(!this.grid.has(k))this.grid.set(k,[]);this.grid.get(k).push(c)
 }}
 at(x,z){
 const a=this.grid.get(Math.floor(x/8)+Math.floor(z/8)*4096)||[],b=this.foliage?.(x,z)
 return b?a.concat(b):a
 }
 push(p,r=.38){
 for(let c of this.at(p.x,p.z)){
 let x=p.x-c.x,z=p.z-c.z,d=hypot(x,z),v=r+c.r
 if(d<v){p.x=c.x+v*(d?x/d:1);p.z=c.z+v*(d?z/d:0)}
 }}
}
export class Game{
 constructor(scene,grid,shadow,sound,fx,vault,setIndoor){
 Object.assign(this,{vault,setIndoor,floor:null,scene,grid,shadow,sound,fx,time:0,enemies:[],people:[],all:[],keys:{},yaw:0,pitch:.205,zoom:5.2,battle:0,lock:null,ally:null,bossCut:false,flash:0,hurt:0,shake:0,hitStop:0,att:null,cd:{Q:0,R:0,H:0},spam:0,chain:0,combo:0,comboT:0,attackT:0,dodgeT:0,inv:0,vY:0,jump:0,feet:0,parry:0,repeat:false,block:false,zone:'',objective:-1,pending:'',buffer:0})
 this.hero=this.actor('hero',0,4690,0,'逐风者',160);this.hero.root.rotation.y=PI
 this.data={chests:0,level:1,xp:0,coins:20,pots:5,upgrade:0,bits:0,flags:0,won:false,kills:0,visited:1,discovered:0,vaultLevel:1,logs:0,treasure:0,cleared:0,seals:0,accepted:1,paid:0,lanterns:0,hunts:{},rest:0,style:0,fallen:{}}
 this.hp=this.maxHP;this.sp=100;this.pin=null;this.windstep=false;this.dash=false
 this.npcs=populate(this);this.eco=ecosystem(this);this.eco.stream()
 this.targets=[];this.nextDiscovery=0;this.marks=[];this.phaseCD=0;this.escaped=false
 }
 actor(kind,x,z,seed,name,maxhp){
 const a=makeActor(kind,seed),pos=a.root.position;pos.copy(point(x,z));this.scene.add(a.root)
 let sh=new T.Mesh(new T.PlaneGeometry(1.8,1.8),this.shadow);sh.rotation.x=-PI/2;this.scene.add(sh)
 let u={...a,kind,name,pos,seed,sh,maxhp,hp:maxhp,dead:0,hit:0,stun:0,cd:0,speed:0,wind:0,attack:0,ang:0,wait:0,ready:true}
 this.all.push(u);return u
 }
 get maxHP(){return 145+this.data.level*15+(this.data.style===1?45:0)}
 get power(){return 23+this.data.level*2+this.data.upgrade*6+(this.data.style===2?13:0)}
 get need(){return this.data.level*70}
 get p(){return this.hero.pos}
 get town(){return !this.floor&&!!hubAt(this.p.x,this.p.z)}
 get floorBit(){return this.floor?1<<(this.floor.n-1):0}
 get remaining(){return this.enemies.filter(a=>a.hp>0).length}
 get floorState(){return {activated:!!(this.data.seals&this.floorBit),opened:!!(this.data.treasure&this.floorBit),unlocked:!!(this.data.cleared&this.floorBit)}}
 get height(){return this.floor?5:seaLevel(this.p.x,this.p.z)}
 active(u){return !!(u&&!u.inactive&&u.hp>0&&(!u.boss||!this.data.won))}
 objectiveNow(){
 if(this.floor){
 if(this.pin?.vault)return this.pin
 if(this.floorState.unlocked)return this.targets[1]
 if(this.floor.n===20&&this.active(this.boss))return this.boss
 if(!this.floorState.activated)return this.targets[2]
 return this.enemies.filter(u=>u.hp>0).sort((a,b)=>dist(a.pos,this.p)-dist(b.pos,this.p))[0]||this.targets[1]
 }
 if(this.pin)return this.pin
 if(this.afloat&&this.data.lanterns!==31)return buoys.filter(a=>!(this.data.lanterns&(1<<a.i))).sort((a,b)=>dist(a.pos,this.p)-dist(b.pos,this.p))[0]
 if(this.data.bits===15)return this.data.won?null:castle
 return places.filter(a=>!(this.data.bits&(1<<a.i))).sort((a,b)=>dist(this.p,a.pos)-dist(this.p,b.pos))[0]
 }
 read(s){
 if(!s)return
 Object.assign(this.data,s.data);this.hp=clamp(s.hp||this.maxHP,1,this.maxHP)
 if(s.ally)this.ally=this.people.find(a=>a.name===s.ally&&a.kind==='adventurer')
 if(s.room)this.enter(s.room,false)
 if(s.loc&&(!this.floor||this.floor.walkable(s.loc[0],s.loc[1],.35)))this.warp(...s.loc)
 this.yaw=s.yaw||0
 if(this.ally)this.ally.pos.copy(this.p).add(new V(1.5,0,1))
 }
 save(){
 if(this.hp<=0)return
 try{localStorage.setItem(saveKey,JSON.stringify({data:this.data,room:this.floor?.n||0,loc:[this.p.x,this.p.z],yaw:this.yaw,hp:this.hp,ally:this.ally?.name}))}catch{}
 }
 warp(x,z){
 this.phaseCD=2;this.marks.length=0;this.focusTime=0;this.shake=0
 this.p.set(x,this.floor?5.08:seaLevel(x,z)+.08,z);this.yaw=0;this.pitch=.19;this.hero.root.rotation.y=PI
 this.jump=this.vY=this.battle=this.dodgeT=this.hero.dead=0;this.inv=2;this.lock=this.att=null;this.flash=.43;this.dash=this.windstep=false
 this.clear();this.nextDiscovery=0
 if(this.ally){this.ally.pos.copy(this.p).add(new V(1.65,0,1));this.ally.hp=this.ally.maxhp;this.ally.dead=0}
 if(!this.floor)this.eco.stream()
 }
 enter(n,save=true){
 this.pin=null;this.floor=this.vault.load(n);this.setIndoor(this.floor)
 this.targets=['返回地表','上行阶梯','铭刻封印','珍藏箱','旧时代记录'].map((name,i)=>{
 const [x,z]=this.floor[['start','exit','seal','chest','lore'][i]]
 return {vault:true,i,pos:new V(x,5.12,z),name}})
 if(n===20)this.targets[1].name='踏破之门'
 this.data.vaultLevel=max(this.data.vaultLevel,n)
 this.eco.room(this.floor);this.warp(...this.floor.start);this.sound.play('travel')
 if(save){this.save();this.note('第 '+n+' 层　·　'+this.floor.name)}
 }
 leave(){
 this.vault.unload();this.floor=null;this.eco.reset();this.setIndoor(null);this.pin=null;this.targets=[]
 this.warp(0,-4581);this.yaw=PI;this.save();this.sound.play('travel')
 }
 travel(a){
 this.warp(a.x,a.z+(a.i===0?0:7))
 this.data.visited|=1<<a.i;this.data.rest=a.i;this.sound.play('travel');this.note('抵达　·　'+a.name)
 if(this.pin?.i===a.i&&this.pin.coach)this.pin=null
 this.save()
 }
 interactFloor(i){
 let f=this.floor,d=this.data,s=this.floorState,b=this.floorBit
 if(!i){this.leave();return}
 if(i===1){
 if(!s.unlocked)return this.note('前路封锁　·　激活封印并清除本层守卫')
 if(f.n===20)this.leave();else this.enter(f.n+1)
 }else if(i===2&&!s.activated){
 d.seals|=b;this.sound.play('seal');this.flash=.3;this.reward(28,12)
 this.note('封印已激活　·　剩余守卫 '+this.remaining)
 }else if(i===3&&!s.opened){
 d.treasure|=b;this.reward(42,42+f.n*2);this.sound.play('loot');d.pots+=1;this.loot('珍藏箱　·　药剂 ×1');this.flash=.14
 }else if(i===4){d.logs|=b;this.story(f.name,f.story)}
 this.pin=null;this.save()
 }
 get afloat(){return !this.floor&&lake(this.p.x,this.p.z)<=1.002}
 blocked(x,z,water=false){
 if(this.floor)return !this.floor.walkable(x,z,.37)
 return x*x+z*z>4994**2||z>4900&&abs(x)<501||(!water&&lake(x,z)<1.002)
 }
 move(u,a,step,dt,turn=true){
 let p=u.pos,ox=p.x,oz=p.z
 p.x+=sin(a)*step;p.z+=cos(a)*step
 if(!this.floor)this.grid.push(p,u===this.hero?.365:.42)
 const mob=u!==this.hero&&u.kind!=='citizen'&&u.kind!=='adventurer'
 let water=u===this.hero||u===this.ally
 if(this.blocked(p.x,p.z,water)||mob&&!this.floor&&hubAt(p.x,p.z)){
 if(mob&&!this.floor){p.x=ox;p.z=oz}
 else if(!this.blocked(ox,p.z,water))p.x=ox
 else if(!this.blocked(p.x,oz,water))p.z=oz
 else{p.x=ox;p.z=oz}
 }
 u.speed=dist(p,{x:ox,z:oz})/max(dt,.0001)
 if(turn)u.root.rotation.y+=delta(u.root.rotation.y,a)*min(1,dt*15)
 }
 target(range=12,p=this.p){
 let best=null,d=range
 for(let u of this.enemies)if(this.active(u)&&this.clearPath(p,u.pos)){let k=dist(p,u.pos)-(u.boss?1.6:0);if(k<d){best=u;d=k}}
 return best
 }
 clear(){this.keys={};this.repeat=this.block=false;this.spam=this.buffer=0;this.pending=''}
 input(key){
 if(key==='KeyG'&&!this.floor){this.windstep=!this.windstep;this.note(this.windstep?'御风滑行　·　前进时展开翼装':'御风滑行已关闭');if(this.windstep)this.sound.play('wind')}
 if(key==='Tab'){this.lock=this.lock?null:this.target(23);if(this.lock)this.sound.play('click')}
 if(key==='KeyC'&&!this.jump&&!this.dodgeT){this.vY=7.4;this.jump=.001;this.sound.play('jump')}
 if(key==='KeyE')this.interact()
 if(key==='Digit3'&&!this.cd.H){
 if(this.hp>=this.maxHP)return this.note('生命值已满')
 if(!this.data.pots)return this.note('药剂已用尽，可回城补给')
 this.data.pots--;this.hp=min(this.maxHP,this.hp+Math.max(92,Math.ceil(this.maxHP*.44)));this.cd.H=3;this.sound.play('heal');this.fx.burst(this.p,0x63ffb9,34);this.fx.ring(this.p,0x48ffc1,2)
 }
 if(key==='Space'&&this.sp>=20&&!this.dodgeT){
 this.att=null;this.escaped=false;this.sp-=20;this.dodgeT=.44;this.inv=.39;this.dodgeDir=this.dir()??this.hero.root.rotation.y;this.sound.play('dodge')
 }
 if(key==='KeyJ'||key==='Mouse0')this.spam=.25
 if(key==='KeyQ'||key==='KeyR'){this.pending=key.slice(-1);this.buffer=.72}
 }
 dir(){
 let k=this.keys,x=(k.KeyD?1:0)-(k.KeyA?1:0),z=(k.KeyS?1:0)-(k.KeyW?1:0)
 return x||z?Math.atan2(x,z)-this.yaw:null
 }
 strike(type){
 if(this.att||this.dodgeT||this.cd[type]>0)return
 const skill=!!type
 if(skill&&this.sp<20)return this.note('体力不足')
 if(skill){this.sp-=20;this.cd[type]=type==='Q'?4:9}
 let target=this.lock||this.target(skill?8:4.7)
 if(target)this.hero.root.rotation.y=toward(this.p,target.pos)
 else if(this.dir()===null)this.hero.root.rotation.y=PI-this.yaw
 let n=skill?(type==='Q'?1:2):this.chain
 this.att={target,type,n,dur:skill?.65:[.4,.44,.55][n],t:0,done:false}
 this.attackT=.92;this.chain=(n+1)%3;this.spam=0
 this.sound.play(skill?'magic':n===2?'heavy':'swing')
 }
 impact(a){
 let special=a.type==='R',dash=a.type==='Q',radius=special?6.9:dash?5.15:3.05
 let color=special?0xffcc66:dash?0x6afff9:0xccf7ff
 if(special||dash){this.fx.ring(this.p,color,radius);this.fx.burst(this.p,color,55);this.flash=.13;this.shake=.115}
 this.fx.slash(this.p,this.hero.root.rotation.y,color,a.n,radius)
 for(let u of this.enemies)if(this.active(u)&&dist(u.pos,this.p)<radius+(u.boss?1.5:.4)&&(special||abs(delta(this.hero.root.rotation.y,toward(this.p,u.pos)))<1.88)){
 if(!this.clearPath(this.p,u.pos))continue
 let crit=this.focusTime>0||Math.random()<.15,damage=Math.round(this.power*(special?3.1:dash?2.05:[1,1.13,1.56][a.n])*(crit?1.6:1))
 this.damage(u,damage,true,crit);this.combo++;this.comboT=2.45;this.sp=min(100,this.sp+3);this.hitStop=.047;this.shake=.09
 if(!u.boss){u.stun=max(u.stun,special?.88:a.n===2?.52:.13);if(a.n===2){u.wind=u.attack=0;this.move(u,toward(this.p,u.pos),.52,.1,false)}}
 }}
 reward(xp,coins){
 let d=this.data;d.coins+=coins;d.xp+=xp;this.loot('经验 +'+xp+'　　 金币 +'+coins)
 while(d.xp>=this.need){d.xp-=this.need;d.level++;this.hp=this.maxHP;this.sp=100;this.sound.play('level');this.fx.burst(this.p,0xffd075,42);this.note('等级提升　·　LV '+d.level)}
 }
 damage(u,n,credit,crit=false){
 if(!this.active(u))return
 u.hp-=n;u.hit=1
 if(dist(u.pos,this.p)<32){this.fx.burst(u.pos,crit?0xffcc42:0xffaa68,credit?15:6);this.fx.text(u.pos,n,crit?'#ffd052':credit?'#fff9ec':'#bdedff',crit?35:24);this.sound.play('hit',credit?.76:.33)}
 if(u.hp<=0){
 if(this.floor&&u.slot!=null)this.data.fallen[this.floor.n]=(this.data.fallen[this.floor.n]||0)|(1<<u.slot)
 u.wind=u.attack=0;if(u===this.lock)this.lock=null
 u.respawn=46+Math.random()*17
 if(dist(u.pos,this.p)<20)this.sound.play('kill')
 if(credit){
 this.data.kills++;let hunts=this.data.hunts;hunts[u.kind]=(hunts[u.kind]||0)+1
 this.reward(u.boss?620:u.elite?128:25+u.lv*6,u.boss?360:u.elite?88:11+u.lv)
 if(Math.random()<(this.floor?.05:.12)){this.data.pots++;this.loot('拾取　·　生命药剂 × 1')}
 }
 if(u.mark>=0){this.data.flags|=1<<u.mark;this.sound.play('seal');this.note('守印者已倒下　·　靠近古印按 E 点亮');this.save()}
 if(u.boss){this.marks.length=0;this.data.won=true;this.data.cleared|=this.floorBit;this.data.seals|=this.floorBit;for(let e of this.enemies)if(e.hp>0){e.hp=0;e.wind=0;e.dead=.01}this.battle=0;this.save();this.cinematic('victory')}
 }}
 clearPath(p,q){
 if(!this.floor)return true
 let steps=Math.ceil(dist(p,q)/.57)
 for(let i=1;i<steps;i++)if(!this.floor.walkable(mix(p.x,q.x,i/steps),mix(p.z,q.z,i/steps),.06))return false
 return true
 }
 spells(dt){
 this.phaseCD-=dt
 let champion=this.enemies.find(a=>(a.elite||a.boss)&&this.active(a)&&dist(a.pos,this.p)<(a.boss?23:17)&&a.agro>0)
 if(champion&&this.phaseCD<=0&&champion.stun<=0){
  let b=champion,enraged=b.hp<.48*b.maxhp
  this.phaseCD=b.boss?(enraged?4.6:6.9):8.1
  let name=b.boss?(enraged?'陨星连坠':'天穹落星'):['荆棘丛生','琥珀雨','极光断层','暮色裁决'][b.mark]
  let tone=b.boss?0xff8246:[0xec70be,0xffbf47,0x9777ff,0x5bd7ff][b.mark]
  let total=b.boss?(enraged?9:5):b.mark+2
  let axis=toward(this.p,b.pos)
  this.note(name+'　·　避开地面光阵',1.54)
  this.sound.play('magic',.72)
  for(let i=0;i<total;i++){
   const a=axis+(i-1)*TAU/(total-1),r=i===0?0:b.boss?5.36:4.7
   let x=this.p.x+r*sin(a),z=this.p.z+r*cos(a)
   if(this.blocked(x,z))continue
   let pos=this.floor?new V(x,5.12,z):point(x,z);pos.y+=.12
   this.marks.push({caster:b,pos,rad:i?2.55:3.01,color:tone,t:0,d:1.19+i*.096})
  }
 }
 for(let i=this.marks.length-1;i>=0;i--){
  let a=this.marks[i],b=a.caster
  a.t+=dt
  if(!this.active(b)||dist(b.pos,a.pos)>45){this.marks.splice(i,1);continue}
  if(a.t>=a.d){
   if(dist(a.pos,this.p)<a.rad&&this.jump<.92)this.hurtHero(b,true)
   this.fx.burst(a.pos,a.color,42);this.fx.ring(a.pos,a.color,a.rad*1.07)
   if(i%3===0)this.sound.play('heavy',.36)
   this.marks.splice(i,1)
  }
 }
 }
 hurtHero(u,spell=false){
 if(this.hp<=0)return
 if(this.inv){
 if(this.dodgeT>.18&&!this.escaped){
 this.escaped=true;this.hitStop=.095;this.focusTime=1.24;this.sp=min(100,this.sp+24);this.cd.Q=0
 this.fx.text(this.p,'极限闪避','#9fedff',23);this.fx.burst(this.p,0x99f5ff,29);this.sound.play('parry')
 }
 return
 }
 let n=u.boss?(u.slam?76:55):u.elite?(u.slam?37:24):11+Math.floor(u.lv*1.72)+(u.kind==='wolf'?3:0)
 if(spell)n=u.boss?45:22
 if(this.data.style===1)n=Math.ceil(n*.86)
 if(this.block&&!this.att&&this.sp>5){
 if(this.parry>0){
 this.focusTime=1.45;this.sound.play('parry');this.fx.ring(this.p,0x91ffed,3.9);this.fx.text(this.p,'完美格挡','#9dffff',24)
 u.stun=u.boss?1:1.65;u.wind=0;this.cd.Q=0;this.sp=100;this.inv=.48;this.hitStop=.08;this.flash=.14;return
 }
 n=Math.ceil(n*.18);this.sp=max(0,this.sp-13);this.sound.play('parry')
 }
 this.hp=max(0,this.hp-n);this.hurt=1;this.hero.hit=.77;this.inv=.45;this.shake=.16;this.sound.play('hurt');this.fx.text(this.p,'−'+n,'#ff8275',27)
 if(this.hp===0){this.hero.dead=.01;this.clear();this.lock=null;this.att=null}
 }
 nearby(){
 if(this.floor){
  let s=this.floorState
  return this.targets.find(a=>(a.i!==3||!s.opened)&&(a.i!==2||!s.activated)&&dist(a.pos,this.p)<(a.i===1?5.6:4.6))
 }
 for(let s of places)if(dist(this.p,s.pos)<5.1)return s
 if(dist(this.p,castle.pos)<8.5)return castle
 if(dist(this.p,fountain.pos)<8.9)return fountain
 for(let a of stations)if(a.i&&a.i!==6&&dist(this.p,a.pos)<5.8)return a
 if(this.battle>0)return null
 for(let box of this.stashes||[])if(!(this.data.chests&(1<<box.idx))&&dist(this.p,box.pos)<3.5)return box
 let npc=null,d=3.64
 for(let u of this.people){let k=dist(u.pos,this.p)-(u.role?1.3:u.kind==='adventurer'&&u!==this.ally?2.38:0)+(u===this.ally?1.3:0);if(k<d&&u.hp>0&&dist(u.pos,this.p)<(u.path?3.64:4.9)){npc=u;d=k}}
 return npc
 }
 interact(){
 let u=this.nearby();if(!u)return
 if(u.vault)return this.interactFloor(u.i)
 if(u.portal)return this.gate()
 if(u.coach||u.spring){
 this.hp=this.maxHP;this.data.pots=max(5,this.data.pots);this.sound.play('heal');this.save();this.map();return
 }
 if(u.idx!=null){this.data.chests|=1<<u.idx;this.data.pots++;this.reward(33,41);this.sound.play('loot');this.fx.burst(u.pos,0xffb84b,44);this.save();this.discover(u);return}
 if(u.i!=null){
 if(this.data.bits&(1<<u.i))return this.map()
 if(!(this.data.flags&(1<<u.i)))return this.note('击败附近的守印者　·　'+u.enemy)
 this.data.bits|=1<<u.i;this.hp=this.maxHP;this.sp=100;this.data.pots+=2;this.reward(96,60);this.flash=.44
 this.fx.ring(u.pos,0x76f7ff,9);this.fx.burst(u.pos,0x55ffff,66);this.sound.play('seal');this.pin=null
 this.note(u.name+' 已点亮　·　'+(this.data.bits===15?'迷宫封锁解除':'获得传送能力'));this.save()
 this.sealMemory=u;this.cinematic('memory')
 }else this.talk(u)
 }
 explore(){
 if(this.floor){
 if(!this.floorState.unlocked&&this.floorState.activated&&!this.remaining){
 this.data.cleared|=this.floorBit;this.data.vaultLevel=min(20,max(this.data.vaultLevel,this.floor.n+1))
 this.hp=min(this.maxHP,this.hp+32);this.sound.play('bell')
 this.note('上行阶梯已开放　·　生命恢复 32');this.save()
 }
 return
 }
 if(this.afloat)for(let a of buoys){
 if(!(this.data.lanterns&(1<<a.i))&&dist(this.p,a.pos)<9){
 this.data.lanterns|=1<<a.i;this.reward(41,31);this.sound.play('seal');this.fx.burst(this.p,0xffd07b,58);this.fx.ring(this.p,0x62fcff,10)
 this.note(this.data.lanterns===31?'五灯齐明　·　按 L 领取委托奖励':'收回水灯　·　'+count(this.data.lanterns)+' / 5')
 if(this.pin===a)this.pin=null
 this.save()
 }}
 if(this.time<this.nextDiscovery)return
 this.nextDiscovery=this.time+.35
 let a=hubAt(this.p.x,this.p.z)
 if(a){
 this.data.rest=a.i
 if(!(this.data.visited&(1<<a.i))){this.data.visited|=1<<a.i;this.note('已登记　·　'+a.name);this.sound.play('bell');this.save()}
 }
 if(this.pin&&!this.pin.kind&&dist(this.pin.pos,this.p)<8)this.pin=null
 for(let site of sites)if(!(this.data.discovered&(1<<site.i))&&dist(site,this.p)<45){
 this.data.discovered|=1<<site.i;this.reward(23,10);this.loot('发现　·　'+site.name);this.sound.play('click');this.save()
 }
 }
 walk(dt){
 let h=this.hero;h.speed=0;this.focusTime=max(0,(this.focusTime||0)-dt)
 for(let k of ['attackT','comboT','inv','dodgeT','spam','battle','parry'])this[k]=max(0,this[k]-dt)
 for(let k in this.cd)this.cd[k]=max(0,this.cd[k]-dt)
 if(!this.attackT)this.chain=0
 if(!this.comboT)this.combo=0
 if(this.lock&&(!this.active(this.lock)||dist(this.lock.pos,this.p)>27))this.lock=null
 let angle=this.dir(),run=(this.keys.ShiftLeft||this.keys.ShiftRight)&&this.sp>1
 this.dash=!this.floor&&(this.afloat||this.windstep&&angle!==null)&&!this.att&&!this.dodgeT&&!this.block&&!this.lock
 if(this.dodgeT){
 this.move(h,this.dodgeDir,dt*(4+12*sin(PI*this.dodgeT/.44)),dt)
 }else{
 if(this.buffer>0){this.buffer-=dt;if(!this.att&&!this.block){this.strike(this.pending);this.buffer=0}}
 if(!this.block&&(this.spam||this.repeat||this.keys.KeyJ))this.strike('')
 if(this.att){
 let a=this.att;a.t=min(1,a.t+dt/a.dur)
 if(a.t<.45){let step=dt*(a.type==='Q'?10:1.37);if(a.target)step=min(step,max(0,dist(this.p,a.target.pos)-(a.target.boss?2.5:1.12)));this.move(h,h.root.rotation.y,step,dt,false)}
 if(a.t>=.42&&!a.done){a.done=true;this.impact(a)}
 if(a.t>=1)this.att=null
 }
 let speed=this.dash?(this.town?15:run?34:23):this.block?2.25:this.att?2.1:run?9.35:5.2
 if(angle!==null){
 this.move(h,angle,dt*speed,dt,!this.att&&!this.lock)
 if(run&&!this.dash&&!this.att&&!this.block)this.sp=max(0,this.sp-dt*1.6)
 this.feet+=dt*speed;if(!this.dash&&!this.jump&&this.feet>1.89){this.feet=0;this.sound.play(this.floor||this.town||road(this.p.x,this.p.z)<3?'step':'grass',.57)}
 }
 if(!(angle!==null&&run&&!this.dash)&&!this.block&&!this.att)this.sp=min(100,this.sp+dt*24)
 }
 if(this.lock&&!this.att&&!this.dodgeT)h.root.rotation.y=toward(this.p,this.lock.pos)
 if(this.jump){this.vY-=20*dt;this.jump=max(0,this.jump+this.vY*dt);if(!this.jump)this.sound.play('land')}
 if(!this.bossCut&&this.floor&&this.active(this.boss)&&dist(this.boss.pos,this.p)<29){this.bossCut=true;this.cinematic('boss')}
 }

 npc(u,dt){
 const d=dist(u.pos,this.p);u.speed=0;u.wait-=dt;u.cd-=dt
 if(u.hp<=0){
 u.dead+=dt*1.5;if(u.dead>7){u.dead=0;u.hp=u.maxhp;u.pos.copy(u===this.ally?this.p:u.base)}
 return
 }
 if(u.role){if(d<6)u.root.rotation.y=toward(u.pos,this.p);return}
 if(u.path){
 if(d<1.7){u.root.rotation.y=toward(u.pos,this.p);return}
 if(u.wait>0)return
 let [x,z]=u.path[u.step],dest={x,z}
 this.move(u,toward(u.pos,dest),dt*u.pace,dt)
 if(dist(dest,u.pos)<.63||u.wait<-55){u.wait=Math.random()*4;u.step=(u.step+1)%u.path.length}
 return
 }
 let friend=u===this.ally
 if(!friend&&!u.field){if(d<6)u.root.rotation.y=toward(u.pos,this.p);return}
 if(friend&&d>14){u.pos.copy(this.p);if(!this.blocked(this.p.x-1.42,this.p.z+1.6))u.pos.add(new V(-1.42,0,1.6))}
 let enemy=this.target(friend?9:6,u.pos)
 if(enemy&&((enemy.elite||enemy.boss)&&!friend||!friend&&dist(enemy.pos,u.base)>16))enemy=null
 if(enemy&&(d<35||friend)&&this.clearPath(u.pos,enemy.pos)){
 let a=toward(u.pos,enemy.pos)
 if(dist(u.pos,enemy.pos)>(enemy.boss?3.45:2.28))this.move(u,a,4.65*dt,dt)
 else if(u.cd<=0){u.root.rotation.y=a;u.cd=1.14;this.damage(enemy,friend?11+this.data.level*2:9,friend)}
 u.attack=clamp((1.14-u.cd)*2.1);if(u.attack>=1)u.attack=0
 }else{
 u.attack=0
 if(friend){
 if(d>3)this.move(u,toward(u.pos,this.p),min(9.7,3+d)*dt,dt)
 else if(d<1.4)this.move(u,toward(this.p,u.pos),2*dt,dt,false)
 }else{
 if(u.wait<=0){u.dest.copy(u.base).add(new V(Math.random()*15-7,0,Math.random()*15-7));u.wait=Math.random()*6+5}
 if(dist(u.pos,u.dest)>.55)this.move(u,toward(u.pos,u.dest),1.72*dt,dt)
 }}
 }
 beast(u,dt){
 let p=u.pos,b=u.boss,d=dist(p,this.p);u.speed=0
 if(u.hp<=0){u.dead+=dt*1.63;if(!this.floor&&!b&&!u.elite&&(u.respawn-=dt)<0&&d>26&&dist(u.base,this.p)>22){u.pos.copy(u.base);u.hp=u.maxhp;u.dead=0}return}
 if(!this.active(u)||d>58)return
 u.cd-=dt;u.wait-=dt;u.stun-=dt
 if(u.stun>0){u.attack=0;return}
 let target=this.hero,closest=d
 if(!b&&!u.elite)for(let v of this.people)if((!this.floor||v===this.ally)&&!v.path&&v.hp>0&&(v.field||v===this.ally)){
 let dd=dist(p,v.pos);if(dd<min(closest,7)){target=v;closest=dd}}
 let alert=(closest<(b?27:u.elite?22:this.floor?17:u.kind==='wolf'?13:10)||u.agro>0&&closest<(b?38:17))&&dist(target.pos,u.base)<(b?39:u.elite?35:27)
 if(target===this.hero&&this.town||this.floor&&!this.clearPath(p,target.pos))alert=false
 if(alert){u.agro=3;if(target===this.hero)this.battle=3}
 else u.agro=max(0,(u.agro||0)-dt)
 const reach=b?4.65:u.kind==='plant'?3.75:u.kind==='stag'?3.34:u.kind==='sentinel'?2.92:2.2
 if(u.wind>0){
 u.wind=max(0,u.wind-dt)
 u.attack=1-u.wind/u.cycle
 if(u.wind>.34)u.root.rotation.y+=delta(u.root.rotation.y,toward(p,target.pos))*min(1,dt*6)
 if(u.wind<=.24&&!u.struck){
 u.struck=true
 if(!u.slam)this.move(u,u.root.rotation.y,b?.72:.37,dt,false)
 for(let v of [this.hero,...this.people.filter(v=>!v.path&&v.hp>0)]){
 if(this.clearPath(p,v.pos)&&dist(p,v.pos)<(u.slam?7.1:reach+.61)&&(u.slam||abs(delta(u.root.rotation.y,toward(p,v.pos)))<1.29)){
 if(v===this.hero)this.hurtHero(u)
 else{v.hp-=b?40:13;v.hit=.84}
 }}
 if(u.slam){this.fx.ring(p,0xff6134,7.3);this.shake=.21;this.sound.play('heavy')}
 else if(d<14)this.sound.play('swing',.45)
 }
 if(!u.wind)u.attack=0
 }else if(alert){
 let angle=toward(p,target.pos),enraged=b&&u.hp<.48*u.maxhp
 if(closest>reach)this.move(u,angle,dt*(b?(enraged?7.85:4.95):u.kind==='wasp'?6.4:u.kind==='plant'?2.45:u.kind==='wolf'?5.7:4.35),dt)
 else{
 u.root.rotation.y=angle
 if(u.cd<=0){
 u.slam=(b||u.elite)&&(u.turns||0)%3===1;u.turns=(u.turns||0)+1
 u.wind=u.cycle=u.slam?1.36:b?(enraged?.81:1.03):.84;u.struck=false;u.cd=u.wind+(enraged?.28:b?.52:.81)
 if(d<14&&b)this.sound.play('roar',.5)
 }}
 }else if(b){if(dist(p,u.base)>.5)this.move(u,toward(p,u.base),dt*3,dt);else u.hp=min(u.maxhp,u.hp+dt*47)}
 else{
 if(u.wait<=0){u.dest.copy(u.base).add(new V(Math.random()*9-4,0,Math.random()*9-4));u.wait=5+Math.random()*7}
 if(dist(p,u.dest)>.55)this.move(u,toward(p,u.dest),dt*1.14,dt)
 }
 if(u.wind>.23&&d<22)this.fx.warn(u,u.slam?7.1:reach+.75)
 if(d<(b?2.48:1.12)&&!this.dodgeT&&d>.0001){
 let v=(b?2.48:1.12)-d;this.p.x+=(this.p.x-p.x)/d*v;this.p.z+=(this.p.z-p.z)/d*v;if(!this.floor)this.grid.push(this.p);if(this.blocked(this.p.x,this.p.z)){this.p.x-=(this.p.x-p.x)/(d+v)*v;this.p.z-=(this.p.z-p.z)/(d+v)*v}
 }
 }
 update(dt,live,cam){
 this.time+=dt;this.shake=max(0,this.shake-dt*.59);this.hurt=max(0,this.hurt-dt*1.82);this.flash=max(0,this.flash-dt*1.13)
 if(live){
 if(this.hp>0){
 this.walk(dt)
 this.eco.stream();this.explore()
 for(let u of this.people)if(u===this.ally||!this.floor&&dist(this.p,u.pos)<135)this.npc(u,dt)
 for(let u of this.enemies)this.beast(u,dt)
 this.spells(dt)
 const nearby=[...this.people.filter(u=>u===this.ally||!this.floor&&dist(this.p,u.pos)<44),...this.enemies.filter(u=>this.active(u)&&dist(this.p,u.pos)<40)].filter(u=>u.hp>0)
 for(let i=0;i<nearby.length;i++){
 let u=nearby[i];if(u.boss)continue
 for(let j=-1;j<i;j++){
 let v=j<0?this.hero:nearby[j],p=u.pos,q=v.pos
 if(abs(p.x-q.x)>1.8||abs(p.z-q.z)>1.8)continue
 let d=dist(p,q),gap=u.kind==='citizen'||u.kind==='adventurer'?.86:1.36
 if(d<gap&&d>.001){let step=min((gap-d)*.7,dt*2.5)/d;p.x+=(p.x-q.x)*step;p.z+=(p.z-q.z)*step;if(!this.floor)this.grid.push(p,.37);else if(this.blocked(p.x,p.z)){p.x-=step*(p.x-q.x)/(1+step);p.z-=step*(p.z-q.z)/(1+step)}}
 }
 }
 }else{this.hero.dead+=dt*.94;if(this.hero.dead>1.25)this.defeat()}
 }
 for(let u of this.all){
 let h=u===this.hero
 let on=!u.inactive&&(!this.floor||h||u===this.ally||this.enemies.includes(u))&&u.dead<1.22
 u.root.visible=u.sh.visible=on&&u.pos.distanceToSquared(cam.position)<240**2
 if(!u.root.visible&&!h)continue
 let p=u.pos,y=(this.floor?5:seaLevel(p.x,p.z))+.074
 p.y=y+(h?this.jump+(this.dash?.56:0):0);u.sh.position.set(p.x,y+.044,p.z)
 u.sh.scale.setScalar(u.boss?3.55:1.04)
 u.hit=max(0,u.hit-dt*3.7)
 u.animate(this.time,dt,{speed:live?min(11,u.speed):0,dead:min(1,u.dead),hit:u.hit,attack:h?this.att?.t||0:u.attack,dodge:h&&this.dodgeT?1-this.dodgeT/.44:0,dash:h&&this.dash||u===this.ally&&!this.floor&&lake(p.x,p.z)<1.002,air:h&&this.jump>0,block:h&&this.block,combo:this.att?.n||0})
 }
 }
}