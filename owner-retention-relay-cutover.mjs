#!/usr/bin/env node
/** Owner-only exact relay release after an independently identified paused target cutover.
 * Only the reviewed relay merge and existing executable-pin values change.
 * No provider/DB access, route change, secret access, dispatch or cancellation.
 */
import {spawnSync} from "node:child_process";
import {pathToFileURL} from "node:url";
export const RELAY_OLD_MAIN="2d96b22345908aa4334335aa899aec71b2fec2cb";
export const RELAY_CUTOVER_APPLY="APPLY_EXACT_RETENTION_RELAY_SUCCESSOR";
export const RELAY_CUTOVER_RECOVER="RECOVER_EXACT_MERGED_RETENTION_RELAY_SUCCESSOR";
const R="HKcode22/TravnrClockRelay",T="HKcode22/ReplitTranvr";
const PIN="P6_RELAY_APPROVED_EXECUTABLE_SHA";
const CI_PATH=".github/workflows/external-clock.yml";
// Actions variable lists cap per_page at 30 for repository and environment
// scopes. Their documented limit differs from the runs/jobs API's 100.
// https://docs.github.com/en/rest/actions/variables
const VARIABLE_PAGE_SIZE=30,VARIABLE_LIMIT=1000;
export const RELAY_CUTOVER_TEST_STEP="Run node --test relay.test.mjs retention-recovery.test.mjs owner-retention-relay-cutover.test.mjs isolated/independent-wake.test.mjs";
const ACTIVE=["queued","in_progress","waiting","requested","pending"];
const SHA=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const ID=x=>Number.isSafeInteger(x)&&x>0;
const fail=reason=>{throw Error("HOLD_RETENTION_RELAY_CUTOVER_"+reason);};
const ACTIVE_SCOPES=[
 {repo:R,path:"repos/"+R+"/actions/runs",workflow:null},
 ...["phase5-one-signed-day-source-child-dispatch.yml","phase5-one-signed-future-post-v0083-main-manual.yml"].map(workflow=>({
  repo:T,path:"repos/"+T+"/actions/workflows/"+workflow+"/runs",workflow:".github/workflows/"+workflow}))
];
const iso=x=>typeof x==="string"&&Number.isFinite(Date.parse(x));
// A status-filtered Actions response is not atomic. A row may become
// terminal (or move between active states) while the list is being formed.
// Keep every such row as a conservative drain blocker for this snapshot.
// Only a fresh COMPLETE zero-row census can authorize quiescence.
export async function readRelayCutoverActiveCensus(api){
 if(typeof api!=="function")fail("ACTIVE_HISTORY_UNVERIFIED");
 const observed=new Map(),incomplete=[],transitions=[];
 for(const scope of ACTIVE_SCOPES)for(const listedBy of ACTIVE){
  const r=await api(scope.path+"?branch=main&status="+listedBy+"&per_page=100");
  if(!Number.isSafeInteger(r?.total_count)||r.total_count<0||!Array.isArray(r.workflow_runs)||
     r.workflow_runs.length>100||r.workflow_runs.length>r.total_count||
     new Set(r.workflow_runs.map(x=>x?.id)).size!==r.workflow_runs.length||
     r.workflow_runs.some(x=>!ID(x?.id)||x.head_branch!=="main"||!SHA(x.head_sha)||
      typeof x.path!=="string"||!/^\.github\/workflows\/[A-Za-z0-9_.-]+\.ya?ml$/.test(x.path)||
      scope.workflow!==null&&x.path!==scope.workflow||!iso(x.created_at)||
      ![...ACTIVE,"completed"].includes(x.status)||
      (x.status==="completed"?typeof x.conclusion!=="string"||!x.conclusion:x.conclusion!==null)))
   fail("ACTIVE_HISTORY_UNVERIFIED");
  if(r.total_count!==r.workflow_runs.length){
   incomplete.push({repo:scope.repo,workflow:scope.workflow,listedBy,total:r.total_count,rows:r.workflow_runs.length});
  }
  for(const x of r.workflow_runs){
   const key=scope.repo+":"+x.id,prior=observed.get(key);
   if(prior&&(prior.path!==x.path||prior.headSha!==x.head_sha||prior.createdAtUtc!==x.created_at))
    fail("ACTIVE_HISTORY_UNVERIFIED");
   if(x.status!==listedBy)transitions.push({repo:scope.repo,id:x.id,listedBy,observedStatus:x.status});
   observed.set(key,{repo:scope.repo,id:x.id,path:x.path,headSha:x.head_sha,createdAtUtc:x.created_at,status:x.status});
  }
 }
 return {complete:incomplete.length===0,activeOrTransitioning:[...observed.values()].sort((a,b)=>a.repo.localeCompare(b.repo)||a.id-b.id),
  incomplete,transitions,quiescenceProven:incomplete.length===0&&observed.size===0};
}

