import * as T from 'three'
import {V,PI,TAU,sin,cos,hypot,abs,min,max,clamp,mix,smooth,rng,ground,townDist,skyWorld,buildLand} from './land.js'
import {relics} from './relics.js'
import {buildLandmarks} from './landmarks.js'
import {buildVillages} from './villages.js'
import {createVault,vaultPlan} from './vault.js'
import {hubs,sites,seaLevel} from './atlas.js'
import {flora} from './flora.js'
import {buildWayside} from './wayside.js'
import {sailing} from './regatta.js'
import {divide} from './divide.js'
import {monuments} from './spire.js'
import {buildCity} from './city.js'
import {Soundscape} from './audio.js'
import {createView} from './view.js'
import {Game,Grid,saveKey,point,dist,toward,delta} from './game.js'
import {overlook} from './overlook.js'
import {Effects} from './effects.js'
import {bindUI,$} from './interface.js'
const canvas=$('game')
const frame=()=>new Promise(r=>requestAnimationFrame(r))
function progress(n,msg){$('progress').firstElementChild.style.width=(n*100)+'%';if(msg)$('boottext').textContent=msg}
async function main(){
 const view=await createView(canvas,progress)
 const {scene,cam,renderer,draw,tex,mat}=view
 const outside=new T.Group();scene.add(outside)
 const grid=new Grid()
 progress(.45,'测绘第一层　·　10 km');await frame();await frame()
 const sky=skyWorld(outside,tex),land=buildLand(outside,mat,tex)
 progress(.55,'正在布置林地与湖泊');await frame();await frame()
 const plants=flora(outside,mat,tex),spire=monuments(outside,mat,grid.add)
 grid.foliage=plants.at
 const boats=sailing(outside,mat,grid.add),cliffs=divide(outside,mat,grid.add),ways=buildWayside(outside,ground,grid.add,mat)
 progress(.64,'正在搭建城镇与驿路');await frame();await frame()
 const city=buildCity(outside,ground,grid.add,mat),villages=buildVillages(outside,ground,grid.add,mat),landmarks=buildLandmarks(outside,ground,grid.add,mat)
 progress(.78,'正在绘制迷宫与旅人手记');await frame();await frame()
 const vault=createVault(scene,mat),sound=new Soundscape(),fx=new Effects(scene,cam)
 const g=new Game(scene,grid,plants.blob,sound,fx,vault,floor=>{
  outside.visible=!floor;view.interior(floor);if(!floor)view.atmosphere(settings.light);fx.motes.visible=!floor;fx.birds.forEach(o=>o.visible=!floor)
  for(let a of fx.warnings.values())a.visible=false
 })
 g.stashes=relics(outside,grid,mat)
 g.floorRecords=Array.from({length:20},(_,i)=>{let a=vaultPlan(i+1);return {name:a.name,story:a.story}})
 progress(.87,'正在连接转移门');await frame();await frame()
 const settings={quality:2,light:1,volume:.75,music:.72,sensitivity:.49}
 let saved=null
 try{Object.assign(settings,JSON.parse(localStorage.getItem('skyreach-world-settings'))||{});saved=JSON.parse(localStorage.getItem(saveKey))}catch{}
 const track=overlook($('flight'))
 let ceiling=true,ui,mode='title',paused=false,prevMode='title',cut='',ct=0,t=0,nextSave=0,drag=false,hideHud=false,freeFov=57,freeYaw=0,freePitch=.36,freeze=false
 let focus=new V(),aim=new V(),eye=new V(),dir=new V(),free=new V(),extent=85,near=5,combatMix=0
 function pointer(){if(document.pointerLockElement!==canvas&&canvas.requestPointerLock)try{canvas.requestPointerLock()?.catch(()=>{})}catch{}}
 function release(){if(document.pointerLockElement)document.exitPointerLock()}
 function layers(){
 $('title').hidden=mode!=='title';$('hud').hidden=mode!=='play'||hideHud
 $('flight').hidden=mode!=='fly'||hideHud;$('cut').hidden=mode!=='cut'
 $('float').hidden=mode!=='play'||hideHud;$('toast').hidden=mode!=='play'||hideHud
 }
 function apply(k){
 if(!k||k==='quality')view.setQuality(settings.quality)
 if(!g.floor)view.atmosphere(settings.light)
 sound.setVolume(settings.volume);sound.setMusic(settings.music)
 try{localStorage.setItem('skyreach-world-settings',JSON.stringify(settings))}catch{}
 }
 function pause(){paused=true;release()}
 function resume(){paused=false;if(mode!=='title')pointer()}
 const app={get mode(){return mode},apply,settings,pause,resume}
 ui=bindUI(g,cam,app);apply()
 function audio(){sound.start();sound.setVolume(settings.volume);sound.setMusic(settings.music)}
 function init(cont){
 audio();pointer();g.clear()
 if(cont&&saved){g.read(saved);mode='play';layers();g.note('旅程已恢复');near=4.85}
 else{g.save();g.cinematic('intro')}
 }
 function newGame(){if(saved)ui.confirmNew(()=>init(false));else init(false)}
 function waypoint(n){
 if(g.floor){free.copy(g.p);free.y+=3.6;free.z+=3.2;freeYaw=g.yaw;freePitch=.52;freeFov=62;return}
 const shots=[
 [0,7890,4780,0,0,1120,64],
 [167,145,4860,-50,15,4620,64],
 [-1522,61,2374,-1580,26,2310,60],
 [1726,49,2129,1864,9,2028,63],
 [-855,99,128,-940,28,32,62],
 [1110,62,-1190,1090,35,-1270,63],
 [-65,81,-3095,-156,36,-3256,62],
 [120,89,-4350,-5,57,-4750,61],
 [-2050,53,1895,-2050,18,1815,58],
 [500,65,3812,654,29,3678,66]
 ]
 let [x,y,z,u,v,w,f]=shots[n]
 free.set(x,y,z);freeYaw=Math.atan2(u-x,z-w);freePitch=Math.atan2(y-v,hypot(x-u,z-w));freeFov=f
 }
 function fly(){
 if(mode==='cut'||g.hp<=0)return
 if(mode==='fly'){mode=prevMode;g.clear();if(mode==='title')release()}
 else{
 prevMode=mode;mode='fly';g.clear();pointer();audio()
 if(prevMode==='play'&&!g.floor){free.set(g.p.x-sin(g.yaw)*25,g.p.y+28,g.p.z+cos(g.yaw)*25);freeYaw=g.yaw;freePitch=.49;freeFov=62}
 else waypoint(0)
 }
 hideHud=false;layers()
 }
 $('continue').hidden=!saved
 if(saved)$('start').parentElement.prepend($('continue'))
 $('start').onclick=newGame;$('continue').onclick=()=>init(true);$('tour').onclick=fly;$('options').onclick=()=>{audio();ui.settings()}
 g.cinematic=key=>{
 mode='cut';cut=key;g.clear();ct=0;layers()
 if(key==='memory'){g.att=null;g.lock=null;g.inv=2.1}
 if(key==='victory'){g.att=null;g.boss.wind=0;g.boss.attack=0;g.lock=null;g.flash=.47}
 sound.play(key==='boss'?'roar':key==='intro'?'bell':'level')
 }
 function skip(){
 mode='play';g.clear();layers();g.flash=.25
 if(cut==='boss'&&g.boss){g.boss.attack=0;g.lock=g.boss;g.inv=1.35}
 if(cut==='victory'){g.note('第一层踏破　·　从上行阶梯返回地表',6);g.save()}
 if(cut==='memory'&&g.data.bits===15){g.cinematic('gate');return}
 if(cut==='intro'){g.note('前往北门　·　按 L 查看远征手册',4)}
 cut=''
 }
 function film(dt){
 ct+=dt
 let length={intro:20,memory:6.42,gate:7,boss:5.8,victory:9.7}[cut]
 if(ct>length){skip();if(mode==='cut')return film(0);return chase(dt)}
 let text='',title='',k=ct/length
 if(cut==='intro'){
 if(ct<5.3){
 eye.set(182-ct*12,118+ct*2.7,4900-ct*11);aim.set(-40,18,4600-ct*9);extent=380
 text='从南端的家，到北端的塔，足有九千多米。';title=ct>.7?'第一层　·　起始之城':''
 }else if(ct<10.1){
 let a=(ct-5.3)*.13
 eye.set(2135+sin(a)*180,67+ct*2,2480-ct*18);aim.set(2420,15,1730);extent=420
 text='深林、湖沼、千柱遗迹，我找到了三枚古印的下落。';title='东北　·　涟湖'
 }else if(ct<14.6){
 let u=ct-10.1
 eye.set(96-u*12,43+u*3,-4380-u*30);aim.set(0,53,-4715);extent=330
 text='最后一枚，和守夜人一起，消失在北境。';title='北境　·　迷宫区'
 }else{
 let u=smooth(14.6,20,ct)
 eye.set(mix(8,0,u),mix(14,7.68,u),mix(4699,4695.1,u));aim.set(0,mix(11,6.4,u),mix(4654,4690,u));extent=86
 text='逐风者，替我把这趟旅程走完。　—— 信使的遗书'
 }
 }else if(cut==='memory'){
 let a=g.sealMemory,h=a.pos.y,turn=k*1.33-.78
 let notes=[
 ['药师说，花只在风停时张开。','记住它的香气，回来时就不会迷路。'],
 ['潮水退尽的那天，渡船载走了全村的孩子。','船夫没走，他说还有五盏水灯要收。'],
 ['石柱上刻满了曾登上北塔的名字。','最下方有一行小字。愿每个人都能回家。'],
 ['守塔骑士一生只离开过岗位一次。','为了给南城送信，我在雪里接过了他的灯。']
 ]
 const rad=mix(8.4,13.1,k)
 eye.set(a.x+sin(turn)*rad,h+2.06+6.7*k*k,a.z+cos(turn)*rad)
 aim.set(a.x,h+2.7-.94*k,a.z);extent=63
 if(ct>.5&&ct<4.4){
 let t1=ct*3.6,src=new V(a.x+2.46*sin(t1),h+ct*1.38,a.z+2.46*cos(t1))
 fx.burst(src,0x82eaff,2)
 }
 text=notes[a.i][+(k>.48)];title=k<.16?'':a.name+'　·　信使的残页'
 }else if(cut==='gate'){
 eye.set(-115+105*k,62,-4280-k*238);aim.set(0,52,-4770);extent=450
 text='古印在共鸣。北境迷宫的大门，已为你开启。';title='古印齐聚'
 }else if(cut==='boss'&&g.boss){
 let a=-.78+k*1.58;g.boss.attack=sin(k*PI)*.49
 eye.set(g.boss.pos.x+sin(a)*11,g.boss.pos.y+1.48+2*k,g.boss.pos.z+cos(a)*11);aim.copy(g.boss.pos);aim.y+=2.68
 text='你走过了十九道门。最后一道，由我守望。';title='守望者　·　诺铎';extent=92
 }else if(g.boss){
 eye.copy(g.boss.pos);eye.add(new V(5+7*k,2+ct*.67,10+6*k));aim.copy(g.boss.pos);aim.y+=1.8
 g.boss.dead+=dt*.76
 if(ct>1.02&&ct<1.56){fx.burst(g.boss.pos,0x70eeff,8);g.flash=.22}
 if(ct>1.3&&ct<7.1)for(let i=0;i<3;i++){let a=ct*3+i*TAU/3,w=(7.1-ct)*1.5;fx.burst(new V(aim.x+cos(a)*w,5+ct*1.6,aim.z+sin(a)*w),0x6ceafa,2)}
 extent=100;text=k<.48?'上行的路已不再封锁。':'钟声穿过四方的风，传到了遥远的南城。';title=k>.33?'第一层　·　踏破':''
 }
 $('line').textContent=text;$('cuttitle').textContent=title
 focus.copy(aim);cam.position.copy(eye);cam.lookAt(aim);fov(53)
 }
 function fov(v){if(cam.fov!==v){cam.fov=v;cam.updateProjectionMatrix()}}
 function titleView(){
 let a=t*.025
 cam.position.set(73+sin(a)*18,39+sin(a*.67)*5,4774+cos(a)*11);aim.set(-63,22,4601)
 cam.lookAt(aim);focus.set(0,12,4674);extent=250;fov(54)
 }
 function orbit(dx,dy){
 if(paused)return
 let speed=.0008+settings.sensitivity*.0046
 if(mode==='fly'){freeYaw+=dx*speed;freePitch=clamp(freePitch+dy*speed,-1.52,1.52)}
 if(mode==='play'){if(!g.lock)g.yaw+=dx*speed;g.pitch=clamp(g.pitch+dy*speed,-.65,1.17)}
 }
 function flight(dt){
 let k=g.keys,x=(k.KeyD?1:0)-(k.KeyA?1:0),z=(k.KeyW?1:0)-(k.KeyS?1:0),y=(k.KeyE?1:0)-(k.KeyQ?1:0)
 let speed=dt*(g.floor?11:k.ShiftLeft||k.ShiftRight?max(280,free.y*.78):clamp(20+free.y*.32,18,530))
 dir.set(sin(freeYaw)*cos(freePitch),-sin(freePitch),-cos(freeYaw)*cos(freePitch))
 free.addScaledVector(dir,z*speed);free.x+=cos(freeYaw)*x*speed;free.z+=sin(freeYaw)*x*speed;free.y+=y*speed
 free.y=g.floor?clamp(free.y,5.5,13):clamp(free.y,hypot(free.x,free.z)<5000?seaLevel(free.x,free.z)+.87:-295,11000)
 if(hypot(free.x,free.z)>13000){let k=12999/hypot(free.x,free.z);free.x*=k;free.z*=k}
 cam.position.copy(free);cam.lookAt(aim.copy(free).add(dir));fov(freeFov)
 extent=clamp(104+free.y*1.36,90,11500);focus.copy(free).addScaledVector(dir,max(15,free.y*.54));focus.y=8
 $('altitude').textContent='高度 '+free.y.toFixed(0)+' m'
 }
 function chase(dt){
 if(g.lock){g.yaw+=delta(g.yaw,PI-toward(g.p,g.lock.pos))*min(1,dt*7.2)}
 combatMix=mix(combatMix,g.battle||g.lock||g.att?1:0,clamp(dt*4));let yaw=g.yaw,pitch=g.pitch+.21*combatMix
 let r=g.zoom+(g.dash?1.93:0)+combatMix*1.58+(g.lock?.boss?1.45:0)
 dir.set(-sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch))
 aim.copy(g.p);aim.y+=1.38-g.jump*.56+.26*combatMix;aim.x+=.51*combatMix*cos(yaw);aim.z+=.51*combatMix*sin(yaw)
 for(let d=.64;d<r;d+=.24){
 let x=aim.x+dir.x*d,z=aim.z+dir.z*d,y=aim.y+dir.y*d
 if(g.floor?!g.floor.walkable(x,z,.18):y<seaLevel(x,z)+.31||g.grid.at(x,z).some(c=>(c.r>1.08||townDist(x,z)<500&&c.r>.67)&&hypot(x-c.x,z-c.z)<c.r+.24)){r=max(.8,d-.19);break}
 }
 near=r<near?r:mix(near,r,clamp(dt*9))
 cam.position.copy(aim).addScaledVector(dir,near)
 cam.position.y=max(cam.position.y,(g.floor?5:seaLevel(cam.position.x,cam.position.z))+.28)
 g.hero.root.visible=near>1.05;if(g.shake>0){cam.position.x+=(Math.random()-.5)*g.shake;cam.position.y+=(Math.random()-.5)*g.shake}
 cam.lookAt(aim);focus.copy(g.p);focus.x+=sin(yaw)*16;focus.z-=cos(yaw)*16;extent=78
 fov(mix(cam.fov,g.dodgeT?64:g.dash?68:g.keys.ShiftLeft?61:56,min(1,dt*7)))
 }
 addEventListener('keydown',e=>{
 let k=e.code
 if(['Tab','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k)&&!paused)e.preventDefault()
 if(paused){if(!e.repeat&&ui.panel!=='dead'&&(k==='Escape'||k==='KeyL'&&ui.panel==='journal'||k==='KeyI'&&ui.panel==='gear'||k==='KeyM'&&ui.panel==='map'||k==='Enter'&&ui.panel==='menu'))ui.hide();return}
 if(e.repeat)return
 if(mode==='title'){
 if(k==='Enter'){e.preventDefault();if(saved)init(true);else newGame()}
 if(k==='KeyF')fly();return
 }
 if(mode==='cut'){if(['Space','Enter','Escape'].includes(k))skip();return}
 if(k==='KeyF'||mode==='fly'&&k==='Escape'){fly();return}
 if(k==='KeyB'&&mode==='fly'){waypoint(0);return}
 if(mode==='fly'&&k.startsWith('Digit')){waypoint(+k.slice(-1));return}
 if(k==='KeyT'&&!g.floor){settings.light=(settings.light+1)%3;apply('light');g.note(['晴日','金色黄昏','星月之夜'][settings.light]);return}
 if(k==='KeyV'){ceiling=!ceiling;g.note(ceiling?'上层底盘　·　显示':'上层底盘　·　隐藏');return}
 if(k==='KeyH'){hideHud=!hideHud;layers();return}
 g.keys[k]=true
 if(mode!=='play'||!g.hp)return
 if(k==='Escape'){ui.menu();return}
 if(k==='KeyM')return g.map()
 if(k==='KeyL')return ui.journal()
 if(k==='KeyI')return ui.equipment()
 if(k==='KeyK'){g.parry=.22;g.block=true}
 g.input(k)
 })
 addEventListener('keyup',e=>{delete g.keys[e.code];if(e.code==='KeyK')g.block=false})
 addEventListener('contextmenu',e=>e.preventDefault())
 canvas.addEventListener('mousedown',e=>{
 if(paused)return
 pointer()
 if(e.button===1){e.preventDefault();drag=true}
 if(mode!=='play'||g.hp<=0)return
 if(e.button===0){g.repeat=true;g.input('Mouse0')}
 if(e.button===2){g.block=true;g.parry=.22}
 })
 addEventListener('mouseup',e=>{if(e.button===0)g.repeat=false;if(e.button===2)g.block=false;if(e.button===1)drag=false})
 addEventListener('mousemove',e=>{if((document.pointerLockElement===canvas||drag)&&abs(e.movementX)<420&&abs(e.movementY)<420)orbit(e.movementX,e.movementY)})
 addEventListener('wheel',e=>{if(!paused){if(mode==='fly')freeFov=clamp(freeFov+Math.sign(e.deltaY)*4,19,92);if(mode==='play')g.zoom=clamp(g.zoom+Math.sign(e.deltaY)*.49,2.8,10)}})
 addEventListener('blur',()=>{g.clear();if(mode==='play'&&!paused&&g.hp>0){g.save();ui.menu()}})
 addEventListener('pagehide',()=>{if((mode==='play'||mode==='fly'&&prevMode==='play'||mode==='cut')&&g.hp>0)g.save()})
 let last=0
 function step(now){
 let dt=min((now-last)*.001,.067);last=now
 if(paused){requestAnimationFrame(step);return}
 t+=dt
 if(g.hitStop>0){g.hitStop-=dt;dt*=.15}
 let k=g.keys
 orbit(((k.ArrowRight?1:0)-(k.ArrowLeft?1:0))*dt*675,((k.ArrowDown?1:0)-(k.ArrowUp?1:0))*dt*420)
 if(mode==='title')titleView()
 else if(mode==='fly')flight(dt)
 else if(mode==='cut')film(dt)
 g.update(dt,mode==='play',cam)
 if(mode==='play'){
 chase(dt)
 if(g.time>nextSave&&g.hp>0&&g.battle<=0){g.save();nextSave=g.time+9}
 }
 cam.updateMatrixWorld()
 let music=mode==='title'?'title':cut==='victory'?'victory':cut==='boss'||g.active(g.boss)&&dist(g.p,g.boss.pos)<28?'boss':g.battle>0?'battle':g.floor?'vault':'field'
 sound.setMode(music);sound.update(dt,{vault:!!g.floor,town:g.town,speed:mode==='play'?g.hero.speed:0})
 for(let chest of g.stashes)chest.update(t,g.data.chests)
 if(g.floor)vault.update(t,cam,g.floorState)
 else{
 outside.userData.sunset=scene.userData.sunset;outside.userData.night=scene.userData.night
 sky(cam,t);plants.update(t,cam,settings.quality);spire(t,cam,g.data.bits,ceiling)
 boats(t,cam,g);cliffs(cam);ways.update(t,cam);city.update(t,cam);villages.update(t,cam);landmarks.update(t,cam);land(t,cam,renderer,scene,settings.quality)
 }
 fx.trail(g,dt);fx.update(dt,t,mode==='play'?g.p:cam.position)
 if(!g.floor)scene.fog.density=mode==='fly'?clamp(.29/max(60,free.y),.000033,.00139):mode==='title'?.00164:mode==='cut'?.00098:.00143
 let n=mode==='fly'&&!g.floor?clamp((free.y-111)*.004,.12,22):.12
 if(cam.near!==n){cam.near=n;cam.updateProjectionMatrix()}
 draw(focus,extent,g.hurt,g.flash);if(mode==='fly'&&!hideHud)track(cam);ui.update()
 requestAnimationFrame(step)
 }
 progress(.95,'点亮初始广场');await frame()
 layers();step(performance.now());progress(1,'就绪');await frame();$('boot').hidden=true
}
main().catch(e=>{console.error(e);$('boottext').textContent='启动失败 · '+e.message+'　请使用支持 WebGL 2 的 Chrome 或 Edge。'})