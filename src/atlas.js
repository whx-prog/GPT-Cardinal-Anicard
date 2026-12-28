import * as T from 'three'
export const V=T.Vector3, PI=Math.PI, TAU=PI*2, {sin,cos,hypot,abs,min,max,sqrt,pow}=Math
export const clamp=(x,a=0,b=1)=>min(b,max(a,x)), mix=(a,b,t)=>a+(b-a)*t
export function smooth(a,b,x){let k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
export function rng(s){return ()=>{s=Math.imul(1664525,s)+1013904223|0;return(s>>>0)/4294967296}}
const random=rng(8458), lattice=Float32Array.from({length:65536},()=>random()*2-1)
function f(i,j){return lattice[(i&255)+((j&255)<<8)]}
export function noise(x,z){let a=Math.floor(x),b=Math.floor(z),u=smooth(0,1,x-a),v=smooth(0,1,z-b);return mix(mix(f(a,b),f(a+1,b),u),mix(f(a,b+1),f(a+1,b+1),u),v)}
export const length2=(x,z)=>sqrt(x*x+z*z)
export const townDist=(x,z)=>length2(x,z-4900)
export const rim=()=>5000
// One world unit is one metre. Compass north is -Z throughout.
export const hubs=[
 [0,4690,'起始之城','FIRST HAVEN',500,5,'城内的转移广场与公会相邻。北门通向草原，西北门通向深林。'],
 [-1580,2310,'霍伦卡村','HORUNKA',74,21,'果园、林场与药草商聚在冷杉林边。'],
 [1800,2080,'涟湖渡','MIRROR QUAY',63,7,'顺着水鸟的航线，渔民把木屋建在浅湾里。'],
 [-935,50,'梅戴村','MEDAI',78,26,'古道上最后一座有工坊和旅馆的村庄。'],
 [1090,-1290,'赤铜驿','COPPER POST',63,29,'东线运输队在矿谷的断崖前生火过夜。'],
 [-140,-3240,'托尔巴纳','TOLBANA',100,16,'峡谷里的风车镇。穿过北边最后一片松林，就能抵达迷宫。'],
 [0,-4590,'北境迷宫','THE LABYRINTH',50,12,'北端的巨型塔门通往二十层迷宫。'],
 [10,4370,'北门驿站','NORTH GATE',15,5,'驿车起点，出城后即可前往其他聚落。']
].map(([x,z,name,en,r,y,desc],i)=>({x,z,name,en,r,y,desc,i}))
export const sites=[
 [-340,4040,'西原牧场','farm'],[655,3680,'日芒风车','mill'],[-810,3200,'游猎营地','camp'],
 [-2050,1810,'苔花古树','grove'],[-2570,610,'回声石窟','cave'],[-1400,1170,'西哨烽火','tower'],
 [2430,2430,'白帆码头','pier'],[1140,1250,'湖心遗庭','ruin'],[2800,370,'观星台','tower'],
 [100,50,'千柱遗迹','ruin'],[-480,-1140,'古代祭坛','grove'],[1730,-2150,'深岩矿洞','cave'],
 [-1770,-1770,'渡鸦岭','tower'],[-1240,-2700,'牧羊人小屋','farm'],[640,-2560,'悬桥前哨','camp'],
 [-320,-4000,'守门人的营火','camp'],[950,150,'山口粮仓','mill'],[-3030,-620,'失落书库','ruin'],
 [-3510,1790,'西风岗','tower'],[3580,1290,'水手之墓','ruin'],[3550,-1130,'雷鸣丘','grove'],
 [2180,-3000,'孤峰灯塔','tower'],[-2770,-2650,'寒铁墓园','ruin'],[-1850,3580,'金叶庄园','farm']
].map(([x,z,name,type],i)=>({x,z,name,type,i}))
export const shrines=[
 [-2048,1845,'雾林古印','plant','紫萼吞花'],[1150,1215,'潮汐古印','wasp','琥珀蜂后'],[100,10,'星环古印','stag','苍银鹿王'],[-280,-3985,'风雪古印','sentinel','永夜骑士']
].map(([x,z,name,kind,enemy],i)=>({x,z,name,kind,enemy,i}))
export const routes=[
 [[0,4690],[0,4400],[0,4260],[-86,4030],[-388,3720],[-810,3200],[-1180,2880],[-1410,2580],[-1580,2310]],
 [[-300,4500],[-430,4370],[-340,4040],[-388,3720]],
 [[300,4500],[460,4290],[430,3980],[655,3680],[1170,3190],[1510,2870],[1800,2080]],
 [[0,4260],[205,4130],[430,3980]],
 [[-1580,2310],[-1660,2030],[-1470,1640],[-1400,1170],[-1080,605],[-935,50]],
 [[-1580,2310],[-2050,1810],[-2430,1420],[-2570,610],[-1820,447],[-935,50]],
 [[1800,2080],[1574,1790],[1140,1250],[877,738],[950,150],[100,50],[-460,-88],[-935,50]],
 [[1800,2080],[2150,2490],[2430,2430]],
 [[950,150],[1110,-180],[1030,-792],[1090,-1290],[865,-1730],[640,-2560],[202,-2870],[-140,-3240]],
 [[-935,50],[-680,-594],[-480,-1140],[-657,-1650],[-374,-2330],[-140,-3240]],
 [[-480,-1140],[38,-982],[620,-1035],[1090,-1290]],
 [[-140,-3240],[-106,-3750],[-320,-4000],[-165,-4240],[0,-4430],[0,-4590],[0,-4620]],
 [[-935,50],[-1550,-643],[-1770,-1770],[-1240,-2700],[-140,-3240]],
 [[1090,-1290],[1480,-1630],[1730,-2150],[2180,-3000]],
 [[-2570,610],[-3030,-620],[-1770,-1770],[-2770,-2650]],
 [[-2050,1810],[-2780,1520],[-3510,1790]],
 [[-810,3200],[-1230,3640],[-1850,3580]],
 [[2430,2430],[2850,2420],[3150,2320],[3290,1940],[3580,1290],[2800,370],[3550,-1130],[1730,-2150]],
 [[-1580,2310],[-927,2260],[-300,2430],[712,2180],[1800,2080]],
 [[100,50],[0,520],[-110,1310],[-300,2430],[110,3210],[655,3680]]
]
const cell=(x,z)=>Math.floor(x/160)+Math.floor(z/160)*256,cells=new Map()
export const roadSamples=[]
function index(ax,az,bx,bz){
 const x=bx-ax,z=bz-az,il=1/(x*x+z*z||1)
 const seg={ax,az,x,z,il}
 for(let i=Math.floor((min(ax,bx)-70)/160);i<=Math.floor((max(ax,bx)+70)/160);i++)for(let j=Math.floor((min(az,bz)-70)/160);j<=Math.floor((max(az,bz)+70)/160);j++){
 let k=i+j*256;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(seg)}
}
for(let path of routes){
 let samples=[path[0]];roadSamples.push(samples)
 for(let n=1;n<path.length;n++){
  let [x,z]=path[n-1],[xx,zz]=path[n],l=hypot(xx-x,zz-z),parts=Math.ceil(l/48)
  for(let i=1;i<=parts;i++){
   let p=i/parts,w=sin(p*TAU)*min(16,l*.035)*smooth(140,310,l)*(n%2?1:-1)
   if(z>=4400||zz>=4400)w=0
   let px=mix(x,xx,p)+w*(zz-z)/l,pz=mix(z,zz,p)-w*(xx-x)/l
   index(...samples.at(-1),px,pz);samples.push([px,pz])
  }
 }
}
export function road(x,z){
 let ar=cells.get(cell(x,z));if(!ar)return 100
 let best=1e4
 for(let i=0;i<ar.length;i++){let q=ar[i],dx=x-q.ax,dz=z-q.az,u=clamp((dx*q.x+dz*q.z)*q.il);dx-=u*q.x;dz-=u*q.z;best=min(best,dx*dx+dz*dz)}
 return sqrt(best)
}
export const lakes=[[2400,1550,560,720],[2020,920,370,430],[1610,880,280,350],[3000,1480,220,387],[2615,1910,425,360],[2047,129,464,359],[2640,590,200,280],[1960,1400,262,225]]
export function lake(x,z){
 if(x<1080||x>3500||z<-400||z>2560)return 10
 let k=100
 for(let i=0;i<lakes.length;i++){let a=lakes[i],dx=(x-a[0])/a[2],dz=(z-a[1])/a[3];k=min(k,dx*dx+dz*dz)}
 return sqrt(k)+.076*noise(x*.007,z*.007)+.018*noise(x*.045,z*.045)
}
export const forest=(x,z)=>clamp(max(1.3-length2((x+1950)/1550,(z-1930)/1430),1.15-length2((x-120)/1260,(z+3920)/680),.49*noise(x/590,z/470))+.32*noise(x/238,z/248)+.24*noise(x/93,z/120))
const flats=new Map()
for(let p of [...hubs.slice(1),...sites,...shrines]){
 let k=p.r||32
 for(let i=Math.floor((p.x-k-160)/160);i<=Math.floor((p.x+k+160)/160);i++)for(let j=Math.floor((p.z-k-160)/160);j<=Math.floor((p.z+k+160)/160);j++){
 let h=i+j*256;if(!flats.has(h))flats.set(h,[]);flats.get(h).push(p)
 }}
export function base(x,z){
 const n=noise(x/481,z/510),w=noise(x/127+35,z/123),v=noise(x/50,z/54)
 let m=smooth(1800,3760,abs(x))*.88+.74*smooth(300,-1700,z)*smooth(130,1100,abs(x+127*sin(z*.006)))
 let y=16+12*n+6*w+1.8*v+2.4*sin(x*.012+z*.007)
 y+=min(1.08,m)*max(0,45+26*noise(x/262,z/351)+18*w+8*v)
 y+=.62*noise(x*.067,z*.067)+.15*noise(x*.16,z*.16)
 if(z<60||abs(x)>2600){
 let h=smooth(60,-1060,z)*smooth(-4620,-3820,z)
 let crease=abs(noise(x/137,z/126)+.31*noise(x/56,z/57))
 let valley=abs(x+140+105*sin((z+3240)*.0046)+47*noise(x/96,z/80))
 let spine=smooth(123,226,valley)*smooth(589,301,valley)*h
 let ridge=(1-smooth(.035,.35,crease))*(.61+noise(x/248,z/255)*.44)
 let edge=smooth(2400,4010,abs(x))
 let height=(spine*(35+14*noise(x/134,z/186))+max(h,edge)*ridge*39)*smooth(19,72,road(x,z))
 y+=height*(1.-smooth(51,91,y))
 }
 return min(91,y)
}
for(let p of [...sites,...shrines])p.y=max(7,base(p.x,p.z))
export function ground(x,z){
 if(z>4340&&townDist(x,z)<=510)return 5
 const td=townDist(x,z),tower=length2(x,z+4770)
 if(tower<192)return 12
 let y=base(x,z)
 if(td<680)y=mix(5,y,smooth(510,680,td))
 if(tower<340)y=mix(12,y,smooth(192,340,tower))
 if(x>1080&&x<3500&&z>-400&&z<2560){
 let d=lake(x,z)
 if(d<1.25)y=mix(-9+12*smooth(.63,1,d)+max(d-1,0)*27,max(6,y),smooth(1,1.25,d))
 }
 let nearby=flats.get(cell(x,z))
 if(nearby)for(let i=0;i<nearby.length;i++){
 const s=nearby[i],d=length2(s.x-x,s.z-z),k=s.r||((s.type==='farm'||s.type==='ruin')?27:15)
 y=mix(s.y,y,smooth(k,k+(s.r?120:58),d))
 }
 return y
}
export function hubAt(x,z){if(townDist(x,z)<500&&z<=4901)return hubs[0];return hubs.slice(1).find(a=>length2(a.x-x,a.z-z)<a.r)}
export function reserve(x,z){
 if(townDist(x,z)<509||length2(x,z+4770)<192)return true
 let near=flats.get(cell(x,z))
 return near&&near.some(p=>length2(x-p.x,z-p.z)<(p.r||27)+3)
}
export function zone(x,z){
 let hub=hubAt(x,z);if(hub)return [hub.name,hub.en]
 let s=sites.find(a=>hypot(a.x-x,a.z-z)<63);if(s)return [s.name,'LANDMARK']
 if(z<-4460)return ['塔门前庭','ASCENT']
 if(z<-3550)return ['黑松林','BLACKPINE']
 if(z<-2100)return ['北境峡谷','NORTHERN VALE']
 if(z<-520)return ['断脊山脉','THE DIVIDE']
 if(lake(x,z)<1.8||x>1270&&x<3200&&z<2590)return ['东北湖沼','MIRROR FENS']
 if(z<530)return ['遗迹高原','THE OLD EMPIRE']
 if(x<-940&&z<3120)return ['西北深林','THE DEEPWOOD']
 if(x<-1100&&z>3100)return ['金穗丘陵','FIELDS OF GOLD']
 return ['初鸣草原','THE MEADOWS']
}

export const buoys=[[2110,1850],[2590,2030],[2870,1550],[2310,1220],[1670,870]].map(([x,z],i)=>({buoy:true,i,name:'灯浮标 '+(i+1),desc:'穿过金色的信标收集水灯。收齐五盏可以前往远征手册领取报酬。',pos:new V(x,3.32,z)}))
export const seaLevel=(x,z)=>lake(x,z)<1.025?max(ground(x,z),3.03):ground(x,z)
