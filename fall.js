// Final poses are world-space meshes from the last active frame. All
// motion after that frame belongs to the renderer, never the simulation.
const {sin,cos,hypot,atan2,PI,min,max,sqrt}=Math
const clamp=t=>max(0,min(1,t))
function ease(t){t=clamp(t);return t*t*(3-2*t)}
const wrap=a=>atan2(sin(a),cos(a))

export function joint(p,key,x=0,y=0,a=0,b=0){
 const rig=p.rig??={}
 const j=rig[key]??={}
 j.start=p.count;j.x=x;j.y=y;j.a=a;j.b=b
 if(key==='pelvis')rig.shield=null
}

// Paint a contiguous run of captured meshes about the same joint.
// Transform the whole section, keeping all lengths and fittings intact.
export function collapse(p,draw){
 const r=p.rig,h=r.pelvis,g=r.gear,s=p.side,f=h.a,t=p.age
 const duration=.49+.24*p.launch,u=clamp(t/duration)
 const sink=1.48*ease((t-.97)/.43)
 const air=4*u*(1-u)*p.launch
 const bounce=max(0,sin((t-duration)*29))*clamp(1-(t-duration)*7)*.055
 const hipX=h.x-s*(.72+1.55*p.launch)*ease(u)
 const hipY=h.y+(.244*f-h.y)*ease((u-.08)/.76)+air+.045*sin(u*PI*2)
 const tilt=atan2(r.neck.x-h.x,r.neck.y-h.y)
 const turn=(s*1.50+tilt)*ease((u-.035)/.965)-s*bounce
 const c=cos(turn),d=sin(turn)
 function section(start,end,origin,x,y,angle,dz=0){
  const co=cos(angle),si=sin(angle),a=p.parts
  for(let k=start*10;k<end*10;k+=10){
   const dx=a[k+2]-origin.x,dy=a[k+3]-origin.y
   const lid=a[k+1]===0x21181a,eye=lid||a[k+1]===0xfff0cc
   draw(a[k],a[k+1],p.x+x+dx*co-dy*si,y+dx*si+dy*co-sink,a[k+4]+dz,
    lid?.15*f:a[k+5],eye?.029*f:a[k+6],a[k+7],a[k+8]+angle,a[k+9])
  }
 }
 // The shoulders settle after the hips. Rotate each arm around its
 // own socket so the released hands come to rest alongside the belt.
 const arms=[r.arm0,r.arm1].sort((a,b)=>a.start-b.start)
 section(r.body.start,arms[0].start,h,hipX,hipY,turn)
 for(let i=0;i<2;i++){
  const arm=arms[i],dx=arm.x-h.x,dy=arm.y-h.y
  const x=hipX+c*dx-d*dy,y=hipY+d*dx+c*dy
  const at=atan2(arm.b-arm.y,arm.a-arm.x)
  const rest=s===1?-.14:-PI+.14
  const angle=turn+wrap(rest-(s*1.50+tilt)-at)*ease((u-.09)/.79)
  section(arm.start,i?g.start:arms[1].start,arm,x,y,angle)
 }
 // Solve each leg against its planted ankle. Stagger the heels as
 // they slip. The knee flexes before the hip reaches the ground.
 for(let i=0;i<2;i++){
  const knee=i?r.front:r.rear,ankle=i?r.shin1:r.shin0
  const boot=i?r.boot1:r.boot0,trim=i?r.trim1:r.trim0
  const end=i?r.body:r.front
  const thigh=hypot(knee.x-h.x,knee.y-h.y),calf=hypot(ankle.x-knee.x,ankle.y-knee.y)
  const slip=ease((u-(i?.23:.09))/.72)
  // The captured knee tells us which way the leg is facing, even
  // mid-stride or during a turn. A rear blow sends the body prone.
  // Trail the heels behind the pelvis instead of flipping the knees.
  const cross=(ankle.x-h.x)*(knee.y-h.y)-(ankle.y-h.y)*(knee.x-h.x)
  const prone=s*cross<0
  let kx,ky,x,y
  if(prone){
   const fold=ease(u/(i?.73:.79)),trail=ease(u/(i?.56:.53))
   const a=atan2(s*(knee.x-h.x),h.y-knee.y)
   const b=atan2(s*(ankle.x-knee.x),knee.y-ankle.y)
   const upper=a+(1.46-a)*fold
   const lower=b+((i?1.54:1.6)-b)*trail+.29*sin(PI*trail)
   kx=hipX+s*sin(upper)*thigh;ky=hipY-cos(upper)*thigh
   x=kx+s*sin(lower)*calf;y=ky-cos(lower)*calf
  }else{
   x=ankle.x+(hipX+s*(i?.90:.68)*f-ankle.x)*slip
   y=ankle.y+(.117*f-ankle.y)*ease(u*3)+air+.11*f*sin(PI*slip)
   const vx=x-hipX,vy=y-hipY,len=max(.001,hypot(vx,vy))
   const reach=min(len,thigh+calf)
   const ux=vx/len,uy=vy/len
   x=hipX+ux*reach;y=hipY+uy*reach
   const along=(reach*reach+thigh*thigh-calf*calf)/(2*reach)
   const bend=s*sqrt(max(0,thigh*thigh-along*along))
   kx=hipX+along*ux-uy*bend;ky=hipY+along*uy+ux*bend
  }
  const upper=atan2(ky-hipY,kx-hipX)-atan2(knee.y-h.y,knee.x-h.x)
  const lower=atan2(y-ky,x-kx)-atan2(ankle.y-knee.y,ankle.x-knee.x)
  section(knee.start,ankle.start,h,hipX,hipY,upper)
  section(ankle.start,boot.start,knee,kx,ky,lower)
  section(boot.start,trim.start,ankle,x,y,(s*(prone?-.36:.72)-boot.x)*slip)
  section(trim.start,end.start,knee,kx,ky,lower)
 }
 // A weapon slips out of the grip. Its own arc is independent of
 // the falling body and ends flat on the road with one small bounce.
 const flight=clamp((t-.036)/(.34+.07*g.y)),flat=g.a>0?PI/2:-PI/2
 const dx=g.x-h.x,dy=g.y-h.y
 const x=hipX+c*dx-d*dy,y=hipY+d*dx+c*dy
 const rest=g.b===2?.29:g.b===4||!g.b?.24:.113
 const land=rest*f+.058*max(0,sin((t-.376-.07*g.y)*32))*clamp((.69-t)*5)
 const angle=(flat-g.a)*ease(flight)
 section(g.start,r.shield?.start??p.count,g,x+(g.x-s*.49-x)*ease(flight),
  (1-flight*flight)*max(y,g.y)+land*flight*flight+.09*sin(PI*flight),angle,.46*flight)
 if(r.shield)section(r.shield.start,p.count,h,hipX,hipY,turn)
 return {hipX,hipY,turn}
}
