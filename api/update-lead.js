import {noCache,bodyOf} from '../lib/admissions.mjs';
import {agentAuthorised,registerAdmission} from '../lib/conversation.mjs';

export default async function handler(req,res){
  noCache(res);
  if(req.method!=='POST')return res.status(405).json({success:false,message:'Use POST'});
  if(!agentAuthorised(req))return res.status(401).json({success:false,message:'Invalid agent credential'});
  let body;
  try{body=bodyOf(req);}catch{return res.status(400).json({success:false,message:'Invalid JSON body'});}
  try{
    const result=await registerAdmission(body,AbortSignal.timeout(20000));
    return res.status(result.status).json(result.body);
  }catch{
    return res.status(502).json({success:false,message:'Unable to save to Kipps CRM. Do not confirm success; retry or escalate.'});
  }
}
