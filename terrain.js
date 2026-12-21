export const usesMasonry=(level,stage)=>level===5||stage===2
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
// Westford starts with an open seam. Keep the route to the gate empty
// and put the bright face at the end of the miner's actual downswing.
function oreSeam(draw,offset=0,fraction=1,region=1){
 const scale=.54+.46*fraction
 const stone=[
  [0x554c42,0x655a4e,0x7d7058],[0x3e5164,0x536473,0x8799a6],
  [0x684338,0x805548,0xb48160],[0x41323c,0x58414b,0x805747],
  [0x423843,0x584b56,0x746777]
 ][region-1]
 const ore=[0xea9725,0xffc448,0xffdf7c]
 for(const [i,x,y,z,w,h,d] of [
  [0,-15.28,.208,.91,1.15,.61,.8],
  [1,-14.99,.16,1.24,.64,.48,.54],
  [2,-15.68,.105,1.23,.57,.292,.42],
  [0,-14.59,.069,1.32,.42,.193,.31],
  [1,-15.41,.066,1.51,.44,.183,.32]
 ]){
  draw(1,stone[i],x+offset,y*scale,z,w*scale,h*scale,d,.29-i*.21,x)
 }
 let nugget=0
 for(const [i,x,y,z,w] of [
  [0,-15.4,.455,.975,.35],
  [1,-15.34,.414,1.09,.304],
  [2,-15.25,.331,1.225,.21],
  [0,-15.17,.257,1.36,.174],
  [1,-15.02,.216,1.455,.136],
  [1,-14.87,.342,1.209,.208],
  [2,-15.64,.209,1.257,.137],
  [1,-15.39,.14,1.531,.141],
  [0,-14.54,.129,1.393,.116]
 ])if(nugget++<fraction*9)draw(1,ore[i],x+offset,y*scale,z,w,w*.81,w*.87,x*2,x)
}
function mine(draw,snow,fraction=1){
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
 // The exposed vein sits on the front edge of the road, under the pick.
 for(let i=0;i<fraction*9;i++){
  const a=rand(i+132)-.5,h=.22+.21*rand(i+46)
  const l=3.97+1.23*a
  m(1,i%2?0x635842:0x736855,1.02+1.55*a,h*.38,l,.51,h,.51,i)
  m(1,i%2?0xd89a35:0xffcd65,1.02+1.55*a,h*.71,l+.09,.21,.128,.21,i)
 }
 // Planked handcart with iron tires and two visible spoked wheels.
 // The cart waits on the gate side, leaving room for the first bowman.
 const cx=-1.52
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
 if(usesMasonry(b.level,b.stage)){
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
 }
 for(let j=left;j<right;j++){
  const v=rand(j+3)
  // Small clusters of cinquefoils along the front lip, clear of the lane.
  if(b.level===1&&v>.72){
   for(let i=0;i<3;i++){
    const x=j+.46*i+.16*rand(j+i),y=.142+.126*rand(i-j),z=3.78-.21*rand(j*7+i)
    draw(0,0x405833,x,y*.5,z,.026,y,.025,.21)
    draw(1,0x809443,x-.055,.093,z,.177,.063,.071,-.41)
    const petal=i===1?0xf7df9d:0xf9f3d9
    for(let n=0;n<5;n++){
     const a=n*Math.PI*.4+j
     draw(1,petal,x+.061*Math.cos(a),y+.061*Math.sin(a),z,.097,.083,.073,a)
    }
    draw(1,0xe39c30,x,y,z+.05,.083,.086,.051)
   }
  }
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
 const red=b.bases?.[1]
 if(!b.pageant&&!b.camp&&red?.mineX&&right>10&&left<18.5){
  const home=red.loads<b.homeLoads
  const leftOver=home?1-red.loads/b.homeLoads:1-(red.loads-b.homeLoads)/b.roadLoads
  if(leftOver>0)oreSeam((i,c,x,y,z,w,h,d,r,a)=>draw(i,c,-x,y,z,w,h,d,-r,-a),16-red.mineX,leftOver)
 }
 if(!b.pageant&&left<-10&&right>-18.5){
  const home=b.homeLoads&&!b.camp?Math.max(0,1-b.extracted/b.homeLoads):1
  if(home>0){
   if(!b.camp)oreSeam(draw,0,home,b.level)
   else mine(draw,snow,home)
  }else if(b.oreLeft)oreSeam(draw,b.mineX+16,b.oreLeft/b.roadLoads,b.level)
 }
}
