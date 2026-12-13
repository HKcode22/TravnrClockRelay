import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {classifyRelayActiveHistory,runOwnerRetentionRelayCutover,RELAY_OLD_MAIN,RELAY_CUTOVER_APPLY,RELAY_CUTOVER_RECOVER,RELAY_CUTOVER_APPLY_ACTIVE,RELAY_CUTOVER_RECOVER_ACTIVE,RELAY_CUTOVER_TEST_STEP} from "./owner-retention-relay-cutover.mjs";
const R="HKcode22/TravnrClockRelay",T="HKcode22/ReplitTranvr",PIN="P6_RELAY_APPROVED_EXECUTABLE_SHA";
const TARGET="a".repeat(40),HEAD="c".repeat(40),MERGED="d".repeat(40),TREE="e".repeat(40);
const scope={mode:RELAY_CUTOVER_APPLY,targetMainSha:TARGET,headSha:HEAD,prNumber:32,ciRunId:8000};
function fixture(fault="",{merged=false,overrides=true,getDelayMs=0,firstPatchDelayMs=0,finalMergeReadDelayMs=0,variableCount=0,mutateVariablePage,mutateActivePage,releaseScope=scope}={}){
 const base=releaseScope.relayBaseSha??RELAY_OLD_MAIN,targetPr=releaseScope.targetPrNumber??985;
 let clock=Date.parse("2026-11-28T20:00:00Z"),ready=fault!=="draft",quietReads=0,sleeps=0,mergeReads=0;
 if(fault==="nonfiniteClock")clock=NaN;
 const writes=[],calls=[],variablePages=[],historyDiagnostics=[],state={merged,main:merged?MERGED:base};
 const t={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",
  P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:TARGET,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:TARGET,P7_EXPIRY_APPROVED_MAIN_SHA:TARGET,
  P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",P7_EXPIRY_ENABLED:"true",
  P5_PRIMARY_FIDS_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER",P6_PRIVATE_EPOCH_EXPIRY_MODE:"APPLY_DUE_ONLY",
  P6_PRIVATE_EPOCH_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER",P7_EXPIRY_APPROVAL:"APPLY_P7_DUE_ONLY_NO_PROVIDER"};
 const r={TRAVNR_RELAY_MODE:"MULTI_LANE",TRAVNR_RELAY_PRIMARY_ENABLED:"1",TRAVNR_RELAY_ROLLING_ENABLED:"1",TRAVNR_RELAY_ROLLING_ROUTE:"INDEPENDENT_WAKE",
  TRAVNR_RELAY_FULL_RETENTION_APPROVED:"1",TRAVNR_APPROVED_TARGET_MAIN_SHA:TARGET,[PIN]:base,TRAVNR_TARGET_FORWARD_ENV_READY:"1"};
 const tables=new Map([
  ["repos/"+T+"/actions/variables",t],["repos/"+T+"/environments/phase6-protected-runtime/variables",{}],
  ["repos/"+R+"/actions/variables",r],
  ["repos/"+R+"/environments/travnr-target-forward/variables",overrides?{[PIN]:base}:{}],
  ["repos/"+R+"/environments/travnr-cron-audit/variables",overrides?{[PIN]:base}:{}],
  ["repos/"+R+"/environments/travnr-cron-management/variables",{}],
  ["repos/"+R+"/environments/travnr-cron-lease-renewal/variables",{}]
 ]);
 if(fault==="paid")t.P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED="true";
 if(fault==="legacy")t.P5_POST_AUTO_DISPATCH_ENABLED="true";
 if(fault==="prep")t.P6_NONPAID_SOURCE_SCHEDULE_ENABLED="true";
 if(fault==="targetPin")t.P7_EXPIRY_APPROVED_MAIN_SHA=HEAD;
 if(fault==="targetOverride")tables.get("repos/"+T+"/environments/phase6-protected-runtime/variables").P6_PRIVATE_POST_PARENT_ENABLED="true";
 if(fault==="relayPin")r.TRAVNR_APPROVED_TARGET_MAIN_SHA=HEAD;
 if(fault==="relayRoute")r.TRAVNR_RELAY_ROLLING_ROUTE="DIRECT_TICK";
 if(fault==="missingPin")delete r[PIN];
 if(fault==="unexpectedPin")r[PIN]=HEAD;
 if(fault==="environmentPin")tables.get("repos/"+R+"/environments/travnr-target-forward/variables")[PIN]=HEAD;
 // The variable endpoints cap per_page at 30, unlike workflow runs/jobs.
 // Sort fixture padding before policy keys so later pages carry real pins
 // and overrides, not merely irrelevant extra rows.
 for(const [path,table] of tables){
  const count=typeof variableCount==="number"?variableCount:variableCount[path]??0;
  for(let n=0;Object.keys(table).length<count;n++)table["A_FIXTURE_"+String(n).padStart(4,"0")]="fixture";
 }
 const pr=()=>({number:releaseScope.prNumber,state:state.merged?"closed":"open",merged:state.merged,draft:!ready,mergeable:fault!=="unmergeable",auto_merge:fault==="autoMerge"?{}:null,
  head:{sha:fault==="prHead"?TARGET:HEAD,repo:{full_name:R}},base:{sha:fault==="prBase"?HEAD:base,ref:"main",repo:{full_name:R}},merge_commit_sha:state.merged?MERGED:null});
 const gh=async args=>{
  calls.push(args);if(fault==="slow")clock+=1000;
  if(args[0]==="api"&&args[2]==="GET")clock+=getDelayMs;
  if(args[0]==="pr"){
   writes.push(args);
   assert.deepEqual(args,["pr","merge",String(releaseScope.prNumber),"-R",R,"--merge","--match-head-commit",HEAD]);
   state.merged=true;state.main=MERGED;
   if(fault==="mergeUnknown")throw Error("unknown acknowledgement");
   if(fault==="targetChangedAfterMerge")t.P6_PRIVATE_POST_PARENT_ENABLED="true";
   return null;
  }
  assert.equal(args[0],"api");
  const method=args[2],path=args[3];
  if(method==="PATCH"){
   writes.push(args);const base=path.slice(0,path.lastIndexOf("/")),name=path.slice(path.lastIndexOf("/")+1);
   assert.equal(name,PIN);assert(base.startsWith("repos/"+R+"/"));assert(tables.get(base)&&Object.hasOwn(tables.get(base),PIN));
   assert.deepEqual(args.slice(4),["-f","name="+PIN,"-f","value="+MERGED]);
   tables.get(base)[PIN]=MERGED;
   if(writes.filter(x=>x[2]==="PATCH").length===1){
    clock+=firstPatchDelayMs;
    if(fault==="backwardAfterPatch")clock--;
    if(fault==="nonfiniteAfterPatch")clock=NaN;
   }
   if(fault==="pinUnknown"&&writes.filter(x=>x[2]==="PATCH").length===1)throw Error("unknown write response");
   return null;
  }
  assert.equal(method,"GET");
  if(path==="user")return {login:fault==="owner"?"other":"HKcode22"};
  if(path==="repos/"+R)return {allow_merge_commit:fault!=="mergeDisabled"};
  if(path==="repos/"+T+"/git/ref/heads/main")return {object:{sha:TARGET}};
  if(path==="repos/"+R+"/git/ref/heads/main")return {object:{sha:state.main}};
  if(path==="repos/"+T+"/pulls/"+targetPr)return {merged:fault!=="targetUnmerged",state:fault==="targetUnmerged"?"open":"closed",merge_commit_sha:TARGET};
  if(path==="repos/"+R+"/pulls/"+releaseScope.prNumber)return pr();
  if(path==="repos/"+R+"/git/commits/"+HEAD)return {sha:HEAD,tree:{sha:TREE}};
  if(path==="repos/"+R+"/git/commits/"+MERGED){
   mergeReads++;
   if(mergeReads===2){
    clock+=finalMergeReadDelayMs;
    if(fault==="backwardBeforePatch")clock--;
    if(fault==="nonfiniteBeforePatch")clock=Infinity;
   }
   return {sha:MERGED,tree:{sha:fault==="tree"?HEAD:TREE},parents:[{sha:base},{sha:fault==="parents"?TARGET:HEAD}]};
  }
  if(path==="repos/"+R+"/actions/runs/8000")return {id:8000,path:".github/workflows/external-clock.yml",head_sha:fault==="ciHead"?TARGET:HEAD,event:"pull_request",run_attempt:1,status:"completed",conclusion:fault==="ciFailure"?"failure":"success"};
  if(path==="repos/"+R+"/actions/runs/8000/jobs?filter=latest&per_page=100")return {total_count:4,jobs:["offline-tests","independent-pulse","target-forward","independent-wake"].map((name,i)=>({id:8100+i,name,run_id:8000,head_sha:HEAD,run_attempt:1,status:"completed",conclusion:i===0||fault==="ciPaid"&&i===2?"success":"skipped",steps:i===0?[{name:fault==="ciStep"?"not the tested command":RELAY_CUTOVER_TEST_STEP,status:"completed",conclusion:"success"}]:[]}))};
  if(path.includes("/variables?")){
   const base=path.split("?")[0],v=tables.get(base);assert(v,"known variable scope");
   const query=new URL("https://api.github.com/"+path).searchParams;
   const requested=Number(query.get("per_page")??10),page=Number(query.get("page")??1),size=Math.min(requested,30);
   assert(Number.isSafeInteger(size)&&size>0&&Number.isSafeInteger(page)&&page>0);
   const rows=Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([name,value])=>({name,value}));
   const response={total_count:rows.length+(fault==="variablePage"?1:0),variables:rows.slice((page-1)*size,page*size)};
   mutateVariablePage?.(response,{base,page,size});
   variablePages.push({base,page,requested,total:response.total_count,count:response.variables?.length});
   return response;
  }
  if(path.includes("?branch=main&status=")){
   quietReads++;const status=new URL("https://api.github.com/"+path).searchParams.get("status");
   const active=fault==="active"||fault==="activeOnce"&&quietReads===1;
   const response={total_count:active||fault==="activePage"?1:0,workflow_runs:active?[{id:7000,head_branch:"main",status,path:".github/workflows/phase5-one-signed-day-source-child-dispatch.yml"}]:[]};
   mutateActivePage?.(response,{path,status,quietReads});
   return response;
  }
  throw Error("Unknown mock command");
 };
 const deps={gh,now:()=>clock,sleep:async ms=>{sleeps++;clock+=ms;},onHistoryDiagnostic:d=>historyDiagnostics.push(d)};
 return {run:(mode=releaseScope.mode)=>runOwnerRetentionRelayCutover({...releaseScope,mode},deps),writes,calls,variablePages,historyDiagnostics,tables,state,sleeps:()=>sleeps};
}
test("owner merges exact tested relay then updates only existing executable pins",async()=>{
 const f=fixture(),r=await f.run();assert.equal(r.relayMainSha,MERGED);assert.equal(r.variableUpdates,3);assert.equal(r.paidRouteChanges,0);
 assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);assert.equal(r.workflowDispatches,0);assert.equal(r.cancelledRuns,0);assert.equal(r.actualNextRetentionExecutionVerified,false);
 assert.equal(f.writes.filter(x=>x[0]==="pr"&&x[1]==="merge").length,1);
 assert.equal(f.writes.filter(x=>x[2]==="PATCH").length,3);
});
test("absent environment pin overrides remain absent",async()=>{
 const f=fixture("",{overrides:false}),r=await f.run();assert.equal(r.variableUpdates,1);
 assert.equal(f.writes.filter(x=>x[2]==="PATCH").length,1);
});
test("repository and environment censuses follow the real 30-row variable page limit",async()=>{
 const f=fixture("",{variableCount:67}),r=await f.run();
 assert.equal(r.variableUpdates,3);assert.equal(r.mergeAttempted,true);
 for(const base of f.tables.keys()){
  const pages=f.variablePages.filter(x=>x.base===base);
  assert.ok(pages.length>=3);
  for(let i=0;i<pages.length;i+=3)assert.deepEqual(pages.slice(i,i+3).map(x=>[x.page,x.requested,x.total,x.count]),[[1,30,67,30],[2,30,67,30],[3,30,67,7]]);
 }
 assert.equal(f.writes.filter(x=>x[0]==="pr"&&x[1]==="merge").length,1);
 assert.equal(f.writes.filter(x=>x[2]==="PATCH").length,3);
});
for(const fault of ["paid","targetOverride","environmentPin"])
 test("a forbidden "+fault+" value on a later variable page blocks before mutation",async()=>{
  const f=fixture(fault,{variableCount:67});await assert.rejects(f.run(),/HOLD_RETENTION_RELAY_CUTOVER_/);
  assert.ok(f.variablePages.some(x=>x.page===3));assert.equal(f.writes.length,0);
 });
