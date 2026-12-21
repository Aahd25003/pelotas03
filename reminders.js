import {createRemoteJWKSet,jwtVerify} from 'jose';

const issuer='https://token.actions.githubusercontent.com';
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'),{timeoutDuration:4500});
const repo='Aahd25003/pelotas03';
const ref='refs/heads/main';
const workflow=repo+'/.github/workflows/lembretes.yml@'+ref;
export async function reminderAccess(req){
 const auth=req.headers.get('authorization')||'';
 if(req.method!=='POST'||auth.length>12000||!auth.startsWith('Bearer '))return false;
 try{
   const {payload:p}=await jwtVerify(auth.slice(7),keys,{
     algorithms:['RS256'],issuer,audience:'https://pelotas03.pages.dev/reminders',
     requiredClaims:['exp','iat','sub'],maxTokenAge:'5m',clockTolerance:5
   });
   if(p.repository_id!=='1499806342'||p.repository!==repo||p.ref!==ref||
      p.workflow_ref!==workflow||(p.job_workflow_ref&&p.job_workflow_ref!==workflow)||
      p.runner_environment!=='github-hosted')return false;
   return req.headers.get('x-reminder-check')==='1'?
     ['push','workflow_dispatch'].includes(p.event_name):
     ['schedule','workflow_dispatch'].includes(p.event_name);
 }catch{return false}
}
