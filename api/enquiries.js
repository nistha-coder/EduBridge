export default async function handler(req,res){
  if(req.method!=='POST') return res.status(405).json({message:'Method not allowed.'});
  let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};}catch{return res.status(400).json({message:'Invalid request.'});}
  if(!body||typeof body!=='object')return res.status(400).json({message:'Invalid request.'});
  const {parent_name,student_name,phone,email,student_class,exam,city,language,consent}=body;
  const phoneDigits=String(phone||'').replace(/\D/g,'');
  if(![parent_name,student_name,student_class,exam,city,language].every(x=>typeof x==='string'&&x.trim()&&x.length<150)||!/^([1-9]\d{9,14})$/.test(phoneDigits)||consent!==true||!['jee','neet','foundation'].includes(exam))return res.status(400).json({message:'Please fill in the required fields, a valid phone number and consent.'});
  if(!process.env.N8N_ENQUIRY_WEBHOOK_URL)return res.status(503).json({message:'Demo mode: live admissions automation is not connected. No enquiry was sent.'});
  try{
    const r=await fetch(process.env.N8N_ENQUIRY_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json',...(process.env.N8N_ENQUIRY_WEBHOOK_SECRET?{'Authorization':`Bearer ${process.env.N8N_ENQUIRY_WEBHOOK_SECRET}`}:{})},body:JSON.stringify({first_name:parent_name.trim(),student_name:student_name.trim(),phone:phoneDigits.length===10?`+91${phoneDigits}`:`+${phoneDigits}`,email:typeof email==='string'?email.trim():'',student_class,exam,city:city.trim(),language,whatsapp_opt_in:true,source:'website',stage:'new',submitted_at:new Date().toISOString()}),signal:AbortSignal.timeout(8000)});
    if(!r.ok) return res.status(502).json({message:'The admissions system could not receive your enquiry. Please try again.'});
    return res.status(200).json({live:true,message:'Enquiry received. Thanks for requesting admissions guidance.'});
  }catch{return res.status(502).json({message:'The admissions system is temporarily unavailable. Please retry.'});}
}
