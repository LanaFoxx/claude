const {chromium}=require('playwright');(async()=>{const [kind,zip]=process.argv.slice(2);const b=await chromium.launch();const ctx=await b.newContext({storageState:'state.json'});const p=await ctx.newPage();
const url=kind==='theme'?'https://staging158.dreamweb.digital/wp-admin/theme-install.php?upload':'https://staging158.dreamweb.digital/wp-admin/plugin-install.php?tab=upload';
await p.goto(url,{timeout:90000});
const inp=kind==='theme'?'#themezip':'#pluginzip';await p.setInputFiles(inp,zip);
await Promise.all([p.waitForNavigation({timeout:180000}),p.evaluate(s=>HTMLFormElement.prototype.submit.call(document.querySelector(s).form),inp)]);
let t=await p.innerText('#wpbody-content');console.log(t.slice(0,600));
const rep=await p.$('a.update-from-upload-overwrite');if(rep){await Promise.all([p.waitForLoadState('load',{timeout:180000}),rep.click()]);t=await p.innerText('#wpbody-content');console.log('--- after replace ---\n',t.slice(0,800));}
await b.close();})();
