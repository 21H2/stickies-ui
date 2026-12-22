import {chromium} from 'playwright'
export async function launch(){
 if(process.env.SOFTWARE_GL)return chromium.launch()
 return chromium.launch({channel:'chromium',args:['--enable-gpu',...(process.platform==='darwin'?['--use-angle=metal']:[])]}).catch(()=>chromium.launch())
}
