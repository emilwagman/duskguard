import * as T from './three.js'
// Bake masonry, timber and roofs into the middle distance. Only the sails
// move, so a mill costs the same draw call as the hillside underneath it.
export function skyline(stage,x,y,z,tri,pos){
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
  for(let i=-2;i<=2;i++){
   for(let j=0;j<10;j++){
    const a=(j+.5)*Math.PI/10
    part(0,stone,i*1.36+.64*Math.cos(a),-.92+.64*Math.sin(a),0,.237,.17,.42,a+Math.PI*.5)
   }
   part(0,stone,i*1.36,-.18,0,1.37,.26,.42)
   part(0,cream,i*1.36,-.035,0,1.37,.08,.44)
   for(const s of [-1,1])part(0,stone,i*1.36+s*.61,-.77,0,.15,1.18,.44)
  }
  tower(-2.87,0,.53,.44);tower(2.87,0,.53,.44)
 }else if(stage<7){
  tower(0,0,stage===5?1.83:1.28,.68,stage!==4)
  if(stage!==4)hall(-.66,.47,.86)
  if(stage===6)tower(-1.22,0,1.04,.52)
 }else if(stage<=9){
  tower(0,0,1.56,.74,false)
  part(1,oak,0,1.7,0,.32,.38,.32)
  part(1,0xffdc77,0,1.69,0,.35,.19,.35)
  part(2,tile,0,2,0,.59,.35,.59)
  if(stage===9)hall(.92,.48,1.22)
 }else if(stage<=12){
  hall(0,.64,1.72)
  for(let i=0;i<stage-9;i++){
   part(1,oak,-.6+i*.52,.79,0,.3,1.61-i*.19,.3)
   part(1,stone,-.6+i*.52,1.56-i*.095,0,.34,.15,.34)
  }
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
