import {launch} from './browser.mjs'
const b=await launch()
try{
const p=await b.newPage({viewport:{width:1120,height:790}})
p.on('pageerror',console.error)
p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
await p.goto('http://127.0.0.1:5173/?lab')
await p.waitForSelector('.sk-rendered',{timeout:5000})
await p.evaluate(()=>document.fonts.ready)
const save=async name=>{await p.waitForTimeout(450);await p.locator('.testbed').screenshot({path:'verification/'+name+'.png'})}
await save(process.argv[2]??'material')
if(process.argv.includes('debug')){
 for(const i of [1,2,3,4,5,6,7,8,9,10]){await p.locator('select').selectOption(String(i));await save('debug-'+i)}
}
}finally{await b.close()}
