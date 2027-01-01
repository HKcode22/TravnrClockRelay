/** Phase5B independent wake. A clock is not a transaction coordinator.
 * No historical success/ACK chain, no recovery epoch reset, no provider or DB.
 * Each existing target workflow has its own concurrency and admission. The
 * same grouped SOURCE/POST parent is used once, never competing dispatches
 * against its shared workflow singleton. One POST per lane per wake; a lost
 * ACK is reported UNKNOWN, never retransmitted within the wake. Later pulses
 * are new scheduler intents, not reruns; target durable admission owns dedup.
 */
const TARGET="HKcode22/ReplitTranvr", RELAY="HKcode22/TravnrClockRelay";
// The production branch is a repository variable, so renaming it needs no code.
const UV022_DEFAULT_BRANCH="phase6b/uv022-clean-restart";
const uv022Branch=raw=>raw===undefined||raw===""?UV022_DEFAULT_BRANCH:/^phase6b\/[a-z0-9][a-z0-9-]{2,60}$/.test(raw)?raw:null;
// G04: registered *manual-only* workflow is the sole UV022 branch target.
// The older autonomous controller has a native default-main schedule and
// remains disabled; selecting it would make external Cron dispatch SKIP/HOLD.
// No new clock, provider, paid permission, main schedule or repo is created.
const UV022_WORKFLOW="phase6-private-transport-two-login-readonly-manual.yml";
// The dispatcher and every worker it starts are runs of that one workflow.
// Only another dispatcher may defer a wake: a worker session outlasts the wake
// interval, and GitHub already queues each worker lane behind itself.
const UV022_ROOT_JOB="protected-branch-one-wake-dispatch";
const uv022Route=Object.freeze({lane:"UV022_BRANCH",workflow:UV022_WORKFLOW,
  inputs:Object.freeze({
    confirm:"UV022_BRANCH_ONE_WAKE_NO_PROVIDER",
    approved_main_sha:"UV022_BRANCH_ONLY_NO_MAIN_APPROVAL"
  })});
