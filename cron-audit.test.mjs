import test from "node:test";
import assert from "node:assert/strict";
import {PILOT,REPO,WF,config,validateJob,planned,classify,ack,verifyReceipt,samples,audit,observeTargetStep,targetMetadataReader,leaseHealth,shadowConfigs,repairedShadowConfigs,shadowRecentConfigs,auditLanes,requireManagedAuditCoverage,SHADOW_ACTIVATION_PIN,continuityConfig,approvedRelayExecutableAtHead,auditEventModeAllowed} from "./cron-audit.mjs";
const c=PILOT,base="https://api.github.com/repos/"+REPO,url=base+"/actions/workflows/"+WF+"/dispatches";
const now=Date.parse("2026-11-18T07:56:00Z"),slots=planned(c,"PILOT",now),p=slots[0];
const row=(s=p,n=1)=>({jobId:c.jobId,datePlanned:s,date:s+1,jitter:1200,identifier:"history-"+n,url,status:1,httpStatus:200});
test("primary-only audit selects the commissioned lane without rolling forwarding",()=>{
 assert.deepEqual(auditLanes("PRIMARY_ONLY"),["PRIMARY_BACKSTOP"]);
 assert.deepEqual(auditLanes("RECOVERY_PAIR"),["PRIMARY_BACKSTOP","ROLLING_ROOT"]);
 assert.throws(()=>auditLanes("ROLLING_ONLY"),/AUDIT_LAYOUT/);
});
const job={jobId:c.jobId,title:c.title,url,enabled:true,requestMethod:1,type:0,saveResponses:true,redirectSuccess:false,requestTimeout:30,auth:{enable:false},
 schedule:{timezone:"UTC",expiresAt:20261118075306,hours:[-1],mdays:[-1],months:[-1],wdays:[-1],minutes:[2,12,22,32,42,52]},
 extendedData:{headers:{Authorization:"Bearer github_pat_"+"x".repeat(40),Accept:"application/vnd.github+json","Content-Type":"application/json","X-GitHub-Api-Version":"2022-11-28"},body:JSON.stringify({ref:"main",return_run_details:true})},
 notification:{onFailure:true,onFailureCount:1,onDisable:true}};
const i=x=>new Date(x).toISOString(),mk=(s=p,n=101)=>{
 const r=row(s,n),created=i((s+2)*1000),observed=i((s+20)*1000);
 const run={id:n,head_sha:c.pin,head_branch:"main",path:".github/workflows/"+WF,event:"workflow_dispatch",run_attempt:1,status:"completed",conclusion:"success",created_at:created};
 const j={id:n+1000,name:"independent-pulse",head_sha:c.pin,run_id:n,run_attempt:1,status:"completed",conclusion:"success",started_at:i((s+10)*1000),completed_at:i((s+25)*1000),steps:[{name:"Run node cli.mjs",status:"completed",conclusion:"success"}]};
 const receipt={status:"EXTERNAL_CLOCK_OBSERVED_NO_TARGET_DISPATCH",relayRunId:n,mode:"CLOCK_ONLY",actualCreatedUtc:created,runnerObservedUtc:observed,creationToObservedMs:18000,providerCallsByRelay:0,databaseReadsByRelay:0,databaseWritesByRelay:0,paidAuthorityGranted:false};
 const detail={jobHistoryDetails:{...r,body:JSON.stringify({workflow_run_id:n,run_url:base+"/actions/runs/"+n,html_url:"https://github.com/"+REPO+"/actions/runs/"+n})}};
 return {r,run,jobs:{total_count:1,jobs:[j]},receipt,log:JSON.stringify(receipt),detail};
};
test("owner setup timestamps bind exactly nine UTC pilot slots",()=>{assert.equal(slots.length,9);assert.equal(i(slots[0]*1000),"2026-11-18T06:32:00.000Z");assert.equal(i(slots.at(-1)*1000),"2026-11-18T07:52:00.000Z");assert.deepEqual(config({},"PILOT"),c)});
test("not due until grace elapsed",()=>assert.equal(planned(c,"PILOT",p*1000+1000).length,0));
test("job exact configuration passes and never returns header",()=>{assert.deepEqual(validateJob(c,job),{enabled:true,expiresAt:c.until});for(const m of [{jobId:1},{url:"https://example.com"},{redirectSuccess:true},{auth:{enable:true}},{schedule:{...job.schedule,minutes:[0]}},{extendedData:{...job.extendedData,body:"{}"}}])assert.throws(()=>validateJob(c,{...job,...m}),/EXACT_JOB_CONFIG/)});
test("missing, duplicate and unsuccessful slots explicitly classified",()=>{const a=classify(c,slots,[row(slots[0],1),row(slots[0],2),{...row(slots[1],3),httpStatus:401,status:4}]);assert.equal(a.rows[0].status,"DUPLICATE_CRON_TICK");assert.equal(a.rows[1].status,"CRON_HTTP_FAILURE");assert.equal(a.rows[2].status,"UNOBSERVED_CRON_TICK")});
test("out of scope history is visible",()=>assert.equal(classify(c,slots,[row(p-60,1)]).unexpected,1));
test("history identity and jitter drift refused",()=>assert.throws(()=>classify(c,slots,[{...row(),jitter:100000}]),/HISTORY_IDENTITY/));
test("only exact known relay receives ack",()=>{const a=mk();assert.equal(ack(c,a.r,a.detail),101);assert.throws(()=>ack(c,a.r,{jobHistoryDetails:{...a.detail.jobHistoryDetails,body:'{"workflow_run_id":101}'}}),/ACK_IDENTITY/)});
test("pending or failed GitHub run not mistaken for proof",()=>{const a=mk();assert.equal(verifyReceipt(c,a.r,101,{...a.run,status:"queued"},null,null).status,"RELAY_PENDING");assert.equal(verifyReceipt(c,a.r,101,{...a.run,conclusion:"failure"},null,null).status,"RELAY_FAILED")});
test("real receipt scope checks code, time, target and provider authority",()=>{const a=mk();assert.equal(verifyReceipt(c,a.r,101,a.run,a.jobs,a.log).plannedToRunnerMs,20000);assert.throws(()=>verifyReceipt(c,a.r,101,{...a.run,head_sha:"a".repeat(40)},a.jobs,a.log),/RUN_IDENTITY/);for(const patch of [{mode:"PILOT"},{providerCallsByRelay:1},{paidAuthorityGranted:true},{runnerObservedUtc:i((p+60)*1000)}])assert.throws(()=>verifyReceipt(c,a.r,101,a.run,a.jobs,JSON.stringify({...a.receipt,...patch})),/RECEIPT_SCOPE/)});
test("bounded routine sample includes first last and highest jitter, not all",()=>{const rs=classify(c,slots,slots.map((x,i)=>row(x,i+1))).rows;assert.equal(samples(rs,"PILOT").length,9);assert.equal(samples(rs,"RECENT").length,2);rs[2].row.jitter+=100;assert.equal(samples(rs,"RECENT").length,3)});
function fixture(fault=""){
 const a=slots.map((s,k)=>mk(s,101+k)),cronCalls=[];
 const cron=async path=>{cronCalls.push(path);if(path.endsWith("/history"))return {history:a.filter((x,k)=>!(fault==="missing"&&k===2)).map(x=>x.r)};if(path.endsWith(String(c.jobId)))return {jobDetails:{...job,enabled:fault!=="disabled"}};const x=a.find(x=>path.endsWith(x.r.identifier));if(!x)throw Error("unknown");return x.detail};
 const gh=async path=>{const x=a.find(x=>path.includes("/"+x.run.id));return path.includes("/jobs")?x.jobs:x.run};
 const logs=async(n)=>a.find(x=>x.run.id===n).log;
 return {cron,gh,logs,cronCalls};
}
test("complete expired pilot proves all nine with 11 API reads",async()=>{const f=fixture(),a=await audit({c,mode:"PILOT",now,...f});assert.equal(a.proven,9);assert.equal(a.fullyProven,true);assert.equal(a.timingTargetMet,true);assert.equal(f.cronCalls.length,11);assert.equal(a.cronWrites,0);assert(!JSON.stringify(a).includes("github_pat_"))});
test("missing row cannot report full proof",async()=>{const a=await audit({c,mode:"PILOT",now,...fixture("missing")});assert.equal(a.proven,8);assert.equal(a.unresolved,1);assert.equal(a.fullyProven,false)});
test("early disabled job is actionable and can never prove full pilot before expiry",async()=>{const a=await audit({c,mode:"PILOT",now:p*1000+180000,...fixture("disabled")});assert.equal(a.disabledEarly,true);assert.equal(a.fullyProven,false)});
test("recent routine sample cannot be mistaken for full coverage",async()=>{const a=await audit({c,mode:"RECENT",now,...fixture()});assert.equal(a.proven,2);assert.equal(a.ackOnly,7);assert.equal(a.fullyProven,false)});

