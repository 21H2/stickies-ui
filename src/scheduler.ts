// A single browser frame request for all active sheets. No callback when asleep.
type Job=(time:number)=>void
let frame=0
const jobs=new Set<Job>()
function flush(now:number){
 frame=0
 const pending=Array.from(jobs)
 jobs.clear()
 batchSize=pending.length
 try{for(const job of pending)job(now)}finally{batchSize=0;for(const fn of ends)fn();ends.clear()}
}
export function schedule(job:Job){
 jobs.add(job)
 if(!frame)frame=requestAnimationFrame(flush)
}
export function unschedule(job:Job){
 jobs.delete(job)
 if(!jobs.size){cancelAnimationFrame(frame);frame=0}
}
const watchers=new WeakMap<Element,(visible:boolean)=>void>()
let observer:IntersectionObserver|undefined
export function watch(el:Element,update:(visible:boolean)=>void){
 if(typeof IntersectionObserver==='undefined')return
 observer??=new IntersectionObserver(changes=>{
   for(const entry of changes)watchers.get(entry.target)?.(entry.isIntersecting)
 },{rootMargin:'40px'})
 watchers.set(el,update)
 observer.observe(el)
 return ()=>{watchers.delete(el);observer?.unobserve(el)}
}
export let batchSize=0
const ends=new Set<()=>void>()
export function afterFrame(task:()=>void){ends.add(task)}
