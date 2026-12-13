#!/usr/bin/env node
/** Owner-only exact relay release after an independently identified target cutover.
 * Only the reviewed relay merge and existing executable-pin values change.
 * No provider/DB access, route change, secret access, dispatch or cancellation.
 */
import {spawnSync} from "node:child_process";
import {pathToFileURL} from "node:url";
export const RELAY_OLD_MAIN="2d96b22345908aa4334335aa899aec71b2fec2cb";
export const RELAY_CUTOVER_APPLY="APPLY_EXACT_RETENTION_RELAY_SUCCESSOR";
export const RELAY_CUTOVER_RECOVER="RECOVER_EXACT_MERGED_RETENTION_RELAY_SUCCESSOR";
// Explicit active-target mode: relay-only handover; no target route mutation.
export const RELAY_CUTOVER_APPLY_ACTIVE="APPLY_EXACT_RETENTION_RELAY_SUCCESSOR_TARGET_ACTIVE";
export const RELAY_CUTOVER_RECOVER_ACTIVE="RECOVER_EXACT_MERGED_RETENTION_RELAY_SUCCESSOR_TARGET_ACTIVE";
const R="HKcode22/TravnrClockRelay",T="HKcode22/ReplitTranvr";
const PIN="P6_RELAY_APPROVED_EXECUTABLE_SHA";
const CI_PATH=".github/workflows/external-clock.yml";
// Actions variable lists cap per_page at 30 for repository and environment
// scopes. Their documented limit differs from the runs/jobs API's 100.
// https://docs.github.com/en/rest/actions/variables
const VARIABLE_PAGE_SIZE=30,VARIABLE_LIMIT=1000;
export const RELAY_CUTOVER_TEST_STEP="Run node --test relay.test.mjs retention-recovery.test.mjs owner-retention-relay-cutover.test.mjs isolated/independent-wake.test.mjs";
const ACTIVE=["queued","in_progress","waiting","requested","pending"];
const TARGET_LANES=new Map([
 [".github/workflows/phase5-one-signed-day-source-child-dispatch.yml","SOURCE_CHILD"],
 [".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml","POST_CHILD"],
 [".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml","SOURCE_PARENT"],
 [".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml","PREPARATION"]
]);
const SHA=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const ID=x=>Number.isSafeInteger(x)&&x>0;
const fail=reason=>{throw Error("HOLD_RETENTION_RELAY_CUTOVER_"+reason);};

// A status-filtered Actions result can change while the census is read.
// Positive or uncertain observations can never certify a quiet cutover.
// Report fixed lane/category only; no raw response or authorization data.
export function classifyRelayActiveHistory(r,state){
 if(!ACTIVE.includes(state)||!Number.isSafeInteger(r?.total_count)||r.total_count<0||
    !Array.isArray(r.workflow_runs)||r.workflow_runs.length>100)return "INVALID_SHAPE";
 if(r.workflow_runs.some(x=>!ID(x?.id)||x.head_branch!=="main"||
    ![...ACTIVE,"completed"].includes(x.status)))return "INVALID_RUN_IDENTITY";
 if(new Set(r.workflow_runs.map(x=>x.id)).size!==r.workflow_runs.length)return "DUPLICATE_RUN";
 if(r.total_count!==r.workflow_runs.length)return "COUNT_CHANGED_OR_TRUNCATED";
 if(r.workflow_runs.some(x=>x.status!==state))return "STATUS_TRANSITION_OR_FILTER_DRIFT";
 return r.total_count>0?"ACTIVE":"EMPTY";
}

