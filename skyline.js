import * as T from './three.js'
// Bake masonry, timber and roofs into the middle distance. Only the sails
// move, so a mill costs the same draw call as the hillside underneath it.
export function skyline(stage,x,y,z,tri,pos,flags=[]){
 const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(.41,.5,1,10),new T.ConeGeometry(.5,1,8)]
 const stone=0x938676,slate=0x4b5560,oak=0x594538,tile=0x9b543a,cream=0xeed6aa
 const transform=new T.Object3D()
 function part(shape,paint,dx,dy,dz,w,h,d,angle=0,turn=0){
  const g=shapes[shape],color=new T.Color(paint)
  transform.position.set(x+dx,y+dy,z+dz)
  transform.rotation.set(0,turn,angle);transform.scale.set(w,h,d);transform.updateMatrix()
  const vertices=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  for(let i=0;i<g.index.count;i+=3){
   vertices.forEach((v,k)=>v.fromBufferAttribute(g.attributes.position,g.index.getX(i+k)).applyMatrix4(transform.matrix))
   tri(...vertices,color,.28)
  }
 }
 function tower(cx,base,h,w,roof=true){
  part(1,stone,cx,h/2-.16,base,w,h+.32,w)
  part(1,cream,cx,h-.08,base,w*.99,.14,w*.99)
  for(const a of [-.61,.14,.95])part(0,slate,cx+Math.sin(a)*w*.42,h-.3,base+Math.cos(a)*w*.42,.067,.17,.037,0,a)
  if(roof)part(2,stage===3?tile:slate,cx,h+w*.47,base,w*1.1,w,w*1.1)
  else for(let j=0;j<10;j++){
   const a=j*Math.PI*.2
   part(0,stone,cx+.39*w*Math.sin(a),h+.04,base+.39*w*Math.cos(a),.13,.14,.12,0,a)
  }
 }
 function hall(cx,h,w,depth=0){
  part(0,stone,cx,h*.5-.19,depth,w,h+.38,.55)
  for(const s of [-1,1])part(0,stage<4?tile:slate,cx,h+.09,depth+s*.16,w+.13,.09,.46,0,0)
  part(0,slate,cx,h+.16,depth,w+.04,.41,.41,0,0)
  for(let i=-1;i<=1;i++)part(0,oak,cx+i*w*.29,h-.22,depth+.285,.075,.22,.025)
 }
 let pivot
 if(stage===3){
  tower(0,0,1.42,.84)
  part(0,oak,0,.26,.4,.18,.42,.09)
  part(1,oak,0,1.36,.52,.16,.28,.16)
  pivot={x,y:y+1.36,start:pos.length}
  for(let j=0;j<4;j++){
   const a=j*Math.PI*.5,c=Math.cos(a),s=Math.sin(a)
   part(0,oak,.62*c,1.36+.62*s,.65,1.24,.058,.052,a)
   part(0,cream,.8*c-.115*s,1.36+.8*s+.115*c,.64,.87,.19,.04,a)
   for(let k=0;k<4;k++){
    const r=.4+k*.26
    part(0,stone,r*c-.11*s,1.36+r*s+.11*c,.665,.021,.22,.02,a)
   }
  }
  pivot.source=pos.slice(pivot.start)
 }else if(stage===2||stage===13){
  // Shallow segmental arches. The voussoirs follow the curve, with
  // masonry filling the spandrels up to the parapet.
  const rock=stage===2?0x756953:0x56434a
  for(let i=-2;i<=2;i++){
   const cx=i*1.36
   for(let j=0;j<13;j++){
    const a=(j+.5)*Math.PI/13,r=.65
    const px=cx+r*Math.cos(a),py=-.92+r*Math.sin(a)
    part(0,j===6?cream:j%2?stone:0xb4a285,px,py,0,.167,j===6?.21:.155,.48,a+Math.PI*.5)
    part(0,rock,px,(py-.14)/2,0,.164,-py-.14,.39)
   }
   part(0,stone,cx,-.154,0,1.36,.18,.44)
   part(0,cream,cx,-.035,0,1.36,.063,.48)
  }
  for(let j=-2.5;j<=2.5;j++){
   const cx=1.36*j
   part(0,rock,cx,-.91,0,.21,1.18,.44)
   part(1,stone,cx,-1.03,.22,.33,.79,.38)
   part(2,slate,cx,-.55,.22,.34,.19,.39)
   part(0,cream,cx,-.69,.22,.29,.054,.33)
   part(0,stone,cx,.051,.19,.096,.142,.094)
  }
  for(const s of [-1,1]){
   const cx=3.12*s
   const ford=stage===13
   tower(cx,0,ford?.99:.77,ford?.69:.55,!ford)
   const top=ford?1.69:1.6
   part(0,oak,cx,top-.38,0,.033,.78,.033)
   const pennant=new T.Color(ford?0xffbe49:0x315389)
   const pin=(dx,dy)=>new T.Vector3(x+cx+dx,y+top+dy,z)
   const start=pos.length
   if(ford){
    const a=pin(0,0),b=pin(0,-.38),c=pin(.51,-.17)
    tri(a,b,c,pennant,.16)
    tri(a,c,pin(.79,.035),pennant,.16)
    tri(b,pin(.79,-.35),c,pennant,.16)
   }else tri(pin(0,0),pin(0,-.2),pin(.43,-.09),pennant,.16)
   if(ford)flags.push([start,pos.length])
   part(0,stage===13?0xffba57:oak,cx,.29,.24,.14,.33,.06)
  }
 }else if(stage===1){
  // Westford chapel. A warm limestone nave, steep tile roof and
  // open belfry distinguish the hamlet from the two fighting keeps.
  const lime=0xffe3ab,shadow=0x392f2c
  const roof=(cx,h,width,depth)=>{
   for(const side of [-1,1]){
    const p=(a,b,c)=>new T.Vector3(x+cx+a*width,y+h+b,z+c*depth)
    const a=p(-.54,-.055,side*.56),b=p(.54,-.055,side*.56)
    const c=p(-.54,.34,0),d=p(.54,.34,0),paint=new T.Color(tile)
    tri(a,b,c,paint,.21);tri(c,b,d,paint,.21)
    tri(p(side*.5,-.05,-.5),p(side*.5,-.05,.5),p(side*.5,.34,0),new T.Color(lime),.24)
   }
  }
  part(0,lime,-.75,.147,0,1.14,.95,.73)
  roof(-.75,.62,1.16,.78)
  for(const a of [-1.17,-.87,-.57]){
   part(0,shadow,a,.37,.37,.085,.276,.034)
   part(0,lime,a-.121,.2,.39,.069,.72,.127)
  }
  part(0,stone,0,.49,0,.63,1.57,.64)
  for(const a of [-.297,.297])part(0,lime,a,.49,.032,.066,1.57,.681)
  part(0,shadow,0,.14,.338,.155,.368,.043)
  part(0,cream,0,.89,0,.71,.077,.71)
  for(const a of [-.125,.125])part(0,shadow,a,1.106,.324,.137,.262,.031)
  part(0,lime,0,1.301,0,.707,.077,.707)
  part(2,slate,0,1.763,0,.995,.9,.995)
  part(0,oak,0,2.273,0,.04,.249,.04)
  part(0,oak,0,2.318,0,.202,.036,.038)
 }else if(stage===4){
  // A timber lookout on a limestone foot with a pitched snow roof.
  part(1,stone,0,.18,0,.96,1.04,.96)
  for(const side of [-1,1]){
   for(const axis of [-1,1])
    part(0,oak,side*.314,1.03,axis*.27,.088,1.08,.088)
   part(0,oak,0,.934,side*.27,.074,.92,.07,side*.76)
   part(0,0x59748b,side*.24,1.75,0,.73,.11,.95,-side*.71)
   part(0,0xf6f7ed,side*.24,1.825,0,.73,.078,1,-side*.71)
  }
  part(0,oak,0,1.22,0,.92,.106,.8)
  part(0,0xad572b,0,1.34,0,.86,.166,.75)
  part(0,oak,0,2.18,0,.038,.55,.038)
  const flag=(a,b)=>new T.Vector3(x+a,y+2.43+b,z)
  tri(flag(0,0),flag(0,-.27),flag(-.65,-.18),new T.Color(0xb22c1e),.08)
 }else if(stage===5){
  // The hospice has a steep roof, a belfry and lit upper windows.
  hall(-.31,.86,1.5)
  tower(.384,.05,1.67,.66)
  for(let i=0;i<3;i++)part(0,0xffcb61,-.87+i*.31,.51,.334,.125,.23,.08)
  part(0,oak,.384,2.4,.05,.05,.429,.04)
  part(0,oak,.384,2.47,.05,.26,.046,.054)
 }else if(stage===6){
  // Twin gate towers straddle the road through North Pass.
  for(const a of [-1,1]){
   tower(a*.614,0,1.42,.61)
   part(0,0x9a442c,a*.614,1.016,.271,.236,.524,.048)
   part(0,cream,a*.614,1.02,.315,.044,.46,.026)
  }
  part(0,stone,0,.174,-.11,.94,1.24,.57)
  part(0,0x182637,0,.163,.196,.48,.597,.061)
  part(0,0x182637,0,.436,.196,.334,.334,.057,.785)
  part(0,0xf4f3e7,0,.84,-.09,1,.106,.74)
 }else if(stage===7){
  // The salt merchants' toll house and walled approach.
  tower(-.43,0,1.08,.61,false)
  hall(.33,.51,1.16)
  part(0,oak,-.42,.235,.293,.204,.42,.055)
  part(0,oak,-.43,1.58,0,.033,1.19,.033)
  const flag=(a,b)=>new T.Vector3(x-.43+a,y+2.01+b,z)
  tri(flag(0,0),flag(0,-.34),flag(.75,-.14),new T.Color(0xb5522d),.19)
  for(const s of [-1,1]){
   part(0,stone,s*.79,-.08,.34,.95,.55,.18)
   part(0,cream,s*.79,.213,.34,.98,.061,.2)
  }
 }else if(stage===8){
  // A pair of coastal drums flank the sea gate.
  hall(0,.64,1.58)
  for(const s of [-1,1]){
   tower(.74*s,0,s===1?1.38:1.75,.65,s<0)
   part(1,stone,.74*s,.05,0,.79,.78,.79)
   part(1,cream,.74*s,.413,0,.764,.07,.764)
  }
  part(0,oak,0,.22,.316,.32,.5,.076)
  for(let i=-2;i<=2;i++)part(0,cream,i*.14,.83,.3,.092,.146,.11)
 }else if(stage===9){
  // Tidehaven beacon with a timber gallery, lantern and stone plinth.
  tower(0,0,1.58,.74,false)
  part(1,stone,0,.07,0,.97,.82,.97)
  part(1,cream,0,.475,0,.91,.075,.91)
  part(0,oak,0,.23,.47,.168,.34,.064)
  part(0,slate,0,.88,.36,.078,.19,.04)
  part(1,oak,0,1.66,0,.926,.096,.926)
  part(1,0xffcb55,0,1.88,0,.59,.39,.59)
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4
   part(0,oak,.312*Math.sin(a),1.88,.312*Math.cos(a),.037,.42,.037)
  }
  part(2,tile,0,2.25,0,.876,.47,.876)
  part(0,oak,0,2.48,0,.036,.34,.036)
  // Narrow half-timbered storehouse on the sheltered side.
  hall(.75,.38,.84)
  part(0,tile,.75,.66,.23,.99,.31,.14)
  part(0,oak,.75,.194,.296,.18,.4,.06)
  // A clinker-built cog. The hull crosses the water plane, and the
  // broad square sail swells between the yard and its belayed sheets.
  const depth=.68,cx=5.04,cz=16*(.5-depth)
  // Correct the world-space height for the orthographic terrain slope.
  const cy=2.79+depth*1.23-4.61+cz*.25
  pivot={ship:true,x:x+cx,y:y+cy,start:pos.length}
  const p=(a,b,c=0)=>new T.Vector3(x+cx+a,y+cy+b,z+cz+c)
  const plank=new T.Color(0x56392d),cloth=new T.Color(0xffedb5),stripe=new T.Color(0x97452b)
  const rope=(a,b,c,d,w=.018)=>part(0,oak,cx+(a+c)/2,cy+(b+d)/2,cz,Math.hypot(c-a,d-b),w,w,Math.atan2(d-b,c-a))
  for(let j=0;j<12;j++){
   const l=j/6-1,r=l+1/6
   const keel=a=>p(a*.78,-.17+.27*a**6)
   const rim=a=>p(a*1.04,.17+.18*a**4,.19)
   tri(keel(l),keel(r),rim(l),plank,.28)
   tri(rim(l),keel(r),rim(r),plank,.28)
   rope(l*1.04,.18+.18*l**4,r*1.04,.18+.18*r**4,.044)
  }
  rope(0,.1,0,2.05,.048)
  rope(-.72,1.74,.65,1.61,.043)
  rope(-.98,.33,0,1.85)
  rope(.99,.33,0,1.85)
  rope(.66,.27,1.36,.62,.042)
  tri(p(0,2.04),p(0,1.88),p(-.52,1.96),stripe,.15)
  for(let j=0;j<7;j++)for(let k=0;k<4;k++){
   const sail=(i,q)=>{
    const u=i/7,v=q/4
    return p(-.668+1.236*u+.19*v,1.72-.11*u-v*(.99+.128*Math.sin(u*Math.PI)),.065+.32*Math.sin(v*Math.PI))
   }
   const a=sail(j,k),b=sail(j,k+1),c=sail(j+1,k+1),d=sail(j+1,k)
   const paint=j===1||j===5?stripe:cloth
   tri(a,b,c,paint,.22);tri(a,c,d,paint,.22)
  }
  // Broken glints across the water below the hull, in the same mesh.
  pivot.glints=pos.length-pivot.start
  const reflection=new T.Color(0x2d6872),foam=new T.Color(0xe6f5eb)
  for(let i=0;i<18;i++){
   const v=.664-.019*i,a=.126*Math.sin(i*8),w=.87-.033*i+.064*Math.cos(i*13)
   const q=dx=>new T.Vector3(x+cx+a+dx,2.79+v*1.23-(18+16*v)*.25+.02,-18-16*v)
   const tip=q(w*.21)
   tip.y+=.018
   tri(q(-w),q(w),tip,i%5===0?foam:reflection,.24)
  }
  pivot.source=pos.slice(pivot.start)
 }else if(stage===10){
  // Fire gutted the ridge watch. A split gable and exposed rafters
  // frame the sky, with a different height on each side of the breach.
  const ash=0x59464a,soot=0x31282d
  tower(-1.17,-.22,1.52,.68,false)
  for(const [cx,h,w] of [[-1.6,.4,.45],[-.64,1,.4],[-.32,1.84,.26],[-.05,2.25,.29],[.22,2.02,.27],[.51,1.38,.33],[.82,.81,.31],[1.09,.61,.26],[1.5,.4,.56]]){
   part(0,ash,cx,h/2-.23,0,w,h+.46,.65)
   part(0,stone,cx,h-.06,0,w+.02,.11,.68)
   if(h>1.3)part(0,soot,cx,1.2,.339,.1,.38,.034)
  }
  for(const d of [-1,1]){
   part(0,soot,.06+d*.43,1.89,.38,.095,1.52,.12,d*.65)
   part(0,soot,.47+d*.44,1.06,.39,.09,1,.09,-.4)
  }
  part(0,soot,.12,1.58,.44,1.42,.09,.08)
  part(0,soot,-1.16,.47,.16,.28,.8,.08)
  for(let i=0;i<8;i++)part(0,ash,.16+i*.18,.18+.13*Math.cos(i*1.6),.5,.22,.28,.21,.6*i)
 }else if(stage===11||stage===12){
  const forge=stage===12,beam=0x422c26,iron=0x35323b
  function timber(ax,ay,bx,by,depth,width=.08,paint=beam){
   part(0,paint,(ax+bx)/2,(ay+by)/2,depth,Math.hypot(ax-bx,ay-by),width,width,Math.atan2(by-ay,bx-ax))
  }
  const cx=forge?1.06:-.76,cy=forge?.67:.86,r=forge?.67:.61
  pivot={works:stage,x:x+cx,y:y+cy,base:y,site:pos.length}
  if(forge){
   hall(-.47,.84,2.02)
   for(const [dx,h] of [[-1.08,1.85],[-.54,2.41]]){
    part(1,iron,dx,h*.5,0,.49,h,.49)
    for(const dy of [h-.32,h-.08])part(1,beam,dx,dy,0,.52,.12,.52)
    part(1,0xff8a30,dx,h,.0,.38,.035,.38)
   }
   for(const dx of [-1.17,-.49,.14]){
    part(0,iron,dx,.37,.31,.48,.68,.08)
    part(0,0xff7526,dx,.31,.363,.36,.52,.034)
    for(const d of [-1,1])part(0,beam,dx+.075*d,.31,.39,.031,.54,.04)
   }
   timber(1.47,1.32,2.87,1.57,.14,.15)
   for(const dx of [1.88,2.5])timber(dx,-.39,dx,1.38,.13,.11)
   timber(1.88,.5,2.5,1.38,.13)
   timber(2.5,.5,1.88,1.38,.13)
  }else{
   // A treadwheel winch lifts an ore basket on a separate line.
   for(const d of [-1,1]){
    timber(-.16+d*.67,-.16,-.16,1.97,-.1,.16)
    timber(-.16+d*.39,.3,-.16,1.48,.06,.12)
   }
   timber(-1.46,1.48,1.52,2.44,0,.17)
   timber(-.08,.42,1.46,2.42,0,.128)
   timber(-.16,1.91,-.16,2.53,0,.16)
   timber(-1.42,1.53,-.16,2.5,0,.045)
   timber(-.16,2.5,1.54,2.44,0,.045)
   timber(-1.35,.15,.65,.15,.18,.21)
   part(0,stone,-1.39,1.29,-.06,.46,.43,.45)
   for(let i=0;i<4;i++)part(0,stone,.34+i*.29,.09,-.12,.28,.26,.38)
  }
  timber(cx,cy,cx,-.18,.38,.128)
  pivot.start=pos.length
  pivot.fixed=pos.slice(pivot.site,pivot.start)
  for(let i=0;i<16;i++){
   const a=Math.PI*i/8,c=Math.cos(a),s=Math.sin(a)
   part(0,beam,cx+c*r,cy+s*r,.51,.28,.082,.23,a+Math.PI/2)
   if(i%2===0)timber(cx,cy,cx+c*r,cy+s*r,.5,.064)
   if(forge)part(0,oak,cx+c*(r+.062),cy+s*(r+.062),.51,.19,.075,.36,a+.32)
  }
  part(0,iron,cx,cy,.62,.22,.22,.13)
  pivot.rope=pos.length-pivot.start
  if(!forge){
   timber(1.49,.88,1.49,2.44,.13,.045)
   pivot.load=pos.length-pivot.start
   for(const d of [-1,1])timber(1.49,.88,1.49+d*.22,.57,.13,.036)
   part(0,beam,1.49,.4,.13,.56,.37,.45)
   part(0,stone,1.49,.57,.13,.43,.16,.36)
  }
  pivot.source=pos.slice(pivot.start)
 }else if(stage===14){
  // Abbey west front. The tall nave, rose and paired lancets catch
  // the last light against two dark flanking spires.
  const lime=0xe6bf8c,glass=0x433456,lead=0x4b3b52
  hall(0,.83,2.14,-.38)
  for(const a of [-1,1]){
   const cx=a*.79
   part(0,lime,cx,.6,0,.446,1.67,.51)
   part(0,cream,cx,1.37,0,.544,.11,.59)
   part(2,lead,cx,1.79,0,.68,.78,.68)
   for(const j of [-1,1])
    part(0,glass,cx+j*.083,1.073,.269,.079,.297,.036)
   part(0,lime,cx,.786,.265,.494,.066,.088)
  }
  part(0,lime,0,.56,.11,1.16,1.45,.49)
  part(0,lime,0,1.253,.115,.803,.803,.45,.7854)
  for(const a of [-1,1]){
   part(0,lead,.295*a,1.562,.11,.91,.095,.64,-a*.786)
   part(0,cream,a*.456,.55,.417,.093,1.49,.142)
   part(0,glass,a*.163,.236,.375,.235,.63,.079)
   part(0,glass,a*.163,.55,.375,.166,.166,.079,.7854)
  }
  for(let j=0;j<8;j++){
   const a=j*Math.PI*.25
   part(0,glass,.17*Math.cos(a),1.105+.17*Math.sin(a),.391,.158,.121,.061,a)
  }
  part(0,0xffbd56,0,1.105,.416,.145,.145,.081,.785)
  part(0,lead,0,1.95,.11,.043,.343,.066)
  part(0,lead,0,2.013,.11,.211,.045,.066)
 }else{
  hall(0,.96,2)
  tower(-.92,0,1.48,.57);tower(.92,0,1.48,.57)
  tower(.12,-.38,1.88,.84,stage===14)
  if(stage===15)for(const s of [-1,1])tower(s*1.38,-.2,1.02,.52,false)
 }
 shapes.forEach(g=>g.dispose())
 return pivot
}
export function turnMill(pivot,attr,time){
 const {start,source,x,y}=pivot,a=.56+time*.32,c=Math.cos(a),s=Math.sin(a)
 for(let i=0;i<source.length;i+=3){
  const dx=source[i]-x,dy=source[i+1]-y
  attr.array[start+i]=x+dx*c-dy*s
  attr.array[start+i+1]=y+dx*s+dy*c
 }
 attr.clearUpdateRanges();attr.addUpdateRange(start,source.length);attr.needsUpdate=true
}

