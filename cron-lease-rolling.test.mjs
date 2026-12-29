import test from "node:test";
import assert from "node:assert/strict";
import {renewRolling,planRenewal,expiryNumToMs,differences} from "./cron-lease-rolling.mjs";
import {managedSpec,ACTUAL_PAIR} from "./cron-admin.mjs";
const pin="a".repeat(40),token="github_pat_"+"x".repeat(40),D=86400000;
const mk=(now,until,fault="")=>{
 const store=new Map(ACTUAL_PAIR.map(x=>[x.jobId,{jobId:x.jobId,...managedSpec({lane:x.lane,until:new Date(until).toISOString(),token,now}),enabled:true}]));
 if(fault==="disabled")store.get(8890476).enabled=false;
 const calls=[];
 const request=async(method,p,body)=>{
  calls.push({method,p});
  if(p==="/jobs")return {someFailed:false,jobs:[...store.values()]};
  const n=Number(p.split("/").at(-1)),j=store.get(n);
  if(method==="GET")return {jobDetails:structuredClone(j)};
  assert.equal(method,"PATCH");assert.deepEqual(Object.keys(body.job),["schedule"]);store.set(n,{...j,...body.job});return {};
 };
 return {store,calls,request,main:async()=>pin};
};
const env=c=>({GITHUB_SHA:pin,TRAVNR_LEASE_CONTINUITY_ARMED:"1",TRAVNR_CRON_RELAY_TOKEN:token,TRAVNR_CRON_LEASE_CEILING_UTC:c});
const now=Date.parse("2026-12-26T12:00:00.000Z");
test("expiry number round-trips and malformed values are refused",()=>{
 assert.equal(expiryNumToMs(20261230080000),Date.parse("2026-12-30T08:00:00.000Z"));
 assert.throws(()=>expiryNumToMs(20261332080000),/EXPIRY_SHAPE/);assert.throws(()=>expiryNumToMs("x"),/EXPIRY_SHAPE/);
});
test("plan: far lease untouched, near lease renewed 14 days, never past ceiling, lapsed never repaired",()=>{
 const ceil=now+200*D;
 assert.equal(planRenewal({priorMs:now+20*D,now,ceilingMs:ceil}).action,"NONE_FAR_ENOUGH");
 assert.deepEqual(planRenewal({priorMs:now+4*D,now,ceilingMs:ceil}),{action:"RENEW",untilMs:now+18*D});
 assert.equal(planRenewal({priorMs:now+4*D,now,ceilingMs:now+10*D}).untilMs,now+10*D);
 assert.equal(planRenewal({priorMs:now+4*D,now,ceilingMs:now+4*D}).action,"NONE_AT_OWNER_CEILING");
 assert.throws(()=>planRenewal({priorMs:now+60000,now,ceilingMs:ceil}),/LAPSED/);
});
test("renews both existing jobs by 14 days with exact readback, schedule-only writes",async()=>{
 const prior=Date.parse("2026-12-30T08:00:00.000Z"),f=mk(now,prior),r=await renewRolling({env:env("2027-06-30T00:00:00.000Z"),now},f);
 assert.equal(r.status,"ROLLING_LEASE_RENEWED_VERIFIED");assert.equal(r.targetDispatches,0);assert.equal(r.paidAuthorityGranted,false);
 assert.deepEqual(r.rows.map(x=>x.jobId),[8890475,8890476]);assert.equal(r.rows[0].until,"2027-01-13T08:00:00.000Z");
 assert.equal(f.calls.filter(c=>c.method==="PATCH").length,2);
 assert.equal(f.store.get(8890475).schedule.expiresAt,20270113080000);
});
test("second run is a no-write (already far enough) and ceiling is honored",async()=>{
 const f=mk(now,Date.parse("2027-01-13T08:00:00.000Z")),r=await renewRolling({env:env("2027-06-30T00:00:00.000Z"),now},f);
 assert.equal(r.status,"ROLLING_LEASE_NO_WRITE_NEEDED");assert.equal(f.calls.some(c=>c.method==="PATCH"),false);
 const g=mk(now,Date.parse("2026-12-30T08:00:00.000Z")),q=await renewRolling({env:env("2026-12-30T08:00:00.000Z"),now},g);
 assert.equal(q.rows[0].action,"NONE_AT_OWNER_CEILING");assert.equal(g.calls.some(c=>c.method==="PATCH"),false);
});
test("refuses unarmed, bad token, missing/absurd ceiling, disabled job, main drift",async()=>{
 const f=()=>mk(now,Date.parse("2026-12-30T08:00:00.000Z")),c="2027-06-30T00:00:00.000Z";
 await assert.rejects(renewRolling({env:{...env(c),TRAVNR_LEASE_CONTINUITY_ARMED:"0"},now},f()),/SCOPE/);
 await assert.rejects(renewRolling({env:{...env(c),TRAVNR_CRON_LEASE_CEILING_UTC:undefined},now},f()),/CEILING/);
 await assert.rejects(renewRolling({env:env("2099-01-01T00:00:00.000Z"),now},f()),/CEILING/);
 await assert.rejects(renewRolling({env:env(c),now},mk(now,Date.parse("2026-12-30T08:00:00.000Z"),"disabled")),/RENEW_ACTIVE_ONLY/);
 const d=f();d.main=async()=>"b".repeat(40);await assert.rejects(renewRolling({env:env(c),now},d),/RELAY_MAIN_DRIFT/);
});
import {planRolling} from "./cron-lease-rolling.mjs";
test("dry run decides exactly like the real run and never writes",async()=>{
 const f=mk(now,Date.parse("2026-12-30T08:00:00.000Z")),r=await planRolling({env:env("2027-02-21T08:00:00.000Z"),now},f);
 assert.equal(r.status,"ROLLING_LEASE_DRY_RUN_READ_ONLY_NO_WRITE");assert.equal(r.cronMutations,0);
 assert.equal(r.rows[0].wouldDo,"RENEW");assert.equal(r.rows[0].wouldRenewTo,"2027-01-13T08:00:00.000Z");
 assert.equal(f.calls.some(c=>c.method==="PATCH"),false);
});

