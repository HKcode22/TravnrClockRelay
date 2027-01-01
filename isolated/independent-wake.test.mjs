import test from "node:test";
import assert from "node:assert/strict";
import {controllerHeartbeatSlot,independentWake,routes,admitIndependentWake,nativePrimarySchedule} from "./independent-wake.mjs";
import {readFileSync} from "node:fs";
const target="9".repeat(40),relay="a".repeat(40),clock=Date.parse("2026-11-25T04:10:00.000Z");
const env={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/TravnrClockRelay",GITHUB_REF:"refs/heads/main",
 GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"12345",GITHUB_SHA:relay,
 P6_RELAY_APPROVED_EXECUTABLE_SHA:relay,TRAVNR_RELAY_MODE:"MULTI_LANE",TRAVNR_RELAY_LANE:"ROLLING_ROOT",
 TRAVNR_RELAY_ROLLING_ROUTE:"INDEPENDENT_WAKE",TRAVNR_RELAY_ROLLING_ENABLED:"1",
 TRAVNR_TARGET_FORWARD_ENV_READY:"1",TRAVNR_APPROVED_TARGET_MAIN_SHA:target,TRAVNR_ROLLING_POLICY_FROM_UTC:"2026-11-23T00:00:00.000Z",
 TRAVNR_ROLLING_POLICY_UNTIL_UTC:"2026-12-26T00:00:00.000Z",TRAVNR_TARGET_ACTIONS_TOKEN:"test-token-not-real-012345"};
function fixture({fault,drift=false,busy,readFail}={}){
 const calls=[];
 const fetcher=async(url,init)=>{
  calls.push({url,method:init.method,body:init.body});
  if(init.method==="GET"){
   if(url.endsWith("/git/ref/heads/main"))return Response.json({object:{sha:drift?"0".repeat(40):target}});
   const u=new URL(url),r=routes.find(r=>u.pathname.endsWith("/"+r.workflow+"/runs"));
   assert(r);
   if(r.lane==="PRIMARY_RETENTION"&&!u.searchParams.has("status")){
    assert.equal(u.searchParams.get("per_page"),"1");
    return Response.json({total_count:0,workflow_runs:[]});
   }
   assert(["queued","in_progress","waiting","requested","pending"].includes(u.searchParams.get("status")));
   assert.equal(u.searchParams.get("per_page"),"1");
   if(r.lane===readFail)throw Error("fixture active read unavailable");
   // Inconsistent page length is deliberately not a global hold.
   return Response.json({total_count:r.lane===busy?2:0,workflow_runs:[]});
  }
  const route=routes.find(r=>url.endsWith("/"+r.workflow+"/dispatches"));
  assert(route);
  assert.deepEqual(JSON.parse(init.body),{ref:"main",return_run_details:true,
   inputs:route.lane==="PRIMARY_RETENTION"?{...route.inputs,approved_main_sha:target}:route.inputs});
  if(route.lane===fault)throw Error("synthetic uncertain dispatch");
  const id=12345+calls.length;
  return Response.json({workflow_run_id:id,run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/"+id,
    html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+id});
 };
 return {calls,fetcher};
}
test("one independent wake per reviewed route, no run-history requests",async()=>{
 const f=fixture(),out=await independentWake(env,{fetcher:f.fetcher,now:()=>clock});
 assert.equal(out.lanes.length,8);assert.equal(f.calls.length,50);
 assert.equal(new Set(f.calls.filter(x=>x.method==="POST").map(x=>x.url)).size,8);
 assert(out.lanes.every(x=>x.status==="ACK_NOT_COLLECTION_PROOF"));
 assert.equal(out.providerCalls,0);assert.equal(out.paidAuthorityGranted,false);
});
test("uncertain SOURCE/POST parent acknowledgment does not block other lanes and never retransmits",async()=>{
 const f=fixture({fault:"SOURCE_POST"}),out=await independentWake(env,{fetcher:f.fetcher,now:()=>clock});
 assert.equal(out.lanes[0].status,"ACK_UNKNOWN_OR_REFUSED");
 assert(out.lanes.slice(1).every(x=>x.status==="ACK_NOT_COLLECTION_PROOF"));
 assert.equal(f.calls.length,50);
});
test("separate executable pin, target main drift, scope, credential and policy checks",async()=>{
 for(const e of [{...env,GITHUB_RUN_ATTEMPT:"2"},{...env,TRAVNR_RELAY_ROLLING_ENABLED:"0"},{...env,DATABASE_URL:"not allowed"},{...env,TRAVNR_RELAY_ROLLING_ROUTE:"DIRECT_TICK"},{...env,P6_RELAY_APPROVED_EXECUTABLE_SHA:target}]){
  const f=fixture();await assert.rejects(independentWake(e,{fetcher:f.fetcher,now:()=>clock}),/SCOPE/);assert.equal(f.calls.length,0);
 }
 const f=fixture({drift:true});await assert.rejects(independentWake(env,{fetcher:f.fetcher,now:()=>clock}),/TARGET_MAIN_DRIFT/);assert.equal(f.calls.length,1);
});
test("S025/S026 forwards only the neutral existing early draw cycle, never claims paid authority or selects a day",async()=>{
 const f=fixture(),out=await independentWake(env,{fetcher:f.fetcher,now:()=>clock});
 const early=f.calls.filter(x=>x.method==="POST"&&x.url.includes("phase5-six-slot-approved-early-four-airport-draw.yml"));
 assert.equal(early.length,1);
 assert.deepEqual(JSON.parse(early[0].body),{ref:"main",return_run_details:true,inputs:{confirm:"RUN_CURRENT_SIGNED_EARLY_DRAW_NO_PROVIDER"}});
 assert.equal(out.lanes.find(x=>x.lane==="EARLY_DRAW").status,"ACK_NOT_COLLECTION_PROOF");
 assert.equal(out.paidAuthorityGranted,false);assert.equal(out.databaseWrites,0);assert.equal(out.providerCalls,0);
});
test("early draw only near original six-slot clock, all other lanes unaffected",async()=>{
 const f=fixture(),out=await independentWake(env,{fetcher:f.fetcher,now:()=>Date.parse("2026-11-25T03:40:00.000Z")});
 assert.equal(out.lanes.length,7);assert(!out.lanes.some(x=>x.lane==="EARLY_DRAW"));
});

