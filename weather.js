// Fixed world coordinates keep the weather planted as the player scouts.
// Each layer drifts independently and the field of play stays in front.
const {sin,cos,PI}=Math
const fract=x=>x-Math.floor(x)
const rand=j=>fract(sin(j*114.817+4.357)*37264.9)
const seeds=Array.from({length:220},(_,j)=>[rand(j),rand(j+237),rand(j+457),rand(j+710)])
const tones=[0x615849,0x596575,0x697780,0x534b4e,0x514259]
function flock({draw,b,focus,width},time){
 const gull=b.level===3
 const wing=gull?0xf9eed6:tones[b.level-1]
 const dir=b.stage%2===0?-1:1
 const count=gull?6:b.level===4?2:4
 const centre=dir*(fract(time/(gull?27:34)+.18+b.stage*.114)*78-39)
 for(let j=0;j<count;j++){
  const [a,c,d]=seeds[j+85]
  const x=centre-dir*(j*.92+a*.65)+.39*sin(time*.8+j)
  if(Math.abs(x-focus)>width*.5+1)continue
  const z=-9-c*6
  const h=5.1+1.16*d+.44*sin(time*.68+j*.52)+.22*cos(time+j)+.25*z
  const size=(gull?.46:.34)*(.64+.42*a)
  const glide=Math.max(0,sin(time*1.63+j*.75))
  const beat=sin(time*(10+2*a)+c*6)*(.74-.65*glide)
  draw(5,tones[b.level-1],x,h,z,.64*size,.19*size,.14,dir*.15)
  for(const s of [-1,1]){
   const angle=.29+beat,tip=angle-.62+.24*glide
   const elbow=x+s*cos(angle)*size*.6,ey=h+sin(angle)*size*.6
   draw(5,wing,(x+elbow)/2,(h+ey)/2,z+.02,.64*size,.15*size,.08,s*angle)
   draw(5,wing,elbow+s*cos(tip)*size*.29,ey+sin(tip)*size*.29,z+.03,.61*size,.089*size,.065,s*tip)
  }
 }
}
export function weather(ctx){
 const {b,draw,width,focus,still,light,quality}=ctx
 if(still)return
 const t=ctx.t
 flock(ctx,t)
 const winter=b.level===2,rain=b.level===4,coast=b.level===3,city=b.level===5
 if(coast)return
 const count=Math.floor((winter?190:rain?155:city?58:36)*(quality<.86?.58:1))
 for(let i=0;i<count;i++){
  const [a,c,d,f]=seeds[i]
  const z=-2.6-5*d
  const rate=rain?.8+.37*f:winter?.092+.066*f:.04+.033*f
  const p=fract(c+t*rate),drift=rain?2.45*p:t*(.33+.36*d)
  const x=fract(a+drift/64)*64-32
  if(Math.abs(x-focus)>width*.5+1.6)continue
  if(rain){
   const y=(1-p)*9
   if(p>.965){
    const splash=(p-.965)*28
    for(const s of [-1,1])draw(5,0xa4a3a0,x+s*.096*splash,.06+.126*sin(splash*PI),-2.85+d*4,.014,.078,.02,-s*.84)
   }else draw(5,0xaaa9a4,x,y,z,.014,.22+.18*d,.018,.266)
  }else if(winter){
   const size=(.03+.048*f)*sin(PI*p)
   draw(5,0xf5f8ff,x+.52*sin(i+t*1.68),8.6*(1-p)+.12*sin(i+t),z,size,size*.84,.03,t+i)
  }else if(city){
   const y=p*6.2
   const size=.07*sin(PI*p)
   draw(7,i%2?0xffc56d:0xf19b51,x+.42*sin(i+t),y,z,size,size*1.6,.035,.61)
   if(i%3===0)light(0xff922c,x+.42*sin(i+t),y,z,size*6)
  }else{
   const size=.18*sin(p*PI)
   draw(3,i%2?0xb99744:0x9a8d44,x+.84*sin(t*1.21+i),6.2*(1-p)+.24*sin(i+t*2),z,size,.07,.092,i+t*2.3,t)
  }
 }
}
