import test from "node:test";
import assert from "node:assert/strict";
import {inspectRecoveryPair,rotateRecoveryPair} from "./cron-rekey-current-pair.mjs";
import {ACTUAL_PAIR,managedSpec} from "./cron-admin.mjs";
const PIN="e22cd1bca36a93bbb46bc22962a13b982b01ffec",now=Date.parse("2026-12-20T12:00:00Z"),lease="2026-12-30T08:00:00.000Z";
const old="github_pat_"+"o".repeat(40),fresh="github_pat_"+"n".repeat(40);
function fixture(fault=""){
 const jobs=new Map(ACTUAL_PAIR.map(({jobId,lane})=>[jobId,{jobId,...structuredClone(managedSpec({lane,now,until:lease,token:old})),enabled:true}]));
 if(fault==="disabled")jobs.get(8890475).enabled=false;
 if(fault==="partial")jobs.get(8890475).extendedData.headers.Authorization="Bearer "+fresh;
 if(fault==="drift")jobs.get(8890475).schedule.minutes=[47];
 if(fault==="already")for(const j of jobs.values())j.extendedData.headers.Authorization="Bearer "+fresh;
 const calls=[],events=[];
 const request=async(method,path,body)=>{
  calls.push({method,path,body});
  if(path==="/jobs"&&method==="GET")return {someFailed:false,jobs:[...jobs.values()].map(x=>({jobId:x.jobId,title:x.title,url:x.url}))};
  const id=Number(path.slice(6)),j=jobs.get(id);
  if(!j)throw Error("BAD_ID");
  if(method==="GET")return {jobDetails:structuredClone(j)};
  assert.equal(method,"PATCH");
  assert.deepEqual(Object.keys(body.job),["extendedData"]);
  if(fault==="unknown")throw Error("synthetic lost PATCH ACK");
  jobs.set(id,{...j,extendedData:body.job.extendedData});return {};
 };
 const checkPin=async()=>fault==="main"?"a".repeat(40):PIN;
 const args={token:fresh,now,pin:PIN,checkPin,request,record:x=>events.push(x),canWrite:true};
 return {jobs,calls,events,request,args};
}
test("read-only original pair inventory does not dispatch or mutate",async()=>{
 const f=fixture(),v=await inspectRecoveryPair(f.args);
 assert.equal(v.length,2);assert(v.every(x=>!x.alreadyNew));
 assert.equal(f.calls.filter(x=>x.method!=="GET").length,0);
});
test("exact current pair token is rotated with two bounded header-only PATCHes, original schedule unchanged",async()=>{
 const f=fixture(),v=await rotateRecoveryPair(f.args);
 assert.equal(v.status,"EXACT_RECOVERY_PAIR_AUTH_ROTATED_NOT_RELAY_OR_COLLECTION_PROOF");
 assert.equal(v.cronMutations,2);assert.equal(v.providerCalls,0);assert.equal(v.githubDispatches,0);
 assert.deepEqual(f.calls.filter(x=>x.method==="PATCH").map(x=>x.path),["/jobs/8890475","/jobs/8890476"]);
 assert(!JSON.stringify([v,f.events]).includes(fresh));
 for(const {jobId,lane} of ACTUAL_PAIR){
  const j=f.jobs.get(jobId),shape=managedSpec({lane,now,until:lease,token:fresh});
  assert.equal(j.enabled,true);assert.deepEqual(j.schedule,shape.schedule);
  assert.equal(j.extendedData.body,shape.extendedData.body);
  assert.equal(j.extendedData.headers.Authorization,"Bearer "+fresh);
 }
 const again=await rotateRecoveryPair(f.args);
 assert.equal(again.cronMutations,0);
 assert.equal(f.calls.filter(x=>x.method==="PATCH").length,2);
});
test("dry run cannot patch even when a change is required",async()=>{
 const f=fixture(),res=await rotateRecoveryPair({...f.args,canWrite:false});
 assert.equal(res.status,"EXACT_RECOVERY_PAIR_TOKEN_ROTATION_NEEDED_NO_WRITE");
 assert.equal(f.calls.filter(x=>x.method==="PATCH").length,0);
});
test("partial rotation refuses second write pending independent manual review",async()=>{
 const f=fixture("partial");
 await assert.rejects(rotateRecoveryPair(f.args),/PARTIAL_REKEY/);
 assert.equal(f.calls.filter(x=>x.method==="PATCH").length,0);
});
test("invalid old job and drifted main both forbid PATCH",async()=>{
 for(const fault of ["disabled","drift","main"]){
  const f=fixture(fault);await assert.rejects(rotateRecoveryPair(f.args));
  assert.equal(f.calls.filter(x=>x.method==="PATCH").length,0);
 }
});
test("uncertain first PATCH response is never blindly retried",async()=>{
 const f=fixture("unknown");
 await assert.rejects(rotateRecoveryPair(f.args),/synthetic lost PATCH ACK/);
 assert.equal(f.calls.filter(x=>x.method==="PATCH").length,1);
 assert.equal(f.events.filter(x=>x.status.includes("ATTEMPT")).length,1);
});
test("requires exact known approved main pin, specific token and live lease",async()=>{
 for(const bad of [{token:"not a token"},{pin:"f".repeat(40)},{now:Date.parse("2027-03-01T00:00:00Z")}]){
  const f=fixture();await assert.rejects(rotateRecoveryPair({...f.args,...bad}),/SCOPE/);
  assert.equal(f.calls.length,0);
 }
});
test("if already rotated, no journal and no write is necessary",async()=>{
 const f=fixture("already"),res=await rotateRecoveryPair({...f.args,canWrite:false});
 assert.equal(res.status,"EXACT_RECOVERY_PAIR_TOKEN_ALREADY_MATCHES_NO_WRITE");
 assert.equal(res.cronMutations,0);
});