for(const [name,change] of [
 ["changed total",r=>{r.total_count++;}],
 ["short page",r=>{r.variables.pop();}],
 ["empty middle page",r=>{r.variables=[];}],
 ["duplicate across pages",r=>{r.variables[0]={name:"A_FIXTURE_0000",value:"fixture"};}],
 ["nonstring value",r=>{r.variables[0].value=null;}],
 ["missing page array",r=>{delete r.variables;}]
])test("incomplete or malformed paginated variables: "+name+" cannot authorize writes",async()=>{
 const f=fixture("",{variableCount:67,mutateVariablePage:(r,{base,page})=>{if(base==="repos/"+T+"/actions/variables"&&page===2)change(r);}});
 await assert.rejects(f.run(),/HOLD_RETENTION_RELAY_CUTOVER_VARIABLE_(PAGE|SET)$/);assert.equal(f.writes.length,0);
});
test("the existing 1000-variable bound remains complete across 34 real-sized pages",async()=>{
 const base="repos/"+T+"/actions/variables",f=fixture("",{variableCount:{[base]:1000}});
 assert.equal((await f.run()).variableUpdates,3);
 assert.ok(f.variablePages.some(x=>x.base===base&&x.page===34&&x.count===10));
 assert.ok(f.variablePages.every(x=>x.page<=34&&x.requested===30));
 const tooMany=fixture("",{variableCount:{[base]:1001}});
 await assert.rejects(tooMany.run(),/VARIABLE_PAGE$/);assert.equal(tooMany.writes.length,0);
});
test("relay-only restart after the completed target cutover never repeats target, database, or diagnostic mutations",async()=>{
 const f=fixture("",{variableCount:67});const out=await f.run();
 assert.equal(out.targetMainSha,TARGET);assert.equal(out.databaseWrites,0);assert.equal(out.providerCalls,0);assert.equal(out.workflowDispatches,0);
 assert.ok(f.calls.filter(x=>x[0]==="api"&&x[3].startsWith("repos/"+T+"/")).every(x=>x[2]==="GET"));
 assert.ok(f.writes.every(x=>x[0]==="pr"?x.includes(R):x[2]==="PATCH"&&x[3].startsWith("repos/"+R+"/")&&x[3].endsWith("/"+PIN)));
 const recovery=fixture("",{merged:true,variableCount:67});
 recovery.tables.get("repos/"+R+"/actions/variables")[PIN]=MERGED;
 assert.equal((await recovery.run(RELAY_CUTOVER_RECOVER)).variableUpdates,2);
 assert.equal(recovery.writes.filter(x=>x[0]==="pr").length,0);
 assert.equal((await recovery.run(RELAY_CUTOVER_RECOVER)).variableUpdates,0);
});
for(const fault of ["draft","unmergeable","autoMerge","owner","ciHead","ciFailure","ciPaid","ciStep","prHead","prBase","targetUnmerged","paid","legacy","prep","targetPin","targetOverride","relayPin","relayRoute","missingPin","unexpectedPin","environmentPin","variablePage","activePage","mergeDisabled"])
 test("premerge "+fault+" holds before any mutation",async()=>{const f=fixture(fault);await assert.rejects(f.run(),/HOLD_RETENTION_RELAY_CUTOVER_/);assert.equal(f.writes.length,0);});
