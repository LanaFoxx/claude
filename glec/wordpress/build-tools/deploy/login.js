const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const p=await ctx.newPage();
await p.goto('https://staging158.dreamweb.digital/wp-login.php',{timeout:90000});
await p.fill('#user_login',process.env.WPU);await p.fill('#user_pass',process.env.WPP);
await Promise.all([p.waitForLoadState('load'),p.click('#wp-submit')]);await p.waitForTimeout(2000);
console.log('URL',p.url(),await p.title());
const err=await p.$('#login_error');if(err)console.log('ERR',await err.innerText());
if(p.url().includes('confirm_admin_email')){const l=await p.$('#correct-admin-email');if(l){await Promise.all([p.waitForLoadState('load'),l.click()]);}}
await ctx.storageState({path:'state.json'});await b.close();})();