test("active count mismatch is local; an unavailable active read defers only its own route",async()=>{
 const f=fixture({busy:"SOURCE_POST",readFail:"T24"}),out=await independentWake(env,{fetcher:f.fetcher,now:()=>clock});
 assert.equal(out.lanes[0].status,"ACTIVE_DEFERRED");
 assert.equal(out.lanes.find(x=>x.lane==="T24").status,"ACTIVE_READ_UNAVAILABLE_DEFERRED");
 assert(out.lanes.filter(x=>!["SOURCE_POST","T24"].includes(x.lane)).every(x=>x.status==="ACK_NOT_COLLECTION_PROOF"));
 assert.equal(f.calls.filter(x=>x.method==="POST").length,6);
});

test("retention is dispatched independently even if concurrent SOURCE/POST hangs; later peers remain bounded",async()=>{
 const f=fixture();let release,paired;const gate=new Promise(r=>release=r),seen=new Promise(r=>paired=r);
 const fetcher=async(url,init)=>{
  if(init.method==="GET"&&url.includes("/"+routes[0].workflow+"/runs"))await gate;
  const response=await f.fetcher(url,init);
  if(init.method==="POST"&&url.endsWith("/"+routes[1].workflow+"/dispatches"))paired();
  return response;
 };
 assert.equal(routes[0].lane,"SOURCE_POST");
 assert.equal(routes[1].lane,"PRIMARY_RETENTION");
 const pending=independentWake(env,{fetcher,now:()=>clock});
 await seen;
 assert(f.calls.some(x=>x.method==="POST"&&x.url.endsWith("/phase5-primary-fids-expiry-no-provider.yml/dispatches")),
  "due-only retention ACK must not wait for blocked SOURCE/POST read");
 assert(!f.calls.some(x=>x.url.includes("/"+routes[2].workflow+"/")));
 release();
 const result=await pending;
 assert.deepEqual(result.lanes.map(x=>x.lane),routes.filter(x=>x.lane!=="CONTROLLER_HEARTBEAT").map(x=>x.lane));
 assert.equal(f.calls.filter(x=>x.method==="POST").length,8);
});
test("deadline crossed during active reads prevents a POST, never retries",async()=>{
 const f=fixture();let time=clock;
 const fetcher=async(url,init)=>{
  const response=await f.fetcher(url,init);
  if(url.includes("/runs?"))time=clock+111000;
  return response;
 };
 const result=await independentWake(env,{fetcher,now:()=>time});
 assert.equal(f.calls.filter(x=>x.method==="POST").length,0);
 assert(result.lanes.every(x=>x.status==="DEFERRED_DEADLINE"));
});

