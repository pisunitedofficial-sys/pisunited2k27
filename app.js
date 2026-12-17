/* Shared booking logic for every template. Each page sets window.TPL = {pass(x,left,out), dish(m)} before loading this file. */
{
/* ===== SETTINGS — edit these ===== */
const CONFIG={
  SCRIPT_URL:'https://script.google.com/macros/s/AKfycbyhFrLPjxHNAnHXN2fToTuvYVMhXwQoSibKK90xLOCguIbdO-6sUl4X3ZAAa8P_Gy6c/exec',                 // paste your Google Apps Script web app URL here
  UPI_ID:'saiproductionevents25@sbi', // your UPI ID
  UPI_NAME:'SAI PRODUCTION AND EVENT'
};
const PASSES=[
 {id:'vip',n:'VIP Experience',p:3499,op:4000,unit:'person',c:'#e8b86a',min:4,max:12,x:'Minimum 4 persons',f:['Dedicated table service','Unlimited snacks & main course served at your table','Special artist interaction','Beautifully decorated tables with pots','Choice of 90 ml serve or 1 beer or 1 mocktail','Exclusive sofa sitting','Dedicated VIP bar counter section']},
 {id:'couple',n:'Couples Package',p:3999,op:5000,unit:'couple',c:'#e0566b',min:1,max:5,who:'1 man + 1 woman',f:['Beautifully decorated tables','Comfortable chair seating','Dedicated snacks counter','Unlimited snacks & main course','Access to the bar counter']},
 {id:'girls',n:'Girls Group / Families',p:1999,op:2500,unit:'person',c:'#c98bd9',min:2,max:5,badge:'2 to 5 persons · ₹1,999 each',kids:'Children under 10 free · age 10+ ₹1,999',f:['Children under 10 enter free','Beautifully decorated tables','Comfortable chair seating','Dedicated snacks counter','Unlimited snacks & main course','Access to the bar counter']},
 {id:'cstand',n:'Couple Standing Pass',p:2399,op:2800,unit:'couple',c:'#5fbfb2',min:1,max:5,who:'1 man + 1 woman',f:['Unlimited snacks & main course','Access to the party & dance floor']},
 {id:'stand',n:'Standing Pass',p:1199,op:1500,unit:'person',c:'#9ccf6e',min:1,max:10,f:['Unlimited snacks & main course','Access to the bar counter']}
];
const MENU=[
 {h:'Soup',t:'v',i:['Veg Manchow Soup','Veg Lemon Coriander Soup'],img:'soup'},
 {h:'Non-veg starters',t:'n',i:['Chicken Lakhnavi Tikka','Classic Chilly Chicken','Fish Fry'],img:'nonveg'},
 {h:'Veg starters',t:'v',i:['Paneer Afgani Tikka','Veg Harabhara Kebab','Veg Shanghai Roll'],img:'veg'},
 {h:'Main course',t:'',i:['Chicken Roganjosh','Paneer Siya Mirch Masala','Veg Nizami Handi','Methi Mutter Malai','Dal Tadka','Jeera Rice'],img:'main'},
 {h:'Indian breads',t:'v',i:['Lachha Paratha','Tandoori Roti','Chapati'],img:'bread'},
 {h:'On the side',t:'v',i:['Fresh Green Salad','Papad','Pickle','Green Chutney'],img:'salad'},
 {h:'Desserts',t:'v',i:['Moong Badam Halwa','Ras Angoori','Ice Cream'],img:'dessert'},
 {h:'Beverages',t:'',i:['Mocktails','Cocktails','Cold drinks','Water'],src:'drinks.svg'}
];
/* ================================= */
const T=window.TPL||{};
const $=s=>document.getElementById(s);
const $$=s=>[...document.querySelectorAll(s)];
const fmt=v=>'₹'+Number(v).toLocaleString('en-IN');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LIVE=!!CONFIG.SCRIPT_URL;
window.PIS={PASSES,MENU,fmt};
let left={};let st={pass:'vip',q:4,ref:'',kids:0};

function renderPasses(){
  $$('[data-passes]').forEach(el=>{el.innerHTML=PASSES.map(x=>{const l=left[x.id];return T.pass(x,l,l===0)}).join('')});
  if(T.after)T.after();
  $('pass').innerHTML=PASSES.map(x=>`<option value="${x.id}" ${left[x.id]===0?'disabled':''}>${x.n} — ${fmt(x.p)} per ${x.unit}${x.op?` (was ${fmt(x.op)})`:''}${left[x.id]===0?' (sold out)':''}</option>`).join('');
  $('pass').value=st.pass;
}
$$('[data-menu]').forEach(el=>el.innerHTML=MENU.map(m=>T.dish(m)).join(''));

const cur=()=>PASSES.find(x=>x.id===st.pass);
const maxQ=c=>Math.min(c.max,left[c.id]!=null?left[c.id]:c.max);
function upd(){const c=cur();st.q=Math.max(c.min,Math.min(st.q,maxQ(c)));
  $('qlab').textContent=c.unit==='couple'?'Number of couples':'Number of persons';
  $('q').textContent=st.q;$('tot').textContent=fmt(c.p*st.q);
  $('qhint').textContent=c.badge?`Book ${c.min} to ${c.max} persons — ₹${c.p.toLocaleString('en-IN')} each.`:c.min>1?`Minimum ${c.min} persons for this pass. You can book ${c.min} or more, not fewer.`:(c.unit==='couple'?'Each couple pass is for 1 man + 1 woman.':'');
  $('minus').disabled=st.q<=c.min;$('kidsRow').hidden=c.id!=='girls';if(c.id!=='girls')st.kids=0;$('kq').textContent=st.kids;$('kminus').disabled=st.kids<=0;}
function step(n){['p1','p2','p3','p4'].forEach((id,i)=>$(id).hidden=i!==n-1);[...$('steps').children].forEach((li,i)=>li.classList.toggle('on',i<Math.min(n,3)));$('book').scrollIntoView({behavior:'smooth',block:'start'})}

document.addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b||b.disabled)return;st.pass=b.dataset.p;st.q=cur().min;$('pass').value=st.pass;$('e1').textContent='';upd();step(1)});
$('pass').addEventListener('change',e=>{st.pass=e.target.value;st.q=cur().min;$('e1').textContent='';upd()});
$('minus').onclick=()=>{const c=cur();if(st.q<=c.min){$('e1').textContent=`${c.n} needs at least ${c.min} ${c.unit}s.`;return}st.q--;$('e1').textContent='';upd()};
$('kminus').onclick=()=>{st.kids=Math.max(0,st.kids-1);upd()};$('kplus').onclick=()=>{st.kids=Math.min(20,st.kids+1);upd()};
$('plus').onclick=()=>{const c=cur();if(st.q>=maxQ(c))$('e1').textContent=`You can book up to ${maxQ(c)} ${c.unit}s of this pass at once.`;else $('e1').textContent='';st.q++;upd()};