// Use battle time for deterministic seeking. A reduced-motion view keeps
// the vessel moored. The tide clock still reports the exact deadline.
export function sailTide(pivot,attr,time){
 const {start,source,x,y}=pivot
 if(pivot.last===time)return
 pivot.last=time
 const tide=Math.min(1,Math.max(0,(time-120)/35))
 const drift=1.84*tide*tide
 const bob=.023*Math.sin(time*1.83),heel=.026*Math.sin(time*1.47)
 const c=Math.cos(heel),s=Math.sin(heel)
 for(let i=0;i<source.length;i+=3){
  const dx=source[i]-x,dy=source[i+1]-y
  const glint=i>=pivot.glints
  attr.array[start+i]=x+drift+(glint?dx+.056*Math.sin(time*2+Math.floor(i/9)):dx*c-dy*s)
  attr.array[start+i+1]=glint?source[i+1]:y+bob+dx*s+dy*c
 }
 attr.clearUpdateRanges();attr.addUpdateRange(start,source.length);attr.needsUpdate=true
}

// Rotate the wheel from its rest pose and shorten the rope as the load
// rises. Only the moving vertices share this upload with the hill mesh.
export function workWheel(p,attr,time,scale=1){
 const resize=p.scale!==scale
 if(p.last===time&&!resize)return
 // The terrain gains vertical relief in portrait. Keep the rig and wheel
 // rigid about their foundations when the camera changes aspect.
 p.scale=scale
 if(resize)for(let i=1;i<p.fixed.length;i+=3)
  attr.array[p.site+i]=p.base+(p.fixed[i]-p.base)/scale
 p.last=time
 const lift=.51*(1-Math.cos(time*.46))
 const angle=p.works===12?time*.46:-lift*3.1
 const c=Math.cos(angle),s=Math.sin(angle)
 for(let i=0;i<p.source.length;i+=3){
  const dx=p.source[i]-p.x,dy=p.source[i+1]-p.y
  if(i<p.rope){
   attr.array[p.start+i]=p.x+dx*c-dy*s
   attr.array[p.start+i+1]=p.base+(p.y-p.base+dx*s+dy*c)/scale
  }else attr.array[p.start+i+1]=p.base+(p.source[i+1]-p.base+(i>=p.load||dy<.1?lift:0))/scale
 }
 const start=resize?p.site:p.start
 attr.clearUpdateRanges();attr.addUpdateRange(start,p.start+p.source.length-start);attr.needsUpdate=true
}