export async function runOwnerRetentionRelayCutover(scope,{gh,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 const {mode,targetMainSha,headSha,prNumber,ciRunId,relayBaseSha=RELAY_OLD_MAIN,targetPrNumber=985}=scope??{};
 // Historical callers retain the exact historical defaults. Any successor
 // supplies both reviewed authorities; a mixed default/explicit scope is
 // not sufficient evidence of an independently identified release.
 if(![RELAY_CUTOVER_APPLY,RELAY_CUTOVER_RECOVER].includes(mode)||!SHA(targetMainSha)||
    !SHA(relayBaseSha)||!SHA(headSha)||headSha===relayBaseSha||!ID(prNumber)||prNumber<=31||!ID(ciRunId)||
    !ID(targetPrNumber)||Object.hasOwn(scope??{},"relayBaseSha")!==Object.hasOwn(scope??{},"targetPrNumber")||
    typeof gh!=="function")fail("SCOPE");
 const api=path=>gh(["api","--method","GET",path]);
 const main=async repo=>{const r=await api("repos/"+repo+"/git/ref/heads/main");if(!SHA(r?.object?.sha))fail("MAIN_SHAPE");return r.object.sha;};
 const vars=async(repo,environment)=>{
  const path="repos/"+repo+(environment?"/environments/"+environment:"/actions")+"/variables";
  const rows=[];let total=null;
  for(let page=1;page<=Math.ceil(VARIABLE_LIMIT/VARIABLE_PAGE_SIZE);page++){
   const r=await api(path+"?per_page="+VARIABLE_PAGE_SIZE+"&page="+page);
   if(!Number.isSafeInteger(r?.total_count)||r.total_count<0||r.total_count>VARIABLE_LIMIT||!Array.isArray(r.variables)||
      total!==null&&r.total_count!==total||r.variables.length!==Math.min(VARIABLE_PAGE_SIZE,Math.max(0,r.total_count-rows.length)))fail("VARIABLE_PAGE");
   total=r.total_count;rows.push(...r.variables);if(rows.length===total)break;
  }
  if(rows.length!==total||rows.some(x=>typeof x?.name!=="string"||typeof x.value!=="string")||new Set(rows.map(x=>x.name)).size!==rows.length)fail("VARIABLE_SET");
  return {path,values:new Map(rows.map(x=>[x.name,x.value]))};
 };
 const verifyVariables=async allowedRelay=>{
  if(await main(T)!==targetMainSha)fail("TARGET_MAIN_DRIFT");
  const target=await api("repos/"+T+"/pulls/"+targetPrNumber);
  if(target?.merged!==true||target.state!=="closed"||target.merge_commit_sha!==targetMainSha)fail("TARGET_NOT_EXACT_MERGED");
  const t=[await vars(T),await vars(T,"phase6-protected-runtime")];
  const targetExpected={
   P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",
   P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:targetMainSha,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:targetMainSha,P7_EXPIRY_APPROVED_MAIN_SHA:targetMainSha,
   P5_PRIMARY_FIDS_EXPIRY_ENABLED:"true",P5_PRIMARY_FIDS_BACKSTOP_ENABLED:"true",P6_FULL_RETENTION_BACKSTOP_ENABLED:"true",P7_EXPIRY_ENABLED:"true",
   P5_PRIMARY_FIDS_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER",
   P6_PRIVATE_EPOCH_EXPIRY_MODE:"APPLY_DUE_ONLY",P6_PRIVATE_EPOCH_EXPIRY_APPROVAL:"APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER",
   P7_EXPIRY_APPROVAL:"APPLY_P7_DUE_ONLY_NO_PROVIDER"
  };
  for(const [key,value] of Object.entries(targetExpected)){
   if(t[0].values.get(key)!==value||t[1].values.has(key)&&t[1].values.get(key)!==value)fail("TARGET_PAUSE_OR_PIN");
  }
  for(const row of t)for(const key of ["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"])
   if(row.values.has(key)&&row.values.get(key)!=="false")fail("TARGET_LEGACY_PAID_ROUTE");
  for(const row of t)for(const [key,disabled] of [["P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED","0"],["P5_T24_AUTO_DISPATCH_ENABLED","false"]])
   if(row.values.has(key)&&row.values.get(key)!==disabled)fail("TARGET_HOSTED_OR_LEGACY_ROUTE");
  const relay=[await vars(R),await vars(R,"travnr-target-forward"),await vars(R,"travnr-cron-audit"),
   await vars(R,"travnr-cron-management"),await vars(R,"travnr-cron-lease-renewal")];
  const expected={TRAVNR_RELAY_MODE:"MULTI_LANE",TRAVNR_RELAY_PRIMARY_ENABLED:"1",TRAVNR_RELAY_ROLLING_ENABLED:"1",
   TRAVNR_RELAY_ROLLING_ROUTE:"INDEPENDENT_WAKE",TRAVNR_RELAY_FULL_RETENTION_APPROVED:"1",TRAVNR_APPROVED_TARGET_MAIN_SHA:targetMainSha};
  for(const [key,value] of Object.entries(expected)){
   if(relay[0].values.get(key)!==value||relay.slice(1).some(row=>row.values.has(key)&&row.values.get(key)!==value))fail("RELAY_SCOPE_OR_TARGET_PIN");
  }
  if((relay[1].values.get("TRAVNR_TARGET_FORWARD_ENV_READY")??relay[0].values.get("TRAVNR_TARGET_FORWARD_ENV_READY"))!=="1")fail("FORWARD_ENVIRONMENT");
  if(!relay[0].values.has(PIN)||relay.some(row=>row.values.has(PIN)&&!allowedRelay.includes(row.values.get(PIN))))fail("EXECUTABLE_PIN_DRIFT");
  return relay.filter(row=>row.values.has(PIN));
 };
 const quiet=async()=>{
  // Existing paid children must be drained; flags alone are not evidence.
  // A short/count-changing page is retryable READ ONLY, never zero active.
  // Preserve the original 180-second/37-observation bound and no-cancel rule.
  const started=now(),until=started+180000;
  let incompleteAttempts=0,last=started;
  for(let attempt=0;attempt<37;attempt++){
   const census=await readRelayCutoverActiveCensus(api),at=now();
   if(census.quiescenceProven)return; // independent final pin/merge clocks remain mandatory
   if(!Number.isFinite(at)||!Number.isFinite(started)||at<last||at>until)fail("ACTIVE_HISTORY_UNVERIFIED");
   last=at;
   if(!census.complete){
    incompleteAttempts++;
    if(incompleteAttempts>=3)fail("ACTIVE_HISTORY_UNVERIFIED");
   }else incompleteAttempts=0;
   if(attempt===36||at+5000>until)fail(census.complete?"ACTIVE_WORK_NO_CANCEL":"ACTIVE_HISTORY_UNVERIFIED");
   await sleep(5000);
  }
 };
 const pr=async()=>{
  const p=await api("repos/"+R+"/pulls/"+prNumber);
  if(p?.number!==prNumber||p.head?.sha!==headSha||p.head?.repo?.full_name!==R||p.base?.repo?.full_name!==R||
     p.base?.ref!=="main"||p.base?.sha!==relayBaseSha)fail("PR_IDENTITY");
  return p;
 };
 const verifyCi=async()=>{
  const c=await api("repos/"+R+"/actions/runs/"+ciRunId);
  if(c?.id!==ciRunId||c.path!==CI_PATH||c.head_sha!==headSha||c.event!=="pull_request"||
     c.run_attempt!==1||c.status!=="completed"||c.conclusion!=="success")fail("EXACT_CI");
  const j=await api("repos/"+R+"/actions/runs/"+ciRunId+"/jobs?filter=latest&per_page=100");
  const names=["offline-tests","independent-pulse","target-forward","independent-wake"];
  if(j?.total_count!==4||!Array.isArray(j.jobs)||j.jobs.length!==4||new Set(j.jobs.map(x=>x?.id)).size!==4||
     j.jobs.some(x=>!ID(x?.id)||x.run_id!==ciRunId||x.head_sha!==headSha||x.run_attempt!==1||x.status!=="completed")||
     names.some(name=>j.jobs.filter(x=>x.name===name).length!==1))fail("CI_JOB_SET");
  for(const row of j.jobs){
   if(row.name==="offline-tests"){
    if(row.conclusion!=="success"||!Array.isArray(row.steps)||
       row.steps.filter(s=>s.name===RELAY_CUTOVER_TEST_STEP&&s.status==="completed"&&s.conclusion==="success").length!==1)fail("CI_TEST_STEP");
   }else if(row.conclusion!=="skipped"||!(row.steps==null||Array.isArray(row.steps)&&row.steps.length===0))fail("CI_UNEXPECTED_EXECUTION");
  }
 };
 const proveMerge=async(p,tree)=>{
  const h=p.merge_commit_sha;
  if(p.merged!==true||p.state!=="closed"||!SHA(h)||await main(R)!==h)fail("EXACT_MERGE_NOT_PROVEN");
  const c=await api("repos/"+R+"/git/commits/"+h);
  if(c?.sha!==h||c.tree?.sha!==tree||!Array.isArray(c.parents)||c.parents.length!==2||
     c.parents[0]?.sha!==relayBaseSha||c.parents[1]?.sha!==headSha)fail("MERGE_TREE_OR_PARENTS");
  return h;
 };
 if((await api("user"))?.login!=="HKcode22")fail("OWNER_LOGIN");
 await verifyCi();
 const commit=await api("repos/"+R+"/git/commits/"+headSha);
 if(commit?.sha!==headSha||!SHA(commit.tree?.sha))fail("HEAD_TREE");
 let p=await pr(),newMain,mergeAttempted=false;
 if(mode===RELAY_CUTOVER_APPLY){
  if(p.state!=="open"||p.merged!==false||await main(R)!==relayBaseSha)fail("OPEN_RELEASE_REQUIRED_NO_REPLAY");
  if(p.draft!==false||p.mergeable!==true||p.auto_merge!==null)fail("OWNER_READY_OR_EXACT_PR_REQUIRED");
  if((await api("repos/"+R))?.allow_merge_commit!==true)fail("MERGE_METHOD");
  await verifyVariables([relayBaseSha]);await quiet();
  // A read-only wait can outlive the initial census. Renew immediately
  // before the exact merge instead of relying on the old quiet snapshot.
  const fresh=now();await verifyVariables([relayBaseSha]);await verifyCi();p=await pr();
  if(p.state!=="open"||p.merged!==false||await main(R)!==relayBaseSha||p.draft!==false||p.mergeable!==true||p.auto_merge!==null)fail("FINAL_PR_DRIFT");
  await quiet();if(now()-fresh>60000)fail("FINAL_READBACK_STALE");
  mergeAttempted=true;
  try{await gh(["pr","merge",String(prNumber),"-R",R,"--merge","--match-head-commit",headSha]);}
  catch{fail("MERGE_RESULT_UNKNOWN_USE_EXACT_RECOVERY");}
  p=await pr();newMain=await proveMerge(p,commit.tree.sha);
 }else newMain=await proveMerge(p,commit.tree.sha);
 let pins=await verifyVariables([relayBaseSha,newMain]);
 const paths=pins.map(x=>x.path).sort();await quiet();
 // Bound the entire renewed census, including exact merge readback. A slow
 // GET or acknowledged first PATCH must not authorize later pin writes from
 // stale evidence. RECOVER uses the same bound and never merges again.
 const pinCensusStartedAt=now();
 if(!Number.isFinite(pinCensusStartedAt))fail("PIN_CENSUS_CLOCK");
 let lastPinClock=pinCensusStartedAt;
 const requireFreshPinCensus=()=>{
  const at=now();
  if(!Number.isFinite(at)||at<lastPinClock)fail("PIN_CENSUS_CLOCK");
  if(at-pinCensusStartedAt>60000)fail("PIN_CENSUS_STALE");
  lastPinClock=at;
 };
 pins=await verifyVariables([relayBaseSha,newMain]);
 if(JSON.stringify(paths)!==JSON.stringify(pins.map(x=>x.path).sort()))fail("PIN_SCOPES_CHANGED");
 if(await proveMerge(await pr(),commit.tree.sha)!==newMain)fail("MERGED_MAIN_CHANGED");
 let variableUpdates=0;
 for(const pin of pins){
  if(pin.values.get(PIN)===newMain)continue;
  requireFreshPinCensus();
  // PATCH requires this variable to exist; never create a new override.
  try{await gh(["api","--method","PATCH",pin.path+"/"+PIN,"-f","name="+PIN,"-f","value="+newMain]);}
  catch{fail("PIN_WRITE_UNKNOWN_USE_EXACT_RECOVERY");}
  variableUpdates++;
 }
 const final=await verifyVariables([newMain]);
 if(JSON.stringify(paths)!==JSON.stringify(final.map(x=>x.path).sort())||await main(R)!==newMain)fail("FINAL_READBACK");
 return {status:"EXACT_RELAY_RETENTION_RECOVERY_DEPLOYED_WITH_PAID_ROUTES_PAUSED",targetMainSha,relayMainSha:newMain,
  prNumber,ciRunId,targetPrNumber,relayBaseSha,mergeAttempted,variableUpdates,paidRouteChanges:0,providerCalls:0,databaseWrites:0,
  workflowDispatches:0,cancelledRuns:0,actualNextRetentionExecutionVerified:false};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [mode,targetMainSha,headSha,prText,ciText,baseText,targetPrText,...extra]=process.argv.slice(2);
 const gh=async args=>{
  const r=spawnSync("gh",args,{encoding:"utf8",timeout:30000,maxBuffer:2*1024*1024,stdio:["ignore","pipe","pipe"]});
  if(r.status!==0)fail("GH_REQUEST_FAILED_NO_RETRY");
  if(!r.stdout.trim())return null;
  try{return JSON.parse(r.stdout);}catch{if(args[0]==="api")fail("GH_JSON");return null;}
 };
 try{
  if(mode==="DIAGNOSE_RELAY_CUTOVER_ACTIVE_READONLY"&&process.argv.length===3){
   if((await gh(["api","--method","GET","user"]))?.login!=="HKcode22")fail("OWNER_LOGIN");
   const census=await readRelayCutoverActiveCensus(path=>gh(["api","--method","GET",path]));
   console.log(JSON.stringify({status:"RELAY_CUTOVER_ACTIVE_CENSUS_READONLY",...census,githubWrites:0,cancelledRuns:0,providerCalls:0,databaseWrites:0}));
   if(!census.quiescenceProven)process.exitCode=2;
  }else{
  if(extra.length||!/^\d+$/.test(prText??"")||!/^\d+$/.test(ciText??"")||
    (baseText!==undefined||targetPrText!==undefined)&&(!SHA(baseText)||!/^\d+$/.test(targetPrText??"")))fail("ARGUMENTS");
  console.log(JSON.stringify(await runOwnerRetentionRelayCutover({mode,targetMainSha,headSha,prNumber:Number(prText),ciRunId:Number(ciText),
   ...(baseText===undefined?{}:{relayBaseSha:baseText,targetPrNumber:Number(targetPrText)})},{gh})));
  }
 }catch(e){console.error(/^HOLD_RETENTION_RELAY_CUTOVER_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_RETENTION_RELAY_CUTOVER_REDACTED_NO_RETRY");process.exitCode=2;}
}
