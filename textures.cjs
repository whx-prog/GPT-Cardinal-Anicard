// Material compiler. Encodes albedo and tangent-space normal textures from the source
// atlases. Multi-scale luminance gradients retain both surface detail and mortar depth.
const sharp=require('sharp'),fs=require('fs'),path=require('path')
const base=path.join(__dirname,'assets'), file=name=>path.join(base,name)
let seed=731
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b))
function encode(arr,n,k,c=3){
 let im=sharp(Buffer.from(arr),{raw:{width:n,height:n,channels:c}})
 return im.jpeg({quality:94,chromaSubsampling:'4:4:4',mozjpeg:true}).toFile(file(k+'.jpg'))
}
async function make(name,source,q,s,proc=false){
 let side=source==='avenue'?1250:source?623:768
 let data=source?await sharp(file(source+'.png')).removeAlpha().extract({left:2+627*(q%2),top:2+627*(q>>1),width:side,height:side}).raw().toBuffer():Buffer.alloc(side*side*3)
 let n=side,l=n*n,offset=(x,y)=>(x+n)%n+(y+n)%n*n
 if(!source)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 let i=x+y*n,k=x/n*6.283,z=y/n*6.283,R=rand()+rand()+rand()-1.5
 let a=Math.sin(k*27+Math.sin(3*z+k)*2+Math.cos(7*z+k))+Math.sin(17*k+Math.cos(z*4)*1.8)
 let p=name==='bark'?110+27*R+18*a+26*Math.sin(77*k+Math.sin(7*z)*2)+17*Math.cos(96*k+2*a):183+11*R+3*a+5*Math.sin(k*2+4*z)+6*Math.sin(k*4+5*Math.cos(z*2))
 data[3*i]=clamp(p,0,255);data[i*3+1]=p*(name==='bark'?.79:.959);data[i*3+2]=p*(name==='bark'?.61:.894)
 }
 let f=new Float32Array(l),avg=[0,0,0],m=new Uint8ClampedArray(l*3)
 for(let i=0;i<l;i++){
 for(let k=0;k<3;k++)avg[k]+=data[i*3+k]/l
 f[i]=(.25*data[i*3]+.65*data[i*3+1]+.10*data[i*3+2])/255
 }
 // Smooth scales retain the shape of large bevels without sharpening the colour texture.
 const blur=async radius=>{
 const b=await sharp(Buffer.from(Uint8Array.from(f,x=>x*255)),{raw:{width:n,height:n,channels:1}}).blur(radius).greyscale().raw().toBuffer()
 return Float32Array.from(b,v=>v/255)
 }
 let mid=await blur(1.8),low=await blur(6.2)
 let h=(x,y)=>{let i=offset(x,y);return .28*f[i]+.66*mid[i]+1.12*low[i]-.33*Math.pow(clamp(1-mid[i]),4)}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 let i=x+n*y,dx=(h(x-1,y)-h(x+1,y))*s,dy=(h(x,y+1)-h(x,y-1))*s
 let iz=127.5/Math.hypot(dx,dy,1)
 m[i*3]=127.5+dx*iz;m[i*3+1]=127.5+dy*iz;m[i*3+2]=127.5+iz
 }
 console.log(name,n,avg.map(Math.round))
 await Promise.all([encode(data,n,name),encode(m,n,name+'_n')])
}
async function go(){
 for(let [q,k] of ['oak','spruce','fern','bent'].entries())await sharp(file('branches.png')).extract({left:q%2*627+1,top:(q>>1)*627+1,width:625,height:625}).webp({quality:92,alphaQuality:96}).toFile(file(k+'.webp'))
 for(let [q,k] of ['stone','court','wood','tile'].entries())await make(k,'masonry',q,[3.65,3.1,2,3][q])
 for(let [q,k] of ['grass','road','rock','forest'].entries())await make(k,'alpine',q,[1.6,2.5,3.9,1.9][q])
 await make('bark','',0,2.8)
 await make('plaster','',0,3.1)
 if(fs.existsSync(file('avenue.png')))await make('paving','avenue',0,3.32)
 else await make('paving','masonry',1,3.23)
}
go().catch(e=>{console.error(e);process.exitCode=1})