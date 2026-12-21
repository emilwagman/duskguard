import * as T from './three.js'

// One ID per soldier, shared across every piece of equipment. Only render
// the central band of the road. The normal scene keeps its hardware MSAA.
export function inkPass(renderer,pools){
 const mask=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const figures=new T.Scene(),edges=new T.Scene()
 const ids=new T.ShaderMaterial({
  vertexShader:`
   attribute float soldier;
   varying float id;
   varying float shade;
   void main(){
    id=soldier/255.;
    shade=clamp(.5-instanceMatrix[3].z*.23,0.,1.);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    gl_Position.y=(gl_Position.y+.125)*1.6;
   }`,
  fragmentShader:`
   varying float id;
   varying float shade;
   void main(){gl_FragColor=vec4(id,shade,0.,1.);}`
 })
 const groups=pools.map((src,i)=>{
  if(i===5||i===7)return null
  const mesh=new T.InstancedMesh(src.geometry,ids,src.instanceMatrix.count)
  const attr=new T.InstancedBufferAttribute(new Uint8Array(src.instanceMatrix.count),1)
  mesh.geometry.setAttribute('soldier',attr)
  mesh.frustumCulled=false
  figures.add(mesh)
  return {src,mesh,attr,start:0}
 }).filter(Boolean)
 const pixel=new T.Vector2()
 const material=new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,
  uniforms:{image:{value:mask.texture},pixel:{value:pixel}},
  vertexShader:`
   varying vec2 at;
   void main(){
    at=uv;
    gl_Position=vec4(position.x,position.y*.625-.125,0.,1.);
   }`,
  fragmentShader:`
   uniform sampler2D image;
   uniform vec2 pixel;
   varying vec2 at;
   float sampleId(vec2 p){return floor(texture2D(image,p).r*255.+.5);}
   void main(){
    vec2 center=texture2D(image,at).rg;
    float c=floor(center.r*255.+.5);
    vec4 n=vec4(sampleId(at+vec2(pixel.x,0.)),sampleId(at-vec2(pixel.x,0.)),
                sampleId(at+vec2(0.,pixel.y)),sampleId(at-vec2(0.,pixel.y)));
    vec4 d=vec4(sampleId(at+pixel),sampleId(at-pixel),
                sampleId(at+vec2(pixel.x,-pixel.y)),sampleId(at+vec2(-pixel.x,pixel.y)));
    float high=max(max(n.x,n.y),max(n.z,n.w));
    float other=max(max(d.x,d.y),max(d.z,d.w));
    float key=max(high,other);
    if(key>253.5 && key>c){
     vec3 rim=key>254.5?vec3(1.,.876,.46):vec3(1.,.347,.147);
     gl_FragColor=vec4(rim,high==key?.98:.56);
    }else if(c>253.5){
     gl_FragColor=vec4(vec3(1.,.87,.55),.09);
    }else if(key>c){
     float weight=dot(step(vec4(c+.5),n),vec4(.25));
     gl_FragColor=vec4(vec3(.032,.025,.065),high>c?.62+.30*weight:.25);
    }else if(c>0.){
     gl_FragColor=vec4(vec3(.182,.162,.245),.32*smoothstep(.35,1.,center.g));
    }else discard;
   }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
 quad.frustumCulled=false
 edges.add(quad)
 let serial=0,id=0,full=false
 return {
  reset(enable){
   full=enable;serial=0
   for(const g of groups)g.mesh.count=0
  },
  begin(u,b,door=0){
   // The silhouette mask has no castle depth. Stop inking behind the arch.
   id=door>.46?0:u===b.selected?255:u===(b.aim?.target??b.marked)?254:full?++serial:0
   // Gatehouses and markers are also batched by actors(). Only include
   // geometry emitted between this fighter's begin and end callbacks.
   if(id)for(const g of groups)g.start=g.src.count
  },
  end(){
   if(!id)return
   for(const {src,mesh,attr,start} of groups){
    const count=src.count-start
    if(!count)continue
    mesh.instanceMatrix.array.set(src.instanceMatrix.array.subarray(start*16,src.count*16),mesh.count*16)
    attr.array.fill(id,mesh.count,mesh.count+count)
    mesh.count+=count
   }
  },
  render(camera){
   if(!groups.some(g=>g.mesh.count))return
   const w=renderer.domElement.width,h=Math.ceil(renderer.domElement.height*.625)
   mask.setSize(w,h)
   pixel.set(1/w,1/h)
   for(const {mesh,attr} of groups){
    mesh.visible=mesh.count>0
    if(!mesh.visible)continue
    const m=mesh.instanceMatrix
    for(const a of [m,attr]){
     a.clearUpdateRanges()
     a.addUpdateRange(0,mesh.count*a.itemSize)
     a.needsUpdate=true
    }
   }
   renderer.setRenderTarget(mask)
   renderer.render(figures,camera)
   renderer.setRenderTarget(null)
   renderer.autoClear=false
   renderer.render(edges,camera)
   renderer.autoClear=true
  }
 }
}

// Units share draw calls with the keep and scenery. Tag only their pieces,
// preserving the landscape's own lighting and the existing depth pass.
export function figureLight(mesh){
 const weight=new T.InstancedBufferAttribute(new Uint8Array(mesh.instanceMatrix.count),1,true)
 weight.setUsage(T.DynamicDrawUsage)
 mesh.geometry.setAttribute('figureWeight',weight)
 mesh.material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float figureWeight; varying float figure;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\nfigure=figureWeight;')
  shader.fragmentShader='varying float figure;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(figure>0.){
    // Cool skylight on caps, warm reflected light on faces. The normal
    // is in camera space, so the highlight stays on the readable edge.
    float key=dot(normal,vec3(-.44,.72,.53));
    float bounce=.105+.405*smoothstep(-.4,.42,key);
    float edge=1.-abs(normal.z);
    float rim=edge*edge*smoothstep(-.12,.64,normal.y-.35*normal.x);
    vec3 dyed=diffuseColor.rgb;
    float pigment=max(dyed.r,max(dyed.g,dyed.b))-min(dyed.r,min(dyed.g,dyed.b));
    vec3 fill=dyed*vec3(1.,1.02,1.08)*(bounce+.20*smoothstep(.04,.26,pigment));
    // Three washes of body colour and a narrow gilt edge. Keep some
    // incident light for fire and changes of season on the same tunic.
    float lit=smoothstep(-.06,.02,key);
    float bright=smoothstep(.64,.72,key);
    vec3 wash=mix(vec3(.48,.50,.66),vec3(1.09,1.03,.96),lit);
    wash+=bright*vec3(.36,.26,.14);
    vec3 paint=dyed*wash*(1.+.33*smoothstep(.04,.26,pigment));
    outgoingLight=mix(outgoingLight+figure*fill,paint,.56*figure);
    outgoingLight+=figure*vec3(.56,.39,.18)*rim;
   }
   #include <opaque_fragment>`)
 }
 return weight
}

// Compose translation, Y then Z Euler rotation and scale directly into
// a column-major instance buffer. The battlefield never rotates parts on X.
export function partMatrix(m,k,x,y,z,w,h,d,r,a){
 const c=Math.cos(r),s=Math.sin(r),ca=a?Math.cos(a):1,sa=a?Math.sin(a):0
 m[k]=ca*c*w;m[k+1]=s*w;m[k+2]=-sa*c*w;m[k+3]=0
 m[k+4]=-ca*s*h;m[k+5]=c*h;m[k+6]=sa*s*h;m[k+7]=0
 m[k+8]=sa*d;m[k+9]=0;m[k+10]=ca*d;m[k+11]=0
 m[k+12]=x;m[k+13]=y;m[k+14]=z;m[k+15]=1
}