test("recovery lane config and schedule are independent",()=>{
 const e={TRAVNR_CRON_PRIMARY_JOB_ID:"234",TRAVNR_CRON_RELAY_SHA:c.pin,TRAVNR_CRON_PRIMARY_START_UTC:c.from,TRAVNR_CRON_PRIMARY_ENABLED_UTC:c.enabledReadback,TRAVNR_CRON_PRIMARY_UNTIL_UTC:c.until};
 const q=config(e,"RECENT","PRIMARY_BACKSTOP");assert.equal(q.jobId,234);assert.equal(q.lane,"PRIMARY_BACKSTOP");assert.equal(q.title,"Travnr isolated primary expiry recovery");
 assert(planned(q,"RECENT",now).every(t=>[4,19,34,49].includes(new Date(t*1000).getUTCMinutes())));
 assert.throws(()=>config(e,"RECENT","ROLLING_ROOT"),/CONFIG/);
});
test("recovery acknowledgement cannot certify target collection and skipped is unresolved",()=>{
 const a=mk(),q={...c,lane:"PRIMARY_BACKSTOP"},run={...a.run,display_title:"TRAVNR EXTERNAL CLOCK PRIMARY_BACKSTOP"},j={...a.jobs.jobs[0],name:"target-forward"},jobs={total_count:1,jobs:[j]};
 const receipt={...a.receipt,mode:q.lane,status:"TARGET_ACK_AND_RUN_IDENTITY_VERIFIED_NOT_COLLECTION_PROOF",targetRunId:555,targetWorkflow:"phase5-primary-fids-expiry-no-provider.yml",relayDispatches:1};
 assert.equal(verifyReceipt(q,a.r,101,run,jobs,JSON.stringify(receipt)).status,"RELAY_TARGET_ACK_ONLY");
 assert.throws(()=>verifyReceipt(q,a.r,101,run,jobs,JSON.stringify({...receipt,targetWorkflow:"other.yml"})),/RECOVERY_TARGET_ACK/);
 assert.throws(()=>verifyReceipt(q,a.r,101,{...run,display_title:"other"},jobs,JSON.stringify(receipt)),/RUN_IDENTITY/);
 assert.equal(verifyReceipt(q,a.r,101,run,{total_count:1,jobs:[{...j,conclusion:"skipped",steps:[]}]},null).status,"RELAY_FORWARD_SKIPPED");
 assert.equal(verifyReceipt(q,a.r,101,run,jobs,JSON.stringify({...receipt,status:"QUARANTINED_PRIOR_RELAY_RUN_REVIEW"})).status,"RELAY_REVIEW_REQUIRED");
 assert.equal(verifyReceipt(q,a.r,101,run,jobs,JSON.stringify({...receipt,status:"DEFER_NO_CURRENT_MAIN_FULL_RETENTION_APPLY_BASELINE_REVIEW"})).status,"RELAY_REVIEW_REQUIRED");
});
test("pair mode samples at most one detail per lane and never reports full pilot proof",async()=>{
 const f=fixture(),a=await audit({c,mode:"RECENT",now,sampleLimit:1,...f});assert.equal(a.proven,1);assert.equal(a.ackOnly,8);assert.equal(f.cronCalls.length,3);assert.equal(a.fullyProven,false);
});

