'use strict';{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
const words=s=>norm(s).split(' ').filter(Boolean).map(w=>w.length>3?w.replace(/(es|s)$/,''):w);
const int=(v,d=0)=>{const n=Math.floor(Number(v));return Number.isFinite(n)&&n>=0?n:d};
let db=null,auth=null,user=null,me=null,hid=null,home=null,members=[],items=null,rooms=null,tab='all',editId=null,undo=null,tt;


const list=()=>items||[];
const find=id=>list().find(i=>i.id===id);
const roomName=id=>rooms?.find(r=>r.id===id)?.name||'No room';
const byName=(a,b)=>a.name.localeCompare(b.name);
function groups(l){const m=new Map();for(const i of l){const k=norm(i.name);if(!m.has(k))m.set(k,{name:i.name,total:0,min:0,parts:[]});const g=m.get(k);g.total+=i.qty;g.min=Math.max(g.min,i.min);g.parts.push(i)}return[...m.values()]}
const toBuy=()=>groups(list()).filter(g=>g.total<g.min).sort(byName);
const places=g=>g.parts.filter(p=>p.qty).map(p=>`${p.qty} in ${roomName(p.room)}`).join(', ');

// A message must sit inside an open dialog to be visible and clickable there.
for(const d of document.querySelectorAll('dialog'))d.addEventListener('close',()=>document.body.append($('toast')));
function toast(t,fn){(document.querySelector('dialog[open]')||document.body).append($('toast'));$('toast').hidden=false;$('toast').firstChild.textContent=t;undo=fn||null;$('toast').lastChild.hidden=!fn;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,fn?8000:4000)}
$('toast').lastChild.onclick=()=>{$('toast').hidden=true;undo?.()};
// Changes show at once and are sent in the background, so they also work without signal.
function write(fn){try{fn().catch(e=>toast(e?.code==='permission-denied'?'Not saved. You may no longer be a member of this home.':'Not saved. Please try again.'))}catch(e){toast('Not saved. Please try again.')}return true}
const col=c=>db.collection('homes').doc(hid).collection(c),doc=(c,id)=>col(c).doc(id),inc=n=>firebase.firestore.FieldValue.increment(n);
const body=i=>({name:i.name,room:i.room,qty:i.qty,min:i.min,exp:i.exp||''});

// Sends the difference, so two people changing one item at the same time both count.
function setQty(id,v){const i=find(id);if(!i)return;const d=Math.min(9999,Math.max(0,v))-i.qty;if(!d)return;i.qty+=d;write(()=>doc('items',id).update({qty:inc(d)}));draw()}

function expiry(i){if(!i.exp||!i.qty)return'';const[y,m,d]=i.exp.split('-').map(Number),t=new Date(y,m-1,d);if(isNaN(t))return'';const n=new Date();n.setHours(0,0,0,0);const k=Math.round((t-n)/864e5),s=t.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
  return `<small class="${k<=30?'warn':''}">${k<0?'Past its date: ':'Use by '}${esc(s)}</small>`}
const row=(i,where)=>`<div class="row ${i.qty?'':'zero'}"><button class="it" data-edit="${esc(i.id)}" aria-label="Change ${esc(i.name)}"><span class="n">${esc(i.name)}</span>${where?`<small>${esc(roomName(i.room))}</small>`:''}${expiry(i)}${i.qty?`<span class="tins" style="width:${Math.min(i.qty,10)*16-3}px"></span>`:'<small>Used up</small>'}</button>
<div class="step"><button data-dn="${esc(i.id)}" aria-label="One less ${esc(i.name)}" ${i.qty?'':'disabled'}>−</button><b>${i.qty}</b><button data-up="${esc(i.id)}" aria-label="One more ${esc(i.name)}">+</button></div></div>`;