test("the dry run names differing fields and never their values",()=>{
 const spec=managedSpec({lane:"ROLLING_ROOT",until:"2026-11-20T08:00:00.000Z",token:"github_pat_"+"t".repeat(40),now:Date.parse("2026-11-18T08:00:00Z")});
 assert.deepEqual(differences(structuredClone(spec),spec),[]);
 const live=structuredClone(spec);
 live.extendedData.headers.Authorization="Bearer github_pat_"+"n".repeat(40);live.notification.onSuccess=false;
 assert.deepEqual(differences(live,spec),["headers.authorization","notification.onSuccess"]);
 assert.ok(!JSON.stringify(differences(live,spec)).includes("github_pat_"));
});

test("renewal needs no copy of the job's credential and leaves the stored one unchanged",async()=>{
 const f=mk(now,Date.parse("2026-12-30T08:00:00.000Z")),c="2027-06-30T00:00:00.000Z";
 for(const x of ACTUAL_PAIR)f.store.get(x.jobId).extendedData.headers.Authorization="Bearer github_pat_"+"z".repeat(40);
 const stored=structuredClone(f.store.get(8890475).extendedData);
 const {TRAVNR_CRON_RELAY_TOKEN,...without}=env(c);
 const r=await renewRolling({env:without,now},f);
 assert.equal(r.status,"ROLLING_LEASE_RENEWED_VERIFIED");
 assert.deepEqual(f.store.get(8890475).extendedData,stored);
});
test("a job with no credential, or a changed request, is refused before any write",async()=>{
 const c="2027-06-30T00:00:00.000Z";
 for(const spoil of [j=>{j.extendedData.headers.Authorization=""},j=>{j.extendedData.body="{}"},j=>{j.url="https://example.test/x"}]){
  const f=mk(now,Date.parse("2026-12-30T08:00:00.000Z"));spoil(f.store.get(8890475));
  await assert.rejects(renewRolling({env:env(c),now},f),/JOB_READBACK|MANAGED_TITLE_DESTINATION_DRIFT/);
  assert.equal(f.calls.some(x=>x.method==="PATCH"),false);
  const d=await planRolling({env:env(c),now},f);
  assert.equal(d.rows[0].renewable,false);
 }
});
