import {sites} from './atlas.js'
import * as T from 'three'
import {V,PI,sin,cos,ground,lake} from './land.js'
export function relics(scene,grid,mat){
 const pages=[
 '风车第三次转过来的时候，我看见了城墙上的孩子。他一直在向北挥手。',
 '塔心的齿轮坏了。父亲说，麦子等不得，我们便徒手转了一夜。',
 '草地上的黑影不是云。天亮时，猎犬从北边带回一截破旧的旗。',
 '伊恩说这棵树比城还老。只要把手贴在树皮上，就能听见泉水。',
 '石窟里总有多出的一个脚步声。我停下来，它也停了。',
 '守望塔最后一晚点起了两盏灯。那是护送队平安归来的暗号。',
 '渔网兜住一封写给春天的信。墨已经散了，署名还清晰可见。',
 '退潮后，旧庭院又露了出来。台阶比记忆里少了一阶。',
 '观星人用一块黄铜镜，把看不见的星光引到湖里。',
 '石柱上的凹痕指向同一个方向。你看到了吗，正北方。',
 '把铜片投进祭坛的人，最后都沿原路回到了自己的家中。',
 '我们挖出了会发光的矿石。火熄灭以后，整面洞壁都是星星。',
 '渡鸦每年回来一次，落在早已无人看守的箭垛上。',
 '牧羊人把一只羊羔留给了大雪。第二天，它带着整群羊回来了。',
 '索桥塌了。年轻的信使从谷底绕行，耽误了三天，却没丢一封信。',
 '等最后一班岗结束，我就带着这封信回城。别忘了给我留一块面包。',
 '粮仓地板下面藏着去年的种子。现在是播种的时候了。',
 '最后一卷书是空白的。馆长说，那是留给穿越迷宫的人。',
 '岛的边缘没有尽头，只有云。我在这里站到太阳落山。',
 '每年的第一场雨，船员们都要来这里分享一碗滚烫的鱼汤。',
 '暴雷过后，丘顶长出紫色的小花。村里的孩子叫它们雷铃。',
 '塔上的灯还亮着。我的妹妹在等一条永远不会归航的船。',
 '没有名字的石碑下埋着一枚戒指。上面刻着两只归鸟。',
 '收割那晚，风吹落了所有叶子，站在高处看，像是整座山在燃烧。']
 const stashes=sites.map((s,i)=>[s.x+2.4,s.z+2.4,s.name,pages[i]])
 const g=new T.BoxGeometry(),gilt=new T.MeshStandardMaterial({color:0xdca34f,metalness:.77,roughness:.38}),oak=mat.wood.clone(),velvet=new T.MeshStandardMaterial({color:0x682a1b}),light=new T.MeshBasicMaterial({color:new T.Color(2.8,1.5,.26)})
 oak.color.set(0x9e6437)
 return stashes.map(([x,z,name,line],i)=>{
 const root=new T.Group(),lid=new T.Group()
 const floor=ground(x,z)+.085
 root.position.set(x,floor,z)
 grid.push(root.position,.87)
 root.rotation.y=i===2?PI/2:(i%4-.5)*.47
 root.position.y=ground(root.position.x,root.position.z)+.085
 grid.add(root.position.x,root.position.z,.6)
 scene.add(root);root.add(lid);lid.position.set(0,.55,-.34)
 function box(parent,m,x,y,z,w,h,d){
 let o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o
 }
 box(root,oak,0,.23,0,1.26,.59,.68);box(root,velvet,0,.53,0,1.17,.06,.6)
 box(lid,oak,0,.105,.34,1.26,.23,.69)
 for(let a of [-1,1]){
 box(root,gilt,.47*a,.25,0,.095,.58,.72)
 box(lid,gilt,.47*a,.11,.34,.095,.25,.73)
 box(root,gilt,0,.47*a*.55+.26,0,1.31,.056,.71)
 }
 box(lid,gilt,0,.025,.72,.23,.26,.052)
 let key=box(lid,light,0,.016,.75,.091,.091,.063);key.rotation.z=.78
 let star=new T.Mesh(new T.OctahedronGeometry(.149),light);star.scale.y=1.52;root.add(star)
 return {name,line,lid,star,pos:root.position,idx:i,update(t,bits){
 let open=!!(bits&(1<<i));star.visible=!open;star.position.y=1.56+.121*sin(t*2);star.rotation.y=t*1.5
 lid.rotation.x+=(Number(open)*-1.94-lid.rotation.x)*.095
 }}
 })
}