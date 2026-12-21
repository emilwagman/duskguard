import {fordSiege} from './orders.js'
// The counterweight and sling are driven by simulation time. A checkpoint
// restored mid-flight therefore draws the same shot, even at double speed.
const {sin,cos,hypot,atan2,PI}=Math
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const oak=0x87532b, heart=0x4c2b19, sap=0xc99152, rope=0xd4b986
const iron=0x2d3034, brass=0xedb460, stone=0x504b45
const axleX=-17.73, axleY=2.59, axleZ=-4
const long=2.18, short=.97, sling=1.02, release=1.72, loose=1.75, flight=1
const fromX=axleX+long*cos(release)+sling*cos(loose)
const fromY=axleY+long*sin(release)+sling*sin(loose)


export function siege(ctx){
 const {draw,b,focus,width,still,light}=ctx
 const ford=fordSiege(b)&&b.time>=40&&b.nextStone-b.time<=20.01
 if((b.time<120&&!ford)||b.watch||b.stage<2||b.stage===5||b.stage===12)return
 const elapsed=b.time-120,cycle=b.time%20,until=20-cycle
 const hitX=b.aimed?21:(b.siegeX??21)
 const hitY=b.aimed?2.67:.45,hitZ=b.aimed?-1.46:.32
 const onscreen=(x,pad)=>Math.abs(x-focus)<width*.5+pad
 if(elapsed>=0&&onscreen(axleX,4))engine(ctx,elapsed,cycle)
 // The red crew needs a full cycle to assemble and load. A successful
 // blue push denies them a firing solution, even if the troops fall later.
 if(b.duel&&!b.daily&&(ford||b.time>=160)&&b.bases[1].hp>0){
  if(onscreen(-axleX,4)){
   const red=(i,color,x,y,z,w,h,d,r=0,a=0)=>draw(i,color===0x254588?0x932c23:color,-x,y,z,w,h,d,-r,-a)
   engine({...ctx,draw:red},b.time-(ford?40:160),b.aimed&&until<=flight?18.96:cycle)
  }
  if(!b.aimed&&until<=flight){
   const u=1-until/flight,x=-fromX+(-21+fromX)*u
   if(onscreen(x,1))ball(draw,x,fromY+(2.67-fromY)*u+7.5*u*(1-u),axleZ+(-1.46-axleZ)*u,3+u*18)
  }
 }
 if(elapsed>=0&&until<=flight){
  const u=1-until/flight
  const x=fromX+(hitX-fromX)*u
  if(onscreen(x,1)){
   // Constant horizontal velocity and uniform downward acceleration.
   const y=fromY+(hitY-fromY)*u+7.5*u*(1-u)
   ball(draw,x,y,axleZ+(hitZ-axleZ)*u,3-u*18)
  }
 }
 if(still)return
 if(b.siegeHit!=null&&onscreen(hitX,5))stoneImpact(ctx,b.time-b.siegeHit,hitX,hitY,hitZ)
 // The previous lock survives checkpoint restoration, including simultaneous shots.
 if(b.duel&&!b.daily&&!b.aimed&&b.locked===b.nextStone-20&&(ford||b.locked>=180)&&onscreen(-21,5)){
  stoneImpact(ctx,b.time-b.locked,-21,2.67,-1.46)
 }
}
function stoneImpact({draw,light},age,hitX,hitY,hitZ){
 if(age<0||age>1.3)return
 // The sparks are brief. Stone chips remain airborne for longer.
 if(age<.18)light?.(0xffcc88,hitX,hitY,hitZ,4*(1-age/.2))
 for(let i=0;i<24;i++){
  const a=i*2.39996, chip=i%3!==0
  const v=1.9+(i*7%13)*.32
  const x=hitX+cos(a)*v*age
  const y=hitY+(2+sin(a)*v)*age-9*age*age
  const size=chip?.095+.052*(i%4):.096
  if(y<.03||(!chip&&age>.27))continue
  draw(chip?1:7,chip?(i%2?0xa38c71:0x75624f):0xffde90,x,y,hitZ+.31+age*v*.52,size,size*(chip?.74:1.75),size,a+age*7)
 }
}
function ball(draw,x,y,z,rotation){
 draw(1,stone,x,y,z,.54,.51,.55,rotation,rotation*.47)
 draw(1,0x928674,x-.028,y+.094,z+.07,.432,.32,.436,rotation)
}
function engine({draw,still},elapsed,cycle){
 const arrive=still?1:smooth(elapsed/3)
 const x=axleX-4*(1-arrive), y=axleY,z=axleZ
 const swing=smooth((cycle-(20-flight-1.08))/1.08)
 const winch=smooth((cycle-3)/10)
 const after=Math.max(0,cycle-(20-flight))
 const recoil=still?0:sin(after*9.4)*Math.exp(-after*2.7)*(1-smooth(after))
 const angle=.99+(3.72-.99)*winch-(3.72-release)*swing-(release-.99)*smooth(after/.29)-.17*recoil
 const tipX=x+long*cos(angle),tipY=y+long*sin(angle)
 const pinX=x-short*cos(angle),pinY=y-short*sin(angle)
 function beam(c,x0,y0,x1,y1,l,h,d=h){
  draw(0,c,(x0+x1)/2,(y0+y1)/2,z+l,hypot(x1-x0,y1-y0),h,d,atan2(y1-y0,x1-x0))
 }
 // Twin oak trestles, with a braced undercarriage and iron straps.
 for(const side of [-1,1]){
  const l=side*.51
  draw(0,heart,x,.365,z+l,3.98,.25,.225)
  draw(0,sap,x,.497,z+l,3.94,.04,.233)
  for(const s of [-1,1]){
   const foot=x+s*1.35
   beam(side>0?oak:heart,foot,.39,x,y,l,.206)
   beam(iron,foot-.045*s,.465,foot-.159*s,.655,l,.232,.231)
   draw(0,iron,x+s*1.8,.37,z+l,.128,.306,.25)
   draw(0,heart,x+s*1.54,.29,z,.18,.18,1.52)
   if(side>0){
    beam(sap,foot,.41,x,y,l+.109,.042,.024)
    const wheel=x+s*1.54
    for(let i=0;i<8;i++){
     const a=i*PI/4+arrive*15
     draw(0,iron,wheel+.258*cos(a),.292+.258*sin(a),z+.75,.066,.235,.125,a)
     if(i<4)draw(0,oak,wheel,.292,z+.75,.492,.05,.083,a)
    }
    draw(1,brass,wheel,.292,z+.835,.123)
   }
  }
  draw(0,oak,x,1.22,z+l,1.98,.156,.186)
  draw(0,iron,x,y-.02,z+l,.51,.456,.275)
 }
 draw(0,heart,x,y,z,.245,.245,1.62)
 draw(1,brass,x,y,z+.843,.243)
 draw(1,iron,x,y,z+.935,.105)
 // Swinging arm, leather binding and the hinged basket of rubble.
 beam(oak,pinX,pinY,tipX,tipY,0,.196,.24)
 beam(sap,pinX,pinY+.04,tipX,tipY+.04,.121,.046,.023)
 for(const r of [-.89,-.58,.44,1.87,2.095])
  draw(0,iron,x+r*cos(angle),y+r*sin(angle),z,.12,.247,.26,angle)
 const sway=.32*sin(PI*swing)+.53*recoil
 const cx=pinX+.71*sin(sway),cy=pinY-.71*cos(sway)
 for(const s of [-1,1]){
  beam(iron,pinX,pinY,cx+s*.28,cy+.18,.135,.066)
  draw(1,0x908777,cx+s*.133,cy+.2,z,.419,.371,.48)
 }
 draw(0,heart,cx,cy,z,.86,.572,.63)
 for(let i=-1;i<=1;i++)draw(0,oak,cx,cy+i*.168,z+.33,.862,.14,.052)
 for(const s of [-1,1])draw(0,iron,cx+s*.299,cy,z+.369,.09,.592,.062)
 draw(1,brass,pinX,pinY,z+.21,.166)
 // Blue cloth identifies the engine's crew even at phone scale.
 draw(0,0x254588,x,1.671,z+.65,.452,.73,.079)
 draw(0,brass,x,1.673,z+.703,.065,.69,.031)
 draw(0,brass,x,1.77,z+.705,.409,.059,.03)
 // The pouch trails the long arm, whips overhead, then drops empty.
 const slingAngle=-PI/2+.92*winch-(2*PI-loose-PI/2+.92)*smooth((swing-.1)/.9)
 const theta=slingAngle+(1.5*PI-loose)*smooth(after/.51)+recoil*.57
 const bx=tipX+sling*cos(theta),by=tipY+sling*sin(theta)
 for(const s of [-1,1])beam(rope,tipX,tipY,bx+s*.149,by,.047*s,.043)
 draw(0,heart,bx,by-.099,z,.43,.127,.298,theta-PI/2)
 if(cycle>=13&&cycle<20-flight)ball(draw,bx,by,z,theta)
}