test("active relay/paid child waits read-only then holds without cancellation",async()=>{
 const f=fixture("active");await assert.rejects(f.run(),/ACTIVE_WORK_NO_CANCEL/);assert.equal(f.writes.length,0);assert.equal(f.sleeps(),36);
});
test("quiet wait renews pins and does not cancel admitted work",async()=>{
 const f=fixture("activeOnce"),r=await f.run();assert.equal(r.relayMainSha,MERGED);assert.equal(f.sleeps(),1);
 assert(f.calls.filter(x=>x[3]==="repos/"+T+"/pulls/985").length>=4);
});
for(const fault of ["tree","parents","targetChangedAfterMerge"])
 test("postmerge "+fault+" never changes executable pins",async()=>{
  const f=fixture(fault);await assert.rejects(f.run(),/HOLD_RETENTION_RELAY_CUTOVER_/);
  assert.equal(f.writes.filter(x=>x[1]==="merge").length,1);assert.equal(f.writes.filter(x=>x[2]==="PATCH").length,0);
 });
test("unknown merge response requires exact merged recovery, never another merge",async()=>{
 const f=fixture("mergeUnknown");await assert.rejects(f.run(),/MERGE_RESULT_UNKNOWN_USE_EXACT_RECOVERY/);
 assert.equal(f.writes.filter(x=>x[1]==="merge").length,1);assert.equal(f.writes.filter(x=>x[2]==="PATCH").length,0);
 await assert.rejects(f.run(),/OPEN_RELEASE_REQUIRED_NO_REPLAY/);
 const r=await f.run(RELAY_CUTOVER_RECOVER);assert.equal(r.mergeAttempted,false);assert.equal(r.variableUpdates,3);
 assert.equal(f.writes.filter(x=>x[1]==="merge").length,1);
});
test("unknown pin acknowledgement is reconciled by exact readback before remaining pins",async()=>{
 const f=fixture("pinUnknown");await assert.rejects(f.run(),/PIN_WRITE_UNKNOWN_USE_EXACT_RECOVERY/);
 const first=f.writes.find(x=>x[2]==="PATCH")[3];
 const r=await f.run(RELAY_CUTOVER_RECOVER);assert.equal(r.variableUpdates,2);
 assert.equal(f.writes.filter(x=>x[2]==="PATCH"&&x[3]===first).length,1);
});
test("already merged recovery converges only the remaining old pin and never merges",async()=>{
 const f=fixture("",{merged:true});
 f.tables.get("repos/"+R+"/actions/variables")[PIN]=MERGED;
 f.tables.get("repos/"+R+"/environments/travnr-cron-audit/variables")[PIN]=MERGED;
 const r=await f.run(RELAY_CUTOVER_RECOVER);assert.equal(r.variableUpdates,1);assert.equal(r.mergeAttempted,false);
 assert.equal(f.writes.length,1);assert.match(f.writes[0][3],/travnr-target-forward/);
 const second=await f.run(RELAY_CUTOVER_RECOVER);assert.equal(second.variableUpdates,0);assert.equal(f.writes.length,1);
});
test("slow GETs cannot use an expired recovery census for any pin write",async()=>{
 const f=fixture("",{merged:true,getDelayMs:30000});
 await assert.rejects(f.run(RELAY_CUTOVER_RECOVER),/HOLD_RETENTION_RELAY_CUTOVER_PIN_CENSUS_STALE$/);
 assert.equal(f.writes.length,0);
});
test("the recovery census covers final merge readback and permits at most 60 seconds",async()=>{
 const pass=fixture("",{merged:true,finalMergeReadDelayMs:60000});
 assert.equal((await pass.run(RELAY_CUTOVER_RECOVER)).variableUpdates,3);
 const stale=fixture("",{merged:true,finalMergeReadDelayMs:60001});
 await assert.rejects(stale.run(RELAY_CUTOVER_RECOVER),/PIN_CENSUS_STALE$/);assert.equal(stale.writes.length,0);
});
test("slow first acknowledged PATCH blocks remaining pins, then exact recovery converges them",async()=>{
 const f=fixture("",{merged:true,firstPatchDelayMs:60001});
 await assert.rejects(f.run(RELAY_CUTOVER_RECOVER),/PIN_CENSUS_STALE$/);
 assert.equal(f.writes.length,1);const first=f.writes[0][3];
 assert.equal(f.tables.get("repos/"+R+"/actions/variables")[PIN],MERGED);
 assert.equal(f.tables.get("repos/"+R+"/environments/travnr-target-forward/variables")[PIN],RELAY_OLD_MAIN);
 const r=await f.run(RELAY_CUTOVER_RECOVER);assert.equal(r.variableUpdates,2);assert.equal(r.mergeAttempted,false);
 assert.equal(f.writes.filter(x=>x[3]===first).length,1);
});
for(const fault of ["nonfiniteClock","backwardBeforePatch","nonfiniteBeforePatch"])
 test("recovery "+fault+" holds with zero pin writes",async()=>{
  const f=fixture(fault,{merged:true});await assert.rejects(f.run(RELAY_CUTOVER_RECOVER),/PIN_CENSUS_CLOCK$/);
  assert.equal(f.writes.length,0);
 });