test("target ACK is not execution proof; distinguish pending, skipped, failed and exact completed step",async()=>{
 const pin="b".repeat(40),c={lane:"PRIMARY_BACKSTOP",targetPin:pin},n=777;
 const row={id:n,head_sha:pin,head_branch:"main",event:"workflow_dispatch",display_title:"P5 PRIMARY BACKSTOP CHILD",path:".github/workflows/phase5-primary-fids-expiry-no-provider.yml",run_attempt:1,status:"completed",conclusion:"success"};
 const j={id:888,name:"primary-fids-expiry",run_id:n,head_sha:pin,run_attempt:1,status:"completed",conclusion:"success",steps:[{name:"Verify exact main and execute only bounded primary FIDS expiry",conclusion:"success",status:"completed"}]};
 const get=(r=row,job=j,rest=[])=>async path=>path.includes("/jobs")?{total_count:1+rest.length,jobs:[job,...rest]}:r;
 assert.equal((await observeTargetStep(c,n,get())).status,"RELAY_TARGET_STEP_EXECUTION_VERIFIED_NOT_COLLECTION_PROOF");
 const skip={...j,id:889,name:"phase7-expiry",conclusion:"skipped",steps:[]};
 const research={...j,id:889,name:"phase7-expiry",steps:[{name:"Bounded derived research and temporary link due-only expiry",conclusion:"success",status:"completed"}]};
 const full={...row,display_title:"P5 FULL RETENTION BACKSTOP CHILD"};
 const primary=await observeTargetStep(c,n,get(row,j,[skip]));
 assert.equal(primary.retentionScope,"PRIMARY_ONLY_STEP_METADATA_ONLY");
 const result=await observeTargetStep(c,n,get(full,j,[research]));
 assert.equal(result.retentionScope,"FULL_BACKSTOP_BOTH_STEPS_METADATA_ONLY");assert.equal(result.researchJobId,889);
 await assert.rejects(observeTargetStep(c,n,get(full,j,[skip])),/TARGET_FULL_RETENTION_RESEARCH_STEP/);
 await assert.rejects(observeTargetStep(c,n,get(full,j,[])),/TARGET_JOBS/);
 await assert.rejects(observeTargetStep(c,n,get(row,j,[research])),/TARGET_PRIMARY_UNEXPECTED_SIBLING/);
 await assert.rejects(observeTargetStep(c,n,get(full,j,[{...research,steps:[]}])) ,/TARGET_FULL_RETENTION_RESEARCH_STEP/);
 await assert.rejects(observeTargetStep(c,n,get({...row,display_title:"Phase5 primary FIDS expiry (STOP default, no provider)"})),/TARGET_PRIMARY_TITLE/);
 assert.equal((await observeTargetStep(c,n,get({...row,status:"queued",conclusion:null}))).status,"RELAY_TARGET_PENDING_EXECUTION");
 assert.equal((await observeTargetStep(c,n,get({...row,conclusion:"failure"}))).status,"RELAY_TARGET_TERMINAL_FAILURE");
 assert.equal((await observeTargetStep(c,n,get(row,{...j,conclusion:"skipped",steps:[]}))).status,"RELAY_TARGET_PROTECTED_JOB_SKIPPED");
 await assert.rejects(observeTargetStep(c,n,get({...row,head_sha:"a".repeat(40)})),/TARGET_RUN_IDENTITY/);
 await assert.rejects(observeTargetStep(c,n,get(row,{...j,steps:[]})),/TARGET_PROTECTED_STEP/);
});
test("rolling execution requires terminal receipt upload as well as actual protected step",async()=>{
 const pin="b".repeat(40),c={lane:"ROLLING_ROOT",targetPin:pin},n=777;
 const row={id:n,head_sha:pin,head_branch:"main",event:"workflow_dispatch",path:".github/workflows/phase6-rolling-controller-bounded-session.yml",run_attempt:1,status:"completed",conclusion:"success"};
 const j={id:888,name:"one-protected-bounded-session",run_id:n,head_sha:pin,run_attempt:1,status:"completed",conclusion:"success",steps:[{name:"Execute one protected rolling session and reconcile accepted workers before terminal",conclusion:"success",status:"completed"}]};
 const skip={...j,id:889,name:"offline-bounded-session-reconciliation",conclusion:"skipped",steps:[]};
 const get=job=>async path=>path.includes("/jobs")?{total_count:2,jobs:[job,skip]}:row;
 await assert.rejects(observeTargetStep(c,n,get(j)),/TARGET_TERMINAL_RECEIPT_STEP/);
 const good={...j,steps:[...j.steps,{name:"Preserve terminal operational receipt for independently reviewed continuation",conclusion:"success",status:"completed"}]};
 assert.equal((await observeTargetStep(c,n,get(good))).status,"RELAY_TARGET_STEP_EXECUTION_VERIFIED_NOT_COLLECTION_PROOF");
});

test("managed lease audit flags seven-day and 48h renewal thresholds, never authorizes extension",()=>{
 const end=Date.parse(c.until),d=86400000;
 assert.equal(leaseHealth(c,"PILOT",end),null);
 assert.equal(leaseHealth(c,"RECENT",end-8*d).state,"LEASE_CURRENT");
 assert.equal(leaseHealth(c,"RECENT",end-7*d).state,"RENEWAL_DUE_REVIEW");
 assert.equal(leaseHealth(c,"RECENT",end-2*d).state,"RENEWAL_CRITICAL");
 assert.deepEqual(leaseHealth(c,"RECENT",end),{remainingMs:0,state:"EXPIRED"});
});
test("reviewed renewal preserves original enable boundary in bounded study audit",()=>{
 const e={TRAVNR_CRON_PRIMARY_JOB_ID:"234",TRAVNR_CRON_RELAY_SHA:c.pin,TRAVNR_CRON_PRIMARY_START_UTC:c.from,TRAVNR_CRON_PRIMARY_ENABLED_UTC:c.enabledReadback,TRAVNR_CRON_PRIMARY_UNTIL_UTC:"2026-12-28T08:00:00.000Z"};
 const q=config(e,"RECENT","PRIMARY_BACKSTOP");
 assert.equal(q.from,c.from);assert.equal(q.enabledReadback,c.enabledReadback);
 assert.throws(()=>config({...e,TRAVNR_CRON_PRIMARY_UNTIL_UTC:"2027-02-01T00:00:00.000Z"},"RECENT","PRIMARY_BACKSTOP"),/CONFIG_WINDOW/);
});