test("missed controller heartbeat is dispatched only after slot grace",async()=>{
 const f=fixture(),at=Date.parse("2026-11-25T04:12:00.000Z");
 const fetcher=async(url,init)=>{
  const u=new URL(url);
  if(init.method==="GET"&&u.searchParams.has("created"))return Response.json({total_count:0,workflow_runs:[]});
  return f.fetcher(url,init);
 };
 const out=await independentWake(env,{fetcher,now:()=>at});
 assert.equal(out.lanes.find(x=>x.lane==="CONTROLLER_HEARTBEAT")?.status,"ACK_NOT_COLLECTION_PROOF");
});


test("heartbeat grace honors half-hour and midnight boundaries",()=>{
 assert.equal(controllerHeartbeatSlot(Date.parse("2026-11-25T04:11:59Z")),null);
 assert.equal(controllerHeartbeatSlot(Date.parse("2026-11-25T04:12:00Z")),"2026-11-25T04:07:00Z");
 assert.equal(controllerHeartbeatSlot(Date.parse("2026-11-25T04:37:00Z")),null);
 assert.equal(controllerHeartbeatSlot(Date.parse("2026-11-25T00:01:00Z")),"2026-11-24T23:37:00Z");
});

test("existing heartbeat and unavailable history defer only health lane",async()=>{
 for(const fail of [false,true]){
  const f=fixture(),at=Date.parse("2026-11-25T04:12:00Z");
  const fetcher=async(url,init)=>{
   const u=new URL(url);
   if(init.method==="GET"&&u.searchParams.has("created")){
    assert.equal(u.searchParams.get("created"),">=2026-11-25T04:07:00Z");
    if(fail)throw Error("unavailable");
    return Response.json({total_count:1,workflow_runs:[{id:99}]});
   }
   return f.fetcher(url,init);
  };
  const out=await independentWake(env,{fetcher,now:()=>at});
  assert.equal(out.lanes.find(x=>x.lane==="CONTROLLER_HEARTBEAT").status,fail?"RECENT_READ_UNAVAILABLE_DEFERRED":"RECENT_RUN_DEFERRED");
  assert(out.lanes.filter(x=>x.lane!=="CONTROLLER_HEARTBEAT").every(x=>x.status==="ACK_NOT_COLLECTION_PROOF"));
  assert(!f.calls.some(x=>x.method==="POST"&&x.url.includes("autonomous-gh-controller-heartbeat")));
 }
});

test("heartbeat is deferred when the original slot expires during earlier routes",async()=>{
 const f=fixture();let time=Date.parse("2026-11-25T04:36:59Z");
 const fetcher=async(url,init)=>{
  const u=new URL(url);
  if(init.method==="GET"&&u.searchParams.has("created"))return Response.json({total_count:0,workflow_runs:[]});
  const response=await f.fetcher(url,init);
  if(init.method==="POST"&&url.includes("phase5-source-upcoming"))time+=2000;
  return response;
 };
 const out=await independentWake(env,{fetcher,now:()=>time});
 assert.equal(out.lanes.find(x=>x.lane==="CONTROLLER_HEARTBEAT").status,"CADENCE_EXPIRED_DEFERRED");
 assert(!f.calls.some(x=>x.method==="POST"&&x.url.includes("autonomous-gh-controller-heartbeat")));
});