for(const fault of ["backwardAfterPatch","nonfiniteAfterPatch"])
 test("recovery "+fault+" blocks every remaining pin write",async()=>{
  const f=fixture(fault,{merged:true});await assert.rejects(f.run(RELAY_CUTOVER_RECOVER),/PIN_CENSUS_CLOCK$/);
  assert.equal(f.writes.length,1);
 });
test("recovery cannot merge an open PR or accept an unrelated main",async()=>{
 const f=fixture();await assert.rejects(f.run(RELAY_CUTOVER_RECOVER),/EXACT_MERGE_NOT_PROVEN/);assert.equal(f.writes.length,0);
 const g=fixture("",{merged:true});g.state.main=HEAD;
 await assert.rejects(g.run(RELAY_CUTOVER_RECOVER),/EXACT_MERGE_NOT_PROVEN/);assert.equal(g.writes.length,0);
});
test("explicit successor target and relay base reuse the same owner cutover; no draft promotion or target writes",async()=>{
 const current="b".repeat(40),releaseScope={...scope,relayBaseSha:current,targetPrNumber:1007,prNumber:34};
 const f=fixture("",{releaseScope});
 const mgmt="repos/"+R+"/environments/travnr-cron-management/variables";
 const renew="repos/"+R+"/environments/travnr-cron-lease-renewal/variables";
 f.tables.get(mgmt)[PIN]=current;
 const r=await f.run();
 assert.equal(r.relayBaseSha,current);assert.equal(r.targetPrNumber,1007);assert.equal(r.variableUpdates,4);
 assert.ok(f.calls.some(x=>x[3]==="repos/"+T+"/pulls/1007"));
 assert.equal(f.tables.get(mgmt)[PIN],MERGED);assert.equal(Object.hasOwn(f.tables.get(renew),PIN),false);
 assert.equal(f.writes.filter(x=>x[0]==="pr").length,1);
 const drift=fixture("",{releaseScope});drift.tables.get(renew)[PIN]=HEAD;
 await assert.rejects(drift.run(),/EXECUTABLE_PIN_DRIFT/);assert.equal(drift.writes.length,0);
 const hosted=fixture("",{releaseScope});hosted.tables.get("repos/"+T+"/actions/variables").P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED="1";
 await assert.rejects(hosted.run(),/TARGET_HOSTED_OR_LEGACY_ROUTE/);assert.equal(hosted.writes.length,0);
 const incomplete={...scope,relayBaseSha:current};const bad=fixture("",{releaseScope:incomplete});
 await assert.rejects(bad.run(),/SCOPE/);assert.equal(bad.writes.length,0);
});
test("workflow executes owner cutover mocks on every relevant PR path",()=>{
 const y=readFileSync(new URL("./.github/workflows/external-clock.yml",import.meta.url),"utf8");
 assert(y.includes("owner-retention-relay-cutover.mjs"));assert(y.includes(RELAY_CUTOVER_TEST_STEP.replace(/^Run /,"")));
});

