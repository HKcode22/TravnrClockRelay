import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {controllerHeartbeatSlot,independentWake,routes} from "./independent-wake.mjs";
const target="9".repeat(40),relay="a".repeat(40),clock=Date.parse("2026-11-25T04:20:00.000Z");
const env={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/TravnrClockRelay",GITHUB_REF:"refs/heads/main",
 GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"12345",GITHUB_SHA:relay,
 P6_RELAY_APPROVED_EXECUTABLE_SHA:relay,TRAVNR_RELAY_MODE:"MULTI_LANE",TRAVNR_RELAY_LANE:"ROLLING_ROOT",
 TRAVNR_RELAY_ROLLING_ROUTE:"INDEPENDENT_WAKE",TRAVNR_RELAY_ROLLING_ENABLED:"1",
 TRAVNR_TARGET_FORWARD_ENV_READY:"1",TRAVNR_APPROVED_TARGET_MAIN_SHA:target,TRAVNR_ROLLING_POLICY_FROM_UTC:"2026-11-23T00:00:00.000Z",
 TRAVNR_ROLLING_POLICY_UNTIL_UTC:"2026-12-26T00:00:00.000Z",TRAVNR_TARGET_ACTIONS_TOKEN:"test-token-not-real-012345"};
function fixture({fault,drift=false,busy,readFail,heartbeatRun=false,recentFail=false}={}){
 const calls=[];
 const fetcher=async(url,init)=>{
  calls.push({url,method:init.method,body:init.body});
  if(init.method==="GET"){
   if(url.endsWith("/git/ref/heads/main"))return Response.json({object:{sha:drift?"0".repeat(40):target}});
   const u=new URL(url),r=routes.find(r=>u.pathname.endsWith("/"+r.workflow+"/runs"));
   assert(r);assert.equal(u.searchParams.get("per_page"),"1");
   if(u.searchParams.has("status")){
    assert(["queued","in_progress","waiting","requested","pending"].includes(u.searchParams.get("status")));
    if(r.lane===readFail)throw Error("fixture active read unavailable");
    // Inconsistent page length is deliberately not a global hold.
    return Response.json({total_count:r.lane===busy?2:0,workflow_runs:[]});
   }
   assert.equal(r.lane,"CONTROLLER_HEARTBEAT");
   assert.equal(u.searchParams.get("branch"),"main");
   assert.match(u.searchParams.get("created"),/^>=2026-11-25T\d{2}:(07|37):00Z$/);
   if(recentFail)throw Error("fixture recent history unavailable");
   return Response.json({total_count:heartbeatRun?1:0,workflow_runs:heartbeatRun?[{id:987}]:[]});
  }
  const route=routes.find(r=>url.endsWith("/"+r.workflow+"/dispatches"));
  assert(route);
  assert.deepEqual(JSON.parse(init.body),{ref:"main",return_run_details:true,inputs:route.inputs});
  if(route.lane===fault)throw Error("synthetic uncertain dispatch");
  const id=12345+calls.length;
  return Response.json({workflow_run_id:id,run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/"+id,
    html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+id});
 };
 return {calls,fetcher};
}
test("one independent wake per reviewed route, bounded run-history read and no provider",async()=>{
 const f=fixture(),out=await independentWake(env,{fetcher:f.fetcher,now:()=>clock});
 assert.equal(out.lanes.length,8);assert.equal(f.calls.length,50);
 assert.equal(new Set(f.calls.filter(x=>x.method==="POST").map(x=>x.url)).size,8);
 assert(out.lanes.every(x=>x.status==="ACK_NOT_COLLECTION_PROOF"));
 const h=routes.find(r=>r.lane==="CONTROLLER_HEARTBEAT");
 assert.deepEqual(h.inputs,{confirm:"READONLY_GITHUB_CONTROLLER_HEALTH_NO_PROVIDER_NO_GO"});
 assert.equal(out.providerCalls,0);assert.equal(out.paidAuthorityGranted,false);
});
test("controller health route waits for the scheduled slot grace and preserves half-hour cadence",async()=>{
 assert.equal(controllerHeartbeatSlot(Date.parse("2026-11-25T04:11:00.000Z")),null);
 assert.equal(controllerHeartbeatSlot(Date.parse("2026-11-25T04:12:00.000Z")),"2026-11-25T04:07:00Z");
 assert.equal(controllerHeartbeatSlot(Date.parse("2026-11-25T04:37:00.000Z")),null);
 assert.equal(controllerHeartbeatSlot(Date.parse("2026-11-25T04:42:00.000Z")),"2026-11-25T04:37:00Z");
 assert.equal(controllerHeartbeatSlot(Date.parse("2026-11-25T05:06:00.000Z")),"2026-11-25T04:37:00Z");
});
test("candidate-ref dispatch runs the full offline suite and live dispatch jobs stay main-only",()=>{
 const workflow=readFileSync(new URL("../.github/workflows/external-clock.yml",import.meta.url),"utf8");
 assert.match(workflow,/offline-tests:\s+# A dispatch to a non-main candidate ref runs only the offline suite\.[\s\S]*?if: github\.event_name != 'workflow_dispatch' \|\| github\.ref != 'refs\/heads\/main'/);
 assert.match(workflow,/node --test relay\.test\.mjs retention-recovery\.test\.mjs owner-retention-relay-cutover\.test\.mjs isolated\/\*\.test\.mjs/);
 const jobs=[...workflow.matchAll(/(?:^|\n)  ([a-z][a-z-]+):\n/g)];
 for(const job of ["independent-pulse","target-forward","isolated-controller-forward","independent-wake"]){
  const index=jobs.findIndex(match=>match[1]===job);
  assert.notEqual(index,-1,"missing production job "+job);
  const start=jobs[index].index;
  const end=jobs[index+1]?.index??workflow.length;
  const section=workflow.slice(start,end);
  assert.match(section,/github\.ref == 'refs\/heads\/main'/,"candidate dispatch must not reach "+job);
 }
});
test("an existing heartbeat for this slot suppresses only this health lane",async()=>{
 const f=fixture({heartbeatRun:true}),out=await independentWake(env,{fetcher:f.fetcher,now:()=>clock});
 assert.equal(out.lanes.find(x=>x.lane==="CONTROLLER_HEARTBEAT").status,"RECENT_RUN_DEFERRED");
 assert.equal(f.calls.filter(x=>x.method==="POST").length,7);
 assert.equal(f.calls.some(x=>x.url.endsWith("/phase6-autonomous-gh-controller-heartbeat-no-provider.yml/dispatches")),false);
 assert.equal(out.providerCalls,0);
});
test("an unavailable heartbeat history read defers only that health lane",async()=>{
 const f=fixture({recentFail:true}),out=await independentWake(env,{fetcher:f.fetcher,now:()=>clock});
 assert.equal(out.lanes.find(x=>x.lane==="CONTROLLER_HEARTBEAT").status,"RECENT_READ_UNAVAILABLE_DEFERRED");
 assert.equal(f.calls.filter(x=>x.method==="POST").length,7);
 assert(out.lanes.filter(x=>x.lane!=="CONTROLLER_HEARTBEAT").every(x=>x.status==="ACK_NOT_COLLECTION_PROOF"));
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
test("early draw only near original six-slot clock, all other lanes unaffected",async()=>{
 const f=fixture(),out=await independentWake(env,{fetcher:f.fetcher,now:()=>Date.parse("2026-11-25T03:50:00.000Z")});
 assert.equal(out.lanes.length,7);assert(!out.lanes.some(x=>x.lane==="EARLY_DRAW"));
});

test("active count mismatch is local; an unavailable active read defers only its own route",async()=>{
 const f=fixture({busy:"SOURCE_POST",readFail:"T24"}),out=await independentWake(env,{fetcher:f.fetcher,now:()=>clock});
 assert.equal(out.lanes[0].status,"ACTIVE_DEFERRED");
 assert.equal(out.lanes.find(x=>x.lane==="T24").status,"ACTIVE_READ_UNAVAILABLE_DEFERRED");
 assert(out.lanes.filter(x=>!["SOURCE_POST","T24"].includes(x.lane)).every(x=>x.status==="ACK_NOT_COLLECTION_PROOF"));
 assert.equal(f.calls.filter(x=>x.method==="POST").length,6);
});