function upiString(){const c=cur();return `upi://pay?pa=${CONFIG.UPI_ID}&pn=${encodeURIComponent(CONFIG.UPI_NAME)}&am=${c.p*st.q}.00&cu=INR&tn=${encodeURIComponent(st.ref+' '+c.n)}`}
$('p1').addEventListener('submit',e=>{e.preventDefault();
  const n=$('name').value.trim(),ph=$('phone').value.replace(/\D/g,'').slice(-10),em=$('email').value.trim();
  let m='';if(n.length<2)m='Enter your full name.';else if(!/^[6-9]\d{9}$/.test(ph))m='Enter a valid 10-digit mobile number.';else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))m='Enter a valid email address — your booking emails go there.';
  $('e1').textContent=m;if(m)return;
  st.ref='R'+Date.now().toString(36).toUpperCase()+Math.random().toString(36).slice(2,6).toUpperCase();
  $('amt').textContent=fmt(cur().p*st.q);$('ref1').textContent=st.ref;$('upiId').textContent=CONFIG.UPI_ID;
  const u=upiString();$('upiLink').href=u;$('qr').innerHTML='';
  try{const q=qrcode(0,'M');q.addData(u);q.make();$('qr').innerHTML=q.createSvgTag({cellSize:4,margin:2,scalable:true})}catch(_){$('qr').textContent='Pay to UPI ID '+CONFIG.UPI_ID}
  step(2)});
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(CONFIG.UPI_ID);$('copy').textContent='Copied'}catch(_){$('copy').textContent='Select and copy'}};
$('back1').onclick=()=>step(1);$('paid').onclick=()=>step(3);$('back2').onclick=()=>step(2);
$('shot').addEventListener('change',e=>{const f=e.target.files[0];if(!f)return;$('prev').src=URL.createObjectURL(f);$('prev').hidden=false;$('dropTxt').textContent=f.name});

function jsonp(url,ms){return new Promise((res,rej)=>{const cb='pisCb'+Math.random().toString(36).slice(2);const s=document.createElement('script');const done=()=>{clearTimeout(t);try{delete window[cb]}catch(_){window[cb]=undefined}s.remove()};const t=setTimeout(()=>{done();rej(new Error('timeout'))},ms||8000);window[cb]=d=>{done();res(d)};s.onerror=()=>{done();rej(new Error('Failed to fetch'))};s.src=url+(url.includes('?')?'&':'?')+'callback='+cb;document.head.appendChild(s)})}
function shrink(file){return new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const k=Math.min(1,800/Math.max(img.width,img.height));const cv=document.createElement('canvas');cv.width=Math.round(img.width*k);cv.height=Math.round(img.height*k);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);res(cv.toDataURL('image/jpeg',.6).split(',')[1])};img.onerror=()=>rej(new Error('img'));img.src=URL.createObjectURL(file)})}

