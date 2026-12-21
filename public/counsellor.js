const $=id=>document.getElementById(id);
let contacts=[],selected=null,signedIn=false;
const textFields={student_name:'Student name',student_class:'Class',target_exam:'Target exam',city:'City',preferred_timing:'Preferred timing',preferred_language:'Language',lead_summary:'Lead summary'};
const intentFields={course_interest:'Interested in coaching',fees_interest:'Asked about fees',demo_interest:'Interested in a demo',enrolment_intent:'Ready to enrol',opted_out:'Requested no more messages',not_interested:'Not interested',human_requested:'Requested a human counsellor'};
const fieldNames=[...Object.keys(textFields),'lead_score','lead_category','admission_stage','demo_date','whatsapp_opt_in'];
function status(message,error=false){$('status').textContent=message;$('status').className=error?'error':'';}
function title(c){return [c.first_name,c.last_name].filter(Boolean).join(' ')||c.phone_number||'Unknown contact';}
function session(active){signedIn=active;$('loginForm').hidden=active;$('signedIn').hidden=!active;if(!active){contacts=[];selected=null;render();}}
async function call(action,extra={},secret=''){
  const response=await fetch('/api/admin',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',...(secret?{Authorization:'Bearer '+secret}:{})},body:JSON.stringify({action,...extra})});
  const result=await response.json().catch(()=>({message:'Invalid backend response'}));
  if(response.status===401)session(false);
  if(!response.ok){const e=Error(result.message||'Request failed');e.code=response.status;throw e;}return result;
}
function showResult(data){$('result').hidden=false;$('result').textContent=typeof data==='string'?data:JSON.stringify(data,null,2);}
function makeReview(){
  for(const [key,caption] of Object.entries(textFields)){
    const label=document.createElement('label');label.textContent=caption;let el;
    if(key==='student_class'||key==='target_exam'){
      el=document.createElement('select');const opts=key==='student_class'?['','8','9','10','11','12','Dropper']:['','JEE','NEET','Foundation'];
      for(const v of opts){const o=document.createElement('option');o.value=v;o.textContent=v||'Not provided';el.append(o);}
    }else{el=document.createElement(key==='lead_summary'?'textarea':'input');el.maxLength=key==='lead_summary'?1000:150;}
    el.id='review_'+key;el.oninput=()=>{$('reviewConfirmed').checked=false;};label.append(el);$('reviewFields').append(label);
  }
  for(const [key,caption] of Object.entries(intentFields)){
    const label=document.createElement('label');label.className='check';const el=document.createElement('input');el.type='checkbox';el.id='review_'+key;el.onchange=()=>{$('reviewConfirmed').checked=false;};label.append(el,document.createTextNode(caption));$('reviewIntents').append(label);
  }
}
function setReview(data={}){for(const k of Object.keys(textFields))$('review_'+k).value=data[k]||'';for(const k of Object.keys(intentFields))$('review_'+k).checked=data[k]===true;$('reviewConfirmed').checked=false;}
function reviewData(){return {...Object.fromEntries(Object.keys(textFields).map(k=>[k,$('review_'+k).value.trim()])),...Object.fromEntries(Object.keys(intentFields).map(k=>[k,$('review_'+k).checked]))};}
function choose(c){selected=c;$('transcript').value='';$('reviewed').checked=false;$('confirmed').checked=false;$('date').value=c.custom_fields?.demo_date||'';$('result').hidden=true;setReview(c.custom_fields||{});$('extractionNotice').textContent='Review the details and confirmed intents. Nothing is saved until you click Save reviewed lead.';render();}
function render(){
  const count=(field,value)=>contacts.filter(c=>c.custom_fields?.[field]===value).length;
  $('total').textContent=signedIn?contacts.length:'—';$('hot').textContent=signedIn?count('lead_category','Hot'):'—';$('warm').textContent=signedIn?count('lead_category','Warm'):'—';$('booked').textContent=signedIn?count('admission_stage','Demo Booked'):'—';
  const q=$('search').value.toLowerCase();const rows=contacts.filter(c=>(title(c)+' '+c.phone_number+' '+(c.custom_fields?.student_name||'')).toLowerCase().includes(q));$('contacts').replaceChildren();
  if(!rows.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent=signedIn?'No matching contacts.':'Sign in to load contacts.';tr.append(td);$('contacts').append(tr);}
  for(const c of rows){const tr=document.createElement('tr');if(c.id===selected?.id)tr.className='selected';const td=document.createElement('td');const btn=document.createElement('button');btn.textContent=title(c);btn.onclick=()=>choose(c);const phone=document.createElement('small');phone.textContent=c.phone_number;td.append(btn,phone);tr.append(td);for(const v of [c.custom_fields?.lead_category,c.custom_fields?.lead_score,c.custom_fields?.admission_stage]){const cell=document.createElement('td');cell.textContent=v??'—';tr.append(cell);}$('contacts').append(tr);}
  $('controls').disabled=!selected;$('selectedTitle').textContent=selected?title(selected):'Select a contact';$('fields').replaceChildren();
  if(selected)for(const k of fieldNames){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k.replaceAll('_',' ');dd.textContent=String(selected.custom_fields?.[k]??'—');$('fields').append(dt,dd);}
  if(!selected){setReview();$('transcript').value='';$('result').hidden=true;}
}
async function load(){const r=await call('contacts');session(true);contacts=r.contacts;selected=contacts.find(c=>c.id===selected?.id)||null;render();}
async function run(button,work){button.disabled=true;status('Working…');try{const message=await work();status(message||'Done.');}catch(e){status(e.message,true);}finally{button.disabled=false;}}
$('load').onclick=()=>run($('load'),async()=>{const secret=$('secret').value.trim();if(!secret)throw Error('Enter your access secret.');await call('login',{},secret);$('secret').value='';await load();return 'Signed in. Contacts loaded from Kipps.';});
$('secret').onkeydown=e=>{if(e.key==='Enter')$('load').click();};
$('refresh').onclick=()=>run($('refresh'),async()=>{await load();return 'Contacts refreshed from Kipps.';});
$('logout').onclick=()=>run($('logout'),async()=>{await call('logout');session(false);return 'Signed out.';});
$('search').oninput=render;
$('preview').onclick=()=>run($('preview'),async()=>{if(!selected||!$('reviewed').checked||!$('transcript').value.trim())throw Error('Select a contact, paste messages and confirm their identity.');const id=selected.id;const r=await call('qualify',{contact_id:id,transcript:$('transcript').value,reviewed:true});if(selected?.id!==id)return 'Contact changed. Select the original contact to try again.';setReview({...selected.custom_fields,...Object.fromEntries(Object.entries(r.extraction).filter(([,v])=>typeof v!=='string'||v.trim()))});$('extractionNotice').textContent=r.message;showResult('Preview: '+r.score+'/100 · '+r.category+' — Not saved yet. Review the fields, confirm and save.');return r.message;});
$('qualify').onclick=()=>run($('qualify'),async()=>{if(!selected||!$('reviewConfirmed').checked)throw Error('Review the fields and confirm the details first.');const id=selected.id;const r=await call('reviewed-lead',{contact_id:id,extraction:reviewData(),reviewed:true});await load();if(selected?.id===id){$('reviewConfirmed').checked=false;showResult('Saved in Kipps CRM: '+r.score+'/100 · '+r.category);}return r.message;});
$('book').onclick=()=>run($('book'),async()=>{if(!$('confirmed').checked||!$('date').value)throw Error('Select a date and verify availability first.');const r=await call('book',{contact_id:selected.id,date:$('date').value,confirmed:true});await load();showResult(r.message);return r.message;});
$('draft').onclick=()=>run($('draft'),async()=>{const r=await call('draft',{contact_id:selected.id});showResult(r.draft||r.message);return r.message;});
$('optout').onclick=()=>run($('optout'),async()=>{if(!window.confirm('Record this contact as opted out of WhatsApp follow-ups?'))return 'Cancelled.';const r=await call('opt-out',{contact_id:selected.id});await load();showResult(r.message);return r.message;});
makeReview();render();status('Checking your session…');load().then(()=>status('Contacts loaded from Kipps.')).catch(e=>status(e.code===401?'Sign in to access your contacts.':e.message,e.code!==401));
