// Velocity is measured in CSS pixels per millisecond. Use event timestamps
// so touch sampling and frame rate can vary independently on slower phones.
export function panCamera(read,write,reduced=false){
 let drag=null,velocity=0,sensitivity=1
 const clamp=(v,n)=>Math.max(-n,Math.min(n,v))
 function slide(distance){
  const {focus,width}=read()
  const x=focus+distance, end=clamp(x,Math.max(0,26-width/2))
  write(end)
  if(end!==x)velocity=0
 }
 function cancel(){drag=null;velocity=0}
 function down(e,pixels){
  cancel()
  if(!e.isPrimary||!pixels)return
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,t:e.timeStamp,speed:0,moved:false,scale:read().width/pixels}
 }
 function move(e){
  if(!drag||drag.id!==e.pointerId)return
  const dx=drag.last-e.clientX,dt=Math.max(1,e.timeStamp-drag.t)
  if(!drag.moved&&Math.abs(drag.x-e.clientX)<6)return
  if(!dx)return
  const sample=clamp(dx/dt,3)
  drag.speed=drag.moved&&sample*drag.speed>0?drag.speed+(sample-drag.speed)*(1-Math.exp(-dt/32)):sample
  drag.t=e.timeStamp
  drag.moved=true
  drag.last=e.clientX
  // Follow the finger at low speed. A short thumb sweep gets more travel.
  const gain=1+sensitivity*Math.min(1.15,Math.max(0,Math.abs(drag.speed)-.16)*1.3)
  slide(dx*drag.scale*gain)
 }
 function up(e){
  if(!drag||drag.id!==e.pointerId)return false
  move(e)
  const d=drag
  drag=null
  if(!d.moved)return Math.abs(e.clientY-d.y)<10
  if(!reduced&&e.timeStamp-d.t<85&&Math.abs(d.speed)>.22){
   velocity=clamp(d.speed*sensitivity*1000*Math.max(.123,d.scale*2),200)
  }
  return false
 }
 function frame(dt){
  if(!velocity)return
  const decay=Math.exp(-dt/.18)
  slide(velocity*.18*(1-decay))
  velocity*=decay
  if(Math.abs(velocity)<.75)velocity=0
 }
 return {down,move,up,frame,cancel,tune:value=>{sensitivity=Math.min(1.6,Math.max(.5,value))},lose:()=>{drag=null}}
}
