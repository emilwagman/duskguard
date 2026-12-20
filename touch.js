// Some mobile browsers recognise a double tap even on a disabled button,
// or when the first tap replaced a menu. Catch it before native magnification.
export function installTouchGuard(doc=document) {
 let last=null, start=null
 const options={capture:true, passive:false}
 const button=el=>el?.closest?.('button,a[href]')
 const clear=()=>{last=start=null}
 doc.addEventListener('touchstart',event=>{
  if(event.touches.length!==1){clear();return}
  const t=event.touches[0]
  start={x:t.clientX,y:t.clientY,id:t.identifier,control:button(event.target)}
 },options)
 doc.addEventListener('touchmove',event=>{
  if(event.touches.length>1){
   clear()
   if(event.cancelable)event.preventDefault()
   return
  }
  const t=event.touches[0]
  if(start&&t&&Math.hypot(t.clientX-start.x,t.clientY-start.y)>12)clear()
 },options)
 doc.addEventListener('touchcancel',clear,options)
 doc.addEventListener('touchend',event=>{
  const origin=start,t=event.changedTouches[0]
  start=null
  if(!origin||!t||t.identifier!==origin.id||event.touches.length)return
  const x=t.clientX,y=t.clientY,now=event.timeStamp
  if(Math.hypot(x-origin.x,y-origin.y)>12)return
  const rapid=last&&now-last.time<450&&Math.hypot(x-last.x,y-last.y)<60
  last={x,y,time:now}
  if(!rapid||!event.cancelable||event.defaultPrevented)return
  event.preventDefault()
  // Cancelling touchend also suppresses the compatibility click. Forward
  // exactly one button activation. Canvas and minimap use pointer events.
  const el=origin.control
  if(el&&!el.disabled&&el.isConnected&&button(doc.elementFromPoint(x,y))===el)el.click()
 },options)
 for(const name of ['dblclick','gesturestart','gesturechange','gestureend']){
  doc.addEventListener(name,event=>{if(event.cancelable)event.preventDefault()},options)
 }
}