test("due-only retention joins existing independent wake but never grants paid or claims expiry completed",async()=>{
 const f=fixture(),out=await independentWake(env,{fetcher:f.fetcher,now:()=>clock});
 const p=f.calls.filter(x=>x.method==="POST"&&x.url.includes("phase5-primary-fids-expiry-no-provider.yml"));
 assert.equal(p.length,1);
 assert.deepEqual(JSON.parse(p[0].body).inputs,{
  confirm:"APPLY_REVIEWED_PRIMARY_FIDS_BACKSTOP_NO_PRIVATE_MUTATION",approved_main_sha:target});
 assert.equal(out.lanes.find(x=>x.lane==="PRIMARY_RETENTION").status,"ACK_NOT_COLLECTION_PROOF");
 assert.equal(out.providerCalls,0);assert.equal(out.databaseWrites,0);assert.equal(out.paidAuthorityGranted,false);
});
test("a recent valid native primary expiry run defers only retention, not PRE/SOURCE",async()=>{
 const f=fixture(),fetcher=async(url,init)=>{
  if(init.method==="GET"&&url.includes("primary-fids-expiry-no-provider.yml/runs?branch=main&per_page=1"))
   return Response.json({total_count:1,workflow_runs:[{
    id:100,path:".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
    head_sha:target,head_branch:"main",status:"completed",conclusion:"success",
    created_at:new Date(clock-2*60000).toISOString()}]});
  return f.fetcher(url,init);
 };
 const out=await independentWake(env,{fetcher,now:()=>clock});
 assert.equal(out.lanes.find(x=>x.lane==="PRIMARY_RETENTION").status,"RETENTION_RECENT_EXISTING_RUN_DEFERRED");
 assert(!f.calls.some(x=>x.method==="POST"&&x.url.includes("primary-fids-expiry-no-provider.yml")));
 assert.equal(out.lanes.find(x=>x.lane==="SOURCE_POST").status,"ACK_NOT_COLLECTION_PROOF");
});
test("production retention metadata drift or failed read is local and never dispatches unknown SHA",async()=>{
 for(const mode of ["drift","unavailable"]){
  const f=fixture(),fetcher=async(url,init)=>{
   if(init.method==="GET"&&url.includes("primary-fids-expiry-no-provider.yml/runs?branch=main&per_page=1")){
    if(mode==="unavailable")throw Error("auth unavailable");
    return Response.json({total_count:1,workflow_runs:[{id:100,
     path:".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
     head_sha:"0".repeat(40),head_branch:"main",status:"completed",conclusion:"success",
     created_at:new Date(clock-60000000).toISOString()}]});
   }
   return f.fetcher(url,init);
  };
  const result=await independentWake(env,{fetcher,now:()=>clock});
  assert.equal(result.lanes.find(x=>x.lane==="PRIMARY_RETENTION").status,
   mode==="drift"?"RETENTION_LATEST_IDENTITY_UNVERIFIED_DEFERRED":"RETENTION_HISTORY_UNAVAILABLE_DEFERRED");
  assert(!f.calls.some(x=>x.method==="POST"&&x.url.includes("primary-fids-expiry-no-provider.yml")));
  assert.equal(result.lanes.find(x=>x.lane==="T24").status,"ACK_NOT_COLLECTION_PROOF");
 }
});
test("previous retention hard-deadline HOLD is not falsified or replayed; distinct due-only wake remains independently admitted",async()=>{
 const f=fixture(),fetcher=async(url,init)=>{
  if(init.method==="GET"&&url.includes("primary-fids-expiry-no-provider.yml/runs?branch=main&per_page=1"))
   return Response.json({total_count:1,workflow_runs:[{
    id:101,path:".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
    head_sha:target,head_branch:"main",status:"completed",conclusion:"failure",
    created_at:new Date(clock-12*60000).toISOString()}]});
  return f.fetcher(url,init);
 };
 const out=await independentWake(env,{fetcher,now:()=>clock});
 assert.equal(out.lanes.find(x=>x.lane==="PRIMARY_RETENTION").status,"ACK_NOT_COLLECTION_PROOF");
 assert.equal(out.paidAuthorityGranted,false);
 const p=f.calls.filter(x=>x.method==="POST"&&x.url.includes("primary-fids-expiry-no-provider.yml"));
 assert.equal(p.length,1);
});


