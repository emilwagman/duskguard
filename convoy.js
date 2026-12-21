import {winterEscort,wagonPosition} from './orders.js'
// The last wagon takes 34 seconds to reach the west gate after the horn.
// Wheel rotation and foot placement depend on distance, including in review.
const {sin,cos,PI}=Math
const sides=[-1,1]
const wood=0x774629,oak=0xab713c,iron=0x3e3930,hide=0x503222
export function journey(arms){
 const units=[1,3,2,4,1,3].map((type,i)=>({
  side:1,type,hp:100,max:100,range:1,walk:0,moving:true,x:-17-i*1.6,z:i%2?-.83:.43
 }))
 return {stage:15,level:5,order:2,arms,units,bases:[],shots:[],time:0,pageant:true}
}
export function march(b,t){
 b.time=t
 const front=-10+t*1.45
 b.units.forEach((u,i)=>{
  u.x=front-(i<2?1.87+i*1.6:10.98+(i-2)*1.61)
  u.walk=t*7
 })
 return front
}
// The rescued miner carries the same lamp when she leads the convoy.
export function nell(ctx,u,p){
 const age=ctx.still||u.saluteAt==null?0:ctx.t-u.saluteAt
 const lift=age>0?Math.min(1,age*2,Math.max(0,2.4-age)):0
 wagon(ctx,p.x,0,p.z,1,p.facing,0,false,{lift,breath:ctx.still?0:.026*sin(ctx.t*3)})
}
function wagon({draw,light},x,y,z,scale,dir,travel,pale=false,standing=null){
 const step=travel*PI*2/1.49
 const rock=standing?.breath??sin(2*step)*.022
 const paint=c=>pale?({[iron]:0x6a7283,[wood]:0x846d58,[hide]:0x60534c}[c]||c):c
 function part(i,c,a,h,l,w,d=w,q=w,r=0,turn=0){
  draw(i,paint(c),x+dir*a*scale,y+h*scale,z+l*scale,w*scale,d*scale,q*scale,dir*r,turn*dir)
 }
 function rod(c,a,h,b,k,l,d){
  part(6,c,(a+b)*.5,(h+k)*.5,l,d,Math.hypot(a-b,h-k)+.03,d,-Math.atan2(b-a,k-h))
 }
 function lamp(a,h,l){
  part(0,0xffd769,a,h,l,.242,.356,.24)
  part(2,iron,a,h+.24,l,.399,.18,.4)
  part(0,iron,a,h-.19,l,.31,.06,.27)
  for(const s of sides)part(0,iron,a+s*.126,h,l+.12,.028,.372,.03)
  const size=scale*(1.9+.11*sin(step*2.3))
  light(0xff982f,x+dir*a*scale,y+h*scale,z+(l+.29)*scale,size)
  light(0xffca70,x+dir*a*scale,y+h*scale,z+(l+.31)*scale,.51*size)
 }
 // Nell, in a madder wool hood and a miner's leather apron.
 const hip=1.97+rock,hood=0x923c24
 for(const s of sides){
  const phase=step+(s<0?PI:0),swing=Math.max(0,sin(phase))
  const ankle=standing ? .18*s : .368*cos(phase),heel=.089+.16*swing
  rod(hide,.06,.94,ankle*.52+.096,.54+swing*.11,s*.102,.176)
  rod(iron,ankle*.52+.096,.54+swing*.11,ankle,heel,s*.102,.147)
  part(0,hide,ankle+.079,heel,s*.102,.345,.165,.22,-swing*.27)
 }
 part(2,hood,-.02,1.01+rock,0,.72,1.23,.574,-.07)
 part(1,0x855536,.04,1.34+rock,0,.48,.69,.478)
 part(6,hide,.05,1.16+rock,0,.51,.099,.46)
 part(1,hood,-.022,hip-.038,0,.539,.647,.523)
 part(1,0xd39871,.139,hip-.05,.054,.338,.392,.31)
 part(1,0x44291d,.21,hip-.017,.202,.048)
 part(1,hood,.022,hip+.145,.014,.512,.201,.49,-.094)
 part(1,0xe6bc7b,.069,1.656+rock,.039,.607,.262,.567)
 const hand=.655+.088*cos(step),lift=1.59+rock+.073*sin(step)+.64*(standing?.lift||0)
 rod(hood,.068,1.56+rock,hand*.44,1.24+.52*(standing?.lift||0),.25,.185)
 rod(hide,hand*.44,1.24+.52*(standing?.lift||0),hand,lift,.25,.15)
 rod(hood,.046,1.54+rock,-.14-.21*cos(step),1.04,-.2,.195)
 part(1,0xe1aa82,hand,lift,.25,.172)
 const cord=.094*sin(step-.38)
 rod(iron,hand,lift,hand+cord,lift-.24,.25,.036)
 lamp(hand+cord,lift-.55,.25)
 if(standing&&!standing.escort)return
 // The draft ox walks in diagonal pairs. A rigid yoke connects both shafts.
 const ox=-5.56
 for(const s of sides)for(const fore of sides){
  const ph=travel*2*PI/1.82+(fore<0?PI:0)+(s<0?PI*.77:0)
  const a=ox+fore*.72,l=s*.33,foot=a+(standing?.12*s:.439*cos(ph)),up=.082+(standing?0:.145*Math.max(0,sin(ph)))
  const joint=(a+foot)*.5+fore*.086
  rod(wood,a,1.14,joint,.56,l,.23)
  rod(0xe4c89e,joint,.56,foot,up,l,.147)
  part(0,iron,foot+.034,up,l,.236,.153,.201)
 }
 part(1,wood,ox,1.31+rock,0,2.38,1.26,1.21)
 part(1,hide,ox+.81,1.43+rock,0,.99,1.22,1.14)
 part(1,0xc0864e,ox+1.29,1.31+rock*2,0,.786,.815,.784,-.31)
 part(1,0xc79570,ox+1.61,1.067+rock*2,0,.46,.353,.59)
 part(1,iron,ox+1.432,1.42+rock*2,.329,.099)
 for(const s of sides){
  rod(0xe4d6af,ox+1.14,1.57,ox+1.44,1.84,s*.34,.113)
  part(3,0xf4e5bb,ox+1.53,1.94,s*.36,.116,.34,.12,-.54)
  rod(wood,ox+.42,1.47,ox-2.27,.82,s*.55,.104)
 }
 part(0,oak,ox+.56,1.895+rock,0,.251,.161,1.64)
 rod(hide,ox-1,1.64,ox-1.42,.746+.1*sin(step),0,.072)
 // Oak boards, canvas flour sacks, twisted ties and iron wheel rims.
 const cart=ox-2.95
 part(0,hide,cart,.71,0,2.74,.224,1.35)
 for(let j=0;j<7;j++){
  const a=cart+(j%3-1)*.706,h=1.27+Math.floor(j/3)*.361
  part(1,j%2?0xe5ca94:0xc9a475,a,h,j%2?-.19:.11,.895,.801,.946,j*.33)
  part(2,0xc19b63,a+.065,h+.41,.11,.251,.225,.29)
 }
 for(let j=0;j<3;j++)part(0,j%2?wood:oak,cart,.872+j*.195,0,2.69,.176,1.377)
 for(const s of sides){
  part(0,hide,cart+s*1.202,1.095,.712,.104,.834,.11)
  const cx=cart+s*.81
  for(let i=0;i<14;i++){
   const a=travel/.508+i*PI/7
   part(0,iron,cx+.508*sin(a),.542+.508*cos(a),.785,.243,.068,.135,-a)
   if(!(i%2))part(0,oak,cx+.24*sin(a),.542+.24*cos(a),.793,.063,.502,.087,-a)
  }
  part(1,iron,cx,.542,.843,.209)
 }
 part(0,hide,cart-1.16,1.85,.56,.091,1.42,.072)
 lamp(cart-1.16,2.455,.564)
}
export function convoy(ctx){
 const {b,still,focus,width,draw,light}=ctx
 if(b.pageant){
  const x=-10+b.time*1.45
  town(ctx,x)
  wagon(ctx,x,0,.32,1,1,b.time*1.45)
  for(let j=-5;j<=6;j++){
   const a=3.45*j
   draw(0,hide,a,.638,-3,.107,1.29,.116)
   draw(2,iron,a,1.39,-3,.35,.23,.39,PI)
   if(x<a)continue
   draw(7,0xffd16a,a,1.69,-3,.193,.48+.079*sin(j+9*b.time),.22,.16)
   light(0xff9023,a,1.74,-2.66,1.92)
  }
 }else if(b.stage===5&&!b.watch){
  pass(ctx)
  if(winterEscort(b)&&Math.abs(-13.1-focus)<width*.5+1){
   const paint=b.waiting?0xff6935:b.time-(b.wagonWait||0)>=83.1?0x467ada:0xe9b754
   draw(0,wood,-13.1,2.52,-7.76,.083,2.17,.085)
   draw(5,paint,-12.69,3.19,-7.75,.79,.51,.092)
   draw(5,0xffefbf,-12.8,3.19,-7.68,.083,.51,.046)
   draw(5,0xffefbf,-12.69,3.19,-7.68,.79,.083,.046)
  }
  const x=wagonPosition(b)
  if(x==null)return
  const at=still?0:b.time-(b.wagonWait||0)
  if(Math.abs(x+2-focus)>width*.5+4)return
  // Project a more distant trail onto the snow slope behind the battlefield.
  const y=1.44
  wagon(ctx,x,y,-7.3,.49,-1,at*40/34/.49,true,b.waiting?{escort:true,lift:1,breath:still?0:.02*sin(ctx.t*3)}:null)
 }
}