// Relay-only handover after a real target restoration: preserve all three
// active route controls; no synthetic pause, target write or dispatch.
const ACTIVE_TARGET_SCOPE={...scope,mode:RELAY_CUTOVER_APPLY_ACTIVE,relayBaseSha:"b".repeat(40),targetPrNumber:1087,prNumber:42};
const TARGET_ROUTE_KEYS=["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"];
function activeTargetFixture(fault="",opts={}){
 const f=fixture(fault,{...opts,releaseScope:ACTIVE_TARGET_SCOPE});
 for(const key of TARGET_ROUTE_KEYS){
  f.tables.get("repos/"+T+"/actions/variables")[key]="true";
  f.tables.get("repos/"+T+"/environments/phase6-protected-runtime/variables")[key]="true";
 }
 return f;
}
test("active target relay-only successor preserves exact enabled target controls",async()=>{
 const f=activeTargetFixture(),r=await f.run();
 assert.equal(r.status,"EXACT_RELAY_RETENTION_RECOVERY_DEPLOYED_TARGET_ROUTES_UNCHANGED_ACTIVE");
 assert.equal(r.paidRouteChanges,0);assert.equal(r.workflowDispatches,0);assert.equal(r.cancelledRuns,0);
 const census=f.calls.filter(x=>x[3]?.includes("?branch=main&status="));
 assert.equal(census.length,30); // three complete 10-GET censuses
 assert.ok(census.every(x=>x[3].startsWith("repos/"+R+"/actions/runs?")||x[3].startsWith("repos/"+T+"/actions/runs?")));
 assert.ok(f.calls.filter(x=>x[0]==="api"&&x[3].startsWith("repos/"+T+"/")).every(x=>x[2]==="GET"));
 for(const path of ["repos/"+T+"/actions/variables","repos/"+T+"/environments/phase6-protected-runtime/variables"])
  for(const key of TARGET_ROUTE_KEYS)assert.equal(f.tables.get(path)[key],"true");
});
for(const [where,mode] of [["repo","false"],["protected","false"],["protected","absent"]])
 test("active target rejects "+where+" "+mode+" route before merge",async()=>{
  const f=activeTargetFixture(),path="repos/"+T+(where==="repo"?"/actions/variables":"/environments/phase6-protected-runtime/variables");
  const row=f.tables.get(path);if(mode==="absent")delete row[TARGET_ROUTE_KEYS[0]];else row[TARGET_ROUTE_KEYS[0]]=mode;
  await assert.rejects(f.run(),/TARGET_ROUTE_STATE/);assert.equal(f.writes.length,0);
 });
