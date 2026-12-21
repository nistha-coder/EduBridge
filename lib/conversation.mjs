import { timingSafeEqual } from 'node:crypto';
import {calculateLead,category,phoneDigits,validPhone,listContacts,getContact,saveFields,text} from './admissions.mjs';

const aliases=new Map([
  ['student name','student_name'],['name','student_name'],
  ['current class','student_class'],['class','student_class'],['grade','student_class'],
  ['education board','education_board'],['board','education_board'],
  ['target exam','target_exam'],['exam','target_exam'],['course','target_exam'],
  ['academic year','academic_year'],['year','academic_year'],['city','city']
]);
const keys=['student_name','student_class','education_board','target_exam','academic_year','city'];
export function agentAuthorised(req,env=process.env){
  const key=env.KIPPS_AGENT_SECRET;
  if(typeof key!=='string'||key.length<32)return false;
  const actual=Buffer.from(String(req.headers?.authorization||''));
  const expected=Buffer.from('Bearer '+key);
  return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
export function parseAdmission(message){
  const values={},errors=[];
  for(const line of message.split(/\r?\n/)){
    const clean=line.trim().replace(/\*/g,'');
    const match=clean.match(/^([^:：]{1,50})[:：]\s*(.*?)\s*$/u);
    if(!match)continue;
    const key=aliases.get(match[1].trim().toLowerCase().replace(/\s+/g,' '));
    if(!key||!match[2])continue;
    const raw=match[2].trim();
    let value='';
    if(key==='student_class'){
      value=raw.match(/^(?:class\s*|grade\s*)?(8|9|10|11|12)(?:th|st|nd)?$/i)?.[1]||(/^dropper$/i.test(raw)?'Dropper':'');
    }else if(key==='target_exam'){
      value=/^jee(?:\s+(?:main|advanced|main\s*(?:&|and)\s*advanced))?$/i.test(raw)?'JEE':/^neet(?:\s+ug)?$/i.test(raw)?'NEET':/^foundation$/i.test(raw)?'Foundation':'';
    }else if(key==='academic_year'){
      const m=raw.match(/^(\d{4})\s*[-–/]\s*(\d{2}|\d{4})$/);if(m){const y=Number(m[1]);const next=y+1;if(y>=2020&&y<=2100&&(m[2]===String(next)||m[2]===String(next).slice(-2)))value=y+'-'+String(next).slice(-2);}
      if(/^(20[2-9]\d|2100)$/.test(raw))value=raw;
    }else if(key==='education_board'){
      value=/^(CBSE|ICSE|ISC|IB|IGCSE)$/i.test(raw)?raw.toUpperCase():/^[\p{L}][\p{L}\p{M}\s.'’-]{1,79}$/u.test(raw)?raw:'';
    }else{
      value=/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]{0,99}$/u.test(raw)?raw:'';
    }
    if(!value){errors.push(key);continue;}
    if(Object.hasOwn(values,key)&&values[key]!==value){errors.push(key);continue;}
    values[key]=value;
  }
  return {values,errors:[...new Set(errors)]};
}
export function qualificationPatch(values,prior={}){
  const merged={...prior,...values};
  const missing=keys.filter(k=>!text(merged[k],150));
  if(missing.length)return {missing};
  const result=calculateLead({...values,course_interest:true},prior);
  const score=Math.max(result.score,Number.isFinite(Number(prior.lead_score))?Math.min(100,Math.max(0,Number(prior.lead_score))):0);
  // An intake refresh must not lower a reviewed score or move a later stage backward.
  const stage=['Demo Booked','Demo Attended','Payment Pending','Admitted','Escalated','Cold'].includes(prior.admission_stage)?prior.admission_stage:'Qualified';
  const summary=prior.lead_summary&&['Demo Booked','Demo Attended','Payment Pending','Admitted','Escalated'].includes(stage)?prior.lead_summary:keys.map(k=>merged[k]).join(' | ').slice(0,1000);
  return {missing:[],fields:{...values,lead_score:score,lead_category:category(score),admission_stage:stage,lead_summary:summary}};
}
export async function registerAdmission({phone_number,student_message},signal,env=process.env,request=fetch){
  if(typeof phone_number!=='string'||! /^\+?[0-9]{10,15}$/.test(phone_number)||!validPhone(phone_number))return {status:400,body:{success:false,message:'Valid conversation sender phone_number required'}};
  if(typeof student_message!=='string'||!student_message.trim()||student_message.length>4000)return {status:400,body:{success:false,message:'Student message required (up to 4000 characters)'}};
  const parsed=parseAdmission(student_message);
  if(parsed.errors.length)return {status:422,body:{success:false,message:'Invalid or conflicting details',invalid_fields:parsed.errors}};
  if(!Object.keys(parsed.values).length)return {status:422,body:{success:false,message:'No labelled admission details found',missing_fields:keys}};
  const matches=(await listContacts(signal,env,request)).filter(c=>phoneDigits(c.phone_number)===phoneDigits(phone_number));
  if(matches.length!==1)return {status:matches.length?409:404,body:{success:false,message:matches.length?'Multiple matching contacts; ask counsellor to resolve':'Contact not found; use the existing website enquiry or WhatsApp contact first'}};
  const contact=await getContact(matches[0].id,signal,env,request);
  if(contact.id!==matches[0].id||phoneDigits(contact.phone_number)!==phoneDigits(phone_number))return {status:409,body:{success:false,message:'Contact identity mismatch'}};
  const prior=contact.custom_fields||{};
  if(prior.student_name&&parsed.values.student_name&&prior.student_name.trim().toLowerCase()!==parsed.values.student_name.trim().toLowerCase())return {status:409,body:{success:false,message:'Different student name on this contact; ask counsellor to review before updating'}};
  const patch=qualificationPatch(parsed.values,prior);
  if(patch.missing.length)return {status:422,body:{success:false,message:'Collect missing details and retry with all confirmed fields',missing_fields:patch.missing}};
  await saveFields(contact,patch.fields,signal,env,request);
  return {status:200,body:{success:true,saved:true,message:'Admission enquiry saved in Kipps CRM',lead_score:patch.fields.lead_score,lead_category:patch.fields.lead_category,admission_stage:patch.fields.admission_stage}};
}