test("shadow scope exact pair activation receipt verified; wrong ID/forward authority refused",()=>{
 const a={status:"EXACT_EXISTING_PAIR_SHADOW_ENABLED_NO_FORWARD",relayPin:c.pin,until:"2026-12-19T08:00:00.000Z",cronMutations:2,providerCalls:0,databaseWrites:0,targetDispatches:0,paidAuthorityGranted:false,jobs:[{lane:"PRIMARY_BACKSTOP",jobId:8890475,attemptUtc:c.from,readbackUtc:c.enabledReadback},{lane:"ROLLING_ROOT",jobId:8890476,attemptUtc:c.from,readbackUtc:c.enabledReadback}]};
 assert.deepEqual(shadowConfigs(JSON.stringify(a),c.pin).map(x=>x.jobId),[8890475,8890476]);
 assert.throws(()=>shadowConfigs(JSON.stringify({...a,paidAuthorityGranted:true}),c.pin),/SHADOW_RECEIPT_SCOPE/);
 assert.throws(()=>shadowConfigs(JSON.stringify({...a,jobs:[{...a.jobs[0],jobId:1},a.jobs[1]]}),c.pin),/SHADOW_BOUNDARY/);
});
test("shadow clock requires actual shadow receipt AND skipped target-forward job",()=>{
 const a=mk(),q={...c,lane:"PRIMARY_BACKSTOP",shadow:true},run={...a.run,display_title:"TRAVNR EXTERNAL CLOCK PRIMARY_BACKSTOP"};
 const forward={...a.jobs.jobs[0],id:222,name:"target-forward",conclusion:"skipped",steps:[]};
 const offline={...forward,id:223,name:"offline-tests"};
 const jobs={total_count:3,jobs:[a.jobs.jobs[0],forward,offline]};
 const log=JSON.stringify({...a.receipt,status:"EXTERNAL_RECOVERY_LANE_SHADOW_OBSERVED_NO_TARGET_DISPATCH",mode:"PRIMARY_BACKSTOP",relayDispatches:0});
 assert.equal(verifyReceipt(q,a.r,101,run,jobs,log).status,"SHADOW_LANE_PROVEN_NO_FORWARD");
 assert.throws(()=>verifyReceipt(q,a.r,101,run,{total_count:3,jobs:[jobs.jobs[0],{...forward,conclusion:"success"},offline]},log),/SHADOW_FORWARD_NOT_SKIPPED/);
 assert.throws(()=>verifyReceipt(q,a.r,101,run,jobs,a.log),/RECEIPT_COUNT/);
});

test("repaired pair retains original failed history but only evaluates future post-readback slots",()=>{
 const pin="a".repeat(40),a={status:"EXACT_EXISTING_PAIR_AUTH_REPAIRED_NO_FORWARD",relayPin:pin,until:"2026-12-19T08:00:00.000Z",probeRunId:81,probeJobId:82,cronMutations:2,providerCalls:0,databaseWrites:0,targetDispatches:0,paidAuthorityGranted:false,jobs:[{lane:"PRIMARY_BACKSTOP",jobId:8890475,attemptUtc:"2026-11-18T11:10:00.000Z",readbackUtc:"2026-11-18T11:10:01.000Z"},{lane:"ROLLING_ROOT",jobId:8890476,attemptUtc:"2026-11-18T11:10:02.000Z",readbackUtc:"2026-11-18T11:10:03.000Z"}]};
 const [c]=repairedShadowConfigs(JSON.stringify(a),pin);
 assert.equal(c.originalFrom,"2026-11-18T10:05:06.006Z");assert.equal(c.from,a.jobs[0].readbackUtc);
 const slots=planned(c,"SHADOW",Date.parse("2026-11-18T12:10:03Z"));assert(slots.every(t=>t*1000>Date.parse(c.from)));
 const old=Date.parse("2026-11-18T10:19:00Z")/1000,history=[{jobId:c.jobId,datePlanned:old,date:old,jitter:0,identifier:"old",url:"https://api.github.com/repos/HKcode22/TravnrClockRelay/actions/workflows/external-clock.yml/dispatches",status:4,httpStatus:401}];
 const out=classify(c,slots,history);assert.equal(out.unexpected,0);assert(out.rows.every(x=>x.status==="UNOBSERVED_CRON_TICK"));
 assert.throws(()=>repairedShadowConfigs(JSON.stringify({...a,probeRunId:0}),pin),/REPAIR_RECEIPT_SCOPE/);
 assert.throws(()=>repairedShadowConfigs(JSON.stringify({...a,jobs:[{...a.jobs[0],attemptUtc:"2026-11-18T10:05:06.006Z"},a.jobs[1]]}),pin),/REPAIR_BOUNDARY/);
});

test("automatic shadow audit uses actual pair custody and no forwarding flags",()=>{
 const env={GITHUB_EVENT_NAME:"schedule",GITHUB_SHA:"d".repeat(40),TRAVNR_RELAY_MODE:"CLOCK_ONLY"};
 const cs=shadowRecentConfigs(env);assert.equal(cs.length,2);assert.equal(cs[0].jobId,8890475);assert.equal(cs[1].jobId,8890476);
 assert.equal(cs[0].from,"2026-11-18T12:06:52.030Z");assert.equal(cs[0].activationPin,SHADOW_ACTIVATION_PIN);assert.equal(cs[0].pin,env.GITHUB_SHA);
 for(const patch of [{GITHUB_EVENT_NAME:"workflow_dispatch"},{TRAVNR_RELAY_MODE:"MULTI_LANE"},{TRAVNR_RELAY_PRIMARY_ENABLED:"1"},{TRAVNR_RELAY_ROLLING_ENABLED:"1"},{TRAVNR_EXTERNAL_LANE_COMMISSION_APPROVED:"1"}])assert.throws(()=>shadowRecentConfigs({...env,...patch}),/SHADOW_RECENT_STOP_SCOPE/);
 const t=Date.parse("2026-11-20T12:00:00Z");assert(planned(cs[0],"SHADOW_RECENT",t).length<=13);assert(planned(cs[1],"SHADOW_RECENT",t).length<=19);
});
test("automatic shadow observation accepts only activation or current code pin, still requires no forward",()=>{
 const a=mk(),q={...c,lane:"PRIMARY_BACKSTOP",shadow:true,shadowRecent:true,activationPin:c.pin,pin:"d".repeat(40)},run={...a.run,display_title:"TRAVNR EXTERNAL CLOCK PRIMARY_BACKSTOP"};
 const forward={...a.jobs.jobs[0],id:222,name:"target-forward",conclusion:"skipped",steps:[]},offline={...forward,id:223,name:"offline-tests"};
 const jobs={total_count:3,jobs:[a.jobs.jobs[0],forward,offline]};
 const log=JSON.stringify({...a.receipt,status:"EXTERNAL_RECOVERY_LANE_SHADOW_OBSERVED_NO_TARGET_DISPATCH",mode:q.lane,relayDispatches:0});
 assert.equal(verifyReceipt(q,a.r,101,run,jobs,log).status,"SHADOW_LANE_PROVEN_NO_FORWARD");
 assert.equal(verifyReceipt(q,a.r,101,{...run,head_sha:q.pin},{...jobs,jobs:jobs.jobs.map(j=>({...j,head_sha:q.pin}))},log).status,"SHADOW_LANE_PROVEN_NO_FORWARD");
 assert.throws(()=>verifyReceipt(q,a.r,101,{...run,head_sha:"e".repeat(40)},jobs,log),/RUN_IDENTITY/);
});