test("active target refuses legacy route and waits without canceling active work",async()=>{
 const f=activeTargetFixture("legacy");await assert.rejects(f.run(),/TARGET_LEGACY_PAID_ROUTE/);assert.equal(f.writes.length,0);
 const g=activeTargetFixture("active");await assert.rejects(g.run(),/ACTIVE_WORK_NO_CANCEL/);assert.equal(g.writes.length,0);
});
test("active target exact merged recovery only converges outstanding relay pins",async()=>{
 const f=activeTargetFixture("pinUnknown");await assert.rejects(f.run(),/PIN_WRITE_UNKNOWN_USE_EXACT_RECOVERY/);
 const r=await f.run(RELAY_CUTOVER_RECOVER_ACTIVE);assert.equal(r.mergeAttempted,false);assert.equal(r.variableUpdates,2);
 assert.equal(f.writes.filter(x=>x[0]==="pr").length,1);
 assert.ok(f.writes.filter(x=>x[2]==="PATCH").every(x=>x[3].startsWith("repos/"+R+"/")&&x[3].endsWith("/"+PIN)));
});
test("active target mode requires explicit exact successor scope and cannot replace paused mode",async()=>{
 const f=fixture("",{releaseScope:{...scope,mode:RELAY_CUTOVER_APPLY_ACTIVE}});await assert.rejects(f.run(),/SCOPE/);assert.equal(f.writes.length,0);
 const g=activeTargetFixture();await assert.rejects(g.run(RELAY_CUTOVER_APPLY),/TARGET_ROUTE_STATE/);assert.equal(g.writes.length,0);
});