function draw(){
  if(!items||!rooms)return;
  const all=list(),q=$('q').value.trim(),buy=toBuy(),f=document.activeElement,key=f?.closest('#out,#tabs')&&Object.entries(f.dataset)[0];
  if(tab!=='all'&&tab!=='buy'&&!rooms.some(r=>r.id===tab))tab='all';
  $('tabs').innerHTML=[['all','All rooms'],...rooms.map(r=>[r.id,r.name]),['buy',`To buy (${buy.length})`]].map(([id,n])=>`<button data-tab="${esc(id)}" aria-pressed="${!q&&tab===id}">${esc(n)}</button>`).join('')+'<button data-rooms="1">Edit rooms</button>';
  $('bBuy').textContent=`To buy (${buy.length})`;$('bBuy').setAttribute('aria-pressed',!q&&tab==='buy');$('bar').firstChild.setAttribute('aria-pressed',!q&&tab!=='buy');
  let h='';
  if(q){
    const ws=words(q),hit=all.filter(i=>ws.every(w=>norm(i.name).includes(w))),n=hit.reduce((s,i)=>s+i.qty,0),gs=groups(hit).filter(g=>g.total);
    h=`<div class="ans"><p class="big">${n?`Yes, you have ${n}`:hit.length?'All used up':`No “${esc(q)}” on your shelves`}</p>`+
      (n?`<p>${gs.map(g=>`${esc(g.name)}: ${esc(places(g))}`).join('<br>')}</p>`:'')+`<button class="line" data-add="${esc(q)}">Add “${esc(q)}”</button></div>`+
      `<div class="rooms">${hit.sort((a,b)=>b.qty-a.qty||byName(a,b)).map(i=>row(i,1)).join('')}</div>`;
  }else if(tab==='buy'){
    h=`<div class="buy"><h2 class="big">${buy.length?'To buy':'Nothing to buy'}</h2>`+(buy.length?buy.map(g=>{const p=[...g.parts].sort((a,b)=>b.qty-a.qty||b.min-a.min)[0],k=g.min-g.total;
      return`<div class="row"><button class="it" data-edit="${esc(p.id)}"><span class="n">${esc(g.name)}</span><small>${g.total?`${esc(places(g))}. `:'None left. '}Buy ${k}</small></button><button class="line" data-got="${esc(p.id)}" data-k="${k}">Bought ${k}, put in ${esc(roomName(p.room))}</button></div>`}).join('')+'<div class="acts"><button class="line" data-copy="1">Copy list</button></div>'
      :'<div class="empty"><p>Items show up here when they are used up, or when you have fewer than the amount you want to keep. Tap an item to set that amount.</p></div>')+'</div>';
  }else{
    const lost=all.filter(i=>!rooms.some(r=>r.id===i.room)),rs=tab==='all'?[...rooms,...(lost.length?[{id:null,name:'No room'}]:[])]:rooms.filter(r=>r.id===tab);
    h=(!all.length&&rooms.length?'<div class="ans"><p class="big">Start with the basement</p><p>Go down once with your phone and add what you see. After that, search here before you buy.</p></div>':'')+
     (rooms.length?'':'<div class="ans"><p class="big">Add your first room</p><p>For example kitchen, bathroom or basement.</p><button class="go" data-rooms="1">Add a room</button></div>')+
     `<div class="rooms">${rs.map(r=>{const l=(r.id===null?lost:all.filter(i=>i.room===r.id)).sort(byName);return`<section><h2>${esc(r.name)}<small>${l.reduce((s,i)=>s+i.qty,0)} in total</small></h2>${l.map(i=>row(i)).join('')||'<div class="row empty"><p>Nothing here yet</p></div>'}${r.id===null?'':`<button data-to="${esc(r.id)}" style="padding-inline:0">Add to ${esc(r.name)}</button>`}</section>`}).join('')}</div>`;
  }
  $('out').innerHTML=h;
  if(key)[...document.querySelectorAll('#out button,#tabs button')].find(b=>b.dataset[key[0]]===key[1])?.focus({preventScroll:true});
  have();
}
function options(){for(const id of['aRoom','eRoom','mRoom']){const s=$(id),v=s.value;s.innerHTML=(rooms||[]).filter(r=>id!=='mRoom'||r.id!==find(editId)?.room).map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');if([...s.options].some(o=>o.value===v))s.value=v}
  $('mvF').hidden=!$('mRoom').options.length||!find(editId)?.qty}
function have(){const n=norm($('aName').value),ws=words(n),g=n.length>1?groups(list().filter(i=>ws.every(w=>norm(i.name).includes(w)))).filter(g=>g.total):[];
  $('have').hidden=!g.length;$('have').textContent=g.length?'You already have '+g.slice(0,4).map(x=>`${x.name}: ${places(x)}`).join('. '):''}
const last={get(){try{return localStorage.getItem('room')}catch{return null}},set(v){try{localStorage.setItem('room',v)}catch{}}};
function openAdd(name='',room){if(!items||!rooms)return toast('Your shelves are still loading.');if(!rooms.length)return openRooms();$('addF').reset();options();$('aName').value=name;const r=room||(rooms.some(x=>x.id===tab)?tab:last.get());if(rooms.some(x=>x.id===r))$('aRoom').value=r;have();$('addD').showModal();$('aName').focus()}
function openEdit(id){const i=find(id);if(!i)return;editId=id;options();$('eName').value=i.name;$('eQty').value=openQty=i.qty;$('eRoom').value=i.room;$('eMin').value=i.min;$('eExp').value=i.exp||'';$('mQty').value=1;$('mQty').max=i.qty;$('edD').showModal()}
function drawRooms(){$('rmL').innerHTML=(rooms||[]).map((r,k)=>`<div class="rm"><input id="r-${esc(r.id)}" data-ren="${esc(r.id)}" value="${esc(r.name)}" maxlength="40" aria-label="Room name"><button data-rup="${esc(r.id)}" ${k?'':'disabled'} aria-label="Move ${esc(r.name)} up">Up</button><button data-rdel="${esc(r.id)}" aria-label="Remove ${esc(r.name)}">Remove</button></div>`).join('')}
function openRooms(){if(!rooms)return;drawRooms();$('rmD').showModal()}

// Adding something already in that room raises its count instead of making a second entry.
function put(b,name,room,n,exp,min){const same=list().find(i=>i.room===room&&norm(i.name)===norm(name));
  if(!same)b.set(col('items').doc(),{name,room,qty:n,min,exp});
  else b.update(doc('items',same.id),{qty:inc(n),min:Math.max(same.min,min),exp:[same.qty?same.exp:'',exp].filter(Boolean).sort()[0]||''})}

let busy=false,openQty=0;const once=fn=>async e=>{e.preventDefault();if(busy)return;busy=true;try{await fn(e)}finally{busy=false}};
$('addF').onsubmit=once(async()=>{const name=$('aName').value.trim(),n=int($('aQty').value),r=$('aRoom').value;if(!name)return;last.set(r);
  const known=groups(list()).find(g=>norm(g.name)===norm(name));
  {const b=db.batch();put(b,name,r,n,$('aExp').value,known?known.min:1);write(()=>b.commit());toast(n?`${n} ${name} in ${roomName(r)}`:`${name} is on the list`);$('aName').value='';$('aQty').value=1;$('aExp').value='';have();$('aName').focus()}});
$('edF').onsubmit=once(async()=>{const id=editId,name=$('eName').value.trim();const i=find(id);if(!name||!i)return;
  const c={name,room:$('eRoom').value,min:int($('eMin').value,1),exp:$('eExp').value},q=int($('eQty').value);if(q!==openQty)c.qty=q;write(()=>doc('items',id).update(c));$('edD').close()});
$('eDel').onclick=once(async()=>{const i=find(editId);if(!i)return;if(await write(()=>doc('items',i.id).delete())){$('edD').close();toast(`${i.name} removed`,()=>write(()=>doc('items',i.id).set(body(i))))}});
$('mvF').onsubmit=once(async()=>{const id=editId,to=$('mRoom').value;const i=find(id);if(!i||!i.qty)return;const n=Math.min(i.qty,Math.max(1,int($('mQty').value,1)));
  {const b=db.batch();put(b,i.name,to,n,i.exp,i.min);if(i.qty===n)b.delete(doc('items',id));else b.update(doc('items',id),{qty:inc(-n)});write(()=>b.commit());$('edD').close();toast(`Moved ${n} ${i.name} to ${roomName(to)}`)}});
$('rmF').onsubmit=once(async()=>{const name=$('rName').value.trim();if(!name)return;if(rooms.some(r=>norm(r.name)===norm(name)))return toast(`You already have ${name}`);
  if(await write(()=>doc('rooms',db.collection('homes').doc().id).set({name,order:Math.max(0,...rooms.map(r=>r.order))+1}))){$('rName').value='';drawRooms()}});
$('rmL').onchange=async e=>{const id=e.target.dataset.ren,name=e.target.value.trim();if(!name){e.target.value=roomName(id);return}await write(()=>doc('rooms',id).update({name}))};
$('rmL').onclick=once(async e=>{const b=e.target.closest('button');if(!b)return;const{rup,rdel}=b.dataset;
  if(rdel){const r=rooms.find(x=>x.id===rdel);if(!r)return;if(list().some(i=>i.room===rdel))return toast(`${r.name} still has items. Move or remove them first.`);if(await write(()=>doc('rooms',rdel).delete()))toast(`${r.name} removed`,()=>write(()=>doc('rooms',rdel).set({name:r.name,order:r.order})).then(drawRooms))}
  if(rup){const o=rooms.map(r=>r.id),k=o.indexOf(rup);if(k<1)return;[o[k-1],o[k]]=[o[k],o[k-1]];const old=new Map(rooms.map(r=>[r.id,r.order]));for(const[n,id]of o.entries())if(old.get(id)!==n&&!await write(()=>doc('rooms',id).update({order:n})))break}
  drawRooms()});

$('q').oninput=draw;$('aName').oninput=have;$('new').onclick=$('bAdd').onclick=()=>openAdd($('q').value.trim());
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if('close'in d)b.closest('dialog').close();else if(d.tab){tab=d.tab;$('q').value='';$('out').hidden||draw();scrollTo(0,0)}else if(d.rooms)openRooms();else if(d.edit)openEdit(d.edit);
  else if(d.up)setQty(d.up,find(d.up).qty+1);else if(d.dn)setQty(d.dn,find(d.dn).qty-1);
  else if(d.add)openAdd(d.add);else if(d.to)openAdd('',d.to);
  else if(d.got){const i=find(d.got);setQty(i.id,i.qty+ +d.k);toast(`${d.k} ${i.name} in ${roomName(i.room)}`,()=>setQty(i.id,Math.max(0,find(i.id).qty- +d.k)))}
  else if(d.copy)navigator.clipboard.writeText(toBuy().map(g=>`${g.min-g.total} ${g.name}`).join('\n')).then(()=>toast('List copied'),()=>toast('Could not copy the list'))});

