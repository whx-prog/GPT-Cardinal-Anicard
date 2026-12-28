import * as THREE from 'three';
import {hubs,rng} from './atlas.js';
import {buildCity} from './city.js';

// Each settlement uses its own design, elevations and landmark. They share the
// three-level architectural kits, so a whole village streams in as a few meshes.
export function buildVillages(scene,ground,addCollider,materials) {
  return buildCity(scene,ground,addCollider,materials,library=>{
    const {town,domain,local,place,fronts,tree,lamp,collide,rectCollision,shadow,
      kit,face,deck,box,panel,trunk,beam,limb,ring,arch,column,glass,door,planter,ivy,crest,
      lancet,rosette,cupola,mansard,walkwayArch,roof,stall,barrel,canopy,lantern,strings}=library;
    const random=rng(300829),pick=a=>a[Math.floor(random()*a.length)];
    const {sin,cos,hypot,abs,PI}=Math,TAU=PI*2;
    const stone=0xe4cba2,ivory=0xffe9c6,bronze=0x7c5834,brass=0xe1a551,metal=0x302f34,wood=0x784831,
      beamColor=0x4e3226,slate=0x304d61,verdigris=0x356968,wine=0x962b32,wheat=0xe0aa44;
    const mills=[],houses=[],stacks=[],islands=[];
    // The lane and square are intentionally level. All props sit outside
    // a 12 m-wide cruciform clearway and outside the central portal circle.
    function court(hub,tone,accent){
      const r=hub.r;
      ring('q',tone,0,.023,0,.02,r*.88,84);
      for(let i=0;i<2;i++)local(0,0,i*PI/2,()=>{
        deck('p',tone,0,.03+i*.004,0,11.09,r*1.96);
        for(let s of [-1,1]){
          deck('p',accent,5.23*s,.04+i*.003,0,.29,r*1.9);
          deck('s',0xefd7b6,5.72*s,.041+i*.003,0,.41,r*1.9);
        }
      });
      for(const [a,b,c] of [[.05,8.7,tone],[8.7,9.06,accent],[9.06,10.62,ivory],[10.62,10.81,accent],[10.81,12.79,tone],[12.79,13.09,accent]])
        ring('p',c,0,.055,0,a,b,64);
      for(let j=0;j<32;j++)local(0,0,TAU*j/32,()=>{
        deck('m',brass,0,.061,9.83,j%4===0?.199:.084,j%4===0?1.31:.62);
      });
    }
    // Wood-capped windmills with cloth-and-lattice sails. Each rotor is one
    // rigid assembly rotating on its own inclined horizontal axle.
    const millsMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.81,side:THREE.DoubleSide});

    const sections=[];
    function slat(x,y,z,w,h,d,c,rot=0){
      const geometry=new THREE.BoxGeometry(w,h,d).rotateZ(rot).translate(x,y,z);
      sections.push([geometry,c]);
    }
    slat(0,4.86,0,.232,10.7,.24,beamColor);
    slat(.96,5.66,0,.12,8.69,.118,wood);
    slat(2.12,5.66,0,.115,8.69,.108,beamColor);
    for(let i=0;i<17;i++)slat(1.07,1.49+i*.535,.046,2.25,.085,.092,wood);
    for(let i=0;i<7;i++){
      const geo=new THREE.PlaneGeometry(1.91,1.04,3,1);
      const pos=geo.attributes.position;
      for(let j=0;j<pos.count;j++)pos.setZ(j,.062+.133*sin((pos.getX(j)+.955)*PI/1.91));
      geo.translate(1.064,2.421+i*1.07,0);
      sections.push([geo,i===5?wine:ivory]);
    }
    slat(1.03,9.98,.12,2.36,.28,.21,wood);
    for(const [geometry,c] of sections){
      const tint=new THREE.Color(c),n=geometry.attributes.position.count,colors=[];
      for(let i=0;i<n;i++)colors.push(tint.r,tint.g,tint.b);
      geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    }
    const mergedBlade=new THREE.BufferGeometry(),positions=[],normals=[],colors=[],indices=[];
    for(let k=0;k<4;k++)for(let [geometry] of sections){
      const g=geometry.clone().rotateZ(k*PI*.5),base=positions.length/3;
      positions.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);colors.push(...g.attributes.color.array);
      for(let i of g.index.array)indices.push(i+base);
    }
    for(let [attribute,data] of [['position',positions],['normal',normals],['color',colors]])mergedBlade.setAttribute(attribute,new THREE.Float32BufferAttribute(data,3));
    mergedBlade.setIndex(indices);
    function windmill(hub,x,z,a,s=1){
      local(x,z,a,()=>{
        collide(0,0,5.91*s);shadow(0,0,9*s,9*s,.39);
        for(const [y,r,b,h,c,t] of [[0,5.91,5.81,1.11,stone,'s'],[1.09,5.34,4.78,6.91,ivory,'s'],[7.91,4.76,3.66,9.19,ivory,'c'],
          [17,4.36,4.28,.63,beamColor,'w'],[17.61,4.82,.31,4.31,slate,'r'],[21.79,.29,.02,2.33,brass,'m']]){
          trunk(t,c,0,y*s,0,r*s,b*s,h*s,20);
        }
        for(let y of [1.14,4.52,7.96,11.61,14.75,16.88]){
          const r=5.67-y*.111;
          trunk('w',wood,0,y*s,0,r*s,r*s,.21*s,20,false);
        }
        ring('w',wood,0,8.12*s,0,4.48*s,6.64*s,32);
        for(let i=0;i<16;i++)local(0,0,i*PI/8,()=>{
          box('w',beamColor,0,8.64*s,6.43*s,.147,1.17*s,.147);
          box('w',wood,0,9.16*s,6.41*s,2.65*s,.12,.126);
          limb('w',wood,[0,5.97*s,5*s],[0,8.08*s,6.43*s],.128,.105,5);
          if(i%2===0){
            lancet(0,9.46*s,4.53*s,1.04*s,1.79*s,'g',slate,beamColor);
            if(i!==8)glass(0,3.29*s,5.32*s,1.17*s,1.48*s,false);
          }
        });
        local(0,0,PI,()=>door(0,5.36*s,true));
        limb('m',metal,[0,15.63*s,3.09*s],[0,15.63*s,8.03*s],.41*s,.36*s,12);
        limb('m',brass,[0,15.63*s,7.31*s],[0,15.63*s,7.81*s],.81*s,.71*s,16);
      });
      const base=new THREE.Group(),rotor=new THREE.Mesh(mergedBlade,millsMaterial);
      base.position.set(hub.x+x+sin(a)*7.32*s,hub.y-5+15.63*s,hub.z+z+cos(a)*7.32*s);
      base.scale.setScalar(s);base.rotation.y=a;rotor.castShadow=true;rotor.receiveShadow=true;
      base.add(rotor);town.add(base);mills.push({base,rotor,phase:random()*PI,speed:.29+random()*.16});
    }
    const fields=kit('Harvest',lod=>{
      box('c',0x987048,0,.074,0,11.53,.16,11.6);
      for(let i=-4;i<=4;i++) {
        const x=i*1.2;
        box('c',0xba9039,x,.27,0,1.08,.34,11.32);
        if(lod===0)for(let j=0;j<95;j++){
          const X=x+random()-.5,Z=random()*11-5.5,H=.61+random()*.54;
          const d=.144*cos(j*1.756),q=.12*sin(j*1.756);
          face('v',pick([0xce9e39,0xf0c05e,0xb78835,0xd5a54c]),[[X-d,.32,Z-q],[X+d,.32,Z+q],[X+d+.11,H,Z+q+.07],[X+.068,H+.22,Z+.054]]);
        }
      }
    },[57,243]);
    function field(x,z,s=1) {
      place(fields,x,z,0,s,s,s);
      for(let side of [-1,1])for(let turn of [0,PI/2])local(x,z,turn,()=>{
        for(let i=-2;i<=2;i++)box('w',wood,i*2.91*s,.58,side*5.86*s,.15,1.21,.15);
        for(let y of [.51,.94])box('w',wood,0,y,side*5.86*s,11.81*s,.11,.11);
      });
      local(x,z,0,()=>rectCollision(11.97*s,11.97*s));
    }
    function orchard(x,z) {
      for(let i of [-1,1])for(let j of [-1,1])tree(x+i*3.27,z+j*3.16,i*j>0?3:0,.7+random()*.14);
      for(let k=-1;k<=1;k++)barrel(x+3.51,z+k*.93,.86);
    }
    function timberYard(x,z){
      local(x,z,0,()=>{
        rectCollision(9.54,8.11);shadow(0,0,7.36,6.68);
        for(let i of [-1,1])for(let j of [-1,1])box('w',wood,i*4.34,2.27,j*3.63,.34,4.52,.34);
        roof(10.67,9.16,4.36,3.62,0x7c4935);
        for(let k of [-1,1]) {
          box('w',beamColor,0,4.2,k*3.63,9.65,.31,.32);
          for(let s of [-1,1])beam('w',wood,s*4.28,2.46,s*2.33,4.18,k*3.64,.23,.24);
        }
        for(let j=0;j<5;j++)for(let i=-4+j;i<=4-j;i++){
          const X=i*.81+(j%2?.16:0),Y=.47+j*.713;
          limb('w',wood,[X,Y,-3.61],[X,Y,3.41],.41,.38,9);
          for(let s of [-1,1])local(X,s>0?3.41:-3.61,s===1?0:PI,()=>{
            arch('w',0xd69d63,0,Y,.03,0,.39,8);
            face('w',0xd69d63,Array.from({length:9},(_,k)=>[.39*cos(PI+k*PI/8),Y+.39*sin(PI+k*PI/8),.03]),
              Array.from({length:9},(_,k)=>[.39*cos(PI+k*PI/8),.39*sin(PI+k*PI/8)]));
          });
        }
      });
    }
  
  // The quay has a raised timber sill around a shallow canal basin. Beyond
  // its lock tower the regional road continues to the open water.
  function harbor(){
    local(25.94,-24.65,0,()=>{
      deck('h',0x33737c,0,.102,0,34.29,31.49);
      for(let s of [-1,1]){
        box('s',0xb5aa8a,s*17.27,.26,0,.49,.47,32.14);
        box('s',0xb5aa8a,0,.26,s*15.86,34.66,.47,.49);
        for(let k=-3;k<=3;k++){
          trunk('w',wood,s*16.33,.07,k*4.56,.25,.212,1.31,8);
          trunk('w',wood,k*5.17,.07,s*15.09,.25,.212,1.31,8);
        }
      }
      rectCollision(34.34,31.98);
      for(let x of [-10.71,2.63,11.34]){
        for(let k=0;k<26;k++)box('w',k%2?wood:0x986545,x,.54,15.27-k*.427,2.74,.22,.415);
        for(let k of [0,2,4])for(let s of [-1,1])trunk('w',beamColor,x+s*1.27,.096,15.34-k*2.65,.14,.14,1.07,7);
      }
      for(let [x,z,a,c] of [[-11,-6.41,.59,0xb85734],[-6.75,6.33,.13,wine],[6.81,5.19,-.04,slate],[10.86,-7.71,-.63,verdigris]]){
        local(x,z,a,()=>{
          for(let s of [-1,1]){
            const A=[s*1.46,.91,-3],B=[s*1.46,.91,3];
            face('v',wood,[A,B,[s*.83,.09,2.66],[s*.83,.09,-2.66]]);
            face('v',wood,[B,[0,1.37,5.21],[0,.06,4.61],[s*.83,.09,2.66]]);
            face('v',wood,[[0,1.03,-4.31],A,[s*.83,.09,-2.66],[0,.06,-3.81]]);
            box('w',beamColor,s*1.41,.94,0,.16,.14,6.16);
          }
          deck('w',0xab8453,0,.79,0,2.83,5.95);
          trunk('w',beamColor,0,.7,0,.091,.067,8.14,8);
          limb('w',wood,[-.27,2.6,-3.63],[.22,2.46,3.68],.082,.081);
          face('v',ivory,[[0,8.57,-.19],[-.13,2.69,-.21],[.3,2.71,-3.62]]);
          face('v',c,[[0,7.77,.14],[.41,2.48,3.52],[.04,2.43,.13]]);
          face('v',c,[[0,8.78,0],[0,8.14,0],[1.52,8.04,.31]]);
        });
      }
      for(let i=0;i<105;i++)deck('h',0x68b9b7,random()*31-15.5,.111,random()*27-13.5,.58+random()*1.34,.041);
    });
    local(15.1,-46.21,0,()=>{
      collide(0,0,3.76);shadow(0,0,5.84,5.84);
      for(let j=0;j<7;j++)trunk('s',j%2?0xc0563a:ivory,0,.04+j*2.1,0,3.76-j*.21,3.76-(j+1)*.21,2.1,16);
      trunk('s',stone,0,14.72,0,3.23,3.23,.58,16);
      trunk('l',0xffca69,0,15.29,0,2.04,2.04,2.51,12);
      for(let i=0;i<12;i++)trunk('m',metal,2.1*sin(i*PI/6),15.21,2.1*cos(i*PI/6),.093,.089,2.68,5);
      cupola(0,17.81,0,2.82,2.51,slate);
    });
  }
  function guild(x,z){
    local(x,z,PI/2,()=>{
      rectCollision(19.72,14.12);shadow(0,0,14.2,11.74);
      box('s',stone,0,6.44,0,19.7,12.89,14.12);
      mansard(21,15.31,12.83,5.58,0x345168,5.1);
      for(let s of [-1,1]){
        for(let k of [-1,1]){
          const X=s*7.41;
          trunk('s',ivory,X,.07,k*5.37,2.91,2.76,13.86,12);
          trunk('s',stone,X,13.91,k*5.37,3.09,3.11,.58,12);
          cupola(X,14.49,k*5.37,3.15,4.52,verdigris);
          collide(X,k*5.37,2.91);
        }
        for(let k of [2.88,4.72]){
          column(s*k,7.18,0,11.88,.34,ivory);
          lantern(s*k,3.49,7.63);
        }
      }
      panel('w',wood,0,2.56,7.11,3.83,5.12);arch('w',wood,0,5.12,7.11,0,1.92,14);
      arch('s',ivory,0,5.12,7.16,1.92,2.19,14);
      rosette(0,9.55,7.18,1.92,slate,9);
      box('s',ivory,0,12.33,7.11,11.72,.44,.54);
      box('m',brass,0,12.63,7.11,11.92,.17,.74);
      for(let k of [-1,1])local(k*3.92,7.59,0,()=>crest(.23,11.61,1.27,4.93,wine));
    });
  }
  function forge(hub,x,z){
      const baseX=x;
    local(x,z,0,()=>{
      for(let s of [-1,1]){
        const x=s*3.11;
        collide(x,0,3.16);shadow(x,0,4.72,4.7,.39);
        trunk('s',0x9c5941,x,.04,0,3.14,2.91,5.22,14);
        trunk('s',0xae6547,x,5.26,0,2.92,1.61,3.31,14);
        trunk('s',0x945742,x,8.53,0,1.63,.99,8.97+s*3.14,14);
        for(let j of [1,3,5,9,13,17.31+s*3.13]){
          const r=j<8?3.16-j*.032:j<10?1.78:j<15?1.51:1.21;
          trunk('m',metal,x,j,0,r,r,.25,14,false);
        }
        panel('l',0xf06522,x,1.11,3.08,2.01,2.05);arch('l',0xe15412,x,2.12,3.08,0,1.01);
        arch('s',0x473a2e,x,2.12,3.11,1.01,1.42);
        for(let k=-3;k<=3;k++)box('m',metal,x+k*.282,1.31,3.16,.064,2.59,.11);
        stacks.push([hub.x+baseX+x,hub.y+12.44+s*3.14,hub.z+z]);
      }
      for(let s of [-1,1]){
        box('m',metal,s*5.81,6.21,2.31,.37,12.43,.39);
        for(let k=1;k<4;k++)box('m',metal,0,k*3.61,2.31,11.62,.31,.35);
      }
      for(let j=1;j<=2;j++)beam('m',metal,-5.72,j*3.61,5.72,(j+1)*3.61,2.53,.22,.27);
    });
  }
  function railYard(x,z){
    local(x,z,0,()=>{
      for(let s of [-1,1])box('m',metal,s*.84,.23,0,.16,.17,22.82);
      for(let i=-10;i<=10;i++)box('w',wood,0,.08,i*1.03,2.79,.12,.42);
      for(let d of [-7.11,1.16,7.93]){
        box('w',wood,0,1.12,d,2.59,1.03,3.24);
        box('m',metal,0,1.58,d,2.67,.19,3.31);
        for(let i=0;i<15;i++){
          const X=random()*2.2-1.1,Z=d+random()*2.88-1.44;
          trunk('s',pick([0x986241,0x684c41,0xb57748]),X,1.63,Z,.35,.12,.22+random()*.46,5);
        }
        for(let s of [-1,1])for(let k of [-1,1])limb('m',metal,[s*.93,.57,d+k*1.04],[s*1.24,.57,d+k*1.04],.38,.38,8);
        collide(0,d,1.79);
      }
      for(let s of [-1,1])for(let k of [-1,1]){
        const X=s*4.4,Z=k*4.4;
        limb('w',beamColor,[X,0,Z],[X*.41,12.75,Z*.42],.31,.26);
        collide(X,Z,.43);
      }
      box('w',wood,0,12.97,0,6.08,.54,5.98);
      box('w',wood,0,13.36,0,4.42,.17,19.09);
      for(let j of [-1,1])box('m',metal,0,10.08,j*9.47,.07,6.83,.07);
      for(let i=1;i<5;i++){
        const w=4.33-.53*i;
        box('w',wood,0,i*2.48+1.42,0,2*w,.21,2*w);
      }
    });
  }
  
  const patterns=[
    null,
    {style:[0,1,6,9],scale:.78,tone:0xe7d6af,accent:0x847048,tint:0xffe8c9},
    {style:[1,2,5,8],scale:.84,tone:0xefe5cd,accent:0x64817b,tint:0xedf6ff},
    {style:[2,3,4,6,7,10],scale:1,tone:0xead6b7,accent:0xa57041,tint:0xfff4ec},
    {style:[0,1,5,7],scale:.76,tone:0xc3a383,accent:0x724738,tint:0xf8ceb3},
    {style:[0,2,6,8,9,11],scale:.92,tone:0xede0c4,accent:0x8a8268,tint:0xfdf7f2}
  ];
  for(const hub of hubs.slice(1,6))domain(hub,()=>{
    const id=hub.i,plan=patterns[id],n=id===5?6:4;
    court(hub,plan.tone,plan.accent);
    const coord=k=>Math.sign(k)*(15.31+(Math.abs(k)-1)*13.32);
    const saved=new Set();
    const reserve=(a,b,c=a,d=b)=>{
      for(let i=Math.min(a,c);i<=Math.max(a,c);i++)for(let j=Math.min(b,d);j<=Math.max(b,d);j++)saved.add(i+','+j);
    };
    if(id===1){
      reserve(-1,-1,-3,-1);reserve(2,2);
      orchard(-15.31,-15.31);orchard(-28.63,-15.31);
      timberYard(-41.95,-15.31);timberYard(28.63,28.63);
      reserve(1,2);field(15.31,28.63,.89);
      reserve(1,3);field(15.31,41.95,.89);
    } else if(id===2){
      reserve(1,-1,3,-3);reserve(1,-4);harbor();
      for(let k=0;k<3;k++)barrel(9.91+k*1.12,-7.95);
    } else if(id===3){
      reserve(-2,-1,-2,-3);
      guild(-28.63,-28.63);
      for(let i=1;i<4;i++){
        const z=coord(i);
        reserve(-1,i);reserve(1,i);
        for(let s of [-1,1]){
          stall(s*15.41,z,-s*PI/2,pick([wine,verdigris,slate,0xd59143]));
          lamp(s*10.89,z-2.47);
          if(i<3)tree(s*15.41,z+5.7,i-1,.84);
        }
        strings(0,z,0,29.64,5.97);
      }
    } else if(id===4){
      reserve(2,-1,3,-2);forge(hub,28.63,-25.43);
      reserve(-2,1,-2,2);railYard(-28.63,22.51);
      reserve(-1,1);timberYard(-15.31,15.31);
    }else if(id===5){
      for(let s of [-1,1]){
        reserve(s,-1,s*3,-3);
        windmill(hub,s*28.63,-28.63,-s*.67,s===1?1.13:.95);
        field(s*15.31,-15.31,.89);field(s*41.95,-15.31,.88);
        field(s*41.95,-28.63,.93);field(s*28.63,-41.95,.89);
        field(s*15.31,-41.95,.89);tree(s*41.95,-41.95,0,1.28);
        reserve(s*2,2,s*4,4);
        if(s>0)windmill(hub,41.95,41.95,-2.34,1.22);
        else guild(-41.95,41.95);
        for(let j of [2,3,4])field(s*28.63,coord(j),.89);
        orchard(s*55.27,41.95);
        for(let k of [2,4])tree(s*41.95,coord(k),1,1.12);
      }
    }
    if(id!==2){
      const Z=hub.r-4.31;
      local(0,Z,0,()=>{
        for(let s of [-1,1]){
          const X=s*7.29;
          collide(X,0,.71);shadow(X,0,1.36,1.18);
          if(id===3||id===5)column(X,0,.04,5.53,.432,ivory);
          else {
            box('s',stone,X,.66,0,1.21,1.31,1.12);
            box('w',wood,X,3.61,0,.52,4.69,.53);
            for(let y of [1.43,2.12,4.83,5.68])box('m',metal,X,y,0,.58,.17,.61);
          }
          beam('w',wood,X,3.56,s*4.92,5.54,.11,.28,.31);
          box('m',brass,s*6.62,4.13,0,.04,2.83,.04);
          lantern(s*6.62,2.56,0);
          local(s*5.11,.4,0,()=>crest(.17,5.62,1.07,2.24,id===1?verdigris:id===4?wine:slate));
        }
        box('w',beamColor,0,5.61,0,15.97,.4,.64);
        box('w',wood,0,5.91,0,16.21,.21,.83);
        for(let s of [-1,1])local(0,0,s>0?0:PI,()=>{
          panel('w',wood,0,5.9,.52,4.36,1.64);
          rosette(0,5.93,.61,.74,id===1?verdigris:id===4?wine:slate,6+id);
          for(let k of [-1,1])for(let q of [-1,1])beam('m',brass,k*.96,5.93+.17*q,k*1.92,5.93+.43*q,.56,.067,0);
        });
      });
    }
    // Small herb tubs, market boards and benches leave clear space around
    // both the arrival point and the merchants, even for a full turn of the camera.
    for(let s of [-1,1])for(let k of [-1,1]){
      if(id===2&&s===1&&k<0)continue;
      const X=s*9.73,Z=k*9.73;
      local(X,Z,Math.atan2(-s,-k),()=>{
        collide(0,0,.83);shadow(0,0,1.29,1.07);
        trunk('s',stone,0,.04,0,.77,.81,.48,9);
        trunk('s',ivory,0,.52,0,.86,.86,.16,9);
        trunk('c',0x58432c,0,.68,0,.71,.71,.044,9);
        if(id===4){
          for(let i=0;i<8;i++)trunk('s',i%2?0x9b6a43:0x6e4b31,.4*sin(i),.71,.42*cos(i),.23,.117,.24+.12*sin(i),5);
        }else {
          for(let j of [-1,0,1])planter(0,.78,.32*j,1.11);
        }
      });
    }
    const start=houses.length;
    for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
      if(!i||!j||saved.has(i+','+j))continue;
      const X=coord(i),Z=coord(j);
      if(hypot(X,Z)>hub.r-6.73)continue;
      if(abs(i)>1&&abs(j)>1&&random()<.137){
        if(id===1)orchard(X,Z);
        else if(id===4)timberYard(X,Z);
        else field(X,Z,.87);
        continue;
      }
      const W=8.83+random()*1.69,D=8.78+random()*1.77,
        x=X+random()*.63-.315,z=Z+random()*.61-.305;
      const facing=abs(i)<abs(j)||(abs(i)===abs(j)&&random()<.5)?-Math.sign(i)*PI/2:(j>0?PI:0);
      const architecture=pick(plan.style),hs=plan.scale*(.84+random()*.19);
      place(fronts[architecture],x,z,facing,W/11.4,hs,D/12.3,plan.tint);
      local(x,z,facing,()=>{
        rectCollision(W,D);shadow(0,0,W*.791,D*.787,.43);
      });
      houses.push({x:hub.x+x,z:hub.z+z,i:id});
    }
    for(let side of [-1,1]){
      for(let i=1;i<=(id===5?6:4);i++){
        const k=coord(i),q=side>0?1:-1;
        if(id===2&&q<0)continue;
        if(id===3&&q>0)continue;
        for(let s of [-1,1]){
          if(i%2===0)tree(s*8.06,q*k,i%3,.78);
          else lamp(s*8.37,q*k);
          if((id!==2||s<0)&&i!==1)lamp(q*k,s*8.13);
        }
      }
    }
    if(id===1||id===3||id===5)strings(0,hub.r*.6,0,23.7,5.37);
    islands.push({x:hub.x,z:hub.z,i:id,buildings:houses.length-start});
  });
  const smokeData=new THREE.BufferGeometry();
  const smokes=new THREE.BufferAttribute(new Float32Array(stacks.length*21*3),3);
  smokeData.setAttribute('position',smokes);
  const ashMap=document.createElement('canvas');ashMap.width=ashMap.height=64;
  const paint=ashMap.getContext('2d'),g=paint.createRadialGradient(32,32,0,32,32,31);
  g.addColorStop(0,'#ffffffe0');g.addColorStop(1,'#ffffff00');paint.fillStyle=g;paint.fillRect(0,0,64,64);
  const ash=new THREE.Points(smokeData,new THREE.PointsMaterial({map:new THREE.CanvasTexture(ashMap),size:4.29,color:0x695d50,transparent:true,depthWrite:false,opacity:.36}));
  ash.frustumCulled=false;town.add(ash);
  return {houses,islands,update(t,pos){
    for(const m of mills){
      m.base.visible=(m.base.position.x-pos.x)**2+(m.base.position.z-pos.z)**2<2700**2;
      if(m.base.visible)m.rotor.rotation.z=m.phase-t*m.speed;
    }
    ash.visible=stacks.length>0&&(pos.x-stacks[0][0])**2+(pos.z-stacks[0][2])**2<780**2;
    if(ash.visible){
      for(let i=0;i<smokes.count;i++){
        const [x,y,z]=stacks[Math.floor(i/21)],k=(i/21+.128*t)%1;
        smokes.setXYZ(i,x+k*k*7.83+k*sin(i+t),y+k*10.51,z+.63*sin(t*2.7+i)+k*k*1.25);
      }
      smokes.needsUpdate=true;
    }
  }};
  });
}


