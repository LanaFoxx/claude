// usage: node el.js <postId> <find|apply> '<json pairs>'
const {chromium}=require('playwright');(async()=>{const [id,mode,pj]=process.argv.slice(2);const pairs=JSON.parse(pj||'[]');
const b=await chromium.launch();const ctx=await b.newContext({storageState:'state.json',viewport:{width:1500,height:1000}});const p=await ctx.newPage();
await p.goto(`https://staging158.dreamweb.digital/wp-admin/post.php?post=${id}&action=elementor`,{timeout:120000});
await p.waitForFunction(()=>window.elementor&&elementor.documents&&elementor.documents.getCurrent()&&window.$e,null,{timeout:120000});await p.waitForTimeout(3000);
const r=await p.evaluate(({mode,pairs})=>{const out=[];const walk=c=>{const s=c.settings.attributes;for(const k in s){const v=s[k];if(typeof v!=='string')continue;
 if(mode==='find'){for(const [f] of pairs){if(v.toLowerCase().includes(f.toLowerCase()))out.push({id:c.id,type:c.model.get('widgetType')||c.model.get('elType'),k,v:v.slice(0,300)})}}
 else{let nv=v;for(const [f,t] of pairs){nv=nv.split(f).join(t)}if(nv!==v){$e.run('document/elements/settings',{container:c,settings:{[k]:nv},options:{external:true}});out.push({id:c.id,k,from:v.slice(0,200),to:nv.slice(0,200)})}}}
 (c.children||[]).forEach(walk)};walk(elementor.documents.getCurrent().container);return out},{mode,pairs});
console.log(JSON.stringify(r,null,1));
if(mode==='apply'&&r.length){await p.evaluate(()=>$e.run('document/save/update',{force:true}));await p.waitForTimeout(6000);console.log('saved')}
await b.close()})();
