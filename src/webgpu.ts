import { WebGPURenderer, DataTexture, FloatType, RGBAFormat, StorageBufferAttribute } from 'three/webgpu'
import { Fn, instanceIndex, storage, texture, wgsl, wgslFn } from 'three/tsl'

const hit = wgsl(`
fn hit(o:vec3f,d:vec3f,a:vec4f,b:vec4f,c:vec4f) -> bool {
  if(a.w+b.w+c.w<2.){ return false; }
  let e=b.xyz-a.xyz;
  let f=c.xyz-a.xyz;
  let h=cross(d,f);
  let det=dot(e,h);
  if(abs(det)<1e-6){ return false; }
  let s=o-a.xyz;
  let u=dot(s,h)/det;
  let q=cross(s,e);
  let v=dot(d,q)/det;
  return u>=0. && v>=0. && u+v<=1. && dot(f,q)/det>.05;
}`)
const visibility = wgslFn(
  `
fn visibility(field:texture_2d<f32>,idx:u32) -> f32 {
  let side=i32(textureDimensions(field).x);
  let uv=vec2i(i32(idx)%side,i32(idx)/side);
  let n=textureLoad(field,uv+vec2i(0,side),0).xyz;
  let o=textureLoad(field,uv,0).xyz+n*.12;
  var lit=0.;
  for(var j=0;j<32;j++){
    let r=sqrt((f32(j)+.5)/32.);
    let a=f32(j)*2.39996323;
    let t=r*vec2f(cos(a),sin(a));
    let w=sqrt(1.-r*r);
    let g=dot(n.xy,t);
    let d=vec3f(t+n.xy*(w-g/(1.+n.z)),n.z*w-g);
    if(d.z<0. && o.z>=0.){continue;}
    var blocked=false;
    for(var y=0;y<side-1 && !blocked;y++){
      for(var x=0;x<side-1;x++){
        let A=textureLoad(field,vec2i(x,y),0);
        let B=textureLoad(field,vec2i(x+1,y),0);
        let C=textureLoad(field,vec2i(x,y+1),0);
        let D=textureLoad(field,vec2i(x+1,y+1),0);
        if(hit(o,d,A,B,C) || hit(o,d,D,C,B)){blocked=true;break;}
      }
    }
    if(!blocked){lit+=1./32.;}
  }
  return lit;
}`,
  [hit],
)

export async function traceGPU(data: Float32Array, cells: number) {
  const renderer = new WebGPURenderer()
  const count = (cells + 1) ** 2
  const field = new DataTexture(data, cells + 1, 2 * (cells + 1), RGBAFormat, FloatType)
  field.needsUpdate = true
  const buffer = new StorageBufferAttribute(count, 1)
  const result = storage(buffer, 'float')
  const kernel = Fn(() => {
    result.element(instanceIndex).assign(visibility({ field: texture(field), idx: instanceIndex }))
  })().compute(count)
  try {
    await renderer.init()
    if (!('isWebGPUBackend' in renderer.backend)) throw Error('WebGPU adapter unavailable')
    await renderer.computeAsync(kernel)
    const values = new Float32Array(await renderer.getArrayBufferAsync(buffer))
    if (!values.some((v) => v > 0)) throw Error('Empty visibility buffer')
    return values
  } finally {
    kernel.dispose()
    field.dispose()
    renderer.dispose()
  }
}
