import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[]),'--enable-precise-memory-info']})
const results={browser:browser.version(),viewport:[1280,860],scenes:[]}
try{
for(const count of [1,10,50,100]){
 const p=await browser.newPage({viewport:{width:1280,height:860}})
 p.on('pageerror',console.error)
 await p.goto('http://127.0.0.1:5173/?lab&measure&count='+count)
 await p.waitForSelector('.sk-rendered',{timeout:45000})
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForTimeout(1200)
 const scene=await p.evaluate(async count=>{
  const counters=window.paperCounters
  const gl=document.createElement('canvas').getContext('webgl2')
  const device=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  const gpuTimer=!!gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const raf=()=>new Promise(requestAnimationFrame)
  const idle=counters()
  await new Promise(done=>setTimeout(done,550))
  const idleFrames=counters().frames-idle.frames
  const input=document.querySelector('.sk-note')
  const {x,y,width,height}=input.getBoundingClientRect()
  const delay=[]
  input.addEventListener('pointermove',e=>{
    if(e.buttons)requestAnimationFrame(()=>delay.push(performance.now()-e.timeStamp))
  })
  window.moveSamples=delay
  return {count,device,gpuTimer,idleFrames,textures:idle.liveTextures,x:x+width/2,y:y+height/2}
 },count)
 await p.mouse.move(scene.x,scene.y)
 await p.mouse.down()
 await p.mouse.move(scene.x+23,scene.y+9,{steps:14})
 await p.mouse.up()
 await p.waitForTimeout(600)
 await p.getByLabel('Wind',{exact:true}).evaluate(el=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'56');el.dispatchEvent(new Event('input',{bubbles:true}))})
 await p.waitForTimeout(1200)
 const info=await p.evaluate(async()=>{
   const counters=window.paperCounters
   const start=counters()
   const times=[],frame=()=>new Promise(requestAnimationFrame)
   let last=await frame(),t=last
   while(last-t<2600||times.length<8){
     const now=await frame()
     times.push(now-last);last=now
   }
   const end=counters()
   const pct=(a,k)=>+a.sort((a,b)=>a-b)[Math.floor(a.length*k)]?.toFixed(1)
   return {gpuMsPerFrame:end.queries>start.queries?+((end.gpuMs-start.gpuMs)/times.length).toFixed(2):null,batches:end.batches-start.batches,frames:times.length,avgFps:+(1000*times.length/(last-t)).toFixed(1),msMedian:pct(times,.5),msP95:pct(times,.95),pointerToFrameMs:pct(window.moveSamples,.5),pointerP95:pct(window.moveSamples,.95),draws:Math.round((end.draws-start.draws)/times.length),triangles:Math.round((end.triangles-start.triangles)/times.length),heapMB:+(performance.memory.usedJSHeapSize/1048576).toFixed(1)}
 })
 delete scene.x;delete scene.y
 console.log(count,info,scene.idleFrames)
 results.scenes.push({...scene,...info})
 writeFileSync('verification/benchmark.json',JSON.stringify(results,null,2)+'\n')
 await p.close()
}
}finally{await browser.close()}