test("UV022 cutover mode dispatches ONLY one branch one-wake plus pinned main retention",async()=>{
 const e={...env,TRAVNR_UV022_CUTOVER_ENABLED:"1",
  TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40),
  TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1"};
 const calls=[],base=fixture(),fetcher=async(url,init)=>{
  calls.push({url,method:init.method,body:init.body});
  if(url.endsWith("/git/ref/heads/phase6b/uv022-clean-restart"))
   return Response.json({object:{sha:"b".repeat(40)}});
  if(url.includes("branch=phase6b%2Fuv022-clean-restart")){
   assert.equal(init.method,"GET");return Response.json({total_count:0,workflow_runs:[]});
  }
  if(init.method==="POST"&&url.includes("phase6-private-transport-two-login-readonly-manual.yml/dispatches")){
   assert.deepEqual(JSON.parse(init.body),{ref:"phase6b/uv022-clean-restart",return_run_details:true,
    inputs:{confirm:"UV022_BRANCH_ONE_WAKE_NO_PROVIDER",approved_main_sha:"UV022_BRANCH_ONLY_NO_MAIN_APPROVAL"}});
   return Response.json({workflow_run_id:567890,
    run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/567890",
    html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/567890"});
  }
  return base.fetcher(url,init);
 };
 const out=await independentWake(e,{fetcher,now:()=>clock});
 assert.deepEqual(out.lanes.map(x=>x.lane),["UV022_BRANCH","PRIMARY_RETENTION"]);
 assert.deepEqual(out.lanes.map(x=>x.status),["ACK_NOT_COLLECTION_PROOF","ACK_NOT_COLLECTION_PROOF"]);
 assert.equal(calls.filter(x=>x.method==="POST").length,2);
 assert.equal(out.providerCalls,0);assert.equal(out.paidAuthorityGranted,false);
 assert(!calls.some(x=>x.method==="POST"&&/phase5-source-upcoming|bounded-pre-tick|six-slot-approved|source-day-prepare/.test(x.url)));
});
test("UV022 branch drift defers only itself; unchanged independent retention continues",async()=>{
 const e={...env,TRAVNR_UV022_CUTOVER_ENABLED:"1",
 TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40),TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1"};
 const base=fixture(),calls=[];
 const fetcher=async(url,init)=>{
  calls.push({url,method:init.method});
  if(url.endsWith("/git/ref/heads/phase6b/uv022-clean-restart"))
   return Response.json({object:{sha:"0".repeat(40)}});
  return base.fetcher(url,init);
 };
 const out=await independentWake(e,{fetcher,now:()=>clock});
 assert.equal(out.lanes[0].status,"UV022_BRANCH_PIN_UNVERIFIED_DEFERRED");
 assert.equal(out.lanes[1].status,"ACK_NOT_COLLECTION_PROOF");
 assert(!calls.some(x=>x.method==="POST"&&x.url.includes("phase6-private-transport-two-login-readonly-manual")));
});
test("UV022 enabled requires exact approved 40-digit branch SHA and owner legacy-route pause evidence",async()=>{
 for(const bad of [
  {TRAVNR_UV022_CUTOVER_ENABLED:"1"},
  {TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:"not-sha",TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1"},
  {TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40)},
  {TRAVNR_UV022_CUTOVER_ENABLED:"oops"},
  {TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:relay,TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1"}
 ]){
  const e={...env,...bad},f=fixture();
  await assert.rejects(independentWake(e,{fetcher:f.fetcher,now:()=>clock}),/SCOPE/);
  assert.equal(f.calls.length,0);
 }
});
test("UV022 disabled remains byte-for-byte original main route set and retention",async()=>{
 const e={...env,TRAVNR_UV022_CUTOVER_ENABLED:"0",
  TRAVNR_UV022_APPROVED_BRANCH_SHA:"x",TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"0"};
 const f=fixture(),r=await independentWake(e,{fetcher:f.fetcher,now:()=>clock});
 assert.equal(r.lanes.length,8);
 assert(!r.lanes.some(z=>z.lane==="UV022_BRANCH"));
 assert.equal(f.calls.length,50);
});

test("G04 registered only manual UV022 wake target and inert original-main approval; main scheduled root never dispatched",async()=>{
 const e={...env,TRAVNR_UV022_CUTOVER_ENABLED:"1",
  TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40),
  TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1"};
 const calls=[],f=fixture();
 const fetcher=async(url,init)=>{
  calls.push({url,method:init.method,body:init.body});
  if(init.method==="GET"&&url.endsWith("/git/ref/heads/phase6b/uv022-clean-restart"))
   return Response.json({object:{sha:"b".repeat(40)}});
  if(init.method==="GET"&&url.includes("phase6-private-transport-two-login-readonly-manual.yml/runs?"))
   return Response.json({total_count:0,workflow_runs:[]});
  if(init.method==="POST"&&url.endsWith("phase6-private-transport-two-login-readonly-manual.yml/dispatches"))
   return Response.json({workflow_run_id:567890,
    run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/567890",
    html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/567890"});
  return f.fetcher(url,init);
 };
 const res=await independentWake(e,{fetcher,now:()=>clock});
 const writes=calls.filter(x=>x.method==="POST");
 assert.equal(writes.length,2,"only registered UV022 wake and independent existing retention");
 const branch=writes.find(x=>x.url.includes("phase6-private-transport-two-login-readonly-manual.yml/dispatches"));
 assert.ok(branch);
 assert.deepEqual(JSON.parse(branch.body),{
  ref:"phase6b/uv022-clean-restart",return_run_details:true,
  inputs:{confirm:"UV022_BRANCH_ONE_WAKE_NO_PROVIDER",
   approved_main_sha:"UV022_BRANCH_ONLY_NO_MAIN_APPROVAL"}});
 assert.equal(writes.some(x=>x.url.includes("phase6-autonomous-gh-controller-heartbeat-no-provider.yml")),false);
 assert.deepEqual(res.lanes.map(x=>x.lane),["UV022_BRANCH","PRIMARY_RETENTION"]);
 assert(res.lanes.every(x=>x.status==="ACK_NOT_COLLECTION_PROOF"));
 assert.equal(res.providerCalls,0);assert.equal(res.databaseWrites,0);assert.equal(res.paidAuthorityGranted,false);
});


test("G08 native GitHub primary admits only exact UV022 branch-only scope, never old-main routes or manual replay",()=>{
 const scheduled={...env,GITHUB_EVENT_NAME:"schedule",TRAVNR_NATIVE_PRIMARY_SCHEDULE:nativePrimarySchedule,
  TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40)};
 assert.equal(admitIndependentWake(scheduled,clock).uv022Sha,"b".repeat(40));
 for(const change of [{TRAVNR_UV022_CUTOVER_ENABLED:"0"},{TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"0"},{TRAVNR_NATIVE_PRIMARY_SCHEDULE:"* * * * *"},{GITHUB_RUN_ATTEMPT:"2"},{P6_RELAY_APPROVED_EXECUTABLE_SHA:target}])
  assert.throws(()=>admitIndependentWake({...scheduled,...change},clock),/SCOPE/);
 const yaml=readFileSync(new URL("../.github/workflows/external-clock.yml",import.meta.url),"utf8");
 assert(yaml.includes("github.event_name == 'schedule' && 'workflow_dispatch' || github.event_name"));
 assert(yaml.includes("github.event_name == 'schedule' && 'ROLLING_ROOT' || inputs.lane"));
 assert(yaml.includes("github.event_name == 'schedule' && github.event.schedule == '"+nativePrimarySchedule+"'"));
 assert(yaml.includes("if: github.event_name == 'push' || github.event_name == 'pull_request'"));
});

test("UV022 full retention uses only existing explicit approval and original full workflow; legacy is untouched",async()=>{
 for(const flag of ["1","0",undefined]){
  const e={...env,TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40),TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1",TRAVNR_RELAY_FULL_RETENTION_APPROVED:flag};
  const f=fixture(),writes=[];
  const fetcher=async(url,init)=>{
   if(url.endsWith("/git/ref/heads/phase6b/uv022-clean-restart"))return Response.json({object:{sha:"b".repeat(40)}});
   if(init.method==="GET"&&url.includes("branch=phase6b%2Fuv022-clean-restart"))return Response.json({total_count:0,workflow_runs:[]});
   if(init.method==="POST"){
    writes.push({url,body:JSON.parse(init.body)});
    const n=567890+writes.length;
    return Response.json({workflow_run_id:n,run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/"+n,html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+n});
   }
   return f.fetcher(url,init);
  };
  const out=await independentWake(e,{fetcher,now:()=>clock});
  assert.deepEqual(out.lanes.map(x=>x.lane),["UV022_BRANCH","PRIMARY_RETENTION"]);
  assert.equal(writes.length,2);
  const expiry=writes.find(x=>x.url.includes("phase5-primary-fids-expiry-no-provider.yml"));
  assert.deepEqual(expiry.body,{ref:"main",return_run_details:true,inputs:{confirm:flag==="1"?"APPLY_REVIEWED_FULL_RETENTION_BACKSTOP_NO_PROVIDER":"APPLY_REVIEWED_PRIMARY_FIDS_BACKSTOP_NO_PRIVATE_MUTATION",approved_main_sha:target}});
  assert.equal(out.paidAuthorityGranted,false);
 }
 assert.throws(()=>admitIndependentWake({...env,TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40),TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1",TRAVNR_RELAY_FULL_RETENTION_APPROVED:"invalid"},clock),/SCOPE/);
});
function stallFixture(commitDate,{armed="1",grace}={}){
 const e={...env,TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40),TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1",TRAVNR_STALL_ALERT_ARMED:armed,...(grace?{TRAVNR_STALL_GRACE_MINUTES:grace}:{})};
 const base=fixture(),calls=[];
 const fetcher=async(url,init)=>{
  calls.push({url,method:init.method});
  if(url.endsWith("/git/ref/heads/phase6b/uv022-clean-restart"))return Response.json({object:{sha:"0".repeat(40)}});
  if(url.endsWith("/commits/"+"0".repeat(40)))return Response.json({commit:{committer:{date:commitDate}}});
  return base.fetcher(url,init);
 };
 return {e,fetcher,calls};
}
test("armed stall alert: an unpinned head older than the grace fails the run loudly AFTER retention still ran",async()=>{
 const f=stallFixture("2026-11-25T00:00:00.000Z");
 const emitted=[];
 await assert.rejects(independentWake(f.e,{fetcher:f.fetcher,now:()=>clock,emit:x=>emitted.push(x)}),/HOLD_INDEPENDENT_WAKE_UV022_PIN_STALLED/);
 assert.equal(emitted[0].lanes[0].status,"UV022_BRANCH_PIN_STALLED_ALERT");
 assert.equal(emitted[0].lanes[1].status,"ACK_NOT_COLLECTION_PROOF");
 assert(!f.calls.some(x=>x.method==="POST"&&x.url.includes("phase6-private-transport-two-login-readonly-manual")));
});
test("stall alert is quiet inside the grace period, when unarmed, and never dispatches",async()=>{
 for(const f of [stallFixture("2026-11-25T03:30:00.000Z"),stallFixture("2026-11-25T00:00:00.000Z",{armed:"0"}),stallFixture("2026-11-25T00:00:00.000Z",{armed:""})]){
  const out=await independentWake(f.e,{fetcher:f.fetcher,now:()=>clock});
  assert.equal(out.lanes[0].status,"UV022_BRANCH_PIN_UNVERIFIED_DEFERRED");
 }
});
test("review window days: default 60, owner may raise to 400, anything else holds",async()=>{
 const wide={...env,TRAVNR_ROLLING_POLICY_FROM_UTC:"2026-11-23T00:00:00.000Z",TRAVNR_ROLLING_POLICY_UNTIL_UTC:"2027-03-10T00:00:00.000Z"};
 assert.throws(()=>admitIndependentWake(wide,clock),/HOLD_INDEPENDENT_WAKE_SCOPE/);
 assert.equal(admitIndependentWake({...wide,TRAVNR_RELAY_MAX_REVIEW_DAYS:"130"},clock).until,Date.parse("2027-03-10T00:00:00.000Z"));
 for(const bad of ["59","401","abc","60.5"," 90"])assert.throws(()=>admitIndependentWake({...wide,TRAVNR_RELAY_MAX_REVIEW_DAYS:bad},clock),/HOLD_INDEPENDENT_WAKE_REVIEW_WINDOW_DAYS/);
});

test("a moved main holds the main retention route, fails the run, and still wakes the UV022 branch",async()=>{
 const e={...env,TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40),TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1"};
 const calls=[],base=fixture({drift:true}),seen=[];
 const fetcher=async(url,init)=>{
  calls.push({url,method:init.method});
  if(url.endsWith("/git/ref/heads/phase6b/uv022-clean-restart"))return Response.json({object:{sha:"b".repeat(40)}});
  if(url.includes("branch=phase6b%2Fuv022-clean-restart"))return Response.json({total_count:0,workflow_runs:[]});
  if(init.method==="POST"&&url.includes("phase6-private-transport-two-login-readonly-manual.yml/dispatches"))
   return Response.json({workflow_run_id:567890,run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/567890",
    html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/567890"});
  return base.fetcher(url,init);
 };
 await assert.rejects(independentWake(e,{fetcher,now:()=>clock,emit:x=>seen.push(x)}),/TARGET_MAIN_DRIFT/);
 assert.deepEqual(seen[0].lanes.map(x=>[x.lane,x.status]),[["UV022_BRANCH","ACK_NOT_COLLECTION_PROOF"],["PRIMARY_RETENTION","TARGET_MAIN_DRIFT_HELD"]]);
 assert.equal(calls.filter(x=>x.method==="POST").length,1);
});

// Worker runs share the UV022 workflow with the dispatcher (seen live 2026-12-31:
// every other wake was deferred while a 12-minute worker session ran).
function uv022Active({jobs,total,jobsFail=false}){
 const calls=[],branch="b".repeat(40);
 const fetcher=async(url,init)=>{
  calls.push({url,method:init.method});
  const u=new URL(url);
  if(init.method==="POST"){const id=50000+calls.length;return Response.json({workflow_run_id:id,run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/"+id,html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+id});}
  if(u.pathname.endsWith("/git/ref/heads/main"))return Response.json({object:{sha:target}});
  if(u.pathname.includes("/git/ref/heads/phase6b/"))return Response.json({object:{sha:branch}});
  if(u.pathname.endsWith("/jobs")){
   if(jobsFail)return new Response("no",{status:500});
   const list=jobs[u.pathname.split("/").at(-2)]??[];
   return Response.json({total_count:list.length,jobs:list});
  }
  if(u.searchParams.get("status")==="in_progress"&&u.pathname.includes("two-login"))
   return Response.json({total_count:total??Object.keys(jobs).length,workflow_runs:Object.keys(jobs).map(k=>({id:Number(k)}))});
  return Response.json({total_count:0,workflow_runs:[]});
 };
 const e={...env,TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:branch,TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1"};
 const run=async()=>(await independentWake(e,{fetcher,now:()=>clock})).lanes.find(x=>x.lane==="UV022_BRANCH");
 return {run,calls};
}
const job=(name,status="in_progress")=>({name,status});
test("running UV022 workers never defer the dispatcher",async()=>{
 const f=uv022Active({jobs:{"70001":[job("protected-branch-current-later-pre"),job("protected-branch-one-wake-dispatch","completed")],"70002":[job("protected-branch-signed-source-one-get")],"70003":[]}});
 assert.equal((await f.run()).status,"ACK_NOT_COLLECTION_PROOF");
});
test("a running UV022 dispatcher still defers, and an unreadable or oversized list defers",async()=>{
 for(const [options,status] of [
  [{jobs:{"70001":[job("protected-branch-one-wake-dispatch")]}},"ACTIVE_DEFERRED"],
  [{jobs:{"70001":[job("protected-branch-one-wake-dispatch","queued")]}},"ACTIVE_DEFERRED"],
  [{jobs:{"70001":[]},total:101},"ACTIVE_DEFERRED"],
  [{jobs:{"70001":[]},jobsFail:true},"ACTIVE_READ_UNAVAILABLE_DEFERRED"]]){
  const f=uv022Active(options);
  assert.equal((await f.run()).status,status);
  assert(!f.calls.some(c=>c.method==="POST"&&c.url.includes("two-login")));
 }
});

test("the branch the relay wakes is a setting, and a bad one holds the wake",async()=>{
 const e={...env,TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40),
  TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1",TRAVNR_UV022_BRANCH:"phase6b/data-collection"};
 const urls=[],base=fixture(),fetcher=async(url,init)=>{
  urls.push(url);
  if(url.endsWith("/git/ref/heads/phase6b/data-collection"))return Response.json({object:{sha:"b".repeat(40)}});
  if(url.includes("branch=phase6b%2Fdata-collection"))return Response.json({total_count:0,workflow_runs:[]});
  if(init.method==="POST"&&url.includes("phase6-private-transport-two-login-readonly-manual.yml/dispatches")){
   assert.equal(JSON.parse(init.body).ref,"phase6b/data-collection");
   return Response.json({workflow_run_id:567890,
    run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/567890",
    html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/567890"});
  }
  return base.fetcher(url,init);
 };
 const out=await independentWake(e,{fetcher,now:()=>clock});
 assert.equal(out.lanes[0].status,"ACK_NOT_COLLECTION_PROOF");
 assert.equal(urls.some(u=>u.includes("uv022-clean-restart")),false);
 assert.throws(()=>admitIndependentWake({...e,TRAVNR_UV022_BRANCH:"main"},clock),/SCOPE/);
});

test("with main retention switched off the relay starts only the production branch",async()=>{
 const e={...env,TRAVNR_UV022_CUTOVER_ENABLED:"1",TRAVNR_UV022_APPROVED_BRANCH_SHA:"b".repeat(40),
  TRAVNR_UV022_LEGACY_ROUTES_PAUSED:"1",TRAVNR_UV022_MAIN_RETENTION:"0"};
 const posts=[],base=fixture(),fetcher=async(url,init)=>{
  if(url.endsWith("/git/ref/heads/main"))return Response.json({object:{sha:"0".repeat(40)}});
  if(url.endsWith("/git/ref/heads/phase6b/uv022-clean-restart"))return Response.json({object:{sha:"b".repeat(40)}});
  if(url.includes("branch=phase6b%2Fuv022-clean-restart"))return Response.json({total_count:0,workflow_runs:[]});
  if(init.method==="POST"){posts.push(url);return Response.json({workflow_run_id:567890,
   run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/567890",
   html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/567890"});}
  return base.fetcher(url,init);
 };
 const out=await independentWake(e,{fetcher,now:()=>clock});
 assert.deepEqual(out.lanes.map(x=>x.lane),["UV022_BRANCH"]);
 assert.equal(posts.length,1);
});
