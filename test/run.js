// End-to-end check of accounts, sharing, privacy and offline use, against the local Firebase emulators.
const{chromium}=require('playwright'),assert=require('assert');const U=process.env.APP||'http://127.0.0.1:5000/',shots=process.env.SHOTS;
(async()=>{const b=await chromium.launch(),errs=[];
const person=async()=>{const c=await b.newContext({viewport:{width:390,height:800},serviceWorkers:'allow'});await c.route('**/config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.FB={apiKey:'x',projectId:'demo-home',appId:'x',authDomain:'x',emu:true}"}));const p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errs.push(e.message));p.c=c;return p};
const ok=t=>console.log('ok  '+t),shot=async(p,n)=>shots&&p.screenshot({path:`${shots}/${n}.png`});
const has=(p,s,t)=>p.waitForFunction(([s,t])=>[...document.querySelectorAll(s)].some(e=>e.textContent.includes(t)&&e.checkVisibility()),[s,t]);
const signUp=async(p,n,m)=>{if(await p.isHidden('#uName'))await p.click('#auT');await p.fill('#uName',n);await p.fill('#uMail',m);await p.fill('#uPass','password1');await p.click('#auB')};
const add=async(p,n,q,r)=>{await p.click('#bAdd');await p.fill('#aName',n);await p.fill('#aQty',''+q);await p.selectOption('#aRoom',{label:r});await p.click('#addF .go');await p.click('#addD [data-close]')};
const R=Date.now()+'@test.example';
const a=await person();await a.goto(U);await a.waitForSelector('#auF');await shot(a,'1');await signUp(a,'Anna','a'+R);await a.waitForSelector('#mkF');await shot(a,'2');await a.click('#mkF .go');await has(a,'section h2','Basement');ok('sign up and create home');
await add(a,'Pasta',6,'Basement');await add(a,'Pasta',2,'Basement');await has(a,'.step b','8');ok('add and merge');
await a.click('#acc');await a.click('#ivB');await a.waitForSelector('#ivC');await a.waitForFunction(()=>document.getElementById('ivC').textContent.length===10);const code=await a.textContent('#ivC');await shot(a,'3');await a.click('#hmD [data-close]');

const o=await person();await o.goto(U);await o.waitForSelector('#auF');await signUp(o,'Olga','o'+R);await o.waitForSelector('#mkF');
const hid=await a.evaluate(()=>firebase.firestore().collection('users').doc(firebase.auth().currentUser.uid).get().then(s=>s.data().home));
const uidA=await a.evaluate(()=>firebase.auth().currentUser.uid);
const tries=await o.evaluate(async([h,ua])=>{const d=firebase.firestore(),me=firebase.auth().currentUser.uid,H=d.collection('homes').doc(h),t=async f=>{try{await f();return'ALLOWED'}catch(e){return e.code}};
 return[await t(()=>H.get()),await t(()=>H.collection('items').get()),await t(()=>H.collection('items').add({name:'x',room:'r',qty:1,min:1,exp:''})),await t(()=>H.collection('members').doc(me).set({name:'x',code:'AAAAAAAAAA'})),await t(()=>H.collection('members').doc(me).set({name:'x'})),await t(()=>d.collection('users').doc(ua).get()),await t(()=>d.collection('invites').get()),await t(()=>d.collection('homes').get()),await t(()=>d.collection('invites').doc('BBBBBBBBBB').set({home:h,name:'x',exp:firebase.firestore.Timestamp.now()})),await t(()=>H.update({owner:me}))]},[hid,uidA]);
assert(tries.every(x=>x==='permission-denied'),tries.join());ok('a stranger cannot read, write, or join without a code');
await o.fill('#jCode','WRONGCODE1');await o.click('#joF .go');await has(o,'#toast','not valid');ok('wrong code refused');

const c=await person();await c.goto(U+'#join='+code);await c.waitForSelector('#inv');await signUp(c,'Ben','b'+R);await has(c,'.n','Pasta');ok('invited person joins by link');
await c.click('[data-up]');await has(a,'.step b','9');ok('change reaches the other phone');
await Promise.all([a.click('[data-dn]'),c.click('[data-dn]')]);await has(a,'.step b','7');await has(c,'.step b','7');ok('two changes at once both count');
await a.click('[data-edit]');await a.fill('#mQty','3');await a.selectOption('#mRoom',{label:'Kitchen'});await a.click('#mvF button');await has(c,'.step b','3');await has(c,'.step b','4');ok('move between rooms');
await a.fill('#q','pastas');await has(a,'.big','Yes, you have 7');await a.fill('#q','');

await c.evaluate(()=>navigator.serviceWorker.ready);await c.waitForTimeout(500);await c.c.setOffline(true);await c.reload();await has(c,'.n','Pasta');await has(c,'#net','No signal');await c.click('[data-up]');await has(c,'.step b','4');await add(c,'Rice',5,'Basement');await has(c,'.n','Rice');await shot(c,'4');await c.c.setOffline(false);await has(a,'.n','Rice');ok('works offline after reload, then syncs');

await a.click('#acc');await a.click('[data-kick]');await a.click('[data-kick]');await c.waitForSelector('#mkF');ok('removed person loses access');
await c.fill('#jCode',code);await c.click('#joF .go');await has(c,'#toast','not valid');ok('old code stops working after removal');
await a.click('#hmD [data-out]');await a.waitForSelector('#auF');await a.fill('#uMail','a'+R);await a.fill('#uPass','wrongpass');await a.click('#auB');await has(a,'#auE','not right');await a.fill('#uPass','password1');await a.click('#auB');await has(a,'.n','Pasta');ok('sign out, wrong password, sign in');
await a.click('#acc');await a.click('summary');await a.fill('#dPass','password1');await a.click('#dlF button');await a.waitForSelector('#auF');await a.fill('#uMail','a'+R);await a.fill('#uPass','password1');await a.click('#auB');await has(a,'#auE','not right');
const left=await(await fetch('http://127.0.0.1:8080/v1/projects/demo-home/databases/(default)/documents/homes/'+hid+'/items',{headers:{authorization:'Bearer owner'}})).json();assert(!left.documents,'items left');ok('delete account and its data');
await a.setViewportSize({width:360,height:700});assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth),360);
assert.deepEqual(errs,[]);await b.close();console.log('ALL OK')})().catch(e=>{console.error('FAIL',e);process.exit(1)});
