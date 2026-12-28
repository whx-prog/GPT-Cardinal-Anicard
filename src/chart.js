import {buoys,V,PI,TAU,clamp,abs,sin,cos,max,min,hypot,rng,noise,lake,roadSamples,sites,ground,forest,townDist,hubs} from './atlas.js'
import {dist,places,stations,castle,fountain,count} from './game.js'
export function paintWorld(){
 const canvas=document.createElement('canvas'),N=1420,H=N/2
 canvas.width=canvas.height=N
 const c=canvas.getContext('2d'),tex=c.createImageData(N,N),pixels=tex.data,r=rng(3533),elev=new Float32Array(N*N)
 for(let i=0;i<N*N;i++){
 const x=(i%N-H)*10450/N,z=(Math.floor(i/N)-H)*10450/N
 let y=ground(x,z);elev[i]=y
 if(x*x+z*z>25000000)continue
 const water=lake(x,z)<1,td=townDist(x,z),f=forest(x,z)
 let k=1+clamp((y-elev[i-1]+y-elev[i-N])*.044,-.34,.34)+r()*.08-.04
 if(!water&&y>30&&y%10<.9)k*=.79
 let rgb=td<=500&&z<4900?[181,140,88]:water?[33,100+1.4*y,124+1.5*y]:y>46?[113+y*.72,108+y*.7,97+y*.73]:[127+y*.72-76*f,141+y*.49-45*f,86+y*.59-16*f]
 for(let j=0;j<3;j++)pixels[i*4+j]=rgb[j]*k
 pixels[i*4+3]=255
 }
 c.putImageData(tex,0,0)
 c.translate(H,H);c.scale(N/10450,N/10450)
 c.beginPath();c.arc(0,0,5000,0,TAU);c.lineWidth=17;c.strokeStyle='#dec08a';c.stroke()
 c.clip();c.strokeStyle='#ffffe01f';c.lineWidth=7
 for(let x=-5000;x<5000;x+=1000){c.beginPath();c.moveTo(x,-5000);c.lineTo(x,5000);c.moveTo(-5000,x);c.lineTo(5000,x);c.stroke()}
 for(let p of roadSamples){
 c.beginPath();for(let [x,z] of p)c.lineTo(x,z)
 c.strokeStyle='#38302688';c.lineWidth=29;c.stroke();c.strokeStyle='#efd39b';c.lineWidth=15;c.stroke()
 }
 return canvas
}
export function measure(d){return d>=1000?(d/1000).toFixed(2)+' km':Math.round(d)+' m'}
export function plot(canvas,g,base,zoom=1,cx=0,cz=0,mini=false){
 const ctx=canvas.getContext('2d'),w=canvas.width,room=g.floor,center=mini?g.p:{x:cx,z:cz}
 const span=mini?(room?96:g.town?134:216):room?310:10450/zoom,k=w/span
 const tx=w/2-center.x*k,tz=w/2-center.z*k
 ctx.resetTransform();ctx.fillStyle=room?'#121927':'#152d3a';ctx.fillRect(0,0,w,w)
 ctx.save();ctx.translate(tx,tz);ctx.scale(k,k)
 let targets=[]
 if(room)room.drawMap(ctx)
 else if(!mini)ctx.drawImage(base,-5225,-5225,10450,10450)
 else{
 ctx.fillStyle=g.town?'#927859':'#5b7853';ctx.fillRect(center.x-150,center.z-150,300,300)
 if(!g.town)ctx.drawImage(base,-5225,-5225,10450,10450)
 ctx.strokeStyle='#dfbf88';ctx.lineWidth=7;ctx.lineCap='round'
 for(let route of roadSamples){ctx.beginPath();for(let [x,z] of route)ctx.lineTo(x,z);ctx.stroke()}
 let objs=new Set()
 for(let x=center.x-115;x<center.x+122;x+=8)for(let z=center.z-115;z<center.z+122;z+=8)for(let o of g.grid.at(x,z))objs.add(o)
 ctx.fillStyle=g.town?'#553f35ab':'#142f1f88'
 for(let o of objs){if(o.r<.41)continue;ctx.beginPath();ctx.arc(o.x,o.z,o.r,0,TAU);ctx.fill()}
 }
 ctx.restore()
 let main=g.objectiveNow()
 function icon(pos,col,size,text='',shape=0,obj=null,offset=0){
 let x=tx+pos.x*k,z=tz+pos.z*k
 if(x<-26||x>w+26||z<-26||z>w+26)return
 ctx.save();ctx.translate(x,z);ctx.fillStyle=col;ctx.strokeStyle='#12202e';ctx.lineWidth=mini?1.45:2.55;ctx.beginPath()
 if(shape){ctx.moveTo(0,-size*1.3);ctx.lineTo(size,0);ctx.lineTo(0,size*1.3);ctx.lineTo(-size,0);ctx.closePath()}else ctx.arc(0,0,size,0,TAU)
 ctx.fill();ctx.stroke()
 if(!mini&&text){
 ctx.font=(size>6?'bold 20px':'16px')+' Microsoft YaHei';ctx.textAlign='center';ctx.fillStyle='#fff2cf';ctx.lineJoin='round';ctx.lineWidth=4
 ctx.strokeText(text,0,offset||-size-5);ctx.fillText(text,0,offset||-size-5)
 }
 if(obj)targets.push({x,z,obj})
 ctx.restore()
 }
 if(room){
 for(let a of g.targets){
 let used=a.i===2&&g.floorState.activated||a.i===3&&g.floorState.opened||a.i===4&&g.data.logs&g.floorBit
 icon(a.pos,used?'#7c8490':['#9dddea','#87ffce','#f8ad51','#fff5c5','#93abff'][a.i],mini?6:8,a.name,1,a)
 }
 }else{
 for(let b of g.stashes)if(!(g.data.chests&(1<<b.idx))&&dist(b.pos,g.p)<92)icon(b.pos,'#fff1be',mini?4:6,'',1,b)
 if(!mini)for(let s of sites){let found=g.data.discovered&(1<<s.i);icon(s,found?'#fedfad':'#adada1',5,zoom>1.5?s.name:'',0,{...s,pos:new V(s.x,s.y,s.z),site:true})}
 for(let a of buoys)if(!(g.data.lanterns&(1<<a.i)))icon(a.pos,'#95e7ff',mini?5:5,zoom>2.2?a.name:'',1,a)
 for(let a of stations){
 if(!mini&&a.i===7&&zoom<1.6)continue
 icon(a.pos,a.i===6?'#fe8c6b':g.data.visited&(1<<a.i)?'#86eee0':'#f1e2c4',mini?6:9,a.name,0,a,a.i===7?25:0)
 }
 for(let s of places)icon(s.pos,g.data.bits&(1<<s.i)?'#9dffff':'#ffc65d',mini?5:8,s.name,1,s)
 if(mini)for(let n of g.people)if(n.hp>0)icon(n.pos,n.role?'#ffdc6f':n.path?'#eadab8':n===g.ally?'#42ffe4':'#94cafb',n.path?2:3.5)
 }
 if(room||mini)for(let e of g.enemies)if(g.active(e))icon(e.pos,'#ff6c55',e.boss||e.elite?7:4.3)
 if(main){
 let x=tx+main.pos.x*k,z=tz+main.pos.z*k
 if(mini){
 let a=Math.atan2(z-w/2,x-w/2),r=min(w*.44,hypot(z-w/2,x-w/2))
 x=w/2+cos(a)*r;z=w/2+sin(a)*r
 }
 ctx.strokeStyle='#ffdd86';ctx.lineWidth=2.6;ctx.beginPath();ctx.arc(x,z,mini?9:15,0,TAU);ctx.stroke()
 }
 ctx.save();ctx.translate(tx+g.p.x*k,tz+g.p.z*k);ctx.rotate(g.yaw)
 ctx.fillStyle='#ffffff40';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,mini?57:42,-2.16,-.98);ctx.fill()
 ctx.fillStyle='#fff';ctx.strokeStyle='#042332';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(8,9);ctx.lineTo(0,5);ctx.lineTo(-8,9);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 if(!mini){
 let l=room?30:zoom===1?1000:zoom<=3?500:200
 ctx.font='16px Georgia';ctx.fillStyle='#e1dabe';ctx.fillText('N',w-28,28)
 ctx.fillText(l>=1000?'1 km':l+' m',15,w-22);ctx.fillRect(15,w-15,k*l,3)
 }
 return targets
}
export function openChart(g,base,panel,hide){
 let zoom=1,x=0,z=0,list=[],picked=g.objectiveNow()
 const room=g.floor
 const caption=room?'北境迷宫　 /　 '+String(room.n).padStart(2,'0'):'第一层　 /　 世界地图'
 panel(caption,`<div class="atlas"><div class="mapwrap"><canvas id="worldmap" width="860" height="860"></canvas><div class="maptools">${room?'':'<button id="minus">−</button><button id="plus">＋</button><button id="here">我的位置</button>'}</div></div><aside id="atlasInfo"></aside></div>`,{},'map')
 const $=id=>document.getElementById(id),c=$('worldmap')
 function paint(){list=plot(c,g,base,zoom,x,z)}
 if(!room){
 function zoomto(a,b,d){zoom=clamp(d,1,9);x=zoom===1?0:clamp(a,-5000,5000);z=zoom===1?0:clamp(b,-5000,5000);paint()}
 $('minus').onclick=()=>zoomto(x,z,zoom/1.72)
 $('plus').onclick=()=>zoomto(picked?.pos.x??g.p.x,picked?.pos.z??g.p.z,zoom*1.72)
 $('here').onclick=()=>zoomto(g.p.x,g.p.z,4)
 c.onwheel=e=>{e.preventDefault();let rect=c.getBoundingClientRect(),u=(e.clientX-rect.left)/rect.width-.5,v=(e.clientY-rect.top)/rect.height-.5,d=clamp(zoom*(e.deltaY<0?1.5:1/1.5),1,9)
 zoomto(x+10450*u*(1/zoom-1/d),z+10450*v*(1/zoom-1/d),d)}
 let drag
 c.onpointerdown=e=>{drag=[e.clientX,e.clientY,x,z];c.setPointerCapture(e.pointerId)}
 c.onpointermove=e=>{if(!drag||zoom===1)return;let d=10450/zoom/c.clientWidth;zoomto(drag[2]-(e.clientX-drag[0])*d,drag[3]-(e.clientY-drag[1])*d,zoom)}
 c.onpointerup=()=>drag=null
 }
 c.onclick=e=>{
 let a=c.getBoundingClientRect(),mx=(e.clientX-a.left)*860/a.width,my=(e.clientY-a.top)*860/a.height
 let closest=28
 for(let v of list){let d=hypot(mx-v.x,my-v.z);if(d<closest){closest=d;picked=v.obj}}
 if(closest===28&&!room){let px=x+(mx-430)/860*10450/zoom,pz=z+(my-430)/860*10450/zoom
 if(hypot(px,pz)<4996)picked={name:'自定义标记',pos:new V(px,ground(px,pz),pz)}}
 details()
 }
 function details(){
 let elem=$('atlasInfo'),d=g.data
 let choices=room?g.targets:[...stations,...places],a=picked,pos=a?.pos
 let known=a?.coach&&d.visited&(1<<a.i),seal=a?.kind&&places.includes(a)&&d.bits&(1<<a.i)
 let travel=!room&&(a?.coach&&(a.i!==6||known||d.bits===15)||seal)
 elem.innerHTML=`<div class="eng">${room?'LABYRINTH':'CARTOGRAPHY'}</div><h3>${a?.name||'选择目的地'}</h3><small>${pos?measure(dist(g.p,pos))+'　·　'+Math.round(pos.x)+' , '+Math.round(pos.z):''}</small>
 <p>${a?.desc||(room?'可选择地图图标追踪位置。蓝色圆点为记录，红色为敌人。':a?.kind?'击败守印者，靠近光柱按 E。激活后可传送。':'点击地图标记目的地。滚轮缩放，拖动平移。')}</p>
 <div class="mapbtns">${a?'<button id="track">追踪</button>':''}${travel?'<button class="bright" id="travel">'+(known||seal?'传送':'乘驿车')+'</button>':''}<button id="cancel">清除标记</button></div>
 <div class="eng">${room?'POINTS OF INTEREST':'DESTINATIONS'}</div><div class="spots">${choices.map((v,i)=>'<button class="'+(v===a?'current':'')+'" data-spot="'+i+'">'+(v.coach?'◉　':'◇　')+v.name+'</button>').join('')}</div>
 <small>${room?'当前可进入第 '+d.vaultLevel+' 阶。蓝色入口可返回地表。':'从安全区可搭驿车前往远方村镇。地标 '+count(d.discovered)+' / 24'}</small><div id="maperror"></div>`
 for(let b of elem.querySelectorAll('[data-spot]'))b.onclick=()=>{picked=choices[+b.dataset.spot];if(zoom>1){x=picked.pos.x;z=picked.pos.z;paint()}details()}
 $('cancel').onclick=()=>{g.pin=null;hide()}
 if($('track'))$('track').onclick=()=>{g.pin=a;hide();g.note('追踪　·　'+a.name)}
 if($('travel'))$('travel').onclick=()=>{
 if(g.battle>0)return $('maperror').textContent='脱离战斗后才能传送'
 if(!known&&!seal&&!g.town&&a.i!==6)return $('maperror').textContent='请先传送回城，再搭乘驿车'
 if(seal){g.warp(a.x,a.z+3.4);g.sound.play('travel');g.save()}else g.travel(a)
 hide()
 }
 }
 paint();details()
}