export async function runOwnerRetentionRelayCutover(scope,{gh,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),onHistoryDiagnostic=()=>{}}){
 const {mode,targetMainSha,headSha,prNumber,ciRunId,relayBaseSha=RELAY_OLD_MAIN,targetPrNumber=985}=scope??{};
 // Historical callers retain the exact historical defaults. Any successor
 // supplies both reviewed authorities; a mixed default/explicit scope is
 // not sufficient evidence of an independently identified release.
 const activeTarget=[RELAY_CUTOVER_APPLY_ACTIVE,RELAY_CUTOVER_RECOVER_ACTIVE].includes(mode);
 const applying=[RELAY_CUTOVER_APPLY,RELAY_CUTOVER_APPLY_ACTIVE].includes(mode);
 if(![RELAY_CUTOVER_APPLY,RELAY_CUTOVER_RECOVER,RELAY_CUTOVER_APPLY_ACTIVE,RELAY_CUTOVER_RECOVER_ACTIVE].includes(mode)||!SHA(targetMainSha)||
    activeTarget&&(!Object.hasOwn(scope??{},"relayBaseSha")||!Object.hasOwn(scope??{},"targetPrNumber"))||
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
  const routes=["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"];
  const expectedRoute=activeTarget?"true":"false";
  for(const key of routes){
   if(t[0].values.get(key)!==expectedRoute||
     (activeTarget?t[1].values.get(key)!==expectedRoute:t[1].values.has(key)&&t[1].values.get(key)!==expectedRoute))fail("TARGET_ROUTE_STATE");
  }
  const targetExpected={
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
  // Same four target lanes, but read their repository-wide filtered
  // history once per state for active-target handover. This removes 15
  // sequential HTTP reads per census without dropping a monitored lane.
  // Paused historical mode retains the original two exact workflow queries.
  // All returned rows, including unrelated workflows, must have validated
  // branch/status/identity and a complete count before filtering by path.
  // This is an observation, not a lock or cancellation authorization.
  const endpoints=[{path:"repos/"+R+"/actions/runs",lane:"RELAY"}];
  if(activeTarget)endpoints.push({path:"repos/"+T+"/actions/runs",lane:"TARGET_HISTORY"});
  else for(const [path,lane] of [...TARGET_LANES].slice(0,2))
   endpoints.push({path:"repos/"+T+"/actions/workflows/"+path.split("/").at(-1)+"/runs",lane});
  const emit=(lane,requestedState,category,count)=>{try{onHistoryDiagnostic({lane,requestedState,category,...(count===undefined?{}:{count})});}catch{}};
  const until=now()+180000;
  for(let attempt=0;attempt<37;attempt++){
   let active=false,uncertain=false;
   for(const {path,lane} of endpoints)for(const state of ACTIVE){
    const r=await api(path+"?branch=main&status="+state+"&per_page=100");
    const category=classifyRelayActiveHistory(r,state);
    if(category==="EMPTY")continue;
    if(category==="ACTIVE"){
     if(lane==="TARGET_HISTORY"){
      // An absent or unfamiliar path shape is not an unrelated-work proof.
      if(r.workflow_runs.some(x=>typeof x.path!=="string"||!/^\.github\/workflows\/[A-Za-z0-9_.-]+\.ya?ml$/.test(x.path))){
       emit(lane,state,"INVALID_WORKFLOW_PATH");fail("ACTIVE_HISTORY_UNVERIFIED");
      }
      const counts=new Map();
      for(const row of r.workflow_runs){
       const targetLane=TARGET_LANES.get(row.path);
       if(targetLane)counts.set(targetLane,(counts.get(targetLane)??0)+1);
      }
      for(const [targetLane,count] of counts){active=true;emit(targetLane,state,"ACTIVE",count);}
     }else{active=true;emit(lane,state,"ACTIVE",r.total_count);}
     continue;
    }
    emit(lane,state,category);
    if(category==="COUNT_CHANGED_OR_TRUNCATED"||category==="STATUS_TRANSITION_OR_FILTER_DRIFT"){
     uncertain=true;continue;
    }
    fail("ACTIVE_HISTORY_UNVERIFIED");
   }
   if(!active&&!uncertain)return;
   if(attempt===36||now()+5000>until)fail(uncertain?"ACTIVE_HISTORY_UNVERIFIED":"ACTIVE_WORK_NO_CANCEL");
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
 if(applying){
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
 return {status:activeTarget?"EXACT_RELAY_RETENTION_RECOVERY_DEPLOYED_TARGET_ROUTES_UNCHANGED_ACTIVE":"EXACT_RELAY_RETENTION_RECOVERY_DEPLOYED_WITH_PAID_ROUTES_PAUSED",targetMainSha,relayMainSha:newMain,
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
  if(extra.length||!/^\d+$/.test(prText??"")||!/^\d+$/.test(ciText??"")||
    (baseText!==undefined||targetPrText!==undefined)&&(!SHA(baseText)||!/^\d+$/.test(targetPrText??"")))fail("ARGUMENTS");
  console.log(JSON.stringify(await runOwnerRetentionRelayCutover({mode,targetMainSha,headSha,prNumber:Number(prText),ciRunId:Number(ciText),
   ...(baseText===undefined?{}:{relayBaseSha:baseText,targetPrNumber:Number(targetPrText)})},{gh,onHistoryDiagnostic:d=>console.error("P6_RELAY_CUTOVER_DIAG "+JSON.stringify(d))})));
 }catch(e){console.error(/^HOLD_RETENTION_RELAY_CUTOVER_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_RETENTION_RELAY_CUTOVER_REDACTED_NO_RETRY");process.exitCode=2;}
}