test("F034/F041/F062 C009/S009 W074/H074: classify active history without inventing quiet or leaking API rows",()=>{
 const row={id:1,head_branch:"main",status:"queued",private:"never print"};
 const cases=[
  [{total_count:0,workflow_runs:[]},"EMPTY"],
  [{total_count:1,workflow_runs:[row]},"ACTIVE"],
  [{total_count:1,workflow_runs:[]},"COUNT_CHANGED_OR_TRUNCATED"],
  [{total_count:101,workflow_runs:[row]},"COUNT_CHANGED_OR_TRUNCATED"],
  [{total_count:0,workflow_runs:[row]},"COUNT_CHANGED_OR_TRUNCATED"],
  [{total_count:1,workflow_runs:[{...row,status:"completed"}]},"STATUS_TRANSITION_OR_FILTER_DRIFT"],
  [{total_count:1,workflow_runs:[{...row,status:"in_progress"}]},"STATUS_TRANSITION_OR_FILTER_DRIFT"],
  [{total_count:2,workflow_runs:[row,row]},"DUPLICATE_RUN"],
  [{total_count:1,workflow_runs:[{...row,head_branch:"other"}]},"INVALID_RUN_IDENTITY"],
  [{total_count:1,workflow_runs:[{...row,status:"unknown"}]},"INVALID_RUN_IDENTITY"],
  [{total_count:1,workflow_runs:[{...row,id:0}]},"INVALID_RUN_IDENTITY"],
  [{total_count:-1,workflow_runs:[]},"INVALID_SHAPE"],
  [{total_count:0},"INVALID_SHAPE"]
 ];
 for(const [input,expected] of cases)assert.equal(classifyRelayActiveHistory(input,"queued"),expected);
});
for(const transient of ["count","status"]){
 test("read-only complete census renews after transient "+transient+" drift, then exact relay-only adoption",async()=>{
  const f=activeTargetFixture("",{mutateActivePage:(r,{quietReads,status})=>{
   if(quietReads!==1)return;
   r.total_count=1;
   if(transient==="status")r.workflow_runs=[{id:7000,head_branch:"main",status:"completed"}];
  }});
  assert.equal((await f.run()).paidRouteChanges,0);
  assert.equal(f.sleeps(),1);
  assert.deepEqual(f.historyDiagnostics,[{lane:"RELAY",requestedState:"queued",category:transient==="count"?"COUNT_CHANGED_OR_TRUNCATED":"STATUS_TRANSITION_OR_FILTER_DRIFT"}]);
 });
}
test("persistent uncertain active history never merges, repins or cancels",async()=>{
 const f=activeTargetFixture("",{mutateActivePage:(r,{path,status})=>{
  if(path.startsWith("repos/"+T+"/actions/runs?")&&status==="requested")r.total_count=1;
 }});
 await assert.rejects(f.run(),/ACTIVE_HISTORY_UNVERIFIED$/);
 assert.equal(f.writes.length,0);assert.equal(f.sleeps(),36);
 assert.ok(f.historyDiagnostics.every(d=>d.lane==="TARGET_HISTORY"&&d.requestedState==="requested"&&d.category==="COUNT_CHANGED_OR_TRUNCATED"));
});
test("malformed active identity aborts immediately and does not expose a row",async()=>{
 const f=activeTargetFixture("",{mutateActivePage:(r,{quietReads})=>{if(quietReads===1){r.total_count=1;r.workflow_runs=[{id:7000,head_branch:"foreign",status:"queued",secret:"private-value"}]}}});
 await assert.rejects(f.run(),/ACTIVE_HISTORY_UNVERIFIED$/);assert.equal(f.writes.length,0);assert.equal(f.sleeps(),0);
 assert.deepEqual(f.historyDiagnostics,[{lane:"RELAY",requestedState:"queued",category:"INVALID_RUN_IDENTITY"}]);
});


