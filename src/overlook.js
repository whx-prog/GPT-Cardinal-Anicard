import {V,ground,hubs,sites,smooth,abs} from './atlas.js'

// Labels project actual positions in the 3D camera. Keys match the camera book.
export function overlook(layer){
 const marks=[],scale=document.createElement('section')
 scale.id='scaleBar';scale.textContent='1 km';layer.append(scale)
 const p=new V(),points=[...hubs.slice(0,7),sites[3],sites[1]]
 for(let [i,v] of points.entries()){
  let el=document.createElement('section')
  el.className='skyPin'
  el.innerHTML='<span>'+(i+1)+'</span>'+v.name
  layer.append(el);marks.push({el,point:new V(v.x,ground(v.x,v.z)+9,v.z)})
 }
 const shown=[]
 return function track(cam){
  const opacity=smooth(440,1050,cam.position.y)
  shown.length=0
  for(let {el,point} of marks){
   if(!opacity){el.hidden=true;continue}
   p.copy(point).project(cam)
   let x=(.5+.5*p.x)*innerWidth,y=(.5-.5*p.y)*innerHeight
   el.hidden=abs(p.z)>1||x<69||x>innerWidth-69||y<70||y>innerHeight-62||shown.some(pair=>abs(x-pair[0])<111&&abs(y-pair[1])<42)
   if(el.hidden)continue
   shown.push([x,y]);el.style.opacity=opacity;el.style.left=x+'px';el.style.top=y+'px'
  }
  cam.getWorldDirection(p)
  scale.hidden=opacity===0||p.y>-.29
  if(!scale.hidden){
   let d=(cam.position.y-15)/(-p.y)
   let size=innerHeight*500/(d*Math.tan(cam.fov*Math.PI/360))
   let units=size<35?2:size>230?.25:size>135?.5:1
   scale.style.width=size*units+'px';scale.style.opacity=opacity;scale.textContent=units*1000+' m'
  }
 }
}