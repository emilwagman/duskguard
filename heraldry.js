// A charge consists of strokes shared between the embroidered UI preview
// and the small pieces of geometry on each tower and shield.
const cross=[[0,-.7,0,.7],[-.65,.23,.65,.23]]
const peak=[[-.65,-.1,0,.5],[0,.5,.65,-.1]]
const saltire=[[-.57,-.56,.57,.56],[-.57,.56,.57,-.56]]
const lozenge=[[-.52,0,0,.67],[0,.67,.52,0],[.52,0,0,-.67],[0,-.67,-.52,0]]
const crown=[[-.58,.4,-.42,-.33],[-.42,-.33,.42,-.33],[.42,-.33,.58,.4],[-.58,.4,-.24,0],[-.24,0,0,.54],[0,.54,.24,0],[.24,0,.58,.4]]
export const liveries=[
 ['Westford',0x1b4085,0x2858a1,0xf5c86c,cross],
 ['Forester',0x155f57,0x1a8375,0xffdb82,[...peak,...peak.map(([x,y,a,b])=>[x,y-.5,a,b-.5])]],
 ['Frostwatch',0x284f86,0x4077b4,0xe3f6ff,saltire],
 ['Tidehaven',0x0b577c,0x008db1,0xffe6aa,[[0,-.69,0,.67],[-.36,.41,.36,.41],[-.6,-.19,0,-.64],[0,-.64,.6,-.19]]],
 ['Iron Hill',0x353853,0x59607c,0xffbb60,lozenge],
 ['Royal guard',0x413280,0x6448a1,0xffdd85,crown],
 ['High marshal',0x112f59,0x1b5083,0xffde74,[...crown,[-.3,-.6,.3,-.6]]],
 ['Oathkeeper',0x203539,0x385358,0xf1fffc,[...lozenge,[0,.58,0,-.58]]]
].map(([name,coat,silk,metal,lines])=>({name,coat,silk,metal,lines}))
export function collection(best){
 const levels=['West March','Northern Passes','Southern Coast','Borderlands','Capital']
 const stars=levels.map((_,i)=>[1,2,3].reduce((n,j)=>n+(best[i*3+j]?.stars||0),0))
 const total=stars.reduce((a,b)=>a+b),seals=Object.values(best).filter(v=>v.oath).length
 return ['Founding colors',...levels.map((name,i)=>name+' · '+stars[i]+'/9 ★'),total+'/45 stars',seals+'/15 seals'].map((detail,i)=>({
  ...liveries[i],detail,available:i===0|| (i===6?total===45:i===7?seals===15:stars[i-1]===9)
 }))
}
export function emblem(index){
 const {coat,metal,lines}=liveries[index]
 const color=n=>'#'+n.toString(16).padStart(6,'0')
 return '<svg aria-hidden="true" viewBox="0 0 48 56"><path fill="'+color(coat)+'" stroke="'+color(metal)+'" stroke-width="2" d="M3 5 Q24 -1 45 5V24 Q45 43 24 54 Q3 43 3 24Z"/><path d="M24 3V52Q43 41 43 24V6Z" fill="#0002"/><g transform="translate(24,25)scale(21,-21)" fill="none" stroke="'+color(metal)+'" stroke-width=".138" stroke-linecap="square">'+lines.map(([x,y,a,b])=>'<path d="M'+x+' '+y+' L'+a+' '+b+'"/>').join('')+'</g></svg>'
}
export function embroider(part,arms,x,y,z,size){
 for(const [x0,y0,x1,y1] of arms.lines){
  const dx=x1-x0,dy=y1-y0
  part(0,arms.metal,x+(x0+x1)*size*.5,y+(y0+y1)*size*.5,z,size*(Math.hypot(dx,dy)+.085),size*.164,.029,Math.atan2(dy,dx))
 }
}