// ---- Screens and loading
let unsubs=[],unUser=null,signingUp=null,slow;
const say=t=>{$('status').hidden=!t;$('status').textContent=t||''};
function show(s){for(const i of['auth','start','out'])$(i).hidden=i!==s;$('bar').hidden=$('bar1').hidden=$('acc').hidden=s!=='out';say(s?'':'Opening…');$('inv').hidden=!invite()}
const closeAll=()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close());
const net=()=>$('net').hidden=navigator.onLine;addEventListener('online',net);addEventListener('offline',net);net();
function ready(){if(!items||!rooms)return;clearTimeout(slow);if($('out').hidden&&!$('start').dataset.extra)show('out');
  const f=document.activeElement;if($('rmD').open&&!(f?.closest('#rmL')&&f.matches('input')))drawRooms();if($('hmD').open)drawHome();options();draw()}
function closeHome(){unsubs.forEach(f=>f());unsubs=[];clearTimeout(slow);hid=home=items=rooms=null;members=[]}
function openHome(h){closeHome();closeAll();hid=h;tab='all';$('q').value='';show('');let patient=true;const held={};
  const lost=e=>{if(h!==hid)return;if(e.code==='permission-denied')return dropHome(h);say('The connection to your list was lost. Close the app and open it again.')};
  // An empty answer from the phone's own copy may only mean "not loaded yet", so give the server a moment.
  const sub=(c,set)=>unsubs.push(col(c).onSnapshot({includeMetadataChanges:true},s=>{const go=()=>{set(s.docs.map(x=>({id:x.id,...x.data()})));ready()};if(s.empty&&s.metadata.fromCache&&patient)held[c]=go;else{delete held[c];go()}},lost));
  slow=setTimeout(()=>{patient=false;Object.values(held).forEach(f=>f())},navigator.onLine?8000:300);
  unsubs.push(db.collection('homes').doc(h).onSnapshot(s=>{if(s.exists){home=s.data();if($('hmD').open)drawHome()}},lost));
  unsubs.push(col('members').onSnapshot(s=>{members=s.docs.map(x=>({id:x.id,...x.data()}));if($('hmD').open)drawHome()},lost));
  sub('items',l=>items=l.map(i=>({id:i.id,name:String(i.name??''),room:i.room,qty:int(i.qty),min:int(i.min,1),exp:typeof i.exp==='string'?i.exp:''})));
  sub('rooms',l=>rooms=l.map(r=>({id:r.id,name:String(r.name??''),order:Number(r.order)||0})).sort((a,b)=>a.order-b.order||byName(a,b)))}