// A snow-covered crossing links the uphill watchtower to the west gate.
// The deck stays at wheel height throughout the march and when seeking.
export function pass({draw,focus,width}){
 const left=Math.floor((focus-width/2)/3.2)-1,right=Math.ceil((focus+width/2)/3.2)+1
 for(let i=left;i<=right;i++){
  const x=i*3.2
  draw(0,0x94a1af,x,1.31,-7.3,3.21,.146,.91)
  draw(0,0xdbe2e8,x,1.411,-7.3,3.21,.073,.99)
  for(const s of sides){
   draw(0,0x929eac,x+s*1.52,-.274,-7.28,.18,3.18,.76)
   draw(0,0x9499a2,x+s*1.12,.93,-7.16,1.148,.127,.48,-s*.55)
  }
  const rise=Math.min(1,Math.max(0,(Math.abs(x)-6)*.14))
  draw(1,0xc8d3df,x,-1.48+rise*.79,-6.49,6.12,2.74+1.6*rise,2.46,.059*sin(i*3))
  draw(1,0xe0e7eb,x,-1.65+rise*.65,-5.51,6.37,2.52+1.54*rise,2.42,.091*cos(i*4))
 }
}
function town({draw,light},front){
 // The town lights up from west to east as Nell arrives.
 for(let i=0;i<6;i++){
  const x=9.6+i*3.28,h=[2.6,3.7,3.1,4.35,3.82,3][i],z=-5.4-(i%2)*.74
  const lit=front>x-3
  draw(0,i%2?0xa57a5a:0xc9a681,x,h/2-.17,z,3.14,h+.34,2.44)
  draw(0,wood,x,h*.55,z+1.25,3.22,.13,.115)
  draw(0,hide,x,h,z+1.25,3.22,.14,.138)
  for(const s of sides){
   draw(0,wood,x+1.47*s,h*.5,z+1.25,.148,h,.17)
   draw(0,wood,x+s*.788,h*.77,z+1.26,.105,h*.61,.154,s*.82)
   draw(0,i%2?0x4c4347:0x7f4530,x+.84*s,h+.72,z,2.58,.22,2.94,-s*.727)
   draw(0,hide,x+s*.42,h*.786,z+1.29,.523,.683,.084)
   draw(5,lit?0xffcc79:0x453533,x+s*.42,h*.786,z+1.34,.4,.539,.05)
   if(lit)light(0xff994b,x+s*.42,h*.786,z+1.44,1.75)
   draw(0,wood,x+s*.42,h*.786,z+1.39,.041,.59,.049)
  }
  for(let k=0;k<8;k++){
   draw(0,i%2?0xb69b77:0xb9956c,x,h+.094+k*.184,z,3.19-k*.389,.19,2.45)
  }
  draw(0,hide,x,.745,z+1.31,.895,1.49,.14)
  draw(0,0x665045,x-.94,h+1.11,z-.31,.429,1.07,.46)
 }
}