const root="https://api.github.com/repos/"+TARGET;
const sha=x=>/^[a-f0-9]{40}$/.test(x??"");
const hold=x=>{throw Error("HOLD_INDEPENDENT_WAKE_"+x);};
// Owner-set review window in days (default 60 = prior hard-coded bound; 60..400 by standing authorization).
const graceMs=raw=>{const n=raw===undefined||raw===""?120:Number(raw);return Number.isInteger(n)&&n>=30&&n<=1440?n*60000:120*60000;};
const reviewWindowMs=raw=>{
 if(raw===undefined||raw==="")return 60*86400000;
 if(typeof raw!=="string"||!/^[0-9]{2,3}$/.test(raw)||Number(raw)<60||Number(raw)>400)hold("REVIEW_WINDOW_DAYS");
 return Number(raw)*86400000;
};
export const routes=Object.freeze([
 ["SOURCE_POST","phase5-source-upcoming-queue-main-scheduled-readonly.yml",{confirm:"RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE"}],
 // Retention is in the FIRST bounded two-lane group alongside SOURCE/POST:
 // an unrelated slow PRE/witness worker must never consume the 120s
 // wake deadline before we can run a lawful due-only expiry backstop.
 // Reuse the existing 15-minute primary due-only deletion workflow as a
 // separate retention lane on the existing 10-minute external wake. This
 // doesn't create a scheduler or bypass its independent owner review: the
 // target workflow itself enforces the exact main SHA, prior roles, backstop
 // enable, retention policy, idempotent due-only SQL and immutable STOP.
 // The relay does not receive any DB, provider or production credential.
 ["PRIMARY_RETENTION","phase5-primary-fids-expiry-no-provider.yml",{confirm:"APPLY_REVIEWED_PRIMARY_FIDS_BACKSTOP_NO_PRIVATE_MUTATION"}],
 ["PRE_ENROLLMENT","phase6-private-later-enrollment.yml",{confirm:"ENROLL_DUE_CURRENT_SIGNED_PRE_CYCLE_NO_PROVIDER",run_days:""}],
 ["T24","phase5-cd-github-one-queued-t24-witness-main-manual.yml",{confirm:"RUN_CURRENT_SIGNED_T24_WITH_WITNESS_NO_PROVIDER",frozen_roster:""}],
 ["LATER_PRE","phase5-cd-github-bounded-pre-tick.yml",{private_transport:"PRIVATE_CURRENT_SCHEDULE",current_dispatch_confirm:"RUN_CURRENT_SIGNED_PRE_TICK_NO_PROVIDER"}],
 ["DAILY_PREPARE","phase6-nonpaid-source-day-prepare-publish.yml",{confirm:"PREPARE_PUBLISH_NEXT_DUE_SIGNED_SOURCE_DAY_NO_PROVIDER",run_day_index:""}],
 ["PRE_RECOVERY","phase5-cd-github-existing-queue-lease-watchdog.yml",{confirm:"REAP_EXISTING_CD_LEASES_ONLY_NO_REPLAY_NO_PROVIDER"}],
 // The target owns both signed nonpaid and armed admission; this wake asserts neither.
 ["EARLY_DRAW","phase5-six-slot-approved-early-four-airport-draw.yml",{confirm:"RUN_CURRENT_SIGNED_EARLY_DRAW_NO_PROVIDER"}],
 ["CONTROLLER_HEARTBEAT","phase6-autonomous-gh-controller-heartbeat-no-provider.yml",{confirm:"READONLY_GITHUB_CONTROLLER_HEALTH_NO_PROVIDER_NO_GO"}]
].map(([lane,workflow,inputs])=>Object.freeze({lane,workflow,inputs:Object.freeze(inputs)})));
const id=x=>Number.isSafeInteger(x)&&x>0;
export function controllerHeartbeatSlot(clock){
 const d=new Date(clock);if(!Number.isFinite(d.getTime()))return null;
 const minute=d.getUTCMinutes();
 let slot=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),d.getUTCHours(),minute>=37?37:7);
 if(minute<7)slot-=30*60000;
 return clock>=slot+5*60000&&clock<slot+30*60000?new Date(slot).toISOString().replace(".000Z","Z"):null;
}
export const nativePrimarySchedule="2,12,22,32,42,52 * * * *";
export function admitIndependentWake(e,clock){
 const eventAllowed=e.GITHUB_EVENT_NAME==="workflow_dispatch"||
  (e.GITHUB_EVENT_NAME==="schedule"&&e.TRAVNR_NATIVE_PRIMARY_SCHEDULE===nativePrimarySchedule&&
   e.TRAVNR_UV022_CUTOVER_ENABLED==="1"&&e.TRAVNR_UV022_LEGACY_ROUTES_PAUSED==="1");
 const from=Date.parse(e.TRAVNR_ROLLING_POLICY_FROM_UTC),until=Date.parse(e.TRAVNR_ROLLING_POLICY_UNTIL_UTC);
 if(e.GITHUB_ACTIONS!=="true"||e.GITHUB_REPOSITORY!==RELAY||e.GITHUB_REF!=="refs/heads/main"||
  !eventAllowed||e.GITHUB_RUN_ATTEMPT!=="1"||!id(Number(e.GITHUB_RUN_ID))||
  !sha(e.GITHUB_SHA)||e.P6_RELAY_APPROVED_EXECUTABLE_SHA!==e.GITHUB_SHA||
  e.TRAVNR_RELAY_MODE!=="MULTI_LANE"||e.TRAVNR_RELAY_LANE!=="ROLLING_ROOT"||
  e.TRAVNR_RELAY_ROLLING_ROUTE!=="INDEPENDENT_WAKE"||e.TRAVNR_RELAY_ROLLING_ENABLED!=="1"||
  e.TRAVNR_TARGET_FORWARD_ENV_READY!=="1"||
  !sha(e.TRAVNR_APPROVED_TARGET_MAIN_SHA)||e.TRAVNR_APPROVED_TARGET_MAIN_SHA===e.GITHUB_SHA||
  !["0","1",undefined,""].includes(e.TRAVNR_UV022_CUTOVER_ENABLED)||
  (e.TRAVNR_UV022_CUTOVER_ENABLED==="1"&&
   (!sha(e.TRAVNR_UV022_APPROVED_BRANCH_SHA)||
    !uv022Branch(e.TRAVNR_UV022_BRANCH)||
    e.TRAVNR_UV022_LEGACY_ROUTES_PAUSED!=="1"||
    e.TRAVNR_UV022_APPROVED_BRANCH_SHA===e.GITHUB_SHA||
    ![undefined,"","0","1"].includes(e.TRAVNR_RELAY_FULL_RETENTION_APPROVED)))||
  !Number.isFinite(from)||!Number.isFinite(until)||new Date(from).toISOString()!==e.TRAVNR_ROLLING_POLICY_FROM_UTC||
  new Date(until).toISOString()!==e.TRAVNR_ROLLING_POLICY_UNTIL_UTC||clock<from||clock>=until||until-from>reviewWindowMs(e.TRAVNR_RELAY_MAX_REVIEW_DAYS)||
  typeof e.TRAVNR_TARGET_ACTIONS_TOKEN!=="string"||e.TRAVNR_TARGET_ACTIONS_TOKEN.length<16||
  ["DATABASE_URL","AERODATABOX_API_KEY","AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","V39_P5_SOURCE_DATABASE_URL","P5_V39_PRE_DATABASE_URL"].some(k=>e[k])||
  e.NODE_TLS_REJECT_UNAUTHORIZED==="0")hold("SCOPE");
 return {targetSha:e.TRAVNR_APPROVED_TARGET_MAIN_SHA,until,
  uv022Ref:uv022Branch(e.TRAVNR_UV022_BRANCH),
  uv022Sha:e.TRAVNR_UV022_CUTOVER_ENABLED==="1"?e.TRAVNR_UV022_APPROVED_BRANCH_SHA:null,
  // "0" once the production branch runs every deletion itself.
  mainRetention:!(e.TRAVNR_UV022_CUTOVER_ENABLED==="1"&&e.TRAVNR_UV022_MAIN_RETENTION==="0"),
  fullRetention:e.TRAVNR_UV022_CUTOVER_ENABLED==="1"&&e.TRAVNR_RELAY_FULL_RETENTION_APPROVED==="1"};
}
export async function independentWake(e,{fetcher=fetch,now=Date.now,emit=()=>{}}={}){
 const start=now(),a=admitIndependentWake(e,start),deadline=Math.min(start+120000,a.until);
 const headers={Authorization:"Bearer "+e.TRAVNR_TARGET_ACTIONS_TOKEN,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
 const request=(path,method="GET",body)=>fetcher(root+path,{method,headers:{...headers,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:"error",signal:AbortSignal.timeout(10000)});
 // No run counts, history sweeps, predecessor artifacts, or other route's
 // conclusion can block a wake. A moved main holds every route that runs main.
 // The UV022 route runs the release branch under its own pin, so a merge into
 // main must not stop collection; the run still fails afterwards, so it is seen.
 const pin=await request("/git/ref/heads/main");
 const mainDrift=!pin.ok||(await pin.json()).object?.sha!==a.targetSha;
 if(mainDrift&&!a.uv022Sha)hold("TARGET_MAIN_DRIFT");
 const utc=new Date(start);
 const out=[];
 // Active-only observation, not historical completeness. Do not compare a
 // changing list count to its page length, inspect failed predecessors, or
 // create another queued run when a live one is visible. A read outage is
 // local to this lane and automatically clears on the next external pulse.
 const activeStates=["queued","in_progress","waiting","requested","pending"];
 async function activeRootRun(run){
  if(!id(run?.id))throw Error("ACTIVE_SHAPE");
  const x=await request("/actions/runs/"+run.id+"/jobs?per_page=100");
  if(!x.ok)throw Error("ACTIVE_JOBS_READ");
  const j=await x.json();
  if(!Array.isArray(j.jobs)||!Number.isSafeInteger(j.total_count)||j.total_count>j.jobs.length)throw Error("ACTIVE_JOBS_SHAPE");
  // A run queued behind its own lane has no jobs yet. A dispatcher waiting
  // that way always has a running dispatcher ahead of it, which is counted.
  return j.jobs.some(job=>job?.name===UV022_ROOT_JOB&&job.status!=="completed");
 }
 async function busy(r){
  const rootOnly=r.lane==="UV022_BRANCH";
  const reads=await Promise.allSettled(activeStates.map(async status=>{
   const x=await request("/actions/workflows/"+r.workflow+"/runs?branch="+encodeURIComponent(r.branch??"main")+"&status="+status+"&per_page="+(rootOnly?100:1));
   if(!x.ok)throw Error("ACTIVE_READ");
   const j=await x.json();
   if(!Number.isSafeInteger(j.total_count)||j.total_count<0||!Array.isArray(j.workflow_runs))throw Error("ACTIVE_SHAPE");
   if(!rootOnly)return j.total_count>0||j.workflow_runs.length>0;
   // More active runs than one page holds cannot all be checked.
   if(j.total_count>100)return true;
   const roots=await Promise.all(j.workflow_runs.map(activeRootRun));
   return roots.some(Boolean);
  }));
  if(reads.some(x=>x.status==="fulfilled"&&x.value))return "ACTIVE_DEFERRED";
  return reads.some(x=>x.status==="rejected")?"ACTIVE_READ_UNAVAILABLE_DEFERRED":null;
 }
 // Atomic routing discipline at the relay: exactly ONE SOURCE/PRE owner.
 // In deliberate UV022 mode, legacy main paid/PRE/cycle routes are not
 // dispatched. The original independent main PRIMARY_RETENTION continues.
 // This is not proof other main schedulers have been disabled; the
 // owner-side cutover checks them separately before setting the mode.
 const selected=a.uv022Sha?[{...uv022Route,branch:a.uv022Ref},...(mainDrift||!a.mainRetention?[]:[routes.find(r=>r.lane==="PRIMARY_RETENTION")])]:
 routes.filter(r=>r.lane==="CONTROLLER_HEARTBEAT"?controllerHeartbeatSlot(start)!==null:r.lane!=="EARLY_DRAW"||(utc.getUTCHours()%4===0&&utc.getUTCMinutes()>=10&&utc.getUTCMinutes()<40));
 // Bound concurrent route groups to two. Each route still performs its own
 // active check immediately before its single POST; shared SOURCE/POST is one lane.
 // The slowest lane no longer serializes all distinct workflows.
 // PRIMARY_RETENTION is always in group zero, never queued behind peers.
 async function wakeRoute(r){
  if(now()>=deadline-11000)return {lane:r.lane,status:"DEFERRED_DEADLINE"};
  try{
   if(r.lane==="UV022_BRANCH"){
    // Route-local current SHA pin: an unapproved branch never causes a
    // POST; retention on pinned main still proceeds in parallel.
    let current;
    try{
     const response=await request("/git/ref/heads/"+a.uv022Ref);
     current=response.ok?(await response.json())?.object?.sha:null;
    }catch{current=null}
    if(current!==a.uv022Sha){
     // A pin that stays behind the branch head silently stops all collection. Armed by the owner at go-live:
     // if the unpinned head is older than the grace period, mark the run STALLED so GitHub notifies the owner.
     let stalled=false;
     if(e.TRAVNR_STALL_ALERT_ARMED==="1"&&typeof current==="string"&&/^[a-f0-9]{40}$/.test(current)){
      try{
       const c=await request("/commits/"+current),when=Date.parse((await c.json())?.commit?.committer?.date);
       stalled=c.ok&&Number.isFinite(when)&&start-when>=graceMs(e.TRAVNR_STALL_GRACE_MINUTES);
      }catch{stalled=true}
     }
     return {lane:r.lane,status:stalled?"UV022_BRANCH_PIN_STALLED_ALERT":"UV022_BRANCH_PIN_UNVERIFIED_DEFERRED"};
    }
   }
   const blocked=await busy(r);
   if(blocked)return {lane:r.lane,status:blocked};
   if(r.lane==="PRIMARY_RETENTION"){
    // A recent native sweep is already a new retention intent: avoid a
    // redundant queue while keeping the bounded due-only backstop
    // independent of SOURCE/PRE/POST and previous GitHub cron failures.
    // A prior failed job may still have COMMITTED deletion. No assumption
    // about physical deletion or deadline success is made from its status.
    // The next distinct due-only scope is safe because the native target
    // protects exact 16.0 actor and retention admission, not a replay of
    // SOURCE or POST requests. Missing metadata is local fail closed.
    try{
     const latest=await request("/actions/workflows/"+r.workflow+"/runs?branch=main&per_page=1");
     if(!latest.ok)throw Error("RETENTION_LATEST_GET");
     const d=await latest.json();
     if(!Number.isSafeInteger(d.total_count)||d.total_count<0||!Array.isArray(d.workflow_runs)||
        d.workflow_runs.length!==Math.min(1,d.total_count))throw Error("RETENTION_LATEST_SHAPE");
     if(d.workflow_runs.length){
      const x=d.workflow_runs[0],age=now()-Date.parse(x.created_at);
      if(x.head_sha!==a.targetSha||x.head_branch!=="main"||
         x.path!==".github/workflows/"+r.workflow||!Number.isFinite(age)||age<0)
       return {lane:r.lane,status:"RETENTION_LATEST_IDENTITY_UNVERIFIED_DEFERRED"};
      if(x.status!=="completed")return {lane:r.lane,status:"RETENTION_LATEST_ACTIVE_DEFERRED"};
      if(age<10*60000)return {lane:r.lane,status:"RETENTION_RECENT_EXISTING_RUN_DEFERRED"};
     }
    }catch{return {lane:r.lane,status:"RETENTION_HISTORY_UNAVAILABLE_DEFERRED"};}
   }
   if(r.lane==="CONTROLLER_HEARTBEAT"){
    try{
     const query=new URLSearchParams({branch:"main",created:">="+controllerHeartbeatSlot(start),per_page:"1"});
     const recent=await request("/actions/workflows/"+r.workflow+"/runs?"+query);
     if(!recent.ok)throw Error("RECENT_READ");
     const data=await recent.json();
     if(!Number.isSafeInteger(data.total_count)||data.total_count<0||!Array.isArray(data.workflow_runs))throw Error("RECENT_SHAPE");
     if(data.total_count>0||data.workflow_runs.length>0)return {lane:r.lane,status:"RECENT_RUN_DEFERRED"};
    }catch{return {lane:r.lane,status:"RECENT_READ_UNAVAILABLE_DEFERRED"};}
   }
   if(now()>=deadline-11000)return {lane:r.lane,status:"DEFERRED_DEADLINE"};
   if(r.lane==="CONTROLLER_HEARTBEAT" && controllerHeartbeatSlot(now())!==controllerHeartbeatSlot(start))return {lane:r.lane,status:"CADENCE_EXPIRED_DEFERRED"};
   const selectedInputs=r.lane==="PRIMARY_RETENTION"?
    {...r.inputs,...(a.fullRetention?{confirm:"APPLY_REVIEWED_FULL_RETENTION_BACKSTOP_NO_PROVIDER"}:{}),approved_main_sha:a.targetSha}:r.inputs;
   const res=await request("/actions/workflows/"+r.workflow+"/dispatches","POST",
    {ref:r.branch??"main",return_run_details:true,inputs:selectedInputs});
   if(res.status!==200)return {lane:r.lane,status:"ACK_UNKNOWN_OR_REFUSED",httpStatus:res.status};
   const j=await res.json(),n=j.workflow_run_id;
   if(!id(n)||j.run_url!==root+"/actions/runs/"+n||j.html_url!=="https://github.com/"+TARGET+"/actions/runs/"+n)return {lane:r.lane,status:"ACK_UNKNOWN_OR_REFUSED"};
   return {lane:r.lane,status:"ACK_NOT_COLLECTION_PROOF",runId:n};
  }catch{return {lane:r.lane,status:"ACK_UNKNOWN_OR_REFUSED"};}
 }
 for(let i=0;i<selected.length;i+=2)out.push(...await Promise.all(selected.slice(i,i+2).map(wakeRoute)));
 if(mainDrift&&a.mainRetention)out.push({lane:"PRIMARY_RETENTION",status:"TARGET_MAIN_DRIFT_HELD"});
 const result={status:"INDEPENDENT_WAKE_COMPLETE_NOT_COLLECTION_PROOF",relayRunId:Number(e.GITHUB_RUN_ID),targetSha:a.targetSha,lanes:out,providerCalls:0,databaseWrites:0,paidAuthorityGranted:false};
 emit(result);
 // Loud failure (run goes red, owner is notified) only for a stalled pin; collection state is untouched.
 if(out.some(x=>x.status==="UV022_BRANCH_PIN_STALLED_ALERT"))throw Error("HOLD_INDEPENDENT_WAKE_UV022_PIN_STALLED");
 // With main retention off, nothing the relay starts runs from main.
 if(mainDrift&&a.mainRetention)hold("TARGET_MAIN_DRIFT");
 return result;
}
if(process.env.P6_INDEPENDENT_WAKE_ENTRYPOINT==="1")independentWake(process.env,{emit:x=>console.log(JSON.stringify(x))}).catch(e=>{console.error(/^HOLD_INDEPENDENT_WAKE_[A-Z_]+$/.test(e?.message??"")?e.message:"HOLD_INDEPENDENT_WAKE_REDACTED");process.exitCode=2;});
