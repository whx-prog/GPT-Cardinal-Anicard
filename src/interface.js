import {V,PI,TAU,sin,cos,hypot,abs,min,max,clamp,smooth,rng,ground,lake,rim,road,townDist} from './land.js'
import {dist,delta,toward,places,castle,fountain,stations,jobs,count} from './game.js'
import {project} from './effects.js'
export const $=id=>document.getElementById(id)
const sectors=['N','NE','E','SE','S','SW','W','NW']
import {paintWorld,plot,openChart,measure} from './chart.js'
import {zone,hubs,sites} from './atlas.js'
const lore=['今天的风，和钟楼停摆的那天一模一样。','从北门走，看到驿站就可以搭车。安全区里按 M 也能叫车。','听说塔里流的水，和东北湖面上的星星是一样的颜色。','往西北走，过了牧场就是霍伦卡的深林。你得提防那些会动的花。','采集了足够的花蜜吗？去问问桑娅，她还在等林场的药。','托尔巴纳的风车塔比我们镇上的钟楼还高。','冒险者能陪你上路。找一位穿甲的旅人聊聊吧。','避开狼的扑击，接近它的侧面。完美格挡能让你更快地击溃敌人。']
export function bindUI(g,cam,app){
 const map=paintWorld(),tags=new Map(),ticks=[],p=new V(),sound=g.sound
 let next=0,zoneT=0,toastT=0,log=[],prev='',cur=null,showHUD=true
 let d=g.data
 for(let i=0;i<40;i++){
 let el=document.createElement('i')
 if(i%5===0){el.textContent=sectors[i/5];el.className='big'}
 $('ticks').append(el);ticks.push(el)
 }
 g.note=(s,time=2.8)=>{$('toast').textContent=s;toastT=g.time+time}
 g.loot=s=>{log.push([s,g.time+3.2]);log=log.slice(-4)}
 function hide(){
 $('modal').hidden=true;cur=null;g.clear();app.resume()
 }
 function panel(title,html,fn={},id=title,canClose=true){
 cur=id;g.clear();app.pause();$('close').hidden=!canClose
 $('head').textContent=title;$('body').innerHTML=html;$('modal').hidden=false
 for(let [key,action] of Object.entries(fn)){
 $(key).onclick=()=>{sound.play('click');action()}}
 }
 $('close').onclick=hide
 function settings(){
 let s=app.settings
 panel('游戏设置',`<label>画质<select id="quality">${['流畅','均衡','精细','极致'].map((v,i)=>'<option value="'+i+'" '+(i===s.quality?'selected':'')+'>'+v+'</option>').join('')}</select></label>
 <label>场景光照<select id="light"><option value="0">晴日</option><option value="1" ${s.light===1?'selected':''}>金色黄昏</option><option value="2" ${s.light===2?'selected':''}>星月之夜</option></select></label>
 ${[['volume','主音量'],['music','音乐音量'],['sensitivity','镜头灵敏度']].map(([k,n])=>'<label>'+n+'<input type="range" min="0" max="100" value="'+Math.round(s[k]*100)+'" id="'+k+'"></label>').join('')}
 <p><small>开启浏览器硬件加速可改善帧率。按 F11 可进入全屏。</small></p><button id="back">返回</button>`,{back:()=>app.mode==='title'?hide():menu()})
 for(let k of ['volume','music','sensitivity','quality','light'])$(k).oninput=()=>{s[k]=+$(k).value/(k==='quality'||k==='light'?1:100);app.apply(k)}
 }
 function equipment(){
 let cost=45+35*d.upgrade
 panel('旅人行囊',`<p><strong>逐风者　LV ${d.level}　　　经验 ${d.xp} / ${g.need}</strong><br>生命　${Math.ceil(g.hp)} / ${g.maxHP}　　攻击　${g.power}　　讨伐　${d.kills}<br>金币　${d.coins}　　药剂　${d.pots}　　同行者　${g.ally?.name||'暂无'}</p>
 <p><strong>旅行手记　${g.stashes.filter(v=>d.chests&(1<<v.idx)).length} / 24</strong><br><small>${g.stashes.filter(v=>d.chests&(1<<v.idx)).map(v=>v.name).join('　')||'散落在浮岛各处的宝箱里藏着前人的手记。'}</small></p><p><strong>风纹刃　＋${d.upgrade}</strong><br><small>消耗金币强化，每次增加 6 点攻击力。药剂至少恢复 92 点生命，按 3 使用。</small></p>
 <button id="forge" ${d.upgrade>=10||d.coins<cost?'disabled':''}>${d.upgrade>=10?'强化已满':'强化　'+cost+' 金币'}</button><button id="buy" ${d.coins<12?'disabled':''}>补充药剂　12 金币</button><button id="style">流派</button><button id="ok">返回</button>`,
 {forge:()=>{d.coins-=cost;d.upgrade++;sound.play('level');g.save();equipment()},buy:()=>{d.coins-=12;d.pots++;sound.play('heal');g.save();equipment()},style:styles,ok:hide},'gear')
 }
 function styles(){
 panel('战斗流派',`<p>已选　<strong>${['均衡','守卫','破阵'][d.style]}</strong></p><p><small>守卫增加 45 点最大生命并减免 14% 伤害。破阵增加 13 点攻击力。切换时保留当前生命比例。</small></p>
 <button id="st0">均衡</button><button id="st1">守卫</button><button id="st2">破阵</button>`)
 for(let i=0;i<3;i++)$('st'+i).onclick=()=>{let rate=g.hp/g.maxHP;d.style=i;g.hp=Math.ceil(g.maxHP*rate);g.save();equipment()}
 }
 g.map=()=>openChart(g,map,panel,hide)
 g.story=(title,line)=>panel(title,'<p>'+line+'</p><button id="read">收起记录</button>',{read:hide})
 g.discover=u=>panel('旅行手记　·　'+u.name,'<p>「'+u.line+'」</p><p><strong>金币 +41　　经验 +33　　生命药剂 +1</strong></p><button id="read">收起手记</button>',{read:hide})
 g.gate=()=>{
 if(d.bits!==15)return panel('北境迷宫　·　封印','<p>门上的四道刻痕仍有几道暗着。前往深林、湖沼、遗迹和北林，打败各地守印者，在古印旁按 E 激活。</p><button id="nav">查看地图</button>',{nav:g.map})
 panel('北境迷宫　·　上行',`<p>已开放至第 ${d.vaultLevel} 阶。每层激活封印、击败守卫后，可从上行阶梯继续。入口可返回地表。</p><div class="floorlist">${Array.from({length:20},(_,i)=>'<button id="enter'+(i+1)+'" '+(i>=d.vaultLevel?'disabled':'')+'>'+((1<<i)&d.cleared?'✓ ':'')+(i+1)+'</button>').join('')}</div><button id="deep" class="bright">前往第 ${d.vaultLevel} 阶</button>`)
 function enter(n){hide();g.enter(n)}
 for(let i=1;i<=20;i++)$('enter'+i).onclick=()=>enter(i)
 $('deep').onclick=()=>enter(d.vaultLevel)
 }
 function journal(){
 let details='<div class="chron"><strong>四枚古印　 '+count(d.bits)+' / 4　　迷宫　 '+count(d.cleared)+' / 20</strong><p>在安全区按 M 乘驿车。依次前往霍伦卡村、涟湖渡、梅戴村和托尔巴纳，按地图金色菱形寻找古印。击败附近守印者后按 E 点亮。四印齐备，前往最北的迷宫。</p></div>'
 panel('远征手册',details+'<div class="tasks">'+jobs.map((v,i)=>'<section><div><strong>'+v.name+'　'+v.check(d)+' / '+v.need+'</strong><small>'+v.desc+'</small></div><button id="job'+i+'" '+(d.paid&(1<<i)||d.accepted&(1<<i)&&v.check(d)<v.need?'disabled':'')+'>'+(d.paid&(1<<i)?'已完成':!(d.accepted&(1<<i))?'接受':v.check(d)>=v.need?'领取 '+v.prize:'进行中')+'</button></section>').join('')+'</div><button id="records">手记与档案</button><button id="tourmap">查看地图</button>',{records,tourmap:g.map},'journal')
 for(let i=0;i<jobs.length;i++)$('job'+i).onclick=()=>{
 let b=1<<i
 if(d.accepted&b&&!(d.paid&b)&&jobs[i].check(d)>=jobs[i].need){d.paid|=b;g.reward(jobs[i].prize,jobs[i].prize);sound.play('quest')}else d.accepted|=b
 g.save();journal()
 }
 }
 function records(){
 let pages=g.stashes.filter(b=>d.chests&(1<<b.idx))
 panel('穹顶档案馆',`<p>旅人手记　${pages.length} / 24　　 迷宫记录　${count(d.logs)} / 20</p>
 ${pages.map(q=>'<strong>'+q.name+'</strong><p>'+q.line+'</p>').join('')||'<p>探索有地标的区域，找到带有金色晶体的木箱。迷宫内也藏有旧时代记录。</p>'}
 ${g.floorRecords.filter((_,i)=>d.logs&(1<<i)).map(q=>'<strong>'+q.name+'</strong><p>'+q.story+'</p>').join('')}
 <button id="return">回到手册</button>`,{return:journal})
 }
 g.talk=u=>{
 if(u.role){
 if(u.role==='coach')return g.map()
 if(u.role==='lore')return records()
 if(['smith','shop','apothecary'].includes(u.role))return equipment()
 if(u.role==='guild')return journal()
 let i=+u.role.slice(-1)
 return panel(u.name,'<p>「'+hubs[i].desc+'」</p><p>'+jobs[i].desc+'</p><button id="job">查看委托</button><button id="stock">商店与强化</button><button id="move">乘驿车</button>',{job:journal,stock:equipment,move:g.map})
 }
 let isAlly=u===g.ally
 panel(u.name+'　·　'+(u.path?'当地居民':'冒险者'),'<p>「'+(u.path?lore[u.seed%lore.length]:isAlly?'你去哪里，我就跟到哪里。只要你需要我。':'听到钟声了吗？北境的塔门终于有了动静。一起去看看吧，遇到危险我会掩护你。')+'」</p>'+(u.path?'':'<button id="join">'+(isAlly?'暂时告别':'邀请同行')+'</button>')+'<button id="leave">再见</button>',{leave:hide,...(u.path?{}:{join:()=>{if(g.ally){g.ally.pos.copy(g.ally.base);g.ally.hp=g.ally.maxhp}g.ally=isAlly?null:u;g.note(u.name+(isAlly?' 已离队':' 加入队伍'));g.save();hide()}})})
 }
 function menu(){
 panel('旅程暂停',`<p>移动鼠标调整视角，滚轮拉近或拉远。按住左键或 J 连斩，右键或 K 防御。在攻击命中前格挡可使敌人失衡。完美格挡或极限闪避后，破风立刻可用，短时间内必定暴击。光阵收束时跳起也能避开落星。</p><p><small>WASD 移动　 Shift 冲刺　 C 跳跃　 空格闪避　 Tab 锁定<br>Q 破风突进　 R 星陨范围技　 3 药剂　 E 交互<br>G 御风滑行　 L 手册　 M 地图　 I 装备　 F 自由观景　 H 隐藏界面　T 光照<br>观景时按 Q / E 降升，Shift 加速，B 看全图，数字 1–9 切换地点。<br>未捕获鼠标时可按住中键拖动视角，方向键也可转动镜头。</small></p>
 <button id="resume">继续</button><button id="gear">装备</button><button id="maps">地图</button><button id="opts">设置</button><button id="guide">手册</button><button id="quit">保存并退出</button>`,{resume:hide,gear:equipment,maps:g.map,guide:journal,opts:settings,quit:()=>{g.save();location.reload()}},'menu')
 }
 g.defeat=()=>panel('归航之光','<p>你已倒下。保留已取得的物品、等级和剧情进度。</p><button id="revive">'+(g.floor?'从本层入口重来':'在最近驿站复苏')+'</button>',{revive:()=>{
 g.hp=g.maxHP;g.sp=100;d.pots=max(5,d.pots);if(g.floor)g.enter(g.floor.n);else g.travel(stations[d.rest]||stations[0]);g.save();hide()
 }},'dead',false)
 function interaction(n){
 if(n.vault)return n.name
 if(n.portal)return '进入北境迷宫'
 if(n.coach||n.spring)return '补给与驿站'
 if(n.idx!=null)return '开启旅人宝箱'
 if(n.i!=null)return (d.bits&(1<<n.i)?'传送':'激活')+n.name
 return '与'+n.name+'交谈'
 }
 function tag(u,label,h,lock=false){
 if(!tags.has(u)){let el=document.createElement('div');el.className='tag';$('float').append(el);tags.set(u,el)}
 let el=tags.get(u);el.className=lock?'tag lock':'tag'
 if(el.markup!==label){el.innerHTML=label;el.markup=label}
 p.copy(u.pos);p.y+=h;project(el,p,cam)
 }
 function update(){
 let t=g.time
 $('toast').style.opacity=t<toastT?1:0
 if($('hud').hidden)return
 for(let el of tags.values())el.hidden=true
 let goal=g.objectiveNow(),near=g.nearby(),boss=g.active(g.boss)&&dist(g.p,g.boss.pos)<27
 for(let u of g.enemies)if(g.active(u)&&dist(u.pos,g.p)<(u.boss?29:14)){
 let tagText=u.wind>.24?'<b style="color:#ffac65">⚠ '+(u.slam?'震地':'扑击')+'</b>':u.boss?'':u.name
 tag(u,tagText+(u.boss?'':'<div class="life"><i style="width:'+u.hp/u.maxhp*100+'%"></i></div>'),u.boss?6:u.elite?4.35:u.kind==='stag'?4.4:u.kind==='sentinel'?2.87:2.18,g.lock===u)
 }
 for(let u of g.people)if((!g.floor||g.ally===u)&&u.hp>0&&dist(g.p,u.pos)<(u.path?3.9:u.role?16:10))tag(u,(u===g.ally?'✦ ':u.path?'':'◇ ')+u.name,2.12)
 if(goal&&dist(goal.pos,g.p)>6&&dist(goal.pos,g.p)<300&&!boss&&!(goal.kind&&goal.root))tag(goal,'<div style="color:#ffdb73;font-size:25px">◈</div>'+Math.round(dist(g.p,goal.pos))+' m',goal===castle?6.3:5.18)

 $('hint').innerHTML=near?'<kbd>E</kbd>　'+interaction(near):g.town&&t<48?'WASD 移动　 ·　 M 驿车　 ·　 L 远征手册':g.afloat?'水面滑翔　 ·　 水灯 '+count(d.lanterns)+' / 5　 ·　 Shift 加速':g.dash?'御风滑行　 ·　 G 收翼　 ·　 Shift 加速':''
 if(t<next)return
 next=t+.055
 let [region,en]=g.floor?['第 '+g.floor.n+' 阶　'+g.floor.name,g.floor.theme]:zone(g.p.x,g.p.z)
 if(region!==prev){zoneT=t+3.2;prev=region;$('zoneName').textContent=region;$('zoneSub').textContent=en;$('place').textContent=g.floor?'迷宫　'+g.floor.n+' / 20':region}
 $('zone').style.opacity=t<zoneT&&t>=toastT&&!boss?1:0
 $('level').textContent=d.level;$('hp').style.width=g.hp/g.maxHP*100+'%';$('health').textContent=Math.ceil(g.hp)+' / '+g.maxHP
 $('sp').style.width=g.sp+'%';$('xp').style.width=d.xp/g.need*100+'%';$('heals').textContent='3 · 药剂 '+d.pots
 for(let k in g.cd){let n=g.cd[k],el=$('skill'+k);el.classList.toggle('cd',n>0);el.querySelector('b').textContent=n>0?Math.ceil(n):''}
 $('bossbar').hidden=!boss;$('bhp').style.width=boss?100*g.boss.hp/g.boss.maxhp+'%':'0%'

 $('mission').textContent=d.won?'第一层已通关':g.floor?g.floor.n===20?'击败守望者':g.floorState.unlocked?'前往上行阶梯':!g.floorState.activated?'激活本层封印':'剩余守卫　'+g.remaining:d.bits===15?'前往北境迷宫':'点亮古印　'+count(d.bits)+' / 4'
 $('subtitle').textContent=goal?goal.name+'　'+measure(dist(goal.pos,g.p)):'自由探索'
 $('combo').textContent=g.focusTime>0?'✦ 反击  '+(g.combo||''):(g.combo>1?g.combo+'  HITS':'')
 if(boss)$('bossbar').firstElementChild.textContent=g.boss.hp<g.boss.maxhp*.48?'狂怒 · 陨星':'终阶首领'
 log=log.filter(v=>v[1]>t);$('loot').innerHTML=log.map(v=>v[0]).join('<br>')
 plot($('radar'),g,map,1,0,0,true)
 ticks.forEach((el,i)=>{el.style.left=(50+delta(g.yaw,i*TAU/40)*43)+'%'})
 $('pointer').hidden=!goal
 if(goal){
 let ang=delta(g.yaw,PI-toward(g.p,goal.pos))
 $('pointer').style.left=clamp(50+ang*43,11,89)+'%';$('pointer').textContent=abs(ang)<.98?'◆':ang<0?'◀':'▶'
 }
 if(goal)$('north').style.color=abs(delta(g.yaw,PI-toward(g.p,goal.pos)))<.13?'#ffbd48':'white'
 }
 return {update,journal,settings,hide,menu,equipment,confirmNew:fn=>panel('重新出发','<p>开始新的冒险会覆盖当前浏览器中的旅程进度。</p><button id="accept">开始新旅程</button><button id="cancel">取消</button>',{accept:()=>{hide();fn()},cancel:hide}),get panel(){return cur},toggle(){showHUD=!showHUD;return showHUD}}
}