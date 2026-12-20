const palettes=[
 [0x39362b,0x514b3c,0x69634d,0x827760,0x9f9074,0x77813d,0x454e2b],
 [0x2d3539,0x40474c,0x626e74,0x858b8e,0xd4e1e9,0xc0ccd0,0x435345],
 [0x534231,0x6a5941,0x8c7856,0xb19c79,0xd5c4a0,0xab9c53,0x626039],
 [0x302a25,0x463f33,0x605343,0x786952,0x927c5d,0x766839,0x403e2c],
 [0x28272a,0x413b39,0x5c5145,0x7d6a53,0x95836e,0x807340,0x413e28]
]
const wood=0x5a3b24,bark=0x402c20,oak=0x9d7043,iron=0x3c3934
const rand=n=>(Math.sin(n*72.743)*13573.92%1+1)%1
const sides=[-1,1]
function mine(draw,snow){
 const x=-16.36,z=-2.64
 function m(i,c,a,y,l,w,h=w,d=w,r=0,turn=0){
  draw(i,c,x+a,y,z+l,w,h,d,r,turn)
 }
 // Low outcrop and timbered adit. Rail-like skids lead to the wheelbarrow.
 for(let i=0;i<18;i++){
  const a=Math.sin(i*12.7),v=rand(i)
  const h=1.99-Math.abs(a)*1.12+v*.49
  m(1,[0x655f54,0x564f45,0x716753][i%3],1.45*a,h*.38,-.55-v*.4,.81+v*.87,h*1.41,1.3,a*.35,i)
  if(snow)m(1,0xcdd4da,1.45*a,h*.93,-.62-v*.4,.73+v*.39,.29,1.14,a*.27,i)
 }
 m(0,0x1c1917,0,.756,.173,1.22,1.538,.34)
 for(const a of sides){
  m(0,bark,a*.697,.82,.39,.214,1.69,.251,a*.077)
  m(0,oak,a*.671,.792,.524,.096,1.524,.022,a*.077)
  m(0,wood,a*.47,1.381,.538,.137,.557,.14,-a*.861)
  m(0,iron,a*.643,1.661,.574,.061,.23,.041)
  m(0,bark,a*.401,.047,1.04,.104,.09,1.36)
  m(0,wood,a*.986,.526,.161,.14,1.063,.154)
  for(let i=0;i<4;i++)m(0,i%2?oak:wood,a*.928,.165+i*.216,.023,.541,.205,.135)
 }
 m(0,wood,0,1.665,.406,1.91,.236,.297)
 m(0,oak,0,1.744,.556,1.926,.049,.043)
 if(snow)m(0,0xe3e6e2,0,1.814,.398,1.937,.088,.364)
 for(let i=0;i<11;i++){
  const a=-1.24+rand(i+8)*.72, h=.176+rand(i+11)*.39
  m(1,i%2?0x635842:0x736855,a,h*.43,.89+rand(i)*.35,.383,h,.307,i)
  m(1,i%2?0xb6893d:0xcfa24d,a,h*.79,1.04+rand(i)*.35,.178,.135,.145,i)
 }
 // Planked handcart with iron tires and two visible spoked wheels.
 const cx=1.343
 m(0,bark,cx,.364,1.611,1.42,.154,.731)
 for(let j=0;j<3;j++)m(0,j%2?wood:oak,cx,.468+j*.143,1.624,1.072+j*.075,.135,.698)
 for(const a of sides){
  m(0,iron,cx+a*.377,.598,1.991,.051,.445,.069)
  m(0,bark,cx+.799,.381,1.612+a*.231,.868,.079,.086,-.113)
  const wx=cx+a*.412
  for(let j=0;j<10;j++){
   const r=j*Math.PI/5
   m(0,iron,wx+.257*Math.sin(r),.296+.257*Math.cos(r),2.021,.18,.056,.076,-r)
   if(j%2===0)m(0,wood,wx+.124*Math.sin(r),.296+.124*Math.cos(r),2.024,.049,.27,.055,-r)
  }
  m(1,oak,wx,.295,2.053,.145)
 }
 for(let i=0;i<9;i++){
  const a=rand(i+32)-.5
  m(1,i%3?0x7f6d50:0xd9a349,cx+a,.916-Math.abs(a)*.147,1.526+rand(i)*.325,.273,.207,.31,i)
 }
}
export function terrain({draw,b,t,focus,width,height,light}){
 const [dark,ink,mid,brick,cap,leaf,moss]=palettes[b.level-1]
 const left=Math.floor(focus-width*.5)-3,right=Math.ceil(focus+width*.5)+3
 const snow=b.level===2,ruin=b.level===4,coast=b.level===3,city=b.level===5
 draw(0,dark,0,-10,0,120,19.5,8)
 draw(0,mid,0,-.17,0,120,.31,8.35)
 // A rough stone retaining wall separates the packed road from the ravine.
 for(let j=Math.floor(left/1.53);j<=Math.ceil(right/1.53);j++){
  const x=j*1.53,v=rand(j+1)
  draw(0,v>.62?brick:mid,x,-.16,4.145,1.509,.301,.538)
  draw(0,cap,x,-.038,4.163,1.519,.071,.559)
  for(let row=0;row<5;row++){
   const c=rand(j*4+row),wobble=.07*c
   draw(0,row>=3?dark:c>.75?mid:c>.25?ink:dark,x+(row%2)*.717,-.592-row*.58,4.036+wobble,1.506,.564,.322,.008-c*.016)
  }
  if(j%4===0){
   draw(0,ink,x,-3.04,4.35,1.146,5.793,.752)
   draw(0,brick,x,-.311,4.492,1.35,.203,.91)
   draw(0,mid,x,-.53,4.414,1.24,.214,.873)
   if(city){
    for(let i=0;i<5;i++)draw(0,i%2?ink:mid,x,-.89-.63*i,4.421,1.165,.599,.76)
    draw(0,cap,x,-.743,4.445,1.282,.124,.794)
   }else for(let a of sides){
    draw(0,bark,x+a*.84,-1.167,4.347,.243,2.144,.247,-a*.708)
    draw(0,wood,x+a*.69,-2.61,4.546,.194,4.279,.231)
    draw(1,iron,x+a*.68,-1.235,4.671,.151)
   }
  }
  if(snow){
   for(let k=0;k<5;k++){
    const u=rand(k+j)
    draw(2,k%2?cap:leaf,x+u-.5,-.05-u*.278,4.44,.062+.087*u,.69*u,.137,Math.PI)
   }
  }else if(v>.44)for(let k=0;k<4;k++){
   draw(1,k%2?moss:leaf,x+.214*Math.cos(k*3.91),-.176-k*.199,4.417,.42-k*.05,.273,.231,k)
  }
 }
 // Split oak posts and rails. Broken runs leave the painted valley visible.
 for(let j=Math.floor(left/2.42);j<=Math.ceil(right/2.42);j++){
  const x=j*2.42
  if(Math.abs(x)>19||Math.abs(x+16)<2||rand(j+47)>.83)continue
  const height=.825+rand(j)*.226
  if(city){
   draw(0,mid,x,.544,-3.793,.375,1.117,.423)
   draw(0,cap,x,1.075,-3.793,.502,.123,.515)
   draw(1,brick,x,1.273,-3.793,.32)
   if(rand(j+48)<=.83&&Math.abs(x+2.42)<=19&&Math.abs(x+18.42)>2){
    draw(0,brick,x+1.21,.257,-3.79,2.4,.51,.38)
    draw(0,cap,x+1.21,.53,-3.79,2.47,.078,.423)
    draw(0,iron,x+1.21,.806,-3.79,2.45,.072,.089)
    for(let k=1;k<7;k++)draw(0,iron,x+k*.344,.727,-3.79,.042,.41,.057)
   }
   continue
  }
  draw(0,wood,x,height*.446,-3.793,.162,height,.198,rand(j)*.11-.055)
  draw(0,snow?cap:oak,x,height*.921,-3.793,.178,.073,.214)
  if(Math.abs(x+2.42)<=19&&rand(j+48)<=.83&&Math.abs(x+18.42)>2)for(let k=0;k<2;k++){
   const broken=ruin&&rand(j+k)>.56
   if(coast){
    for(let n=0;n<6;n++){
     const a=(n+.5)/6
     draw(6,0xb19868,x+2.42*a,.44+.32*k-.209*Math.sin(Math.PI*a),-3.78,.057,.434,.062,Math.PI/2-.273*Math.cos(Math.PI*a))
    }
    draw(6,0xbda577,x,.62+k*.128,-3.793,.229,.077,.244)
    continue
   }
   draw(0,k?wood:bark,x+(broken?.622:1.209),.314+k*.325,-3.674,broken?1.31:2.494,.117,.099,broken?-.261:.032*Math.sin(j))
  }
 }
 for(let j=left;j<right;j++){
  const v=rand(j+3)
  for(let k=0;k<4;k++){
   const x=j+rand(j*4+k)
   draw(1,k%2?mid:brick,x,.017,-3.568+7.13*rand(j*6+k),.076+v*.19,.041,.087)
   for(let a of sides){
    const zz=a*(3.28+rand(j+k)*.717)
    draw(2,k%3?moss:leaf,x,.063,zz,.097,(snow?.12:.235)+rand(k+j)*.241,.111,Math.sin(t*1.21+j)*.138+k*.19)
    if(v>.63&&k<2)draw(1,k?cap:mid,x,.051,zz,.27,.17,.245,k)
   }
  }
 }
 if(left<-13&&right>-18.5)mine(draw,snow)
 // Guide lamps mark the last approach to either gate. The top rail sits
 // behind the marching ranks and leaves the combat plane clear.
 for(const a of sides){
  const x=a*12.101,z=-3.662
  if(x<left||x>right)continue
  draw(0,bark,x,1.091,z,.137,2.232,.183)
  draw(0,wood,x-a*.211,2.032,z,.84,.115,.133)
  draw(0,wood,x-a*.213,1.82,z,.098,.583,.123,-a*.786)
  draw(0,iron,x-a*.492,1.901,z,.028,.29,.035)
  draw(2,iron,x-a*.492,1.779,z,.348,.18,.31)
  draw(6,iron,x-a*.492,1.43,z,.293,.074,.282)
  draw(6,b.level>=4?0xfead50:0xa27d4b,x-a*.492,1.577,z,.211,.242,.212)
  if(b.level>=4)light(0xff9a32,x-a*.492,1.574,z+.23,1.55+.079*Math.sin(t*7))
  if(snow)draw(0,cap,x-a*.211,2.109,z,.87,.073,.151)
 }
 // Restrained weather, sparse enough to preserve fighters' outlines.
 const count=snow?56:ruin?35:10
 for(let j=0;j<count;j++){
  const p=(rand(j)+t*(snow?.073:ruin?.37:.041))%1
  const x=focus+width*(((rand(j+53)+t*.008)%1)-.5)
  const y=height*((1-p)*.71-.104)
  if(snow)draw(1,0xe1e6e5,x+.269*Math.sin(j+t),y,j%4?-2:3.5,.052,.054,.047)
  else if(ruin)draw(0,0x929699,x+p*.92,y,-3,.014,.235,.018,.202)
  else if(b.level===1)draw(1,j%2?leaf:moss,x+.6*Math.sin(j+t),y,-3,.121,.046,.069,t+j,t)
 }
}
