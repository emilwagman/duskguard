// Low silhouettes at the valley rim. Their parallax is slower than the road.
const colors=[
 [0x363e2e,0x64594a,0x8c785a,0xbca987],
 [0x374858,0x536471,0x838888,0xc0caca],
 [0x5d4c40,0x8b684d,0xc6946f,0xe0c69e],
 [0x2d2926,0x4a423b,0x63544a,0x88735c],
 [0x222836,0x3e4148,0x6b5750,0x9e8367]
]
const {sin,cos,PI}=Math
const sides=[-1,1]
export function landmarks({draw,b,t,focus,width}){
 const [shade,wall,roof,stone]=colors[b.level-1]
 const scroll=focus*.46
 const snow=b.level===2
 const lit=b.level>=4
 const hearth=lit?0xf9bd68:shade
 // Birds stay on the distant plane, where the sea breeze carries them past
 // the anchored cogs. Vary wing phase to keep the flock out of lockstep.
 if(b.level===3||b.level===1){
  const count=b.level===3?6:3
  const x=((t*.69+34)%60)-30
  for(let i=0;i<count;i++){
   const h=7.21+sin(t*.71+i*1.35)*.48+cos(i*12.98)*1.21
   const wing=.095+.18*cos(t*5+i*4)
   for(const a of sides)beam(shade,x-1.08*i,h,x-1.08*i+.17*a,h+wing,.056,-1.7)
  }
 }
 // The renderer scales parts on this plane. Compensating for it here keeps
 // mill sails touching their axle and roofs aligned with the nearest wall.
 function piece(i,c,x,y,w,h=w,d=w,l=0,r=0,a=0){
  if(Math.abs(x+scroll-focus)>width*.5+3)return
  draw(i,c,x+scroll,y,-8.4+l,w/.76,h,d,r,a)
 }
 function block(c,x,y,w,h,z=0,d=.72,r=0){piece(0,c,x,y,w,h,d,z,r)}
 function beam(c,x,y,xx,yy,w=.092,z=.53){
  const dx=xx-x,dy=(yy-y)*.51
  block(c,(x+xx)/2,(y+yy)/2,Math.hypot(dx,dy)+.04,w,z,w,Math.atan2(dy,dx))
 }
 function hamlet(x,h=2.1,w=2.24){
  block(wall,x,h*.5-.38,w,h+.75)
  const roofline=snow?stone:roof
  for(const a of sides){
   beam(roofline,x,h+1.12,x+a*w*.57,h,.314,.44)
   block(shade,x+a*w*.239,h*.58,.22,.511,.379,.072)
   if(lit)block(hearth,x+a*w*.239,h*.59,.092,.238,.428,.035)
   block(shade,x+a*w*.414,h*.5,.073,h,.402,.047)
   beam(shade,x+a*w*.399,h*.91,x+a*w*.278,h*.69,.077,.456)
  }
  block(shade,x,h*.3,.304,.923,.41,.094)
  block(wall,x,h+.334,w*.61,.764)
  block(wall,x+w*.31,h+.764,.26,1.34)
  block(shade,x+w*.31,h+1.431,.32,.195)
  block(shade,x,h-.039,w*1.07,.127,.505,.12)
  block(roofline,x,h-.014,w*1.14,.097,.575,.09)
  if(lit)block(hearth,x,h+.443,.102,.164,.391,.038)
 }
 function bell(x,h,w=1.44){
  block(wall,x,h*.5-.5,w,h+1)
  block(shade,x,h-.18,w*1.17,.23)
  for(const a of sides)block(shade,x+a*w*.19,h-.642,w*.165,.612,.394,.071)
  piece(2,snow?stone:shade,x,h+.741,w*1.61,1.918,1.74)
  block(shade,x,h+1.878,.053,.722)
  block(shade,x,h+2.005,.34,.078)
 }
 function tower(x,h,broken=false){
  block(wall,x,h*.5-.36,1.76,h+.73)
  block(shade,x,h-.099,1.914,.371)
  for(let j=-1;j<2;j++)if(!broken||j!==0)block(wall,x+.69*j,h+.25,.398,.58)
  block(shade,x,h-.796,.121,.582,.39,.066)
  block(roof,x,h-.315,1.84,.089,.415,.088)
  for(const a of sides){
   block(shade,x+a*.56,h-.832,.101,.527,.439,.061)
   if(lit)block(hearth,x+a*.56,h-.81,.059,.361,.479,.03)
   for(let j=0;j<4;j++)block(roof,x+a*.798,h-.61-j*.36,.159,.149,.397,.061)
  }
  if(!broken){
   block(shade,x,h+.881,.063,1.73)
   block(b.level===5?0x742f2c:roof,x+.391,h+1.417,.79,.454,0,.065,sin(t*2)*.046)
  }
 }
 function rise(x,y){
  for(let j=0;j<5;j++){
   const p=(j*.2+t*.18)%1
   const r=.124+.304*Math.sin(PI*p)
   piece(1,j>2?wall:shade,x+1.51*p*p,y+p*2.15,r,r*1.711,.395,-.41)
  }
 }
 function windmill(x,h){
  block(wall,x,h*.5-.36,1.61,h+.75)
  piece(2,shade,x,h+.73,2.14,1.77,1.93)
  for(let j=0;j<4;j++){
   const a=t*.389+PI*.5*j
   beam(shade,x,h,x+cos(a)*1.46,h+sin(a)*2.86,.107,1.02)
   block(stone,x+cos(a)*.964-sin(a)*.107,h+sin(a)*1.886+cos(a)*.204,.862,.467,1.06,.083,a)
   for(let k=0;k<4;k++){
    const d=.55+.279*k
    block(roof,x+cos(a)*d-sin(a)*.107,h+(sin(a)*d+cos(a)*.107)/.51,.039,.517,1.127,.075,a)
   }
  }
  piece(1,shade,x,h,.287,.55,.31,1.17)
 }
 function bridge(x){
  for(let j=-2;j<3;j++){
   const dx=x+j*2.5
   block(wall,dx,.597,.425,2.646)
   if(j===2)break
   block(wall,dx+1.25,2.135,2.56,.498)
   for(let k=0;k<6;k++){
    const a=PI*k/6,v=a+PI/6
    beam(shade,dx+1.25+cos(a)*1.103,.742+sin(a)*1.154,dx+1.25+cos(v)*1.103,.742+sin(v)*1.154,.258,.321)
   }
  }
 }
 function cog(x,y){
  block(shade,x,y,3.911,.743)
  block(roof,x,y+.34,3.89,.121,.377,.051)
  for(const a of sides)beam(shade,x+1.49*a,y,x+2.123*a,y+.743,.312,.317)
  for(let j=0;j<2;j++){
   const px=x-.57+j*1.32
   const h=3.923-j*.89
   block(shade,px,y+h*.48,.096,h)
   block(roof,px,y+h*.789,1.693,.092)
   for(let i=0;i<5;i++){
    const yy=y+h*(.364+i*.09),bulge=sin(PI*i/4)*.155
    block(stone,px+bulge,yy,1.316,h*.098,0,.108)
    block(roof,px+bulge-.628,yy,.077,h*.098,.084,.037)
   }
   block(roof,px+.28,y+h-.122,.52,.193,.085,.081,sin(t*4)*.071)
   block(shade,px,y+h*.547,.078,h*.464,.095,.07)
   beam(wall,px,y+h*.931,x+(j?1.831:-1.813),y,.042)
  }
 }
 switch(b.stage){
  case 1:hamlet(-8,1.77);windmill(-4.3,2.87);hamlet(6,1.62);break
  case 2:bridge(-3);hamlet(3,1.72);break
  case 3:hamlet(-6);bell(-3,3.344);hamlet(-.89,1.906);windmill(8,2.72);break
  case 4:hamlet(-8,2.36);hamlet(-5,1.81);hamlet(4);break
  case 5:bell(-5,3.618);hamlet(-3,1.861);hamlet(4,1.61);rise(4.611,2.965);break
  case 6:tower(-6,4.244);block(wall,-3,1.115,5.25,2.564);tower(0,3.972);break
  case 7:cog(-4,.821);cog(9,.172);break
  case 8:windmill(-5,3.034);hamlet(-7.811,1.41);hamlet(5,2.7);break
  case 9:cog(-6,.231);cog(4,1.046);tower(-1.442,2.788);break
  case 10:hamlet(-6,1.674);rise(-6.31,2.368);tower(4,2.51,true);break
  case 11:tower(-7,3.211,true);rise(-7,3.23);hamlet(-4,1.823);rise(-4.11,2.829);break
  case 12:tower(-7,3.217,true);block(wall,-4,1,5,2.415);tower(-1,4.188);rise(3,1.087);rise(4,1.771);break
  case 13:bridge(-4);tower(2,3.927);hamlet(5,1.93);break
  case 14:hamlet(-9,2.422);bell(-6.783,3.694);hamlet(-4.43);hamlet(2);bell(4,3.031);break
  case 15:tower(-8,3.7);tower(-4,4.991);bell(1,3.267);tower(6,4.453);block(wall,-1,1.062,15,2.693,-.61);break
 }
}