const userDoc=()=>db.collection('users').doc(user.uid);
function forget(h){const homes={...me?.homes};delete homes[h];return{homes,home:Object.keys(homes)[0]||''}}
function dropHome(h){if(!user||!me)return;const n=me.homes?.[h];closeHome();closeAll();userDoc().set(forget(h)).catch(()=>{});toast(`You are no longer a member of ${n||'that home'}`)}
function route(){if(!me)return;const c=invite();if(c){setInvite('');join(c);return}
  if(me.home){delete $('start').dataset.extra;if(me.home!==hid)openHome(me.home)}else{closeHome();closeAll();delete $('start').dataset.extra;$('stB').hidden=true;show('start')}}

// ---- Invitations
let code='';const clean=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,20);
const invite=()=>code;function setInvite(c){code=c;try{c?sessionStorage.setItem('inv',c):sessionStorage.removeItem('inv')}catch{}}
try{code=sessionStorage.getItem('inv')||''}catch{}
function readHash(){const m=location.hash.match(/^#join=(.+)/);if(m){setInvite(clean(m[1]));history.replaceState(null,'',location.pathname);route()}}
addEventListener('hashchange',readHash);
const newCode=()=>[...crypto.getRandomValues(new Uint8Array(10))].map(x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');
const myName=()=>(user.displayName||user.email.split('@')[0]).slice(0,60);
const fail=e=>toast(e?.code==='unavailable'||!navigator.onLine?'This needs an internet connection.':'That did not work. Please try again.');
async function join(c){
  try{const s=await db.collection('invites').doc(c).get({source:'server'});if(!s.exists)throw{code:'permission-denied'};const v=s.data();
    if(!me.homes?.[v.home]){const b=db.batch();b.set(db.collection('homes').doc(v.home).collection('members').doc(user.uid),{name:myName(),code:c});b.set(userDoc(),{home:v.home,homes:{...me.homes,[v.home]:v.name}});await b.commit()}
    else await userDoc().update({home:v.home});
    $('jCode').value='';toast(`Welcome to ${v.name}`)}
  catch(e){e?.code==='permission-denied'?toast('This invitation is not valid or has expired. Ask for a new one.'):fail(e);route()}}
$('joF').onsubmit=once(()=>{const c=clean($('jCode').value);return c?join(c):undefined});
$('mkF').onsubmit=once(async()=>{const name=$('hName').value.trim();if(!name)return;if(!navigator.onLine)return fail();const h=db.collection('homes').doc(),b=db.batch();
  b.set(h,{name,owner:user.uid,invite:null});b.set(h.collection('members').doc(user.uid),{name:myName(),code:''});
  ['Kitchen','Bathroom','Basement'].forEach((n,order)=>b.set(h.collection('rooms').doc(),{name:n,order}));
  b.set(userDoc(),{home:h.id,homes:{...me.homes,[h.id]:name}});try{await b.commit()}catch(e){fail(e)}});
$('stB').onclick=()=>{delete $('start').dataset.extra;show('out');draw()};

// ---- My home
const liveCode=()=>home?.invite&&home.invite.exp.toMillis()>Date.now()?home.invite.code:'';
const link=()=>location.origin+location.pathname+'#join='+liveCode();
function drawHome(){if(!home)return;const own=home.owner===user.uid;$('hmH').textContent=home.name;if(document.activeElement!==$('hRen'))$('hRen').value=home.name;
  $('swL').hidden=Object.keys(me.homes||{}).length<2;$('swS').innerHTML=Object.entries(me.homes||{}).map(([i,n])=>`<option value="${esc(i)}" ${i===hid?'selected':''}>${esc(i===hid?home.name:n)}</option>`).join('');
  $('ppl').innerHTML=members.map(m=>`<div class="per"><span>${esc(m.name)}${m.id===user.uid?' (you)':''}</span>${own&&m.id!==user.uid?`<button data-kick="${esc(m.id)}">Remove</button>`:''}</div>`).join('');
  $('who').textContent=user.email;$('ivO').hidden=!liveCode();$('ivB').hidden=!!liveCode();$('ivC').textContent=liveCode();$('ivS').hidden=!navigator.share;
  $('lvB').textContent=own&&members.length<2?'Delete this home':'Leave this home'}
// Two taps for anything that cannot be undone.
let armed=null;function sure(b,t){if(armed===b)return armed=null,true;armed=b;const old=b.textContent;b.textContent=t;setTimeout(()=>{if(armed===b)armed=null;if(b.isConnected&&b.textContent===t)b.textContent=old},4000);return false}
$('acc').onclick=()=>{if(!home)return toast('Still loading. Try again in a moment.');drawHome();$('hmD').showModal()};
$('hRen').onchange=()=>{const name=$('hRen').value.trim();if(!name)return drawHome();const h=hid;write(()=>db.collection('homes').doc(h).update({name}));write(()=>userDoc().update({['homes.'+h]:name}))};
$('swS').onchange=()=>write(()=>userDoc().update({home:$('swS').value}));
$('ivB').onclick=once(async()=>{if(!navigator.onLine)return fail();const c=newCode(),exp=firebase.firestore.Timestamp.fromMillis(Date.now()+7*864e5),b=db.batch();b.set(db.collection('invites').doc(c),{home:hid,name:home.name,exp});if(home.invite)b.delete(db.collection('invites').doc(home.invite.code));b.update(db.collection('homes').doc(hid),{invite:{code:c,exp}});try{await b.commit()}catch(e){fail(e)}});
const dropInvite=b=>{if(home?.invite){b.delete(db.collection('invites').doc(home.invite.code));b.update(db.collection('homes').doc(hid),{invite:null})}return b};
$('ivX').onclick=once(()=>dropInvite(db.batch()).commit().catch(fail));
$('ivS').onclick=()=>navigator.share({title:home.name,text:`Join ${home.name} on What's at home`,url:link()}).catch(()=>{});
$('ivK').onclick=()=>navigator.clipboard.writeText(link()).then(()=>toast('Link copied'),()=>toast('Could not copy. Send the code instead.'));
$('ppl').onclick=once(async e=>{const b=e.target.closest('[data-kick]');if(!b||!sure(b,'Tap again to remove'))return;const x=dropInvite(db.batch());x.delete(doc('members',b.dataset.kick));try{await x.commit();toast('Removed')}catch(e){fail(e)}});
$('othB').onclick=()=>{$('hmD').close();$('start').dataset.extra=1;$('stB').hidden=false;show('start')};
// Leaves a home. The owner can only delete it once nobody else is in it.
async function leave(h){const ref=db.collection('homes').doc(h),srv={source:'server'},s=await ref.get(srv),own=s.data()?.owner===user.uid;
  if(own){const ms=await ref.collection('members').get(srv);if(ms.size>1)throw{stay:s.data().name};
    const old=[...(await ref.collection('items').get(srv)).docs,...(await ref.collection('rooms').get(srv)).docs];
    for(let k=0;k<old.length;k+=400){const b=db.batch();old.slice(k,k+400).forEach(d=>b.delete(d.ref));await b.commit()}
    if(s.data().invite)await db.collection('invites').doc(s.data().invite.code).delete()}
  const b=db.batch();b.delete(ref.collection('members').doc(user.uid));if(own)b.delete(ref);b.set(userDoc(),forget(h));await b.commit()}
const stay=e=>e?.stay?toast(`Remove the other people from ${e.stay} first`):fail(e);
$('lvB').onclick=once(async e=>{const b=$('lvB');if(!sure(b,'Tap again to confirm'))return;const h=hid;closeHome();closeAll();show('');try{await leave(h)}catch(e){stay(e);route()}});

// ---- Accounts
let making=false;
const errs={'auth/invalid-credential':'Email or password is not right.','auth/wrong-password':'Email or password is not right.','auth/user-not-found':'Email or password is not right.','auth/email-already-in-use':'There is already an account with this email. Sign in instead.','auth/invalid-email':'Please check the email address.','auth/weak-password':'Please choose a longer password.','auth/password-does-not-meet-requirements':'Please choose a stronger password.','auth/too-many-requests':'Too many tries. Wait a few minutes, or reset your password.','auth/network-request-failed':'This needs an internet connection.'};
const why=e=>errs[e?.code]||'That did not work. Please try again.';
const oops=t=>{$('auE').hidden=!t;$('auE').textContent=t||''};
function mode(m){making=m;oops();$('auH').textContent=$('auB').textContent=m?'Create an account':'Sign in';$('auT').textContent=m?'I already have an account':'Create an account';$('uNL').hidden=$('uHint').hidden=!m;$('auR').hidden=m;$('uName').required=m;$('uPass').minLength=m?8:0;$('uPass').autocomplete=m?'new-password':'current-password'}
$('auT').onclick=()=>mode(!making);
$('auF').onsubmit=once(async()=>{oops();const m=$('uMail').value.trim(),p=$('uPass').value;let done;
  try{if(making){signingUp=new Promise(r=>done=r);const c=await auth.createUserWithEmailAndPassword(m,p);await c.user.updateProfile({displayName:$('uName').value.trim()}).catch(()=>{})}else await auth.signInWithEmailAndPassword(m,p);$('auF').reset()}
  catch(e){oops(why(e))}finally{done?.();signingUp=null}});
$('auR').onclick=once(async()=>{const m=$('uMail').value.trim();if(!m)return oops('Type your email address first.');oops();
  try{await auth.sendPasswordResetEmail(m)}catch(e){if(e?.code!=='auth/user-not-found')return oops(why(e))}toast('If there is an account for this email, a reset link is on its way.')});
// Signing out also wipes the list kept on this phone.
async function wipe(){unUser?.();unUser=null;closeHome();try{await db.terminate();await db.clearPersistence()}catch{}location.reload()}
document.querySelectorAll('[data-out]').forEach(b=>b.onclick=once(async()=>{if(!navigator.onLine)return toast('Connect to the internet before signing out, so no changes are lost.');
  const sent=await Promise.race([db.waitForPendingWrites().then(()=>true),new Promise(r=>setTimeout(r,5000))]);if(!sent)return toast('Some changes are not sent yet. Try again in a moment.');await leaving(()=>auth.signOut())}));
let going=false;async function leaving(f){going=true;try{await f();await wipe()}finally{going=false}}
$('dlF').onsubmit=once(async()=>{try{await user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(user.email,$('dPass').value))}catch(e){return toast(why(e))}
  const ids=Object.keys(me.homes||{});try{for(const h of ids){const s=await db.collection('homes').doc(h).get({source:'server'});if(s.data()?.owner===user.uid&&(await db.collection('homes').doc(h).collection('members').get({source:'server'})).size>1)throw{stay:s.data().name}}
    unUser?.();unUser=null;closeHome();closeAll();show('');for(const h of ids){await leave(h);me=forget(h)}await userDoc().delete();await leaving(()=>user.delete())}
  catch(e){stay(e);if(!unUser)watchUser()}});

function watchUser(){unUser=userDoc().onSnapshot({includeMetadataChanges:true},s=>{if(s.metadata.hasPendingWrites||(!s.exists&&s.metadata.fromCache))return;me=s.data()||{home:'',homes:{}};route()},()=>say('Your account could not be loaded. Close the app and open it again.'))}
if(!self.FB)say('This app is not connected to its database yet.');
else{firebase.initializeApp(FB);auth=firebase.auth();db=firebase.firestore();
  if(FB.emu){auth.useEmulator('http://127.0.0.1:9099',{disableWarnings:true});db.useEmulator('127.0.0.1',8080)}
  db.enablePersistence({synchronizeTabs:true}).catch(()=>{});readHash();
  auth.onAuthStateChanged(async u=>{if(going)return;await signingUp;unUser?.();unUser=null;closeHome();closeAll();user=u;me=null;if(!u){mode(!!invite());return show('auth')}show('');watchUser()});
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})}

}
