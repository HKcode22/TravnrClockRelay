import test from "node:test";
import assert from "node:assert/strict";
import {adsbStudyFallbackSlot,controllerHeartbeatSlot,independentWake,routes} from "./independent-wake.mjs";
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
   if(u.searchParams.has("created")){
    assert.equal(r.lane,"ADSB_STUDY");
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
  assert.deepEqual(JSON.parse(init.body),{ref:"main",return_run_details:true,inputs:route.inputs});
  if(route.lane===fault)throw Error("synthetic uncertain dispatch");
  const id=12345+calls.length;
  return Response.json({workflow_run_id:id,run_url:"https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs/"+id,
    html_url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+id});
 };
 return {calls,fetcher};
}
test("one independent wake per reviewed route, only the existing cadence-specific recent check",async()=>{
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

test("slow first route cannot serialize its paired independent lane; concurrency stays bounded",async()=>{
 const f=fixture();let release,paired;const gate=new Promise(r=>release=r),seen=new Promise(r=>paired=r);
 const fetcher=async(url,init)=>{
  if(init.method==="GET"&&url.includes("/"+routes[0].workflow+"/runs"))await gate;
  const response=await f.fetcher(url,init);
  if(init.method==="POST"&&url.endsWith("/"+routes[1].workflow+"/dispatches"))paired();
  return response;
 };
 const pending=independentWake(env,{fetcher,now:()=>clock});
 await seen;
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
    if(u.pathname.includes("phase6-adsb-study-flight-collection"))return f.fetcher(url,init);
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

test("ADSB fallback matches native quarter-hour clock, including UTC day crossover",()=>{
 assert.equal(adsbStudyFallbackSlot(Date.parse("2026-11-25T04:07:59Z")),null);
 assert.equal(adsbStudyFallbackSlot(Date.parse("2026-11-25T04:08:00Z")),"2026-11-25T04:05:00Z");
 assert.equal(adsbStudyFallbackSlot(Date.parse("2026-11-25T04:20:00Z")),null);
 assert.equal(adsbStudyFallbackSlot(Date.parse("2026-11-24T23:59:59Z")),"2026-11-24T23:50:00Z");
 assert.equal(adsbStudyFallbackSlot(Date.parse("2026-11-25T00:00:00Z")),null);
 assert.equal(adsbStudyFallbackSlot(Date.parse("2026-11-25T04:15:00Z")),null);
 assert.equal(adsbStudyFallbackSlot(Date.parse("2026-11-25T04:18:00Z")),null);
 assert.equal(adsbStudyFallbackSlot(Date.parse("2026-11-25T04:28:00Z")),"2026-11-25T04:20:00Z");
 assert.equal(adsbStudyFallbackSlot(NaN),null);
});
test("ADSB uses only the existing independently gated free slot; native/recent run and unavailable history defer locally",async()=>{
 for(const mode of ["none","recent","unavailable"]){
  const f=fixture();
  const fetcher=async(url,init)=>{
   const u=new URL(url);
   if(init.method==="GET"&&u.pathname.includes("phase6-adsb-study-flight-collection")&&u.searchParams.has("created")){
    assert.equal(u.searchParams.get("created"),">=2026-11-25T04:05:00Z");
    if(mode==="unavailable")throw Error("fixture");
    if(mode==="recent")return Response.json({total_count:1,workflow_runs:[{id:123}]});
   }
   return f.fetcher(url,init);
  };
  const out=await independentWake(env,{fetcher,now:()=>clock});
  const adsb=out.lanes.find(x=>x.lane==="ADSB_STUDY");
  assert.equal(adsb.status,mode==="none"?"ACK_NOT_COLLECTION_PROOF":mode==="recent"?"RECENT_RUN_DEFERRED":"RECENT_READ_UNAVAILABLE_DEFERRED");
  const posts=f.calls.filter(x=>x.method==="POST"&&x.url.includes("phase6-adsb-study-flight-collection"));
  assert.equal(posts.length,mode==="none"?1:0);
  if(posts.length)assert.deepEqual(JSON.parse(posts[0].body),{ref:"main",return_run_details:true,inputs:{confirm:"RUN_REVIEWED_ADSB_FREE_SLOT"}});
  assert(out.lanes.filter(x=>x.lane!=="ADSB_STUDY").every(x=>x.status==="ACK_NOT_COLLECTION_PROOF"));
  assert.equal(out.providerCalls,0);assert.equal(out.databaseWrites,0);assert.equal(out.paidAuthorityGranted,false);
 }
});
test("ADSB fallback never forwards after its selected slot or retries an uncertain ACK",async()=>{
 const f=fixture(),at=Date.parse("2026-11-25T04:14:59Z");let time=at;
 const fetcher=async(url,init)=>{
  const u=new URL(url);
  if(init.method==="GET"&&u.searchParams.has("created")&&u.pathname.includes("phase6-adsb-study-flight-collection")){
   time+=1000;return Response.json({total_count:0,workflow_runs:[]});
  }
  if(init.method==="GET"&&u.searchParams.has("created"))return Response.json({total_count:0,workflow_runs:[]});
  return f.fetcher(url,init);
 };
 const r=await independentWake(env,{fetcher,now:()=>time});
 assert.equal(r.lanes.find(x=>x.lane==="ADSB_STUDY").status,"CADENCE_EXPIRED_DEFERRED");
 assert(!f.calls.some(x=>x.method==="POST"&&x.url.includes("phase6-adsb-study-flight-collection")));
 const bad=fixture({fault:"ADSB_STUDY"}),x=await independentWake(env,{fetcher:bad.fetcher,now:()=>clock});
 assert.equal(x.lanes.find(x=>x.lane==="ADSB_STUDY").status,"ACK_UNKNOWN_OR_REFUSED");
 assert.equal(bad.calls.filter(x=>x.method==="POST"&&x.url.includes("phase6-adsb-study-flight-collection")).length,1);
});

test("independent SOURCE/POST wake requests only the non-rolling artifact disposition; rejected input is never replayed",async()=>{
 const f=fixture(),posts=[];
 const fetcher=async(url,init)=>{
  if(init.method==="POST"){
   const payload=JSON.parse(init.body);posts.push({url,payload});
   if(url.endsWith("/"+routes[0].workflow+"/dispatches"))return Response.json({message:"unsupported input"}, {status:422});
  }
  return f.fetcher(url,init);
 };
 const out=await independentWake(env,{fetcher,now:()=>clock});
 const source=posts.filter(x=>x.url.endsWith("/"+routes[0].workflow+"/dispatches"));
 assert.equal(source.length,1);
 assert.deepEqual(source[0].payload.inputs,{confirm:"RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE",parent_child_custody:"INDEPENDENT_WAKE_NO_ROLLING_CONSUMER"});
 assert(posts.filter(x=>!x.url.endsWith("/"+routes[0].workflow+"/dispatches")).every(x=>!Object.hasOwn(x.payload.inputs,"parent_child_custody")));
 assert.deepEqual(out.lanes[0],{lane:"SOURCE_POST",status:"ACK_UNKNOWN_OR_REFUSED",httpStatus:422});
 assert(out.lanes.slice(1).every(x=>x.status==="ACK_NOT_COLLECTION_PROOF"));
 assert.equal(out.paidAuthorityGranted,false);
});