// Existing F034/F041/F062 C009/S009 W074/H074; consolidate read-only
// observations, not the authorization of any target lane.
const trackedPaths=[
 ["phase5-one-signed-day-source-child-dispatch.yml","SOURCE_CHILD"],
 ["phase5-one-signed-future-post-v0083-main-manual.yml","POST_CHILD"],
 ["phase5-source-upcoming-queue-main-scheduled-readonly.yml","SOURCE_PARENT"],
 ["phase6-nonpaid-source-day-prepare-publish.yml","PREPARATION"]
];
for(const [filename,lane] of trackedPaths)
 test("consolidated history still blocks active "+lane+" and reports its count",async()=>{
  const f=activeTargetFixture("",{mutateActivePage:(r,{path,status})=>{
   if(path.startsWith("repos/"+T+"/actions/runs?")&&status==="in_progress"){
    r.total_count=1;r.workflow_runs=[{id:7001,head_branch:"main",status,path:".github/workflows/"+filename}];
   }
  }});
  await assert.rejects(f.run(),/ACTIVE_WORK_NO_CANCEL$/);
  assert.equal(f.writes.length,0);assert.equal(f.sleeps(),36);
  assert.equal(f.historyDiagnostics.length,37);
  assert.ok(f.historyDiagnostics.every(d=>d.lane===lane&&d.requestedState==="in_progress"&&d.category==="ACTIVE"&&d.count===1));
 });
test("unrelated verified workflow is not a new cutover dependency; all four original lanes remain monitored",async()=>{
 const f=activeTargetFixture("",{mutateActivePage:(r,{path,status})=>{
  if(path.startsWith("repos/"+T+"/actions/runs?")&&status==="queued"){
   r.total_count=1;r.workflow_runs=[{id:7001,head_branch:"main",status,path:".github/workflows/unrelated-readonly.yml"}];
  }
 }});
 assert.equal((await f.run()).paidRouteChanges,0);assert.equal(f.sleeps(),0);
 assert.equal(f.historyDiagnostics.length,0);
});
for(const badPath of [undefined,"phase5-source-upcoming-queue-main-scheduled-readonly.yml","../unknown.yml",".github/workflows/unknown.txt"])
 test("unverifiable workflow path is not classified unrelated",async()=>{
  const f=activeTargetFixture("",{mutateActivePage:(r,{path,status})=>{
   if(path.startsWith("repos/"+T+"/actions/runs?")&&status==="queued"){
    r.total_count=1;r.workflow_runs=[{id:7001,head_branch:"main",status,path:badPath}];
   }
  }});
  await assert.rejects(f.run(),/ACTIVE_HISTORY_UNVERIFIED$/);assert.equal(f.writes.length,0);
  assert.deepEqual(f.historyDiagnostics,[{lane:"TARGET_HISTORY",requestedState:"queued",category:"INVALID_WORKFLOW_PATH"}]);
 });
test("target-wide count truncation cannot be ignored even if visible rows are unrelated",async()=>{
 const f=activeTargetFixture("",{mutateActivePage:(r,{path,status})=>{
  if(path.startsWith("repos/"+T+"/actions/runs?")&&status==="queued"){
   r.total_count=101;r.workflow_runs=Array.from({length:100},(_,i)=>({id:7100+i,head_branch:"main",status,path:".github/workflows/unrelated.yml"}));
  }
 }});
 await assert.rejects(f.run(),/ACTIVE_HISTORY_UNVERIFIED$/);assert.equal(f.writes.length,0);
 assert.ok(f.historyDiagnostics.every(d=>d.lane==="TARGET_HISTORY"&&d.category==="COUNT_CHANGED_OR_TRUNCATED"));
});
test("historical paused mode still uses original scoped workflow reads",async()=>{
 const f=fixture();await f.run();
 const census=f.calls.filter(x=>x[3]?.includes("?branch=main&status="));
 assert.equal(census.length,45);
 assert.ok(census.some(x=>x[3].includes("/actions/workflows/phase5-one-signed-day-source-child-dispatch.yml/runs?")));
 assert.ok(census.some(x=>x[3].includes("/actions/workflows/phase5-one-signed-future-post-v0083-main-manual.yml/runs?")));
});
