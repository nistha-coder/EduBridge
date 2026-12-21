import {authorised,noCache,bodyOf,listContacts,getContact,saveFields,extractLead,calculateLead,bookingFields,followUpDraft,kipps,text} from '../lib/admissions.mjs';

export default async function handler(req,res){
  noCache(res);
  if(req.method!=='POST')return res.status(405).json({message:'Use POST'});
  if(!authorised(req))return res.status(401).json({message:'Invalid counsellor access secret'});
  try{
    const b=bodyOf(req);const signal=AbortSignal.timeout(25000);
    if(b.action==='contacts'){
      const rows=await listContacts(signal);
      return res.status(200).json({contacts:rows.map(x=>({id:x.id,first_name:x.first_name,last_name:x.last_name,phone_number:x.phone_number,custom_fields:x.custom_fields||{}}))});
    }
    if(b.action==='conversation-probe'){
      // Discover required parameters without guessing, only from an authenticated counsellor.
      const r=await fetch('https://backend.kipps.ai/integrations/whatsapp-conversation-by-number/',{headers:{Authorization:'Api-Key '+process.env.KIPPS_API_KEY},signal,redirect:'error'});
      const raw=await r.text();let output;try{output=JSON.parse(raw)}catch{output=null;}
      // Never return all chats when the endpoint accepts an unfiltered request.
      return res.status(200).json({upstream_status:r.status,result:r.ok?'Endpoint accepted an unfiltered request; content intentionally withheld.':text(typeof output?.detail==='string'?output.detail:typeof output?.error==='string'?output.error:JSON.stringify(Object.keys(output||{})),500)});
    }
    if(!['qualify','book','draft','opt-out'].includes(b.action))return res.status(400).json({message:'Unknown action'});
    const contact=await getContact(b.contact_id,signal);
    if(contact.id!==b.contact_id)throw new Error('Contact identity mismatch');
    if(b.action==='qualify'){
      if(b.reviewed!==true)return res.status(400).json({message:'Confirm that the transcript belongs to the selected contact'});
      const extraction=await extractLead(b.transcript,signal);
      const result=calculateLead(extraction,contact.custom_fields||{});
      if(b.save===true)await saveFields(contact,result.fields,signal);
      return res.status(200).json({success:true,saved:b.save===true,...result});
    }
    if(b.action==='book'){
      const fields=bookingFields(contact,b.date,b.confirmed);
      await saveFields(contact,fields,signal);
      return res.status(200).json({success:true,message:'Counsellor-confirmed demonstration date saved in CRM. No external calendar invite was created.',fields});
    }
    if(b.action==='opt-out'){
      await saveFields(contact,{whatsapp_opt_in:false},signal);
      return res.status(200).json({success:true,message:'WhatsApp consent disabled'});
    }
    const draft=followUpDraft(contact);
    return res.status(200).json({success:true,draft,message:draft?'Draft only: no WhatsApp message was sent.':'Not eligible for follow-up.'});
  }catch(error){
    // Do not include contact content, API responses, keys or transcript in logs.
    const safe=/^(Kipps API returned \d+|Gemini API returned \d+|Set GEMINI_API_KEY and GEMINI_MODEL|KIPPS_API_KEY is not configured|Counsellor confirmation and a valid date are required|Review advanced admission stage before changing booking|Paste student\/parent messages first|Invalid contact ID)$/.test(error.message)?error.message:'Request could not be completed. Check configured credentials and provider availability.';
    return res.status(502).json({message:safe});
  }
}
