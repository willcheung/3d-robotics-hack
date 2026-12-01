import {randomBytes} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {hostedApi} from '../server/hosted-api.mjs';
import {onboardingService} from '../server/onboarding.mjs';
import {MemoryStore} from '../tests/helpers/memory-store.mjs';
import {LocalCheck} from '../tests/helpers/local-check.mjs';

// Only the opt-in loopback preview imports this adapter. It has no provider credentials.
export async function localFamilyPreview(appOrigin){
  const {hostname,host,protocol}=new URL(appOrigin);
  if(protocol!=='http:'||!['127.0.0.1','localhost'].includes(hostname))throw Error('Local accounts require a loopback preview.');
  const inbox=join('work','preview-inbox');
  await mkdir(inbox,{recursive:true,mode:0o700});
  const mail={enabled:true,async send({to,subject,text,id}){
    if(!to.endsWith('.test'))throw Error('Use a .test address for the local inbox.');
    const file=subject==='Your RoboLab sign-in code'?'signin.txt':'family.txt';
    await writeFile(join(inbox,file),subject+'\n\n'+text,{mode:0o600});
    return {id};
  }};
  const store=new MemoryStore(),password=randomBytes(48).toString('hex');
  const options={store,password,appOrigin,mail,alternateOrigin:null,recoveryOrigin:null};
  const deliver=onboardingService({...options,weeklyEnabled:false});
  const enqueue=async(message,{delaySeconds=0}={})=>{
    setTimeout(()=>void deliver.deliver(message).catch(()=>{}),1000*delaySeconds).unref();
  };
  const handle=hostedApi({...options,Run:LocalCheck,enqueue});
  return async(req,res)=>{
    if(!req.url?.startsWith('/api/family'))return false;
    if(req.headers.host!==host){res.writeHead(403);res.end();return true;}
    return handle(req,res);
  };
}
