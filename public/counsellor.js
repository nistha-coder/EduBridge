const $=id=>document.getElementById(id);
let contacts=[],selected=null,secret='';
const fieldNames=['student_name','student_class','target_exam','city','preferred_timing','preferred_language','lead_score','lead_category','admission_stage','demo_date','whatsapp_opt_in','lead_summary'];
function status(message,error=false){$('status').textContent=message;$('status').className=error?'error':'';}
function title(contact){return [contact.first_name,contact.last_name].filter(Boolean).join(' ')||contact.phone_number||'Unknown contact';}
async function call(action,extra={}){const response=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+secret},body:JSON.stringify({action,...extra})});const result=await response.json().catch(()=>({message:'Invalid backend response'}));if(!response.ok)throw Error(result.message||'Request failed');return result;}
function showResult(data){$('result').hidden=false;$('result').textContent=typeof data==='string'?data:JSON.stringify(data,null,2);}
function render(){
  const count=(field,value)=>contacts.filter(c=>c.custom_fields?.[field]===value).length;
  $('total').textContent=contacts.length;$('hot').textContent=count('lead_category','Hot');$('warm').textContent=count('lead_category','Warm');$('booked').textContent=count('admission_stage','Demo Booked');
  const q=$('search').value.toLowerCase();const rows=contacts.filter(c=>(title(c)+' '+c.phone_number+' '+(c.custom_fields?.student_name||'')).toLowerCase().includes(q));$('contacts').replaceChildren();
  if(!rows.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=4;td.textContent='No matching contacts.';tr.append(td);$('contacts').append(tr);}
  for(const c of rows){const tr=document.createElement('tr');if(c.id===selected?.id)tr.className='selected';const td=document.createElement('td');const btn=document.createElement('button');btn.textContent=title(c);btn.onclick=()=>{selected=c;$('transcript').value='';$('reviewed').checked=false;$('confirmed').checked=false;$('date').value='';$('result').hidden=true;render();};const phone=document.createElement('small');phone.textContent=c.phone_number;td.append(btn,phone);tr.append(td);for(const v of [c.custom_fields?.lead_category,c.custom_fields?.lead_score,c.custom_fields?.admission_stage]){const cell=document.createElement('td');cell.textContent=v??'—';tr.append(cell);}$('contacts').append(tr);}
  $('controls').disabled=!selected;$('selectedTitle').textContent=selected?title(selected):'Select a contact';$('fields').replaceChildren();
  if(selected)for(const k of fieldNames){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k.replaceAll('_',' ');dd.textContent=String(selected.custom_fields?.[k]??'—');$('fields').append(dt,dd);}
}
async function load(){const r=await call('contacts');contacts=r.contacts;selected=contacts.find(c=>c.id===selected?.id)||null;render();}
async function run(button,work){button.disabled=true;status('Working…');try{await work();status('Done.');}catch(e){status(e.message,true);}finally{button.disabled=false;}}
$('load').onclick=()=>run($('load'),async()=>{if($('secret').value.trim())secret=$('secret').value.trim();$('secret').value='';selected=null;contacts=[];render();await load();});
$('search').oninput=render;
for(const id of ['preview','qualify'])$(id).onclick=()=>run($(id),async()=>{if(!selected||!$('reviewed').checked||!$('transcript').value.trim())throw Error('Select the contact, paste the messages and confirm their identity.');const save=id==='qualify';const result=await call('qualify',{contact_id:selected.id,transcript:$('transcript').value,reviewed:true,save});showResult(result);if(save)await load();});
$('book').onclick=()=>run($('book'),async()=>{if(!$('confirmed').checked||!$('date').value)throw Error('Select a date and verify availability first.');showResult(await call('book',{contact_id:selected.id,date:$('date').value,confirmed:true}));await load();});
$('draft').onclick=()=>run($('draft'),async()=>{const r=await call('draft',{contact_id:selected.id});showResult(r.draft||r.message);});
$('optout').onclick=()=>run($('optout'),async()=>{if(!window.confirm('Record this contact as opted out of WhatsApp follow-ups?'))return;showResult(await call('opt-out',{contact_id:selected.id}));await load();});