$('p3').addEventListener('submit',async e=>{e.preventDefault();
  const utr=$('utr').value.replace(/\D/g,'');const f=$('shot').files[0];let m='';
  if(utr.length!==12)m='Enter the 12-digit UPI transaction ID (UTR) from your payment app.';else if(!f)m='Upload a screenshot of your payment.';
  $('e3').textContent=m;if(m)return;
  const c=cur();const data={name:$('name').value.trim(),phone:$('phone').value.replace(/\D/g,'').slice(-10),email:$('email').value.trim(),pass:c.id,qty:st.q,kids:c.id==='girls'?st.kids:0,utr,ref:st.ref};
  const btn=$('submitBtn');btn.disabled=true;btn.textContent='Saving your booking…';$('e3').textContent='';$('e3').insertAdjacentHTML('beforeend','<span style="color:var(--mute)">This takes about 5–10 seconds. Please don\'t close the page.</span>');let id,passNos=[];
  try{
    if(LIVE){const shot=await shrink(f);const U=CONFIG.SCRIPT_URL;const R=encodeURIComponent(st.ref);
      const parts=shot.match(/[\s\S]{1,1200}/g)||[];let k=0,doneN=0;
      const worker=async()=>{while(k<parts.length){const i=k++;let ok=false;for(let t=0;t<3&&!ok;t++){try{const r=await jsonp(U+'?action=chunk&ref='+R+'&i='+i+'&data='+encodeURIComponent(parts[i]),10000);ok=!!(r&&r.ok)}catch(_){}}if(!ok)throw new Error('Screenshot upload failed. Check your internet connection and try again.');doneN++;btn.textContent='Uploading screenshot… '+Math.round(doneN/parts.length*100)+'%'}};
      await Promise.all(Array.from({length:6},worker));
      btn.textContent='Confirming…';
      let j=null;
      try{j=await jsonp(U+'?action=book&n='+parts.length+'&p='+encodeURIComponent(JSON.stringify(data)),30000)}catch(_){}
      const t0=Date.now();while(!j&&Date.now()-t0<30000){await new Promise(r=>setTimeout(r,1500));btn.textContent='Still confirming… please wait';try{const r=await jsonp(U+'?action=result&ref='+R,8000);if(!r.pending)j=r}catch(_){}}
      if(!j)throw new Error('We could not confirm your booking yet. Please check your email in a few minutes before trying again, or call us.');if(!j.ok){if(j.left){left=j.left;renderPasses();upd()}throw new Error(j.error||'Booking failed')}id=j.id;passNos=j.passNos||[];if(j.left)left=j.left;
    }else{await new Promise(r=>setTimeout(r,700));const s0={vip:161,couple:331,girls:331,cstand:601,stand:601}[c.id];passNos=Array.from({length:st.q},(_,i)=>'PIS-'+(s0+i));id=passNos.length>1?passNos[0]+' to '+passNos[passNos.length-1]:passNos[0];}
  }catch(err){$('e3').textContent=(err.message&&err.message!=='Failed to fetch'?err.message:'Could not submit. Check your internet connection and try again, or call us.');btn.disabled=false;btn.textContent='Submit booking';return}
  btn.disabled=false;btn.textContent='Submit booking';
  $('bid').textContent=id;$('bidLab').textContent=passNos.length>1?'Your pass numbers':'Your pass number';$('sentTo').textContent=data.email;$('demoNote').hidden=LIVE;
  $('sumt').innerHTML=`<tr><td>Name</td><td>${esc(data.name)}</td></tr><tr><td>Pass</td><td>${c.n} × ${st.q} ${c.unit}${st.q>1?'s':''}</td></tr><tr><td>Amount</td><td>${fmt(c.p*st.q)}</td></tr><tr><td>Passes</td><td>${passNos.length} pass${passNos.length>1?'es':''}</td></tr>${data.kids?`<tr><td>Children under 10</td><td>${data.kids} (free)</td></tr>`:''}<tr><td>UPI transaction ID</td><td>${esc(utr)}</td></tr><tr><td>Status</td><td>Confirmed</td></tr>`;
  renderPasses();step(4)});
$('again').onclick=()=>{st.kids=0;$('p1').reset();$('p3').reset();$('prev').hidden=true;$('dropTxt').textContent='Tap to upload your payment screenshot';st.q=cur().min;upd();step(1)};

const END=new Date(2027,0,1,0,0,0);const pad=n=>String(n).padStart(2,'0');
function tick(){let s=Math.max(0,Math.floor((END-new Date())/1000));const d=Math.floor(s/86400);s%=86400;
  const v={d:d,h:pad(Math.floor(s/3600)),m:pad(Math.floor(s%3600/60)),s:pad(s%60)};
  $$('[data-cd]').forEach(el=>el.textContent=v[el.dataset.cd])}
tick();const cdTimer=setInterval(tick,1000);

renderPasses();upd();
if(LIVE){jsonp(CONFIG.SCRIPT_URL+'?action=stock').then(j=>{if(j.ok){left=j.left;renderPasses();upd()}}).catch(()=>{})}
}