test("routine lease audit advances only fixed existing pair and exact approved expiry at renewal window",()=>{
 const c={lane:"PRIMARY_BACKSTOP",jobId:8890475,until:"2026-12-19T08:00:00.000Z",leaseContinuity:true};
 const j={schedule:{expiresAt:20261230080000}},t=Date.parse("2026-12-12T08:00:00Z");
 assert.equal(continuityConfig(c,j,"RECENT",t).until,"2026-12-30T08:00:00.000Z");
 assert.equal(continuityConfig(c,j,"SHADOW_RECENT",t).until,"2026-12-30T08:00:00.000Z");
 for(const [cfg,job,mode,now] of [[c,{schedule:{expiresAt:20261227080000}},"RECENT",t],[{...c,leaseContinuity:false},j,"RECENT",t],[{...c,jobId:1},j,"RECENT",t],[c,j,"SHADOW",t],[c,j,"RECENT",t-1],[c,{schedule:{expiresAt:20261228080000}},"RECENT",t]])assert.equal(continuityConfig(cfg,job,mode,now).until,c.until);
});

test("direct target audit distinguishes a reconciled wave from green preflight HOLD",async()=>{
 const pin="b".repeat(40),n=777,q={lane:"ROLLING_ROOT",targetPin:pin,directTick:true};
 const row={id:n,head_sha:pin,head_branch:"main",event:"workflow_dispatch",display_title:"P6 DIRECT RECOVERY TICK",
  path:".github/workflows/phase6-direct-recovery-tick.yml",run_attempt:1,status:"completed",conclusion:"success"};
 const mk=(name,conclusion="success")=>({name,conclusion,status:"completed"});
 const j={id:888,name:"direct-protected-recovery-tick",run_id:n,head_sha:pin,run_attempt:1,status:"completed",conclusion:"success",
  steps:[mk("Execute one direct recovery wave and reconcile exact parent ACKs"),mk("Preserve direct terminal operational receipt"),mk("Direct outcome TERMINAL_PARENT_ACKS_RECONCILED"),mk("Direct outcome PREFLIGHT_HOLD_NO_POST","skipped"),mk("Direct outcome KNOWN_ACTIVE_PARENT_ACKS_CARRIED","skipped")]};
 const skip={...j,id:889,name:"offline-direct-recovery",conclusion:"skipped",steps:[]};
 
 const other={...skip,id:890,name:"direct-readonly-verify"};
 const get=job=>async path=>path.includes("/jobs")?{total_count:3,jobs:[job,skip,other]}:row;
 assert.equal((await observeTargetStep(q,n,get(j))).status,"RELAY_TARGET_STEP_EXECUTION_VERIFIED_NOT_COLLECTION_PROOF");
 const hold={...j,steps:[...j.steps.slice(0,2),mk("Direct outcome TERMINAL_PARENT_ACKS_RECONCILED","skipped"),mk("Direct outcome PREFLIGHT_HOLD_NO_POST"),mk("Direct outcome KNOWN_ACTIVE_PARENT_ACKS_CARRIED","skipped")]};
 assert.equal((await observeTargetStep(q,n,get(hold))).status,"RELAY_TARGET_DIRECT_PREFLIGHT_HOLD_NO_POST");
 const carried={...j,steps:[...j.steps.slice(0,2),mk("Direct outcome TERMINAL_PARENT_ACKS_RECONCILED","skipped"),
  mk("Direct outcome PREFLIGHT_HOLD_NO_POST","skipped"),mk("Direct outcome KNOWN_ACTIVE_PARENT_ACKS_CARRIED")]};
 assert.equal((await observeTargetStep(q,n,get(carried))).status,"RELAY_TARGET_DIRECT_KNOWN_ACTIVE_CUSTODY_NOT_TERMINAL_PROOF");
 await assert.rejects(observeTargetStep(q,n,get({...carried,steps:carried.steps.map(x=>({...x,conclusion:"success"}))})),/DIRECT_TARGET_DISPOSITION/);
 await assert.rejects(observeTargetStep(q,n,get({...j,steps:j.steps.slice(0,3)})),/DIRECT_TARGET_DISPOSITION/);
 await assert.rejects(observeTargetStep({...q,directTick:false},n,get(j)),/TARGET_RUN_IDENTITY/);
});
test("only explicitly selected direct audit route accepts direct target workflow ACK",()=>{
 const x=mk(),q={...c,lane:"ROLLING_ROOT",directTick:true},run={...x.run,display_title:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT"},job={...x.jobs.jobs[0],name:"target-forward"},jobs={total_count:1,jobs:[job]};
 const receipt={...x.receipt,mode:q.lane,status:"TARGET_ACK_AND_RUN_IDENTITY_VERIFIED_NOT_COLLECTION_PROOF",targetRunId:555,targetWorkflow:"phase6-direct-recovery-tick.yml",relayDispatches:1};
 assert.equal(verifyReceipt(q,x.r,101,run,jobs,JSON.stringify(receipt)).status,"RELAY_TARGET_ACK_ONLY");
 assert.throws(()=>verifyReceipt({...q,directTick:false},x.r,101,run,jobs,JSON.stringify(receipt)),/RECOVERY_TARGET_ACK/);
});

test("direct read-only verify proves actual step while paid direct job is skipped",async()=>{
 const n=777,pin="b".repeat(40),q={lane:"ROLLING_ROOT",targetPin:pin,directVerify:true};
 const row={id:n,head_sha:pin,head_branch:"main",event:"workflow_dispatch",display_title:"P6 DIRECT RECOVERY VERIFY",path:".github/workflows/phase6-direct-recovery-tick.yml",run_attempt:1,status:"completed",conclusion:"success"};
 const j={id:888,name:"direct-readonly-verify",run_id:n,head_sha:pin,run_attempt:1,status:"completed",conclusion:"success",
  steps:[{name:"Verify exact direct wake and existing workflow metadata NO POST",status:"completed",conclusion:"success"}]};
 const skip=(name,id)=>({...j,id,name,conclusion:"skipped",steps:[]});
 const get=async path=>path.includes("/jobs")?{total_count:3,jobs:[j,skip("offline-direct-recovery",889),skip("direct-protected-recovery-tick",890)]}:row;
 assert.equal((await observeTargetStep(q,n,get)).status,"RELAY_TARGET_READONLY_DIRECT_VERIFY_EXECUTED_NO_COLLECTION_PROOF");
 await assert.rejects(observeTargetStep({...q,directVerify:false,directTick:true},n,get),/TARGET_RUN_IDENTITY/);
});

test("new independent wake audit verifies mandatory due-only retention lane, without certifying deletion",()=>{
 const a=mk(),targetPin="a".repeat(40),q={...c,lane:"ROLLING_ROOT",independentWake:true,targetPin},
 run={...a.run,display_title:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT"};
 const j={...a.jobs.jobs[0],name:"independent-wake",steps:[{name:"Wake each independent reviewed worker route once",status:"completed",conclusion:"success"}]};
 const jobs={total_count:4,jobs:[j,...["offline-tests","target-forward","independent-pulse"].map((name,i)=>({...j,id:j.id+i+1,name,conclusion:"skipped",steps:[]}))]};
 const receipt={status:"INDEPENDENT_WAKE_COMPLETE_NOT_COLLECTION_PROOF",relayRunId:101,targetSha:targetPin,providerCalls:0,databaseWrites:0,paidAuthorityGranted:false,lanes:["SOURCE_POST","PRE_ENROLLMENT","T24","LATER_PRE","DAILY_PREPARE","PRE_RECOVERY","PRIMARY_RETENTION"].map((lane,i)=>({lane,status:"ACK_NOT_COLLECTION_PROOF",runId:200+i}))};
 const v=(x=receipt,k=jobs)=>verifyReceipt(q,a.r,101,run,k,JSON.stringify(x));
 const out=v();assert.equal(out.status,"RELAY_INDEPENDENT_WAKE_ACKS_OBSERVED_NOT_COLLECTION_PROOF");assert.equal(out.independentAcknowledgedLanes,7);assert.equal(out.targetCollectionVerified,false);
 assert.equal(v({...receipt,lanes:[{lane:"SOURCE_POST",status:"ACTIVE_DEFERRED"},...receipt.lanes.slice(1)]}).independentActiveDeferredLanes,1);
 assert.equal(v({...receipt,lanes:[{lane:"SOURCE_POST",status:"ACK_UNKNOWN_OR_REFUSED"},...receipt.lanes.slice(1)]}).status,"RELAY_INDEPENDENT_WAKE_REVIEW_REQUIRED");
 for(const bad of [{targetSha:"b".repeat(40)},{providerCalls:1},{paidAuthorityGranted:true},{lanes:receipt.lanes.slice(1)},{lanes:[{...receipt.lanes[0],runId:201},...receipt.lanes.slice(1)]}])assert.throws(()=>v({...receipt,...bad}),/INDEPENDENT_WAKE_/);
 // Actual Dec4 wake shape includes the independently scheduled heartbeat.
 const hb={lane:"CONTROLLER_HEARTBEAT",status:"ACK_NOT_COLLECTION_PROOF",runId:207};
 const draw={lane:"EARLY_DRAW",status:"ACK_NOT_COLLECTION_PROOF",runId:208};
 for(const optional of [[hb],[draw],[hb,draw]]){
  const got=v({...receipt,lanes:[...receipt.lanes,...optional]});
  assert.equal(got.status,"RELAY_INDEPENDENT_WAKE_ACKS_OBSERVED_NOT_COLLECTION_PROOF");
  assert.equal(got.independentAcknowledgedLanes,7+optional.length);
  assert.equal(got.targetCollectionVerified,false);
 }
 for(const status of ["RECENT_RUN_DEFERRED","CADENCE_EXPIRED_DEFERRED","RECENT_READ_UNAVAILABLE_DEFERRED"]){
  const got=v({...receipt,lanes:[...receipt.lanes,{lane:"CONTROLLER_HEARTBEAT",status}]});
  const review=status==="RECENT_READ_UNAVAILABLE_DEFERRED";
  assert.equal(got.status,review?"RELAY_INDEPENDENT_WAKE_REVIEW_REQUIRED":"RELAY_INDEPENDENT_WAKE_ACKS_OBSERVED_NOT_COLLECTION_PROOF");
  assert.deepEqual(got.independentReviewLanes,review?["CONTROLLER_HEARTBEAT"]:[]);
  assert.equal(got.independentAcknowledgedLanes,7);
  assert.equal(got.targetCollectionVerified,false);
  assert.throws(()=>v({...receipt,lanes:[{lane:"SOURCE_POST",status},...receipt.lanes.slice(1)]}),/INDEPENDENT_WAKE_LANE_STATUS/);
 }
 for(const extra of [null,{...hb,lane:"UNKNOWN"},{...hb,runId:200},{...hb,status:"UNKNOWN"},{...hb,status:"RECENT_RUN_DEFERRED"}])
  assert.throws(()=>v({...receipt,lanes:[...receipt.lanes,extra]}),/INDEPENDENT_WAKE_/);
 assert.throws(()=>v({...receipt,lanes:[...receipt.lanes,hb,hb]}),/INDEPENDENT_WAKE_RECEIPT_SCOPE/);
 assert.throws(()=>v(receipt,{...jobs,jobs:[{...j,steps:[]},...jobs.jobs.slice(1)]}),/INDEPENDENT_WAKE_JOB_SCOPE/);
 const omitted={...receipt,lanes:receipt.lanes.filter(x=>x.lane!=="PRIMARY_RETENTION")};
 assert.throws(()=>v(omitted),/INDEPENDENT_WAKE_RECEIPT_SCOPE/);
 for(const [status,review] of [
  ["RETENTION_LATEST_ACTIVE_DEFERRED",false],
  ["RETENTION_RECENT_EXISTING_RUN_DEFERRED",false],
  ["RETENTION_LATEST_IDENTITY_UNVERIFIED_DEFERRED",true],
  ["RETENTION_HISTORY_UNAVAILABLE_DEFERRED",true]
 ]){
  const lanes=receipt.lanes.map(x=>x.lane==="PRIMARY_RETENTION"?{lane:x.lane,status}:x);
  const got=v({...receipt,lanes});
  assert.equal(got.status,review?"RELAY_INDEPENDENT_WAKE_REVIEW_REQUIRED":"RELAY_INDEPENDENT_WAKE_ACKS_OBSERVED_NOT_COLLECTION_PROOF");
  assert.deepEqual(got.independentReviewLanes,review?["PRIMARY_RETENTION"]:[]);
  assert.throws(()=>v({...receipt,lanes:[{lane:"SOURCE_POST",status},...receipt.lanes.slice(1)]}),/INDEPENDENT_WAKE_LANE_STATUS/);
 }
});

test("an armed independent pair cannot report a primary-only audit as complete",()=>{
 const e={TRAVNR_RELAY_MODE:"MULTI_LANE",TRAVNR_RELAY_PRIMARY_ENABLED:"1",TRAVNR_RELAY_ROLLING_ENABLED:"1",TRAVNR_RELAY_ROLLING_ROUTE:"INDEPENDENT_WAKE"};
 assert.equal(requireManagedAuditCoverage(e,"RECENT","RECOVERY_PAIR"),"RECOVERY_PAIR");
 assert.throws(()=>requireManagedAuditCoverage(e,"RECENT","PRIMARY_ONLY"),/PAIR_AUDIT_LAYOUT_REQUIRED/);
 assert.equal(requireManagedAuditCoverage({...e,TRAVNR_RELAY_ROLLING_ENABLED:"0"},"RECENT","PRIMARY_ONLY"),"PRIMARY_ONLY");
 assert.equal(requireManagedAuditCoverage(e,"PILOT","CLOCK_ONLY"),"CLOCK_ONLY");
});

test("cancelled relay distinguishes empty runner job metadata from execution uncertainty",()=>{
 const a=mk(),run={...a.run,conclusion:"cancelled"};
 assert.equal(verifyReceipt(c,a.r,101,run,{total_count:0,jobs:[]},null).status,"RELAY_CANCELED_NO_RUNNER_JOB_UNVERIFIED");
 assert.equal(verifyReceipt(c,a.r,101,run,a.jobs,null).status,"RELAY_CANCELED_EXECUTION_UNVERIFIED");
 assert.throws(()=>verifyReceipt(c,a.r,101,run,null,null),/CANCELLED_JOB_READBACK/);
 assert.throws(()=>verifyReceipt(c,a.r,101,run,{total_count:0,jobs:a.jobs.jobs},null),/CANCELLED_JOB_READBACK/);
});
test("cancelled audit reads jobs without log and retains unresolved status",async()=>{
 const f=fixture(),get=f.gh;
 const result=await audit({c,mode:"PILOT",now,...f,gh:async path=>path.includes("/jobs")?{total_count:0,jobs:[]}:{...await get(path),conclusion:"cancelled"},logs:async()=>{throw Error("unexpected log");}});
 assert.equal(result.unresolved,9);assert.equal(result.proven,0);assert.equal(result.fullyProven,false);
 assert(result.rows.every(x=>x.status==="RELAY_CANCELED_NO_RUNNER_JOB_UNVERIFIED"));
});

test("target metadata uses only the existing relay token and exact bounded GETs",async()=>{
 const token="test-relay-token-not-a-secret",calls=[];
 const row={id:47460577939},path="/actions/runs/47460577939";
 const read=targetMetadataReader({enabled:true,token,fetchImpl:async(url,opt)=>{
  calls.push({url,opt});return new Response(JSON.stringify(row),{status:200});
 }});
 for(let n=0;n<4;n++)assert.deepEqual(await read(path),row);
 await assert.rejects(read(path),/PUBLIC_TARGET_READ_SCOPE/);
 assert.equal(calls.length,4);
 for(const {url,opt} of calls){
  assert.equal(url,"https://api.github.com/repos/HKcode22/ReplitTranvr"+path);
  assert.equal(opt.method,"GET");assert.equal(opt.redirect,"error");
  assert.equal(opt.headers.Authorization,"Bearer "+token);
 }
 const forbidden=targetMetadataReader({enabled:true,token,fetchImpl:async()=>assert.fail("unexpected fetch")});
 await assert.rejects(forbidden("/actions/workflows/anything/dispatches"),/PUBLIC_TARGET_READ_SCOPE/);
 const disabled=targetMetadataReader({enabled:false,token,fetchImpl:async()=>assert.fail("unexpected fetch")});
 await assert.rejects(disabled(path),/PUBLIC_TARGET_READ_SCOPE/);
});
test("target metadata falls back to original public read only when relay token lacks access",async()=>{
 const token="test-relay-token-not-a-secret",calls=[],path="/actions/runs/47460577939/jobs?filter=latest&per_page=100";
 const reader=targetMetadataReader({enabled:true,token,fetchImpl:async(url,opt)=>{
  calls.push(opt.headers.Authorization);
  return calls.length===1?new Response("",{status:403}):new Response('{"jobs":[]}',{status:200});
 }});
 assert.deepEqual(await reader(path),{jobs:[]});
 assert.deepEqual(calls,["Bearer "+token,undefined]);
 const missing=targetMetadataReader({enabled:true,token,fetchImpl:async()=>new Response("",{status:403})});
 await assert.rejects(missing(path),/PUBLIC_TARGET_HTTP_403_AFTER_RELAY_HTTP_403/);
});
test("target metadata preserves primary or secondary rate-limit holds and never retries writes",async()=>{
 const token="test-relay-token-not-a-secret",path="/actions/runs/47460577939";
 for(const [status,headers] of [[403,{"x-ratelimit-remaining":"0"}],[403,{"retry-after":"60"}],[429,{}]]){
  let calls=0;
  const reader=targetMetadataReader({enabled:true,token,fetchImpl:async()=>{calls++;return new Response("",{status,headers});}});
  await assert.rejects(reader(path),/TARGET_METADATA_RELAY_RATE_LIMIT_HTTP_/);assert.equal(calls,1);
 }
 let calls=0;
 const publicLimited=targetMetadataReader({enabled:true,token,fetchImpl:async()=>++calls===1?new Response("",{status:403}):new Response("",{status:403,headers:{"x-ratelimit-remaining":"0"}})});
 await assert.rejects(publicLimited(path),/PUBLIC_TARGET_RATE_LIMIT_HTTP_403/);assert.equal(calls,2);
});

// F034/F041: a new executable between a cron request and its next due
// observation must not require historical ACKs to claim the new SHA.
test("routine audit keeps historical rows but samples only current release requests",async()=>{
 const f=fixture(),cut=(slots.at(-1)-1)*1000;
 const a=await audit({c:{...c,currentReleaseAt:cut},mode:"RECENT",now,sampleLimit:1,...f});
 assert.equal(a.expected,9);assert.equal(a.currentReleaseSamples,1);assert.equal(a.preReleaseAckOnly,8);
 assert.equal(a.currentReleaseSamplePending,false);assert.equal(a.proven,1);assert.equal(a.ackOnly,8);assert.equal(a.fullyProven,false);
 assert.equal(f.cronCalls.length,3);
 const g=fixture(),pending=await audit({c:{...c,currentReleaseAt:(slots.at(-1)+2)*1000},mode:"RECENT",now,sampleLimit:1,...g});
 assert.equal(pending.currentReleaseSamplePending,true);assert.equal(pending.currentReleaseSamples,0);assert.equal(pending.proven,0);
 assert.equal(pending.ackOnly,9);assert.equal(pending.preReleaseAckOnly,9);assert.equal(g.cronCalls.length,2);assert.equal(pending.fullyProven,false);
});
test("release boundary never hides missing history or relaxes exact current run identity",async()=>{
 const f=fixture("missing"),cut=(slots.at(-1)-1)*1000;
 const a=await audit({c:{...c,currentReleaseAt:cut},mode:"RECENT",now,sampleLimit:1,...f});
 assert.equal(a.unresolved,1);assert.equal(a.rows.filter(x=>x.status==="UNOBSERVED_CRON_TICK").length,1);
 const g=fixture(),original=g.gh;
 g.gh=async path=>{const v=await original(path);return path.includes("/jobs")?v:{...v,head_sha:"e".repeat(40)}};
 const bad=await audit({c:{...c,currentReleaseAt:cut},mode:"RECENT",now,sampleLimit:1,...g});
 assert.equal(bad.unresolved,1);assert.equal(bad.proven,0);assert.equal(bad.rows.at(-1).reason,"HOLD_CRON_MANAGER_RUN_IDENTITY");
 await assert.rejects(audit({c:{...c,currentReleaseAt:now+1},mode:"RECENT",now,...fixture()}),/CURRENT_RELEASE_BOUNDARY/);
 await assert.rejects(audit({c:{...c,currentReleaseAt:cut},mode:"PILOT",now,...fixture()}),/CURRENT_RELEASE_BOUNDARY/);
});

test("F034/F041 current audit push admits RECENT and proves approved executable equivalence without pinning audit-only files",()=>{
 assert.equal(auditEventModeAllowed("push","RECENT"),true);
 assert.equal(auditEventModeAllowed("push","SHADOW_RECENT"),true);
 assert.equal(auditEventModeAllowed("schedule","RECENT"),true);
 assert.equal(auditEventModeAllowed("push","OTHER"),false);
 assert.equal(auditEventModeAllowed("pull_request","RECENT"),false);
 const pin="a".repeat(40),head="b".repeat(40),calls=[];
 const ok=(cmd,args,opts)=>{calls.push([cmd,args,opts]);};
 assert.equal(approvedRelayExecutableAtHead(pin,head,ok),true);
 assert.deepEqual(calls.map(x=>x[1].slice(0,2)),[["merge-base","--is-ancestor"],["diff","--quiet"]]);
 assert.equal(calls[1][1].includes("cron-audit.mjs"),false);
 assert.equal(calls[1][1].includes("relay.mjs"),true);
 assert.equal(approvedRelayExecutableAtHead(pin,head,()=>{throw Error("drift")}),false);
 assert.equal(approvedRelayExecutableAtHead("bad",head,ok),false);
});

test("UV022 exact two-lane receipt is attributable without accepting legacy fanout or paid claims",()=>{
 const a=mk(),targetPin="a".repeat(40),q={...c,lane:"ROLLING_ROOT",independentWake:true,uv022Cutover:true,targetPin},
 run={...a.run,display_title:"TRAVNR EXTERNAL CLOCK ROLLING_ROOT"};
 const j={...a.jobs.jobs[0],name:"independent-wake",steps:[{name:"Wake each independent reviewed worker route once",status:"completed",conclusion:"success"}]};
 const jobs={total_count:4,jobs:[j,...["offline-tests","target-forward","independent-pulse"].map((name,i)=>({...j,id:j.id+i+1,name,conclusion:"skipped",steps:[]}))]};
 const receipt={status:"INDEPENDENT_WAKE_COMPLETE_NOT_COLLECTION_PROOF",relayRunId:101,targetSha:targetPin,providerCalls:0,databaseWrites:0,paidAuthorityGranted:false,lanes:[{lane:"UV022_BRANCH",status:"ACK_NOT_COLLECTION_PROOF",runId:200},{lane:"PRIMARY_RETENTION",status:"RETENTION_RECENT_EXISTING_RUN_DEFERRED"}]};
 const v=(x=receipt,conf=q)=>verifyReceipt(conf,a.r,101,run,jobs,JSON.stringify(x));
 const out=v();assert.equal(out.status,"RELAY_INDEPENDENT_WAKE_ACKS_OBSERVED_NOT_COLLECTION_PROOF");assert.deepEqual(out.independentTargetRunIds,[200]);assert.equal(out.targetCollectionVerified,false);
 const held=v({...receipt,lanes:[{lane:"UV022_BRANCH",status:"UV022_BRANCH_PIN_UNVERIFIED_DEFERRED"},receipt.lanes[1]]});
 assert.equal(held.status,"RELAY_INDEPENDENT_WAKE_REVIEW_REQUIRED");
 for(const lanes of [[receipt.lanes[0]],[...receipt.lanes,{lane:"SOURCE_POST",status:"ACK_NOT_COLLECTION_PROOF",runId:201}],[receipt.lanes[0],receipt.lanes[0]]])assert.throws(()=>v({...receipt,lanes}),/INDEPENDENT_WAKE_RECEIPT_SCOPE/);
 assert.throws(()=>v(receipt,{...q,uv022Cutover:false}),/INDEPENDENT_WAKE_RECEIPT_SCOPE/);
 // Main retention off: the branch lane alone is complete; nothing else is.
 const off={...q,uv022MainRetentionOff:true};
 assert.equal(v({...receipt,lanes:[receipt.lanes[0]]},off).status,"RELAY_INDEPENDENT_WAKE_ACKS_OBSERVED_NOT_COLLECTION_PROOF");
 assert.throws(()=>v({...receipt,lanes:[receipt.lanes[1]]},off),/INDEPENDENT_WAKE_RECEIPT_SCOPE/);
 assert.throws(()=>v({...receipt,paidAuthorityGranted:true}),/INDEPENDENT_WAKE_RECEIPT_SCOPE/);
});
