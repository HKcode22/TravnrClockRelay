/** Owner-run recovery-pair GitHub PAT rotation. ONLY current cron-job.org
 * HTTP Authorization is updated. No scheduler, lease, target workflow,
 * provider, database, replay, paid admission, or production Git commit. */
import {execFileSync} from "node:child_process";
import {existsSync,openSync,closeSync,writeFileSync,fsyncSync,lstatSync} from "node:fs";
import {dirname,isAbsolute,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {ACTUAL_PAIR,managedSpec,exactManaged} from "./cron-admin.mjs";
const RELAY="HKcode22/TravnrClockRelay",PIN="e22cd1bca36a93bbb46bc22962a13b982b01ffec";
const LEASE="2026-12-30T08:00:00.000Z",ROOT="https://api.cron-job.org";
const hold=c=>{throw Error("HOLD_RECOVERY_PAIR_AUTH_"+c)};
const tokenShape=x=>typeof x==="string"&&/^github_pat_[A-Za-z0-9_]{25,}$/.test(x);
const zero=Object.freeze({providerCalls:0,databaseWrites:0,githubDispatches:0,paidGoGranted:false});
const authHeader=(token)=>"Bearer "+token;
const idOf=x=>Number.isSafeInteger(x)&&x>0;
async function realRequest(key,method,path,body){
 if(typeof key!=="string"||key.length<16||!["GET","PATCH"].includes(method)||
  !/^\/jobs(?:\/(?:8890475|8890476))?$/.test(path)||
  (method==="PATCH"&&(path==="/jobs"||Object.keys(body??{}).join()!=="job"||
   Object.keys(body.job??{}).join()!=="extendedData")))hold("REQUEST_SCOPE");
 let response;try{response=await fetch(ROOT+path,{method,
  headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
  redirect:"error",signal:AbortSignal.timeout(12000),
  ...(body?{body:JSON.stringify(body)}:{})});
 }catch{hold("CRON_API_UNAVAILABLE_NO_RETRY")}
 if(!response.ok)hold("CRON_HTTP_"+response.status+"_NO_RETRY");
 try{return await response.json()}catch{hold("CRON_INVALID_READBACK")}
}
function specFor({lane,token,now}){return managedSpec({lane,token,until:LEASE,now})}
const tokenIn=j=>Object.entries(j?.extendedData?.headers??{}).find(([k])=>k.toLowerCase()==="authorization")?.[1];
export async function inspectRecoveryPair({token,now,pin,checkPin,request}){
 if(!tokenShape(token)||!Number.isSafeInteger(now)||now<Date.parse("2026-12-07T06:14:03.000Z")||
  now>=Date.parse(LEASE)||pin!==PIN||typeof checkPin!=="function"||
  typeof request!=="function")hold("EXACT_SCOPE");
 if(await checkPin()!==PIN)hold("RELAY_MAIN_DRIFT");
 const existing=await request("GET","/jobs");
 if(existing?.someFailed!==false||!Array.isArray(existing.jobs)||existing.jobs.length>100)
  hold("CRON_LIST_UNVERIFIED");
 const rows=[];
 for(const {lane,jobId} of ACTUAL_PAIR){
  const spec=specFor({lane,token,now}),found=existing.jobs.filter(x=>x.title===spec.title);
  if(found.length!==1||found[0].jobId!==jobId||found[0].url!==spec.url)hold("CRON_LIST_IDENTITY_DRIFT");
  const j=(await request("GET","/jobs/"+jobId)).jobDetails;
  exactManaged(j,spec,jobId,true,{requireToken:false});
  rows.push({lane,jobId,alreadyNew:tokenIn(j)===authHeader(token),originalBody:j.extendedData.body});
 }
 if(await checkPin()!==PIN)hold("RELAY_MAIN_DRIFT");
 return rows;
}
export async function rotateRecoveryPair({token,now,pin,checkPin,request,record,canWrite=false}){
 const initial=await inspectRecoveryPair({token,now,pin,checkPin,request});
 const results=initial.map(({lane,jobId,alreadyNew})=>({lane,jobId,credentialUpdated:alreadyNew}));
 if(initial.every(x=>x.alreadyNew))return {status:"EXACT_RECOVERY_PAIR_TOKEN_ALREADY_MATCHES_NO_WRITE",
  relayPin:PIN,leaseUntilUtc:LEASE,cronMutations:0,jobs:results,...zero};
 if(initial.some(x=>x.alreadyNew))hold("PARTIAL_REKEY_INDEPENDENT_REVIEW_REQUIRED");
 if(!canWrite) return {status:"EXACT_RECOVERY_PAIR_TOKEN_ROTATION_NEEDED_NO_WRITE",
  relayPin:PIN,leaseUntilUtc:LEASE,cronMutations:0,jobs:results,...zero};
 if(typeof record!=="function")hold("DURABLE_JOURNAL_REQUIRED");
 let writes=0;
 for(const row of initial){
  if(await checkPin()!==PIN)hold("RELAY_MAIN_DRIFT");
  // Persist attempt first. A lost PATCH response cannot cause automatic
  // replay. This journal also keeps a second owner invocation read-only.
  record({status:"EXACT_CURRENT_CRON_TOKEN_REKEY_ATTEMPT",lane:row.lane,
   jobId:row.jobId,relayPin:PIN,atUtc:new Date().toISOString()});
  const path="/jobs/"+row.jobId;
  await request("PATCH",path,{job:{extendedData:{
   headers:{Authorization:authHeader(token),Accept:"application/vnd.github+json",
    "Content-Type":"application/json","X-GitHub-Api-Version":"2022-11-28"},
   body:row.originalBody}}});
  writes++;
  const verified=(await request("GET",path)).jobDetails;
  exactManaged(verified,specFor({lane:row.lane,token,now}),row.jobId,true);
  record({status:"EXACT_CURRENT_CRON_TOKEN_REKEY_READBACK",lane:row.lane,
   jobId:row.jobId,relayPin:PIN,atUtc:new Date().toISOString()});
 }
 if(await checkPin()!==PIN)hold("RELAY_MAIN_DRIFT");
 // Independently confirm both jobs after all writes, without re-execution.
 const final=await inspectRecoveryPair({token,now,pin,checkPin,request});
 if(!final.every(x=>x.alreadyNew))hold("FINAL_PAIR_READBACK");
 return {status:"EXACT_RECOVERY_PAIR_AUTH_ROTATED_NOT_RELAY_OR_COLLECTION_PROOF",
  relayPin:PIN,leaseUntilUtc:LEASE,cronMutations:writes,
  jobs:final.map(x=>({lane:x.lane,jobId:x.jobId,credentialUpdated:true})),...zero};
}
function ownerMainPin(){
 try{
  const x=execFileSync("gh",["api","repos/"+RELAY+"/git/ref/heads/main","--jq",".object.sha"],{
   encoding:"utf8",timeout:15000,maxBuffer:2048,
   env:{PATH:process.env.PATH,HOME:process.env.HOME,GH_PROMPT_DISABLED:"1",
    ...(process.env.GH_TOKEN?{GH_TOKEN:process.env.GH_TOKEN}:{}),
    ...(process.env.GH_CONFIG_DIR?{GH_CONFIG_DIR:process.env.GH_CONFIG_DIR}:{}),
    ...(process.env.XDG_CONFIG_HOME?{XDG_CONFIG_HOME:process.env.XDG_CONFIG_HOME}:{})},
   stdio:["ignore","pipe","ignore"]}).trim();
  return x;
 }catch{hold("GITHUB_REF_READ_UNAVAILABLE")}
}
function safeJournal(path){
 if(!isAbsolute(path)||existsSync(path))hold("JOURNAL_MUST_BE_NEW");
 const parent=lstatSync(dirname(path));
 if(!parent.isDirectory()||parent.isSymbolicLink()||parent.uid!==process.getuid()||
  (parent.mode&0o077)!==0)hold("PRIVATE_JOURNAL_DIRECTORY_REQUIRED");
}
async function main(){
 const e=process.env,mode=process.argv[2];
 if(!["--inspect","--execute"].includes(mode)||process.argv.length!==3)hold("USAGE_INSPECT_OR_EXECUTE");
 if(e.GITHUB_ACTIONS==="true"||e.DATABASE_URL||e.V39_DATABASE_RUNTIME_URL||e.AERODATABOX_API_KEY||
  e.RAPIDAPI_KEY||e.AERODATABOX_WEBHOOK_SECRET||e.TRAVNR_TARGET_ACTIONS_TOKEN||
  e.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
  e.NODE_TLS_REJECT_UNAUTHORIZED==="0")hold("PRODUCTION_CREDENTIALS_FORBIDDEN");
 const key=e.TRAVNR_CRON_ACCOUNT_KEY,token=e.TRAVNR_CRON_RELAY_TOKEN;
 if(!tokenShape(token)||typeof key!=="string"||key.length<16)hold("OWNER_CREDENTIALS_REQUIRED");
 let reads=0,writes=0;
 const request=async(method,path,body)=>{
  if(method==="GET"&&++reads>9||method==="PATCH"&&++writes>2)hold("BOUNDED_API_LIMIT");
  return realRequest(key,method,path,body);
 };
 const args={token,now:Date.now(),pin:PIN,checkPin:async()=>ownerMainPin(),request};
 if(mode==="--inspect"){
  const out=await rotateRecoveryPair(args);console.log(JSON.stringify(out));return;
 }
 const journal=e.TRAVNR_RECOVERY_PAIR_REKEY_JOURNAL;
 if(!journal)hold("JOURNAL_REQUIRED");
 safeJournal(journal);
 const record=x=>{
  const fd=openSync(journal,existsSync(journal)?"a":"wx",0o600);
  try{writeFileSync(fd,JSON.stringify(x)+"\n");fsyncSync(fd)}finally{closeSync(fd)}
 };
 const out=await rotateRecoveryPair({...args,record,canWrite:true});
 if(existsSync(journal))record(out);
 console.log(JSON.stringify(out));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 main().catch(e=>{const code=String(e?.message??"");
  console.error(/^HOLD_RECOVERY_PAIR_AUTH_[A-Z0-9_]+$/.test(code)?code:"HOLD_RECOVERY_PAIR_AUTH_REDACTED_NO_RETRY");process.exitCode=2});
