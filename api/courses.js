import {programs,demoNotice} from '../lib/admissions.mjs';
export default function handler(req,res){
  if(!['GET','POST'].includes(req.method))return res.status(405).json({message:'Use GET or POST'});
  return res.status(200).json({demo:true,notice:demoNotice,programs});
}
