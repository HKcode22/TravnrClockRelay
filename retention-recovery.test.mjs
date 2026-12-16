import test from "node:test";
import assert from "node:assert/strict";
import {selectLatePrivateExpiryPrimaryJob,verifyLatePrivateExpiryRecovery} from "./retention-recovery.mjs";
import {runPulse,RELAY,TARGET,PRIMARY,FULL_RETENTION_CONFIRM,FULL_RETENTION_TITLE} from "./relay.mjs";

// Public aggregate receipt shape from actual target run 46165883376,
// primary job 141043188597. No credentials, packet paths or source payloads.
const observed={
  "run": {
    "id": 46165883376,
    "head_sha": "f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe",
    "head_branch": "main",
    "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
    "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
    "event": "workflow_dispatch",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "failure",
    "created_at": "2026-11-28T16:34:32Z"
  },
  "jobs": {
    "total_count": 2,
    "jobs": [
      {
        "id": 141043188597,
        "name": "primary-fids-expiry",
        "run_id": 46165883376,
        "head_sha": "f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe",
        "run_attempt": 1,
        "status": "completed",
        "conclusion": "failure",
        "started_at": "2026-11-28T16:34:35Z",
        "completed_at": "2026-11-28T16:34:59Z",
        "steps": [
          {
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "number": 1,
            "started_at": "2026-11-28T16:34:36Z",
            "completed_at": "2026-11-28T16:34:36Z"
          },
          {
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 2,
            "started_at": "2026-11-28T16:34:36Z",
            "completed_at": "2026-11-28T16:34:39Z"
          },
          {
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 3,
            "started_at": "2026-11-28T16:34:39Z",
            "completed_at": "2026-11-28T16:34:44Z"
          },
          {
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "number": 4,
            "started_at": "2026-11-28T16:34:44Z",
            "completed_at": "2026-11-28T16:34:54Z"
          },
          {
            "name": "Verify exact main and execute only bounded primary FIDS expiry",
            "status": "completed",
            "conclusion": "failure",
            "number": 5,
            "started_at": "2026-11-28T16:34:54Z",
            "completed_at": "2026-11-28T16:34:57Z"
          },
          {
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "skipped",
            "number": 9,
            "started_at": "2026-11-28T16:34:57Z",
            "completed_at": "2026-11-28T16:34:57Z"
          },
          {
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 10,
            "started_at": "2026-11-28T16:34:57Z",
            "completed_at": "2026-11-28T16:34:58Z"
          },
          {
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "number": 11,
            "started_at": "2026-11-28T16:34:58Z",
            "completed_at": "2026-11-28T16:34:58Z"
          }
        ]
      },
      {
        "id": 141043188733,
        "name": "phase7-expiry",
        "run_id": 46165883376,
        "head_sha": "f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe",
        "run_attempt": 1,
        "status": "completed",
        "conclusion": "success",
        "started_at": "2026-11-28T16:34:35Z",
        "completed_at": "2026-11-28T16:35:00Z",
        "steps": [
          {
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "number": 1,
            "started_at": "2026-11-28T16:34:36Z",
            "completed_at": "2026-11-28T16:34:37Z"
          },
          {
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 2,
            "started_at": "2026-11-28T16:34:37Z",
            "completed_at": "2026-11-28T16:34:39Z"
          },
          {
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 3,
            "started_at": "2026-11-28T16:34:39Z",
            "completed_at": "2026-11-28T16:34:45Z"
          },
          {
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "number": 4,
            "started_at": "2026-11-28T16:34:45Z",
            "completed_at": "2026-11-28T16:34:56Z"
          },
          {
            "name": "Bounded derived research and temporary link due-only expiry",
            "status": "completed",
            "conclusion": "success",
            "number": 5,
            "started_at": "2026-11-28T16:34:56Z",
            "completed_at": "2026-11-28T16:34:57Z"
          },
          {
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 9,
            "started_at": "2026-11-28T16:34:57Z",
            "completed_at": "2026-11-28T16:34:57Z"
          },
          {
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 10,
            "started_at": "2026-11-28T16:34:57Z",
            "completed_at": "2026-11-28T16:34:57Z"
          },
          {
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "number": 11,
            "started_at": "2026-11-28T16:34:57Z",
            "completed_at": "2026-11-28T16:34:57Z"
          }
        ]
      }
    ]
  },
  "primary": {
    "providerCalls": 0,
    "objectDeletions": 0,
    "backupOrPitrVerified": false,
    "completeRetentionDeploymentVerified": false,
    "phase6PaidGo": false,
    "distinctDbActorsVerified": true,
    "status": "PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED",
    "before": {
      "schema": "v39.phase5.primary-fids-expiry-status.v1",
      "observedAtUtc": "2026-11-28T16:34:56.942Z",
      "liveOriginals": 32,
      "eligibleOriginals": 0,
      "hardDueOriginals": 0,
      "eligibleNextHour": 0,
      "hardDueNextHour": 0,
      "unboundLiveOriginals": 0,
      "markedExpiredPayloadPresent": 0,
      "unlinkedUnexpiredPopulation": 0,
      "unexpiredPopulationWithoutLiveOriginal": 0,
      "deletionStopUnresolved": false,
      "providerCalls": 0,
      "databaseWrites": 0,
      "backupOrPitrVerified": false,
      "completeRetentionDeploymentVerified": false,
      "phase6PaidGo": false
    },
    "after": {
      "schema": "v39.phase5.primary-fids-expiry-status.v1",
      "observedAtUtc": "2026-11-28T16:34:56.942Z",
      "liveOriginals": 32,
      "eligibleOriginals": 0,
      "hardDueOriginals": 0,
      "eligibleNextHour": 0,
      "hardDueNextHour": 0,
      "unboundLiveOriginals": 0,
      "markedExpiredPayloadPresent": 0,
      "unlinkedUnexpiredPopulation": 0,
      "unexpiredPopulationWithoutLiveOriginal": 0,
      "deletionStopUnresolved": false,
      "providerCalls": 0,
      "databaseWrites": 0,
      "backupOrPitrVerified": false,
      "completeRetentionDeploymentVerified": false,
      "phase6PaidGo": false
    },
    "receipts": [],
    "deadlineEvidenceHold": false,
    "databaseWritesPossible": false,
    "reviewedMainSha": "f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe",
    "primaryDeadlineProfile": "V0107_VERIFIED_FUTURE_POST_23H_MARGIN"
  },
  "private": {
    "before": {
      "observedAtUtc": "2026-11-28T16:34:57.158963+00:00",
      "duePackets": 204,
      "dueIndexes": 1,
      "expiredHeads": 1,
      "foreignDuePackets": 0,
      "foreignDueIndexes": 0,
      "claims": 4,
      "dueOperationalMetadataPackets": 0,
      "deletionStopUnresolved": false
    },
    "dueOperationalMetadataPackets": 0,
    "deadlineDueObservedAtInitialRead": true,
    "providerCalls": 0,
    "backupOrPitrVerified": false,
    "completeRetentionDeploymentVerified": false,
    "phase6PaidGo": false,
    "status": "PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED",
    "after": {
      "observedAtUtc": "2026-11-28T16:34:57.767509+00:00",
      "duePackets": 0,
      "dueIndexes": 0,
      "expiredHeads": 0,
      "foreignDuePackets": 0,
      "foreignDueIndexes": 0,
      "claims": 4,
      "dueOperationalMetadataPackets": 0,
      "deletionStopUnresolved": false
    },
    "receipts": [
      {
        "runId": "P6-PRIVATE-SWEEP-2dff77e0-3368-4eb8-8740-ecc3c4c8f1ae",
        "observedAtUtc": "2026-11-28T16:34:57.347406+00:00",
        "packets": 128,
        "indexRevisions": 1,
        "earlierIndexRevisionsRetired": 0,
        "claimsPreserved": 4,
        "remainingDuePackets": 76,
        "remainingExpiredHeads": 0,
        "hardDueAtSweep": 205,
        "commitAck": true,
        "independentAggregateReceiptVerified": true
      },
      {
        "runId": "P6-PRIVATE-SWEEP-806c985d-703b-4188-9d21-17e93f86f1ca",
        "observedAtUtc": "2026-11-28T16:34:57.630239+00:00",
        "packets": 76,
        "indexRevisions": 0,
        "earlierIndexRevisionsRetired": 0,
        "claimsPreserved": 4,
        "remainingDuePackets": 0,
        "remainingExpiredHeads": 0,
        "hardDueAtSweep": 76,
        "commitAck": true,
        "independentAggregateReceiptVerified": true
      }
    ],
    "deadlineDueObservedDuringSweep": true,
    "databaseWritesPossible": true,
    "reviewedMainSha": "f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe"
  }
};
const NOW=Date.parse("2026-11-28T19:34:30.000Z");
const clone=x=>structuredClone(x);
const primaryAt="2026-11-28T16:34:57.1192586Z",privateAt="2026-11-28T16:34:57.7913265Z";
const output=f=>primaryAt+" "+JSON.stringify(f.primary)+"\n"+privateAt+" "+JSON.stringify(f.private)+"\n2026-11-28T16:34:57.8128448Z ##[error]Process completed with exit code 2.";
const review=(f,log=output(f))=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log,f.run.head_sha,NOW);

test("actual 204 packets and one index cleanup retains its failed deadline incident",()=>{
 const f=clone(observed),before=clone(f);
 assert.equal(selectLatePrivateExpiryPrimaryJob(f.run,f.jobs,f.run.head_sha,NOW).id,141043188597);
 assert.deepEqual(review(f),{
  priorRunId:46165883376,primaryJobId:141043188597,phase7JobId:141043188733,
  completedAtUtc:"2026-11-28T16:35:00.000Z",cleanupReadbackVerified:true,
  deadlineIncidentPreserved:true,retentionDeadlineGuaranteed:false
 });
 assert.deepEqual(f,before);assert.equal(f.run.conclusion,"failure");
});
test("job order and exact native schedule do not alter acknowledged cleanup",()=>{
 const f=clone(observed);f.run.event="schedule";delete f.run.display_title;f.jobs.jobs.reverse();
 assert.equal(review(f).cleanupReadbackVerified,true);
});
const faults=[
 ["wrong head",f=>f.run.head_sha="b".repeat(40)],
 ["second attempt",f=>f.run.run_attempt=2],
 ["unrelated workflow",f=>f.run.path=".github/workflows/paid.yml"],
 ["foreign branch",f=>f.run.head_branch="other"],
 ["primary-only manual title",f=>f.run.display_title="P5 PRIMARY BACKSTOP CHILD"],
 ["cancelled target",f=>f.run.conclusion="cancelled"],
 ["successful target is not failed-incident recovery",f=>f.run.conclusion="success"],
 ["incomplete job page",f=>f.jobs.total_count=3],
 ["missing research job",f=>f.jobs.jobs.pop()],
 ["duplicate job id",f=>f.jobs.jobs[1].id=f.jobs.jobs[0].id],
 ["wrong job SHA",f=>f.jobs.jobs[0].head_sha="c".repeat(40)],
 ["wrong job attempt",f=>f.jobs.jobs[0].run_attempt=2],
 ["failed research job",f=>f.jobs.jobs[1].conclusion="failure"],
 ["failed research execution step",f=>f.jobs.jobs[1].steps[4].conclusion="failure"],
 ["skipped research execution step",f=>f.jobs.jobs[1].steps[4].conclusion="skipped"],
 ["another failed primary step",f=>f.jobs.jobs[0].steps[3].conclusion="failure"],
 ["missing failed step identity",f=>f.jobs.jobs[0].steps[4].name="other"],
 ["duplicate step number",f=>f.jobs.jobs[0].steps[4].number=4],
 ["missing step clock",f=>delete f.jobs.jobs[0].steps[4].started_at],
 ["job before run",f=>f.jobs.jobs[0].started_at="2026-11-28T16:34:31Z"],
 ["job after observation",f=>f.jobs.jobs[1].completed_at="2026-11-28T20:00:00Z"],
 ["primary could have written",f=>f.primary.databaseWritesPossible=true],
 ["primary claimed deletion",f=>f.primary.objectDeletions=1],
 ["primary unknown batch",f=>f.primary.receipts=[{}]],
 ["primary hard deadline hold",f=>f.primary.deadlineEvidenceHold=true],
 ["primary due not cleared",f=>f.primary.after.eligibleOriginals=1],
 ["primary unbound original",f=>{f.primary.before.unboundLiveOriginals=1;f.primary.after.unboundLiveOriginals=1;}],
 ["primary rollback or STOP uncertainty",f=>f.primary.before.deletionStopUnresolved=true],
 ["primary unknown profile",f=>f.primary.primaryDeadlineProfile="OTHER"],
 ["primary wrong SHA",f=>f.primary.reviewedMainSha="b".repeat(40)],
 ["private wrong SHA",f=>f.private.reviewedMainSha="b".repeat(40)],
 ["private incomplete result",f=>f.private.status="PRIVATE_EXPIRY_BACKLOG_REMAINS"],
 ["private unexplained success status",f=>f.private.status="OTHER"],
 ["private due packet remains",f=>f.private.after.duePackets=1],
 ["private index remains",f=>f.private.after.dueIndexes=1],
 ["private expired head remains",f=>f.private.after.expiredHeads=1],
 ["foreign due scope",f=>f.private.before.foreignDuePackets=1],
 ["foreign due index",f=>f.private.after.foreignDueIndexes=1],
 ["private STOP before",f=>f.private.before.deletionStopUnresolved=true],
 ["private STOP after",f=>f.private.after.deletionStopUnresolved=true],
 ["claim count changed",f=>f.private.after.claims=3],
 ["unknown private write",f=>f.private.databaseWritesPossible=false],
 ["missing receipt",f=>f.private.receipts=[]],
 ["more than four batches",f=>f.private.receipts=Array(5).fill(f.private.receipts[0])],
 ["unacknowledged commit",f=>f.private.receipts[0].commitAck=false],
 ["unverified independent readback",f=>f.private.receipts[1].independentAggregateReceiptVerified=false],
 ["duplicate receipt",f=>f.private.receipts[1].runId=f.private.receipts[0].runId],
 ["malformed receipt id",f=>f.private.receipts[0].runId="not-a-sweep"],
 ["overlarge packet batch",f=>f.private.receipts[0].packets=129],
 ["overlarge index batch",f=>f.private.receipts[0].indexRevisions=1025],
 ["negative counter",f=>f.private.receipts[0].remainingDuePackets=-1],
 ["fractional counter",f=>f.private.receipts[0].hardDueAtSweep=1.5],
 ["missing packet accounting",f=>f.private.receipts[1].packets=75],
 ["missing index accounting",f=>f.private.receipts[0].indexRevisions=0],
 ["false early index accounting",f=>f.private.receipts[0].earlierIndexRevisionsRetired=1],
 ["claim fence changed",f=>f.private.receipts[0].claimsPreserved=3],
 ["batch remains due",f=>f.private.receipts[1].remainingDuePackets=1],
 ["batch expired head remains",f=>f.private.receipts[1].remainingExpiredHeads=1],
 ["cleared count exceeds no-work proof",f=>f.private.receipts[0].packets=0],
 ["before clock outside primary step",f=>f.private.before.observedAtUtc="2026-11-28T16:34:50Z"],
 ["after clock after log receipt",f=>f.private.after.observedAtUtc="2026-11-28T16:35:00Z"],
 ["batch clock after readback",f=>f.private.receipts[0].observedAtUtc="2026-11-28T16:34:58Z"],
 ["batch clock reordered",f=>f.private.receipts[1].observedAtUtc="2026-11-28T16:34:57.200Z"],
 ["metadata hides actual initial deadline",f=>f.private.dueOperationalMetadataPackets=204],
 ["initial deadline flag lost",f=>f.private.deadlineDueObservedAtInitialRead=false],
 ["locked sweep deadline flag lost",f=>f.private.deadlineDueObservedDuringSweep=false],
 ["hard due at first sweep contradicts initial",f=>f.private.receipts[0].hardDueAtSweep=204],
 ["unknown receipt field",f=>f.private.receipts[0].newUnreviewedField=true],
 ["unknown private field",f=>f.private.newUnreviewedField=true]
];
for(const [name,mutate] of faults)test("refuses "+name,()=>{
 const f=clone(observed);mutate(f);
 assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,output(f),observed.run.head_sha,NOW),/HOLD_FULL_RETENTION_RECOVERY_/);
});
for(const [name,transform] of [
 ["duplicate receipt",l=>l+"\n"+privateAt+" "+JSON.stringify(observed.private)],
 ["missing timestamp",l=>l.replaceAll(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z /g,"")],
 ["shell echo",l=>l.replace(primaryAt+" ",primaryAt+" \u001b[36;1mecho ")],
 ["outside failed step",l=>l.replace(primaryAt,"2026-11-28T16:34:53.0000000Z")],
 ["exit other than two",l=>l.replace("exit code 2.","exit code 1.")],
 ["duplicate exit",l=>l+"\n2026-11-28T16:34:57.9000000Z ##[error]Process completed with exit code 2."],
 ["fatal HOLD",l=>l+"\n2026-11-28T16:34:57.8000000Z HOLD_PRIVATE_UNKNOWN_NO_REPLAY"],
 ["masked JSON",l=>l.replace('"packets":128','"packets":***')],
 ["extra JSON",l=>l+"\n2026-11-28T16:34:57.7900000Z {}"],
 ["error predates receipts",l=>l.replace("16:34:57.8128448Z","16:34:56.8000000Z")]
])test("log refuses "+name,()=>{
 const f=clone(observed);assert.throws(()=>review(f,transform(output(f))),/HOLD_FULL_RETENTION_RECOVERY_/);
});
test("expiry becoming due during the sweep remains a truthful deadline incident",()=>{
 const f=clone(observed);
 Object.assign(f.private.before,{duePackets:1,dueIndexes:0,expiredHeads:0,dueOperationalMetadataPackets:1});
 f.private.dueOperationalMetadataPackets=1;f.private.deadlineDueObservedAtInitialRead=false;
 assert.equal(review(f).deadlineIncidentPreserved,true);
});
test("on-time metadata-only cleanup cannot waive an unrelated failure",()=>{
 const f=clone(observed);
 Object.assign(f.private.before,{duePackets:204,dueIndexes:0,expiredHeads:0,dueOperationalMetadataPackets:204});
 f.private.dueOperationalMetadataPackets=204;f.private.deadlineDueObservedAtInitialRead=false;f.private.deadlineDueObservedDuringSweep=false;
 for(const b of f.private.receipts){b.hardDueAtSweep=0;b.indexRevisions=0;}
 assert.throws(()=>review(f),/HOLD_FULL_RETENTION_RECOVERY_DEADLINE_EVIDENCE/);
});

function pulse(f=clone(observed),{now=NOW,active=false,drift=false,ackUnknown=false,full=true,denyOldReceipt=false}={}){
 const token="github_pat_"+"x".repeat(32),relaySha="b".repeat(40),events=[];let posts=0;
 const env={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:RELAY,GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"9000",GITHUB_SHA:relaySha,GITHUB_TOKEN:token,TRAVNR_TARGET_ACTIONS_TOKEN:token,
  TRAVNR_RELAY_MODE:"MULTI_LANE",TRAVNR_RELAY_LANE:"PRIMARY_BACKSTOP",TRAVNR_RELAY_PRIMARY_ENABLED:"1",
  TRAVNR_RELAY_PRIMARY_SINCE_UTC:"2026-11-28T00:00:00.000Z",TRAVNR_TARGET_FORWARD_ENV_READY:"1",
  TRAVNR_RELAY_FULL_RETENTION_APPROVED:full?"1":"0",TRAVNR_APPROVED_TARGET_MAIN_SHA:observed.run.head_sha};
 const root="https://api.github.com/repos/",wrap=(data,status=200)=>new Response(JSON.stringify(data),{status});
 const fetcher=async(url,init)=>{
  if(init.method==="POST"){
   posts++;assert.equal(url,root+TARGET+"/actions/workflows/"+PRIMARY+"/dispatches");
   assert.deepEqual(JSON.parse(init.body),{ref:"main",return_run_details:true,inputs:{confirm:FULL_RETENTION_CONFIRM,approved_main_sha:observed.run.head_sha}});
   return ackUnknown?wrap({},503):wrap({workflow_run_id:9001,run_url:root+TARGET+"/actions/runs/9001",html_url:"https://github.com/"+TARGET+"/actions/runs/9001"});
  }
  assert.equal(init.method,"GET");
  if(url===root+RELAY+"/actions/runs/9000")return wrap({...observed.run,id:9000,path:".github/workflows/external-clock.yml",
   head_sha:relaySha,created_at:new Date(now-1000).toISOString(),status:"in_progress",conclusion:null,display_title:"TRAVNR EXTERNAL CLOCK PRIMARY_BACKSTOP"});
  if(url.startsWith(root+RELAY+"/actions/workflows/"))return wrap({total_count:0,workflow_runs:[]});
  if(url===root+TARGET+"/git/ref/heads/main")return wrap({object:{sha:drift?relaySha:observed.run.head_sha}});
  if(url.startsWith(root+TARGET+"/actions/workflows/"+PRIMARY+"/runs?")&&url.includes("&status=")){
   const rows=active&&url.endsWith("status=queued")?[{...observed.run,id:9002,status:"queued",conclusion:null}]:[];
   return wrap({total_count:rows.length,workflow_runs:rows});
  }
  if(url===root+TARGET+"/actions/workflows/"+PRIMARY+"/runs?branch=main&per_page=20")return wrap({total_count:1,workflow_runs:[f.run]});
  if(url===root+TARGET+"/actions/runs/"+f.run.id+"/jobs?filter=latest&per_page=100"){if(denyOldReceipt)throw Error("historical receipt unavailable");return wrap(f.jobs);}
  if(url===root+TARGET+"/actions/jobs/141043188597/logs"){
   assert.equal(init.redirect,"manual");assert.match(init.headers.Authorization,/^Bearer /);
   return new Response("",{status:302,headers:{Location:"https://logs.blob.core.windows.net/late-private?sig=fixture"}});
  }
  if(url.startsWith("https://logs.blob.core.windows.net/")){
   assert.equal(init.headers,undefined);assert.equal(init.redirect,"error");return new Response(output(f));
  }
  if(url===root+TARGET+"/actions/runs/9001")return wrap({...observed.run,id:9001,created_at:new Date(now).toISOString(),status:"queued",conclusion:null,display_title:FULL_RETENTION_TITLE});
  throw Error("Unexpected mock request");
 };
 return {run:()=>runPulse(env,{fetcher,now:()=>now,sleep:async()=>{},emit:e=>events.push(e)}),posts:()=>posts,events};
}
test("relay advances with exactly one new due-only dispatch without consuming the historical cleanup receipt",async()=>{
 const p=pulse(),r=await p.run();assert.equal(r.targetRunId,9001);assert.equal(p.posts(),1);
 const proof=p.events.find(e=>e.status==="FULL_RETENTION_FRESH_DUE_ONLY_WAKE_PRIOR_OUTCOME_UNVERIFIED");
 assert.equal(proof.priorRunId,46165883376);assert.equal(proof.previousCleanupVerified,false);assert.equal(proof.previousMutationReplayAuthorized,false);assert.equal(proof.historicalDeadlineIncidentCleared,false);
 assert.equal(r.providerCallsByRelay,0);assert.equal(r.databaseWritesByRelay,0);assert.equal(r.paidAuthorityGranted,false);
});
for(const [name,options] of [["existing active target",{active:true}],["target main drift",{drift:true}],["recent verified cleanup",{now:Date.parse("2026-11-28T16:40:00Z")}],["primary-only lane",{full:false}]])
 test("relay does not POST after "+name,async()=>{const p=pulse(clone(observed),options);await p.run();assert.equal(p.posts(),0);});
test("historical uncertain cleanup stays unverified; fresh separately scoped due-only wake does not replay it",async()=>{
 const f=clone(observed);f.private.receipts[0].commitAck=false;
 assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,output(f),f.run.head_sha,NOW),/FULL_RETENTION_RECOVERY_BATCH_RECEIPT/);
 const p=pulse(f),r=await p.run();assert.equal(r.targetRunId,9001);assert.equal(p.posts(),1);
 const notice=p.events.find(e=>e.status==="FULL_RETENTION_FRESH_DUE_ONLY_WAKE_PRIOR_OUTCOME_UNVERIFIED");
 assert.equal(notice.previousCleanupVerified,false);assert.equal(notice.previousMutationReplayAuthorized,false);
});
test("new target POST with unknown ACK never retries",async()=>{
 const p=pulse(clone(observed),{ackUnknown:true});
 await assert.rejects(p.run(),/NO_BLIND_REPLAY/);assert.equal(p.posts(),1);
});


// Actual aggregate receipt evidence from Dec 10 UTC; no source payloads or credentials.
const dec10RecoveryFixtures=[
  {
    "run": {
      "id": 48459154096,
      "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
      "head_branch": "main",
      "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
      "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
      "event": "workflow_dispatch",
      "run_attempt": 1,
      "status": "completed",
      "conclusion": "failure",
      "created_at": "2026-12-10T02:46:15Z"
    },
    "jobs": {
      "total_count": 2,
      "jobs": [
        {
          "id": 148854814159,
          "name": "primary-fids-expiry",
          "run_id": 48459154096,
          "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
          "run_attempt": 1,
          "status": "completed",
          "conclusion": "failure",
          "started_at": "2026-12-10T02:47:13Z",
          "completed_at": "2026-12-10T02:47:44Z",
          "steps": [
            {
              "name": "Set up job",
              "status": "completed",
              "conclusion": "success",
              "number": 1,
              "started_at": "2026-12-10T02:47:14Z",
              "completed_at": "2026-12-10T02:47:15Z"
            },
            {
              "name": "Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 2,
              "started_at": "2026-12-10T02:47:15Z",
              "completed_at": "2026-12-10T02:47:18Z"
            },
            {
              "name": "Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 3,
              "started_at": "2026-12-10T02:47:18Z",
              "completed_at": "2026-12-10T02:47:24Z"
            },
            {
              "name": "Run npm ci --include=dev --no-audit --no-fund",
              "status": "completed",
              "conclusion": "success",
              "number": 4,
              "started_at": "2026-12-10T02:47:24Z",
              "completed_at": "2026-12-10T02:47:37Z"
            },
            {
              "name": "Verify exact main and execute only bounded primary FIDS expiry",
              "status": "completed",
              "conclusion": "failure",
              "number": 5,
              "started_at": "2026-12-10T02:47:37Z",
              "completed_at": "2026-12-10T02:47:42Z"
            },
            {
              "name": "Post Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "skipped",
              "number": 9,
              "started_at": "2026-12-10T02:47:42Z",
              "completed_at": "2026-12-10T02:47:42Z"
            },
            {
              "name": "Post Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 10,
              "started_at": "2026-12-10T02:47:42Z",
              "completed_at": "2026-12-10T02:47:42Z"
            },
            {
              "name": "Complete job",
              "status": "completed",
              "conclusion": "success",
              "number": 11,
              "started_at": "2026-12-10T02:47:42Z",
              "completed_at": "2026-12-10T02:47:42Z"
            }
          ]
        },
        {
          "id": 148854814560,
          "name": "phase7-expiry",
          "run_id": 48459154096,
          "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
          "run_attempt": 1,
          "status": "completed",
          "conclusion": "success",
          "started_at": "2026-12-10T02:48:35Z",
          "completed_at": "2026-12-10T02:49:01Z",
          "steps": [
            {
              "name": "Set up job",
              "status": "completed",
              "conclusion": "success",
              "number": 1,
              "started_at": "2026-12-10T02:48:36Z",
              "completed_at": "2026-12-10T02:48:36Z"
            },
            {
              "name": "Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 2,
              "started_at": "2026-12-10T02:48:36Z",
              "completed_at": "2026-12-10T02:48:39Z"
            },
            {
              "name": "Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 3,
              "started_at": "2026-12-10T02:48:39Z",
              "completed_at": "2026-12-10T02:48:44Z"
            },
            {
              "name": "Run npm ci --include=dev --no-audit --no-fund",
              "status": "completed",
              "conclusion": "success",
              "number": 4,
              "started_at": "2026-12-10T02:48:44Z",
              "completed_at": "2026-12-10T02:48:57Z"
            },
            {
              "name": "Bounded derived research and temporary link due-only expiry",
              "status": "completed",
              "conclusion": "success",
              "number": 5,
              "started_at": "2026-12-10T02:48:57Z",
              "completed_at": "2026-12-10T02:48:59Z"
            },
            {
              "name": "Post Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 9,
              "started_at": "2026-12-10T02:48:59Z",
              "completed_at": "2026-12-10T02:48:59Z"
            },
            {
              "name": "Post Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 10,
              "started_at": "2026-12-10T02:48:59Z",
              "completed_at": "2026-12-10T02:48:59Z"
            },
            {
              "name": "Complete job",
              "status": "completed",
              "conclusion": "success",
              "number": 11,
              "started_at": "2026-12-10T02:48:59Z",
              "completed_at": "2026-12-10T02:48:59Z"
            }
          ]
        }
      ]
    },
    "log": "2026-12-10T02:47:41.1046448Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-10T02:47:40.054Z\",\"liveOriginals\":75,\"eligibleOriginals\":4,\"hardDueOriginals\":0,\"eligibleNextHour\":16,\"hardDueNextHour\":4,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-10T02:47:41.006Z\",\"liveOriginals\":71,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":16,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-480122f1-0100-4c58-8656-c5f5124404d1\",\"originalsCleared\":4,\"populationCleared\":325,\"tombstones\":329,\"remainingEligibleAtCutoff\":0,\"remainingHardDueAtCutoff\":0,\"earliestClearedHardDeadlineUtc\":\"2026-12-10T03:45:05.962272+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-10T02:47:41.006Z\",\"deadlineEvidenceHold\":false}],\"deadlineEvidenceHold\":false,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"315693d7d48155405a7675c14086255e2e3804e0\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-10T02:47:42.1678581Z {\"before\":{\"observedAtUtc\":\"2026-12-10T02:47:41.25575+00:00\",\"duePackets\":19,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":10,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-10T02:47:42.073034+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":10,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-21bfd4e3-4b15-4610-a35f-e44ca3cd207c\",\"observedAtUtc\":\"2026-12-10T02:47:41.568891+00:00\",\"packets\":19,\"indexRevisions\":0,\"earlierIndexRevisionsRetired\":0,\"claimsPreserved\":10,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":19,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"315693d7d48155405a7675c14086255e2e3804e0\"}\n2026-12-10T02:47:42.2354700Z ##[error]Process completed with exit code 2."
  },
  {
    "run": {
      "id": 48496274187,
      "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
      "head_branch": "main",
      "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
      "display_title": "Phase5 primary FIDS expiry (STOP default, no provider)",
      "event": "schedule",
      "run_attempt": 1,
      "status": "completed",
      "conclusion": "failure",
      "created_at": "2026-12-10T07:31:00Z"
    },
    "jobs": {
      "total_count": 2,
      "jobs": [
        {
          "id": 148979246608,
          "name": "phase7-expiry",
          "run_id": 48496274187,
          "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
          "run_attempt": 1,
          "status": "completed",
          "conclusion": "success",
          "started_at": "2026-12-10T07:31:05Z",
          "completed_at": "2026-12-10T07:31:32Z",
          "steps": [
            {
              "name": "Set up job",
              "status": "completed",
              "conclusion": "success",
              "number": 1,
              "started_at": "2026-12-10T07:31:06Z",
              "completed_at": "2026-12-10T07:31:07Z"
            },
            {
              "name": "Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 2,
              "started_at": "2026-12-10T07:31:07Z",
              "completed_at": "2026-12-10T07:31:09Z"
            },
            {
              "name": "Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 3,
              "started_at": "2026-12-10T07:31:09Z",
              "completed_at": "2026-12-10T07:31:16Z"
            },
            {
              "name": "Run npm ci --include=dev --no-audit --no-fund",
              "status": "completed",
              "conclusion": "success",
              "number": 4,
              "started_at": "2026-12-10T07:31:16Z",
              "completed_at": "2026-12-10T07:31:28Z"
            },
            {
              "name": "Bounded derived research and temporary link due-only expiry",
              "status": "completed",
              "conclusion": "success",
              "number": 5,
              "started_at": "2026-12-10T07:31:28Z",
              "completed_at": "2026-12-10T07:31:30Z"
            },
            {
              "name": "Post Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 9,
              "started_at": "2026-12-10T07:31:30Z",
              "completed_at": "2026-12-10T07:31:30Z"
            },
            {
              "name": "Post Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 10,
              "started_at": "2026-12-10T07:31:30Z",
              "completed_at": "2026-12-10T07:31:30Z"
            },
            {
              "name": "Complete job",
              "status": "completed",
              "conclusion": "success",
              "number": 11,
              "started_at": "2026-12-10T07:31:30Z",
              "completed_at": "2026-12-10T07:31:30Z"
            }
          ]
        },
        {
          "id": 148979247993,
          "name": "primary-fids-expiry",
          "run_id": 48496274187,
          "head_sha": "315693d7d48155405a7675c14086255e2e3804e0",
          "run_attempt": 1,
          "status": "completed",
          "conclusion": "failure",
          "started_at": "2026-12-10T07:31:05Z",
          "completed_at": "2026-12-10T07:31:36Z",
          "steps": [
            {
              "name": "Set up job",
              "status": "completed",
              "conclusion": "success",
              "number": 1,
              "started_at": "2026-12-10T07:31:06Z",
              "completed_at": "2026-12-10T07:31:07Z"
            },
            {
              "name": "Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 2,
              "started_at": "2026-12-10T07:31:07Z",
              "completed_at": "2026-12-10T07:31:10Z"
            },
            {
              "name": "Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 3,
              "started_at": "2026-12-10T07:31:10Z",
              "completed_at": "2026-12-10T07:31:17Z"
            },
            {
              "name": "Run npm ci --include=dev --no-audit --no-fund",
              "status": "completed",
              "conclusion": "success",
              "number": 4,
              "started_at": "2026-12-10T07:31:17Z",
              "completed_at": "2026-12-10T07:31:30Z"
            },
            {
              "name": "Verify exact main and execute only bounded primary FIDS expiry",
              "status": "completed",
              "conclusion": "failure",
              "number": 5,
              "started_at": "2026-12-10T07:31:30Z",
              "completed_at": "2026-12-10T07:31:34Z"
            },
            {
              "name": "Post Run actions/setup-node@v4",
              "status": "completed",
              "conclusion": "skipped",
              "number": 9,
              "started_at": "2026-12-10T07:31:34Z",
              "completed_at": "2026-12-10T07:31:34Z"
            },
            {
              "name": "Post Run actions/checkout@v4",
              "status": "completed",
              "conclusion": "success",
              "number": 10,
              "started_at": "2026-12-10T07:31:34Z",
              "completed_at": "2026-12-10T07:31:34Z"
            },
            {
              "name": "Complete job",
              "status": "completed",
              "conclusion": "success",
              "number": 11,
              "started_at": "2026-12-10T07:31:34Z",
              "completed_at": "2026-12-10T07:31:34Z"
            }
          ]
        }
      ]
    },
    "log": "2026-12-10T07:31:34.5429508Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-10T07:31:32.106Z\",\"liveOriginals\":87,\"eligibleOriginals\":52,\"hardDueOriginals\":52,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-10T07:31:34.458Z\",\"liveOriginals\":35,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-65783ba0-41ee-48d0-9975-73c62e8b13c0\",\"originalsCleared\":32,\"populationCleared\":2600,\"tombstones\":2632,\"remainingEligibleAtCutoff\":20,\"remainingHardDueAtCutoff\":20,\"earliestClearedHardDeadlineUtc\":\"2026-12-10T04:00:01.551289+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-10T07:31:33.538Z\",\"deadlineEvidenceHold\":true},{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-1d957b93-6058-4bb8-89e5-335263288572\",\"originalsCleared\":20,\"populationCleared\":1625,\"tombstones\":1645,\"remainingEligibleAtCutoff\":0,\"remainingHardDueAtCutoff\":0,\"earliestClearedHardDeadlineUtc\":\"2026-12-10T06:00:05.374047+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-10T07:31:34.458Z\",\"deadlineEvidenceHold\":true}],\"deadlineEvidenceHold\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"315693d7d48155405a7675c14086255e2e3804e0\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-10T07:31:34.5438449Z {\"status\":\"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD\",\"providerCalls\":0,\"phase6PaidGo\":false}\n2026-12-10T07:31:34.5997133Z ##[error]Process completed with exit code 2."
  }
];

test("Dec10 on-time primary plus late private, and late primary plus explicit private skip both permit only the next fresh sweep",()=>{
 for(const f of dec10RecoveryFixtures){
  const q=verifyLatePrivateExpiryRecovery(f.run,f.jobs,f.log,f.run.head_sha,Date.parse("2026-12-10T08:25:00.000Z"));
  assert.equal(q.cleanupReadbackVerified,true);
  assert.equal(q.deadlineIncidentPreserved,true);
  assert.equal(q.retentionDeadlineGuaranteed,false);
  assert.equal(f.run.conclusion,"failure");
  if(f.run.id===48496274187){assert.equal(q.privateExpirySkippedAfterPrimaryDeadlineIncident,true);assert.equal(q.fullRetentionCleanupVerified,false);}
 }
});
test("Dec10 positive primary sweep proof refuses uncertain or inconsistent receipts",()=>{
 for(const f of dec10RecoveryFixtures){
  for(const [a,b] of [
   ['"commitAck":true','"commitAck":false'],['"independentReadback":true','"independentReadback":false'],
   ['"remainingEligibleAtCutoff":0','"remainingEligibleAtCutoff":1'],['"deletionStopUnresolved":false','"deletionStopUnresolved":true'],
   ['"originalsCleared":'+(f.run.id===48459154096?4:32),'"originalsCleared":33'],
   ['"databaseWritesPossible":true','"databaseWritesPossible":false'],
   ['"deadlineEvidenceHold":'+(f.run.id===48459154096?'false':'true'),'"deadlineEvidenceHold":'+(f.run.id===48459154096?'true':'false')],
   ['exit code 2.','exit code 1.']
  ]){
   const changed=f.log.replace(a,b);assert.notEqual(changed,f.log);
   assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,changed,f.run.head_sha,Date.parse("2026-12-10T08:25:00.000Z")),/HOLD_FULL_RETENTION_RECOVERY_/);
  }
 }
});

// Actual aggregate-only incident 48730919838; no source content or credentials.
const uv007ExpiryReceipt={
  "run": {
    "id": 48730919838,
    "head_sha": "ab2f162828691adc5a2e7a9ebe8a4573f9a5e2df",
    "head_branch": "main",
    "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
    "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
    "event": "workflow_dispatch",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "failure",
    "created_at": "2026-12-11T06:46:15Z"
  },
  "jobs": {
    "total_count": 2,
    "jobs": [
      {
        "id": 149799771480,
        "name": "primary-fids-expiry",
        "run_id": 48730919838,
        "head_sha": "ab2f162828691adc5a2e7a9ebe8a4573f9a5e2df",
        "run_attempt": 1,
        "status": "completed",
        "conclusion": "failure",
        "started_at": "2026-12-11T06:46:18Z",
        "completed_at": "2026-12-11T06:46:46Z",
        "steps": [
          {
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "number": 1,
            "started_at": "2026-12-11T06:46:19Z",
            "completed_at": "2026-12-11T06:46:20Z"
          },
          {
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 2,
            "started_at": "2026-12-11T06:46:20Z",
            "completed_at": "2026-12-11T06:46:22Z"
          },
          {
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 3,
            "started_at": "2026-12-11T06:46:22Z",
            "completed_at": "2026-12-11T06:46:27Z"
          },
          {
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "number": 4,
            "started_at": "2026-12-11T06:46:27Z",
            "completed_at": "2026-12-11T06:46:40Z"
          },
          {
            "name": "Verify exact main and execute only bounded primary FIDS expiry",
            "status": "completed",
            "conclusion": "failure",
            "number": 5,
            "started_at": "2026-12-11T06:46:40Z",
            "completed_at": "2026-12-11T06:46:45Z"
          },
          {
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "skipped",
            "number": 9,
            "started_at": "2026-12-11T06:46:45Z",
            "completed_at": "2026-12-11T06:46:45Z"
          },
          {
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 10,
            "started_at": "2026-12-11T06:46:45Z",
            "completed_at": "2026-12-11T06:46:45Z"
          },
          {
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "number": 11,
            "started_at": "2026-12-11T06:46:45Z",
            "completed_at": "2026-12-11T06:46:45Z"
          }
        ]
      },
      {
        "id": 149799772038,
        "name": "phase7-expiry",
        "run_id": 48730919838,
        "head_sha": "ab2f162828691adc5a2e7a9ebe8a4573f9a5e2df",
        "run_attempt": 1,
        "status": "completed",
        "conclusion": "success",
        "started_at": "2026-12-11T06:46:19Z",
        "completed_at": "2026-12-11T06:46:49Z",
        "steps": [
          {
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "number": 1,
            "started_at": "2026-12-11T06:46:20Z",
            "completed_at": "2026-12-11T06:46:20Z"
          },
          {
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 2,
            "started_at": "2026-12-11T06:46:20Z",
            "completed_at": "2026-12-11T06:46:24Z"
          },
          {
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 3,
            "started_at": "2026-12-11T06:46:24Z",
            "completed_at": "2026-12-11T06:46:30Z"
          },
          {
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "number": 4,
            "started_at": "2026-12-11T06:46:30Z",
            "completed_at": "2026-12-11T06:46:42Z"
          },
          {
            "name": "Bounded derived research and temporary link due-only expiry",
            "status": "completed",
            "conclusion": "success",
            "number": 5,
            "started_at": "2026-12-11T06:46:42Z",
            "completed_at": "2026-12-11T06:46:46Z"
          },
          {
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 9,
            "started_at": "2026-12-11T06:46:46Z",
            "completed_at": "2026-12-11T06:46:46Z"
          },
          {
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "number": 10,
            "started_at": "2026-12-11T06:46:46Z",
            "completed_at": "2026-12-11T06:46:46Z"
          },
          {
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "number": 11,
            "started_at": "2026-12-11T06:46:46Z",
            "completed_at": "2026-12-11T06:46:47Z"
          }
        ]
      }
    ]
  },
  "log": "2026-12-11T06:46:44.8018605Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-11T06:46:43.417Z\",\"liveOriginals\":18,\"eligibleOriginals\":3,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":3,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-11T06:46:44.776Z\",\"liveOriginals\":15,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-716a9f35-b51a-42a4-b6d6-f61621f655d6\",\"originalsCleared\":3,\"populationCleared\":205,\"tombstones\":208,\"remainingEligibleAtCutoff\":0,\"remainingHardDueAtCutoff\":0,\"earliestClearedHardDeadlineUtc\":\"2026-12-11T07:45:02.293853+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-11T06:46:44.776Z\",\"deadlineEvidenceHold\":false}],\"deadlineEvidenceHold\":false,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"ab2f162828691adc5a2e7a9ebe8a4573f9a5e2df\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-11T06:46:45.1897472Z {\"before\":{\"observedAtUtc\":\"2026-12-11T06:46:44.832417+00:00\",\"duePackets\":16,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":11,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-11T06:46:45.166696+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":11,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-5ebd8b79-de20-4a80-828a-33fa1f647e5b\",\"observedAtUtc\":\"2026-12-11T06:46:45.030777+00:00\",\"packets\":16,\"indexRevisions\":0,\"earlierIndexRevisionsRetired\":0,\"claimsPreserved\":11,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":16,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"ab2f162828691adc5a2e7a9ebe8a4573f9a5e2df\"}\n2026-12-11T06:46:45.2091199Z ##[error]Process completed with exit code 2."
};
const uv007ExpiryNow=Date.parse("2026-12-11T06:48:00.000Z");
test("F015/T147 V0107 early eligible originals may reach their hard deadline next hour",()=>{
 const f=uv007ExpiryReceipt;
 const verified=verifyLatePrivateExpiryRecovery(f.run,f.jobs,f.log,f.run.head_sha,uv007ExpiryNow);
 assert.equal(verified.priorRunId,48730919838);
 assert.equal(verified.cleanupReadbackVerified,true);
 assert.equal(verified.deadlineIncidentPreserved,true);
 assert.equal(verified.retentionDeadlineGuaranteed,false);
 assert.equal(f.run.conclusion,"failure");
});
test("F015/T147 cumulative expiry buckets reject impossible counts and uncertain cleanup",()=>{
 const f=uv007ExpiryReceipt;
 for(const change of [v=>v.before.hardDueNextHour=4,v=>v.before.eligibleNextHour=19,
  v=>v.before.hardDueOriginals=4,v=>v.receipts[0].commitAck=false,v=>v.after.eligibleOriginals=1]){
  let changed=false;
  const log=f.log.split("\n").map(line=>{
   if(changed||!line.includes('"status":"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED"'))return line;
   const i=line.indexOf("{");const v=JSON.parse(line.slice(i));change(v);changed=true;
   return line.slice(0,i)+JSON.stringify(v);
  }).join("\n");
  assert.equal(changed,true);assert.notEqual(log,f.log);
  assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log,f.run.head_sha,uv007ExpiryNow),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
});

// Synthetic prospective UV011 compatibility fixtures, derived from the
// actual historical primary receipt only. They are not actual private work.
test("UV011 retained primary failure and separately verified private continuation",()=>{
 const f=dec10RecoveryFixtures.find(x=>x.run.id===48496274187);
 const at="2026-12-10T07:31:34.550Z";
 const before={observedAtUtc:at,duePackets:0,dueIndexes:0,expiredHeads:0,foreignDuePackets:0,foreignDueIndexes:0,claims:10,dueOperationalMetadataPackets:0,deletionStopUnresolved:false};
 const marker={status:"PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED",providerCalls:0,phase6PaidGo:false};
 const p={before,after:{...before},dueOperationalMetadataPackets:0,deadlineDueObservedAtInitialRead:false,deadlineDueObservedDuringSweep:false,providerCalls:0,backupOrPitrVerified:false,completeRetentionDeploymentVerified:false,phase6PaidGo:false,status:"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED",receipts:[],databaseWritesPossible:false,reviewedMainSha:f.run.head_sha};
 const work=structuredClone(p);work.before.duePackets=2;work.deadlineDueObservedAtInitialRead=true;work.deadlineDueObservedDuringSweep=true;work.databaseWritesPossible=true;work.after.observedAtUtc="2026-12-10T07:31:34.570Z";
 work.receipts=[{runId:"P6-PRIVATE-SWEEP-00000000-0000-4000-8000-000000000001",observedAtUtc:"2026-12-10T07:31:34.560Z",packets:2,indexRevisions:0,earlierIndexRevisionsRetired:0,claimsPreserved:10,remainingDuePackets:0,remainingExpiredHeads:0,hardDueAtSweep:2,commitAck:true,independentAggregateReceiptVerified:true}];
 const metadata=structuredClone(work);metadata.before.dueOperationalMetadataPackets=2;metadata.dueOperationalMetadataPackets=2;metadata.deadlineDueObservedAtInitialRead=false;metadata.deadlineDueObservedDuringSweep=false;metadata.receipts[0].hardDueAtSweep=0;
 const log=(m,q)=>f.log.split("\n").map(line=>line.includes('"status":"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD"')?
  "2026-12-10T07:31:34.549Z "+JSON.stringify(m)+"\n2026-12-10T07:31:34.580Z "+JSON.stringify(q):line).join("\n");
 const run=(m,q)=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log(m,q),f.run.head_sha,Date.parse("2026-12-10T08:25:00.000Z"));
 for(const q of [p,work,metadata,...[p,work,metadata].map(x=>({...x,deadlineDueObservedAtReadback:false}))]){
  const x=run(marker,q);assert.equal(x.privateExpiryContinuedAfterPrimaryDeadlineIncident,true);assert.equal(x.fullRetentionCleanupVerified,true);assert.equal(x.deadlineIncidentPreserved,true);assert.equal(x.retentionDeadlineGuaranteed,false);assert.equal(f.run.conclusion,"failure");
 }
 for(const [m,q] of [[{...marker,providerCalls:1},p],[{...marker,status:"UNREVIEWED"},p],[{...marker,extra:"unexpected"},p],[marker,{...p,databaseWritesPossible:true}],[marker,{...p,deadlineDueObservedAtReadback:true}],[marker,{...p,after:{...p.after,deletionStopUnresolved:true}}],[marker,{...p,before:{...p.before,duePackets:1}}],[marker,{...p,reviewedMainSha:"a".repeat(40)}],[marker,{...work,receipts:[{...work.receipts[0],commitAck:false}]}],[marker,{...work,receipts:[{...work.receipts[0],independentAggregateReceiptVerified:false}]}],[marker,{...work,after:{...work.after,duePackets:1}}],[marker,{...work,deadlineDueObservedDuringSweep:false}]]){
  assert.throws(()=>run(m,q),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
 assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log(marker,p).split("\n").filter(x=>!x.includes("PRIVATE_FRESH_DUE_ONLY_ALLOWED")).join("\n"),f.run.head_sha,Date.parse("2026-12-10T08:25:00.000Z")),/HOLD_FULL_RETENTION_RECOVERY_/);
});

// Current target adds one typed readback flag (observed UV017 run 48944610861).
// Historical failed-run fixtures remain immutable. These are synthetic shape
// compatibility checks, not proof that this particular failure recurred.
test("F015 current target readback flag does not block verified continuation or erase incidents",()=>{
 for(const flag of [false,true]){
  const f=clone(observed);f.private.deadlineDueObservedAtReadback=flag;
  const receipt=review(f);assert.equal(receipt.cleanupReadbackVerified,true);
  assert.equal(receipt.deadlineIncidentPreserved,true);assert.equal(receipt.retentionDeadlineGuaranteed,false);
 }
 for(const value of [null,"false",0,{}]){
  const f=clone(observed);f.private.deadlineDueObservedAtReadback=value;
  assert.throws(()=>review(f),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
 const extra=clone(observed);extra.private.deadlineDueObservedAtReadback=false;extra.private.unreviewed=true;
 assert.throws(()=>review(extra),/HOLD_FULL_RETENTION_RECOVERY_/);
 const unknown=clone(observed);unknown.private.deadlineDueObservedAtReadback=true;unknown.private.receipts[1].commitAck=false;
 assert.throws(()=>review(unknown),/HOLD_FULL_RETENTION_RECOVERY_/);
 const metadata=clone(observed);
 metadata.private.before.dueOperationalMetadataPackets=204;metadata.private.dueOperationalMetadataPackets=204;
 metadata.private.before.dueIndexes=0;metadata.private.before.expiredHeads=0;
 metadata.private.deadlineDueObservedAtInitialRead=false;metadata.private.deadlineDueObservedDuringSweep=false;
 metadata.private.receipts[0].indexRevisions=0;
 metadata.private.receipts.forEach(r=>r.hardDueAtSweep=0);
 metadata.private.deadlineDueObservedAtReadback=false;
 assert.throws(()=>review(metadata),/HOLD_FULL_RETENTION_RECOVERY_/);
 // A hard-due intermediate readback followed by another acknowledged
 // sweep is a distinct incident even with no hard rows at sweep clocks.
 metadata.private.deadlineDueObservedAtReadback=true;
 assert.equal(review(metadata).deadlineIncidentPreserved,true);
 const one=clone(metadata);one.private.before.duePackets=128;one.private.before.dueOperationalMetadataPackets=128;
 one.private.dueOperationalMetadataPackets=128;one.private.receipts=one.private.receipts.slice(0,1);
 one.private.receipts[0].remainingDuePackets=0;
 assert.throws(()=>review(one),/HOLD_FULL_RETENTION_RECOVERY_/);
});


test("F015/F034/F041 W067/H067 I258/T255: modern acknowledged empty sweep after accounted cleanup does not suppress next fresh due-only dispatch",()=>{
 const f=clone(observed);f.private.deadlineDueObservedAtReadback=true;
 const empty={...f.private.receipts[1],runId:"P6-PRIVATE-SWEEP-00000000-0000-4000-8000-000000000031",
  observedAtUtc:"2026-11-28T16:34:57.680Z",packets:0,indexRevisions:0,hardDueAtSweep:0,
  remainingDuePackets:0,remainingExpiredHeads:0,independentAggregateReceiptVerified:false};
 const fresh={...f.private.receipts[1],runId:"P6-PRIVATE-SWEEP-00000000-0000-4000-8000-000000000032",
  observedAtUtc:"2026-11-28T16:34:57.720Z",packets:1,hardDueAtSweep:1};
 f.private.receipts.push(empty,fresh);
 const ok=review(f);assert.equal(ok.cleanupReadbackVerified,true);assert.equal(ok.deadlineIncidentPreserved,true);assert.equal(ok.retentionDeadlineGuaranteed,false);
 const end=clone(f);end.private.receipts.pop();assert.equal(review(end).cleanupReadbackVerified,true);
 for(const mutate of [
  x=>delete x.private.deadlineDueObservedAtReadback,
  x=>x.private.receipts[2].commitAck=false,
  x=>x.private.receipts[2].independentAggregateReceiptVerified=true,
  x=>x.private.receipts[2].remainingDuePackets=1,
  x=>x.private.receipts[2].remainingExpiredHeads=1,
  x=>x.private.receipts[2].hardDueAtSweep=1,
  x=>x.private.receipts[2].observedAtUtc=x.private.receipts[1].observedAtUtc,
  x=>x.private.receipts[3].observedAtUtc=x.private.receipts[2].observedAtUtc,
  x=>x.private.receipts[1].remainingDuePackets=1,
  x=>x.private.receipts[1].remainingExpiredHeads=1,
  x=>x.private.receipts[1].packets=74,
  x=>x.private.receipts[0].indexRevisions=0,
  x=>x.private.receipts[2].runId=x.private.receipts[1].runId,
  x=>x.private.receipts[3]={...x.private.receipts[2],runId:fresh.runId,observedAtUtc:fresh.observedAtUtc},
  x=>x.private.receipts.splice(1,1),
  x=>x.private.receipts[2].extra="unreviewed"
 ]){
  const bad=clone(f);mutate(bad);assert.throws(()=>review(bad),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
});


// Actual UV019 2026-12-13 production metadata and two aggregate receipt
// records only, from run 49066026575. No provider contents or credentials.
const uv019Dec13RetentionIncident={
  "run": {
    "id": 49066026575,
    "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
    "head_branch": "main",
    "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
    "event": "workflow_dispatch",
    "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "failure",
    "created_at": "2026-12-13T04:19:38Z"
  },
  "jobs": {
    "total_count": 2,
    "jobs": [
      {
        "id": 150928442193,
        "run_id": 49066026575,
        "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
        "run_attempt": 1,
        "name": "phase7-expiry",
        "status": "completed",
        "conclusion": "success",
        "started_at": "2026-12-13T04:19:41Z",
        "completed_at": "2026-12-13T04:20:07Z",
        "steps": [
          {
            "number": 1,
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:42Z",
            "completed_at": "2026-12-13T04:19:43Z"
          },
          {
            "number": 2,
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:43Z",
            "completed_at": "2026-12-13T04:19:45Z"
          },
          {
            "number": 3,
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:45Z",
            "completed_at": "2026-12-13T04:19:50Z"
          },
          {
            "number": 4,
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:50Z",
            "completed_at": "2026-12-13T04:20:04Z"
          },
          {
            "number": 5,
            "name": "Bounded derived research and temporary link due-only expiry",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:04Z",
            "completed_at": "2026-12-13T04:20:05Z"
          },
          {
            "number": 9,
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:05Z",
            "completed_at": "2026-12-13T04:20:05Z"
          },
          {
            "number": 10,
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:05Z",
            "completed_at": "2026-12-13T04:20:05Z"
          },
          {
            "number": 11,
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:05Z",
            "completed_at": "2026-12-13T04:20:05Z"
          }
        ]
      },
      {
        "id": 150928442455,
        "run_id": 49066026575,
        "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
        "run_attempt": 1,
        "name": "primary-fids-expiry",
        "status": "completed",
        "conclusion": "failure",
        "started_at": "2026-12-13T04:19:42Z",
        "completed_at": "2026-12-13T04:20:09Z",
        "steps": [
          {
            "number": 1,
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:43Z",
            "completed_at": "2026-12-13T04:19:45Z"
          },
          {
            "number": 2,
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:45Z",
            "completed_at": "2026-12-13T04:19:49Z"
          },
          {
            "number": 3,
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:49Z",
            "completed_at": "2026-12-13T04:19:56Z"
          },
          {
            "number": 4,
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:19:56Z",
            "completed_at": "2026-12-13T04:20:03Z"
          },
          {
            "number": 5,
            "name": "Verify exact main and execute only bounded primary FIDS expiry",
            "status": "completed",
            "conclusion": "failure",
            "started_at": "2026-12-13T04:20:03Z",
            "completed_at": "2026-12-13T04:20:07Z"
          },
          {
            "number": 9,
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "skipped",
            "started_at": "2026-12-13T04:20:07Z",
            "completed_at": "2026-12-13T04:20:07Z"
          },
          {
            "number": 10,
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:07Z",
            "completed_at": "2026-12-13T04:20:07Z"
          },
          {
            "number": 11,
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T04:20:07Z",
            "completed_at": "2026-12-13T04:20:07Z"
          }
        ]
      }
    ]
  },
  "log": "2026-12-13T04:20:05.9376931Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-13T04:20:05.575Z\",\"liveOriginals\":52,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":6,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-13T04:20:05.575Z\",\"liveOriginals\":52,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":6,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[],\"deadlineEvidenceHold\":false,\"databaseWritesPossible\":false,\"reviewedMainSha\":\"2b0bfc93f010cb2ce7165c924be7af9688204b4d\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-13T04:20:06.9921124Z {\"before\":{\"observedAtUtc\":\"2026-12-13T04:20:06.082526+00:00\",\"duePackets\":3,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":12,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-13T04:20:06.903839+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":12,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-8e819b17-9a58-44f2-a6f6-d1f26dcc5577\",\"observedAtUtc\":\"2026-12-13T04:20:06.424518+00:00\",\"packets\":3,\"indexRevisions\":0,\"earlierIndexRevisionsRetired\":0,\"claimsPreserved\":12,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":3,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedAtReadback\":false,\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"2b0bfc93f010cb2ce7165c924be7af9688204b4d\"}\n2026-12-13T04:20:07.0526521Z ##[error]Process completed with exit code 2."
};
test("F015/W067/H067 T255: actual UV019 three-packet late cleanup permits only future due-only recovery",()=>{
 const f=structuredClone(uv019Dec13RetentionIncident),now=Date.parse("2026-12-13T10:31:20.580Z");
 const verify=x=>verifyLatePrivateExpiryRecovery(x.run,x.jobs,x.log,x.run.head_sha,now);
 const r=verify(f);assert.equal(r.priorRunId,49066026575);assert.equal(r.cleanupReadbackVerified,true);assert.equal(r.deadlineIncidentPreserved,true);assert.equal(r.retentionDeadlineGuaranteed,false);assert.equal(f.run.conclusion,"failure");
 for(const change of [p=>p.after.duePackets=1,p=>p.after.deletionStopUnresolved=true,p=>p.receipts[0].commitAck=false,p=>p.receipts[0].independentAggregateReceiptVerified=false,p=>p.receipts[0].packets=2,p=>p.deadlineDueObservedAtInitialRead=false,p=>p.deadlineDueObservedDuringSweep=false,p=>p.deadlineDueObservedAtReadback="false",p=>p.before.foreignDuePackets=1]){
  const x=structuredClone(f);const lines=x.log.split("\n");const i=lines[1].indexOf("{"),p=JSON.parse(lines[1].slice(i));change(p);lines[1]=lines[1].slice(0,i)+JSON.stringify(p);x.log=lines.join("\n");
  assert.throws(()=>verify(x),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
});


// Synthetic two-batch primary backlog matching the owner's observed count of
// 40. Reuses the actual receipt envelope, not a claim of a new production run.
test("F015 W067/H067 T255: positive 32+8 primary accounting permits a verified empty continuation, never missing work",()=>{
 const f=structuredClone(uv019Dec13RetentionIncident),lines=f.log.split("\n"),at=lines[0].indexOf("{");
 const p=JSON.parse(lines[0].slice(at));
 p.before={...p.before,liveOriginals:44,eligibleOriginals:40,hardDueOriginals:40,eligibleNextHour:4,hardDueNextHour:0};
 p.after={...p.before,observedAtUtc:"2026-12-13T04:20:05.800Z",liveOriginals:4,eligibleOriginals:0,hardDueOriginals:0};
 p.deadlineEvidenceHold=true;p.databaseWritesPossible=true;
 const batch=(i,count,left,clock)=>({runId:"P5-PRIMARY-FIDS-SWEEP-00000000-0000-4000-8000-00000000000"+i,originalsCleared:count,populationCleared:count,tombstones:count*2,remainingEligibleAtCutoff:left,remainingHardDueAtCutoff:left,earliestClearedHardDeadlineUtc:count?"2026-12-13T04:19:00.000Z":null,commitAck:true,independentReadback:true,readbackObservedAtUtc:clock,deadlineEvidenceHold:count>0});
 p.receipts=[batch(1,32,8,"2026-12-13T04:20:05.650Z"),batch(2,8,0,"2026-12-13T04:20:05.730Z"),batch(3,0,0,p.after.observedAtUtc)];
 const marker='2026-12-13T04:20:06.0000000Z '+JSON.stringify({status:"PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED",providerCalls:0,phase6PaidGo:false});
 const verify=x=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,[lines[0].slice(0,at)+JSON.stringify(x),marker,lines[1],lines[2]].join("\n"),f.run.head_sha,Date.parse("2026-12-13T11:02:00.000Z"));
 const out=verify(p);assert.equal(out.cleanupReadbackVerified,true);assert.equal(out.deadlineIncidentPreserved,true);assert.equal(out.retentionDeadlineGuaranteed,false);
 for(const mutate of [x=>x.receipts.splice(1,1),x=>x.receipts.unshift(x.receipts.pop()),x=>x.receipts[2].commitAck=false,x=>x.receipts[2].independentReadback=false,x=>x.receipts[2].populationCleared=1,x=>x.receipts[2].remainingEligibleAtCutoff=1,x=>x.receipts[2].readbackObservedAtUtc=x.receipts[1].readbackObservedAtUtc,x=>x.receipts[2].earliestClearedHardDeadlineUtc=x.receipts[1].earliestClearedHardDeadlineUtc,x=>x.receipts[2].deadlineEvidenceHold=true,x=>x.after.liveOriginals=3]){
  const bad=structuredClone(p);mutate(bad);assert.throws(()=>verify(bad),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
});

// Actual aggregate-only incident: owner dispatch 49101897398, Dec 13 11:31 UTC.
// No source payload, identifiers of flights, credentials, or DB mutation.
const uv019Dec13FullRecoveryIncident={
  "run": {
    "id": 49101897398,
    "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
    "head_branch": "main",
    "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
    "event": "workflow_dispatch",
    "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "failure",
    "created_at": "2026-12-13T11:06:41Z"
  },
  "jobs": {
    "total_count": 2,
    "jobs": [
      {
        "id": 151041711343,
        "run_id": 49101897398,
        "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
        "run_attempt": 1,
        "name": "primary-fids-expiry",
        "status": "completed",
        "conclusion": "failure",
        "started_at": "2026-12-13T11:30:49Z",
        "completed_at": "2026-12-13T11:31:22Z",
        "steps": [
          {
            "number": 1,
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:30:50Z",
            "completed_at": "2026-12-13T11:30:51Z"
          },
          {
            "number": 2,
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:30:51Z",
            "completed_at": "2026-12-13T11:30:54Z"
          },
          {
            "number": 3,
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:30:54Z",
            "completed_at": "2026-12-13T11:31:01Z"
          },
          {
            "number": 4,
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:01Z",
            "completed_at": "2026-12-13T11:31:12Z"
          },
          {
            "number": 5,
            "name": "Verify exact main and execute only bounded primary FIDS expiry",
            "status": "completed",
            "conclusion": "failure",
            "started_at": "2026-12-13T11:31:12Z",
            "completed_at": "2026-12-13T11:31:19Z"
          },
          {
            "number": 9,
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "skipped",
            "started_at": "2026-12-13T11:31:19Z",
            "completed_at": "2026-12-13T11:31:19Z"
          },
          {
            "number": 10,
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:19Z",
            "completed_at": "2026-12-13T11:31:19Z"
          },
          {
            "number": 11,
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:19Z",
            "completed_at": "2026-12-13T11:31:19Z"
          }
        ]
      },
      {
        "id": 151041711514,
        "run_id": 49101897398,
        "head_sha": "2b0bfc93f010cb2ce7165c924be7af9688204b4d",
        "run_attempt": 1,
        "name": "phase7-expiry",
        "status": "completed",
        "conclusion": "success",
        "started_at": "2026-12-13T11:31:03Z",
        "completed_at": "2026-12-13T11:31:28Z",
        "steps": [
          {
            "number": 1,
            "name": "Set up job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:04Z",
            "completed_at": "2026-12-13T11:31:05Z"
          },
          {
            "number": 2,
            "name": "Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:05Z",
            "completed_at": "2026-12-13T11:31:09Z"
          },
          {
            "number": 3,
            "name": "Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:09Z",
            "completed_at": "2026-12-13T11:31:14Z"
          },
          {
            "number": 4,
            "name": "Run npm ci --include=dev --no-audit --no-fund",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:14Z",
            "completed_at": "2026-12-13T11:31:24Z"
          },
          {
            "number": 5,
            "name": "Bounded derived research and temporary link due-only expiry",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:24Z",
            "completed_at": "2026-12-13T11:31:26Z"
          },
          {
            "number": 9,
            "name": "Post Run actions/setup-node@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:26Z",
            "completed_at": "2026-12-13T11:31:26Z"
          },
          {
            "number": 10,
            "name": "Post Run actions/checkout@v4",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:26Z",
            "completed_at": "2026-12-13T11:31:27Z"
          },
          {
            "number": 11,
            "name": "Complete job",
            "status": "completed",
            "conclusion": "success",
            "started_at": "2026-12-13T11:31:27Z",
            "completed_at": "2026-12-13T11:31:27Z"
          }
        ]
      }
    ]
  },
  "log": "2026-12-13T11:31:18.1470688Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-13T11:31:14.850Z\",\"liveOriginals\":52,\"eligibleOriginals\":52,\"hardDueOriginals\":44,\"eligibleNextHour\":0,\"hardDueNextHour\":8,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-13T11:31:18.044Z\",\"liveOriginals\":0,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-e60fbc46-3a03-4691-a29d-7e1d6690b27e\",\"originalsCleared\":32,\"populationCleared\":1392,\"tombstones\":1424,\"remainingEligibleAtCutoff\":20,\"remainingHardDueAtCutoff\":12,\"earliestClearedHardDeadlineUtc\":\"2026-12-13T05:45:23.768368+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-13T11:31:16.954Z\",\"deadlineEvidenceHold\":true},{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-b99de8c0-ceb6-444a-af7c-1b1f377cc386\",\"originalsCleared\":20,\"populationCleared\":863,\"tombstones\":883,\"remainingEligibleAtCutoff\":0,\"remainingHardDueAtCutoff\":0,\"earliestClearedHardDeadlineUtc\":\"2026-12-13T10:15:19.727798+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-13T11:31:18.044Z\",\"deadlineEvidenceHold\":true}],\"deadlineEvidenceHold\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"2b0bfc93f010cb2ce7165c924be7af9688204b4d\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-13T11:31:18.1477166Z {\"status\":\"PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED\",\"providerCalls\":0,\"phase6PaidGo\":false}\n2026-12-13T11:31:19.2290996Z {\"before\":{\"observedAtUtc\":\"2026-12-13T11:31:18.299359+00:00\",\"duePackets\":96,\"dueIndexes\":14,\"expiredHeads\":1,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":13,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-13T11:31:19.127838+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":13,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-3917dc3b-d8dd-41d5-a98e-9e5c0bf905ac\",\"observedAtUtc\":\"2026-12-13T11:31:18.591412+00:00\",\"packets\":96,\"indexRevisions\":15,\"earlierIndexRevisionsRetired\":1,\"claimsPreserved\":13,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":110,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedAtReadback\":false,\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"2b0bfc93f010cb2ce7165c924be7af9688204b4d\"}\n2026-12-13T11:31:19.2973167Z ##[error]Process completed with exit code 2."
};

test("F015 W067/H067 T255: actual 52 primary, 96 private packets, 14 due index revisions clear; historic deadline remains failed",()=>{
 const f=uv019Dec13FullRecoveryIncident,now=Date.parse("2026-12-13T11:32:00Z");
 const verify=(log=f.log)=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log,f.run.head_sha,now);
 const out=verify();
 assert.equal(out.priorRunId,49101897398);
 assert.equal(out.cleanupReadbackVerified,true);
 assert.equal(out.deadlineIncidentPreserved,true);
 assert.equal(out.retentionDeadlineGuaranteed,false);
 const lines=f.log.split("\n"),parse=line=>JSON.parse(line.slice(line.indexOf("{")));
 const primary=parse(lines[0]),priv=parse(lines[2]);
 assert.equal(primary.receipts.reduce((n,x)=>n+x.originalsCleared,0),52);
 assert.equal(primary.before.hardDueOriginals,44);
 assert.equal(priv.receipts[0].packets,96);
 assert.equal(priv.receipts[0].indexRevisions-priv.receipts[0].earlierIndexRevisionsRetired,14);
 const changed=(i,mutate)=>{
  const copy=lines.slice(),row=parse(copy[i]);mutate(row);
  copy[i]=copy[i].slice(0,copy[i].indexOf("{"))+JSON.stringify(row);
  return copy.join("\n");
 };
 for(const mutate of [
  x=>x.receipts.pop(),
  x=>x.receipts[1].commitAck=false,
  x=>x.receipts[1].independentReadback=false,
  x=>x.receipts[1].earliestClearedHardDeadlineUtc=null,
  x=>x.after.liveOriginals=1,
  x=>x.after.deletionStopUnresolved=true,
  x=>x.deadlineEvidenceHold=false
 ])assert.throws(()=>verify(changed(0,mutate)),/HOLD_FULL_RETENTION_RECOVERY_/);
 for(const mutate of [
  x=>x.receipts[0].packets=95,
  x=>x.receipts[0].indexRevisions=14,
  x=>x.receipts[0].claimsPreserved=12,
  x=>x.receipts[0].hardDueAtSweep=109,
  x=>x.receipts[0].independentAggregateReceiptVerified=false,
  x=>x.after.duePackets=1,
  x=>x.after.deletionStopUnresolved=true,
  x=>x.deadlineDueObservedDuringSweep=false
 ])assert.throws(()=>verify(changed(2,mutate)),/HOLD_FULL_RETENTION_RECOVERY_/);
});

// Exact Dec14 UV020 aggregate receipts and terminal run/job metadata only.
const uv020FourPacketIncident={
 "run": {
  "id": 49240724150,
  "head_sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
  "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
  "head_branch": "main",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "failure",
  "event": "workflow_dispatch",
  "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
  "created_at": "2026-12-14T08:04:35Z"
 },
 "jobs": {
  "total_count": 2,
  "jobs": [
   {
    "id": 151486355134,
    "run_id": 49240724150,
    "head_sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "failure",
    "name": "primary-fids-expiry",
    "started_at": "2026-12-14T08:04:41Z",
    "completed_at": "2026-12-14T08:05:11Z",
    "steps": [
     {
      "number": 1,
      "name": "Set up job",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:04:41Z",
      "completed_at": "2026-12-14T08:04:43Z"
     },
     {
      "number": 2,
      "name": "Run actions/checkout@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:04:43Z",
      "completed_at": "2026-12-14T08:04:46Z"
     },
     {
      "number": 3,
      "name": "Run actions/setup-node@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:04:46Z",
      "completed_at": "2026-12-14T08:04:52Z"
     },
     {
      "number": 4,
      "name": "Run npm ci --include=dev --no-audit --no-fund",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:04:52Z",
      "completed_at": "2026-12-14T08:05:03Z"
     },
     {
      "number": 5,
      "name": "Verify exact main and execute only bounded primary FIDS expiry",
      "status": "completed",
      "conclusion": "failure",
      "started_at": "2026-12-14T08:05:03Z",
      "completed_at": "2026-12-14T08:05:09Z"
     },
     {
      "number": 9,
      "name": "Post Run actions/setup-node@v4",
      "status": "completed",
      "conclusion": "skipped",
      "started_at": "2026-12-14T08:05:09Z",
      "completed_at": "2026-12-14T08:05:09Z"
     },
     {
      "number": 10,
      "name": "Post Run actions/checkout@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:05:09Z",
      "completed_at": "2026-12-14T08:05:09Z"
     },
     {
      "number": 11,
      "name": "Complete job",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:05:09Z",
      "completed_at": "2026-12-14T08:05:09Z"
     }
    ]
   },
   {
    "id": 151486355704,
    "run_id": 49240724150,
    "head_sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "success",
    "name": "phase7-expiry",
    "started_at": "2026-12-14T08:04:41Z",
    "completed_at": "2026-12-14T08:05:09Z",
    "steps": [
     {
      "number": 1,
      "name": "Set up job",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:04:41Z",
      "completed_at": "2026-12-14T08:04:42Z"
     },
     {
      "number": 2,
      "name": "Run actions/checkout@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:04:42Z",
      "completed_at": "2026-12-14T08:04:45Z"
     },
     {
      "number": 3,
      "name": "Run actions/setup-node@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:04:45Z",
      "completed_at": "2026-12-14T08:04:50Z"
     },
     {
      "number": 4,
      "name": "Run npm ci --include=dev --no-audit --no-fund",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:04:50Z",
      "completed_at": "2026-12-14T08:05:04Z"
     },
     {
      "number": 5,
      "name": "Bounded derived research and temporary link due-only expiry",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:05:04Z",
      "completed_at": "2026-12-14T08:05:06Z"
     },
     {
      "number": 9,
      "name": "Post Run actions/setup-node@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:05:06Z",
      "completed_at": "2026-12-14T08:05:07Z"
     },
     {
      "number": 10,
      "name": "Post Run actions/checkout@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:05:07Z",
      "completed_at": "2026-12-14T08:05:07Z"
     },
     {
      "number": 11,
      "name": "Complete job",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T08:05:07Z",
      "completed_at": "2026-12-14T08:05:07Z"
     }
    ]
   }
  ]
 },
 "log": "2026-12-14T08:05:08.7971270Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-14T08:05:08.441Z\",\"liveOriginals\":146,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-14T08:05:08.441Z\",\"liveOriginals\":146,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[],\"deadlineEvidenceHold\":false,\"databaseWritesPossible\":false,\"reviewedMainSha\":\"7c17d960b1188ae5ef48dc0cb3021007d9402016\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-14T08:05:09.4342815Z {\"before\":{\"observedAtUtc\":\"2026-12-14T08:05:08.872979+00:00\",\"duePackets\":4,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":14,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-14T08:05:09.383479+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":14,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-1dec678a-de6b-404a-8460-8b5f08e3e00f\",\"observedAtUtc\":\"2026-12-14T08:05:09.11024+00:00\",\"packets\":4,\"indexRevisions\":0,\"earlierIndexRevisionsRetired\":0,\"claimsPreserved\":14,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":4,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedAtReadback\":false,\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"7c17d960b1188ae5ef48dc0cb3021007d9402016\"}\n2026-12-14T08:05:09.4700780Z ##[error]Process completed with exit code 2.",
 "sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
 "now": "2026-12-14T09:31:00.000Z"
};
test("F015 W067/H067: actual UV020 four-packet cleanup preserves the missed deadline",()=>{
 const f=uv020FourPacketIncident;
 const verify=log=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log,f.sha,Date.parse(f.now));
 const result=verify(f.log);
 assert.equal(result.priorRunId,49240724150);assert.equal(result.cleanupReadbackVerified,true);
 assert.equal(result.deadlineIncidentPreserved,true);assert.equal(result.retentionDeadlineGuaranteed,false);
 for(const mutate of [x=>x.receipts[0].commitAck=false,x=>x.receipts[0].independentAggregateReceiptVerified=false,x=>x.after.duePackets=1,x=>x.deadlineDueObservedAtReadback="false",x=>x.deadlineDueObservedAtInitialRead=false]){
  const changed=f.log.split("\n").map(line=>{const i=line.indexOf('{"before":');if(i<0)return line;const q=JSON.parse(line.slice(i));mutate(q);return line.slice(0,i)+JSON.stringify(q)}).join("\n");
  assert.throws(()=>verify(changed),/HOLD_FULL_RETENTION_RECOVERY_/);
 }
});


// Exact Dec14 owner recovery: aggregate receipts and terminal workflow metadata only.
const uv020OwnerRecoveryIncident={
 "run": {
  "id": 49290391333,
  "head_sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
  "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
  "head_branch": "main",
  "run_attempt": 1,
  "status": "completed",
  "conclusion": "failure",
  "event": "workflow_dispatch",
  "display_title": "P5 FULL RETENTION BACKSTOP CHILD",
  "created_at": "2026-12-14T12:51:33Z"
 },
 "jobs": {
  "total_count": 2,
  "jobs": [
   {
    "id": 151656028448,
    "run_id": 49290391333,
    "head_sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "failure",
    "name": "primary-fids-expiry",
    "started_at": "2026-12-14T12:51:37Z",
    "completed_at": "2026-12-14T12:52:10Z",
    "steps": [
     {
      "number": 1,
      "name": "Set up job",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:51:38Z",
      "completed_at": "2026-12-14T12:51:39Z"
     },
     {
      "number": 2,
      "name": "Run actions/checkout@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:51:39Z",
      "completed_at": "2026-12-14T12:51:43Z"
     },
     {
      "number": 3,
      "name": "Run actions/setup-node@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:51:43Z",
      "completed_at": "2026-12-14T12:51:50Z"
     },
     {
      "number": 4,
      "name": "Run npm ci --include=dev --no-audit --no-fund",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:51:50Z",
      "completed_at": "2026-12-14T12:52:01Z"
     },
     {
      "number": 5,
      "name": "Verify exact main and execute only bounded primary FIDS expiry",
      "status": "completed",
      "conclusion": "failure",
      "started_at": "2026-12-14T12:52:01Z",
      "completed_at": "2026-12-14T12:52:07Z"
     },
     {
      "number": 9,
      "name": "Post Run actions/setup-node@v4",
      "status": "completed",
      "conclusion": "skipped",
      "started_at": "2026-12-14T12:52:07Z",
      "completed_at": "2026-12-14T12:52:07Z"
     },
     {
      "number": 10,
      "name": "Post Run actions/checkout@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:52:07Z",
      "completed_at": "2026-12-14T12:52:07Z"
     },
     {
      "number": 11,
      "name": "Complete job",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:52:07Z",
      "completed_at": "2026-12-14T12:52:07Z"
     }
    ]
   },
   {
    "id": 151656028853,
    "run_id": 49290391333,
    "head_sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "success",
    "name": "phase7-expiry",
    "started_at": "2026-12-14T12:51:37Z",
    "completed_at": "2026-12-14T12:52:08Z",
    "steps": [
     {
      "number": 1,
      "name": "Set up job",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:51:38Z",
      "completed_at": "2026-12-14T12:51:39Z"
     },
     {
      "number": 2,
      "name": "Run actions/checkout@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:51:39Z",
      "completed_at": "2026-12-14T12:51:43Z"
     },
     {
      "number": 3,
      "name": "Run actions/setup-node@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:51:43Z",
      "completed_at": "2026-12-14T12:51:49Z"
     },
     {
      "number": 4,
      "name": "Run npm ci --include=dev --no-audit --no-fund",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:51:49Z",
      "completed_at": "2026-12-14T12:52:02Z"
     },
     {
      "number": 5,
      "name": "Bounded derived research and temporary link due-only expiry",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:52:02Z",
      "completed_at": "2026-12-14T12:52:04Z"
     },
     {
      "number": 9,
      "name": "Post Run actions/setup-node@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:52:04Z",
      "completed_at": "2026-12-14T12:52:04Z"
     },
     {
      "number": 10,
      "name": "Post Run actions/checkout@v4",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:52:04Z",
      "completed_at": "2026-12-14T12:52:05Z"
     },
     {
      "number": 11,
      "name": "Complete job",
      "status": "completed",
      "conclusion": "success",
      "started_at": "2026-12-14T12:52:05Z",
      "completed_at": "2026-12-14T12:52:05Z"
     }
    ]
   }
  ]
 },
 "log": "2026-12-14T12:52:06.5118113Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-14T12:52:04.268Z\",\"liveOriginals\":146,\"eligibleOriginals\":16,\"hardDueOriginals\":10,\"eligibleNextHour\":6,\"hardDueNextHour\":6,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-14T12:52:06.418Z\",\"liveOriginals\":130,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":6,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-05159d78-a296-4e00-81a5-f13ce9032075\",\"originalsCleared\":16,\"populationCleared\":904,\"tombstones\":920,\"remainingEligibleAtCutoff\":0,\"remainingHardDueAtCutoff\":0,\"earliestClearedHardDeadlineUtc\":\"2026-12-14T11:45:01.79368+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-14T12:52:06.418Z\",\"deadlineEvidenceHold\":true}],\"deadlineEvidenceHold\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"7c17d960b1188ae5ef48dc0cb3021007d9402016\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-14T12:52:06.5123557Z {\"status\":\"PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED\",\"providerCalls\":0,\"phase6PaidGo\":false}\n2026-12-14T12:52:07.4766966Z {\"before\":{\"observedAtUtc\":\"2026-12-14T12:52:06.659262+00:00\",\"duePackets\":11,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":14,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-14T12:52:07.389709+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":14,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-de3ab612-84de-44b0-bcbf-e9a29f06cc55\",\"observedAtUtc\":\"2026-12-14T12:52:06.899407+00:00\",\"packets\":11,\"indexRevisions\":0,\"earlierIndexRevisionsRetired\":0,\"claimsPreserved\":14,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":11,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedAtReadback\":false,\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"7c17d960b1188ae5ef48dc0cb3021007d9402016\"}\n2026-12-14T12:52:07.5404179Z ##[error]Process completed with exit code 2.",
 "sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
 "now": "2026-12-14T13:00:00.000Z"
};
test("F015/W067/H067: actual owner recovery clears 16 eligible originals and 11 due packets, without erasing either incident",()=>{
 const f=uv020OwnerRecoveryIncident,verify=(log=f.log)=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,log,f.sha,Date.parse(f.now));
 const result=verify();
 assert.equal(result.priorRunId,49290391333);
 assert.equal(result.cleanupReadbackVerified,true);
 assert.equal(result.deadlineIncidentPreserved,true);
 assert.equal(result.retentionDeadlineGuaranteed,false);
 assert.equal(result.privateExpiryContinuedAfterPrimaryDeadlineIncident,true);
 assert.equal(result.fullRetentionCleanupVerified,true);
 const rows=f.log.split("\n");
 const edit=(i,mutate)=>rows.map((line,k)=>{if(k!==i)return line;const at=line.indexOf("{");const receipt=JSON.parse(line.slice(at));mutate(receipt);return line.slice(0,at)+JSON.stringify(receipt)}).join("\n");
 for(const [i,mutate] of [[0,x=>x.receipts[0].independentReadback=false],[0,x=>x.after.hardDueOriginals=1],[0,x=>x.deadlineEvidenceHold=false],[1,x=>x.status="UNREVIEWED_CONTINUATION"],[2,x=>x.receipts[0].commitAck=false],[2,x=>x.after.duePackets=1],[2,x=>x.receipts[0].claimsPreserved=13]])assert.throws(()=>verify(edit(i,mutate)),/HOLD_FULL_RETENTION_RECOVERY_/);
});


const dec15ActualLateRetention = {
  "run": {
    "id": 49576044352,
    "head_sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
    "path": ".github/workflows/phase5-primary-fids-expiry-no-provider.yml",
    "head_branch": "main",
    "run_attempt": 1,
    "status": "completed",
    "conclusion": "failure",
    "event": "schedule",
    "created_at": "2026-12-15T15:27:16Z"
  },
  "jobs": {
    "total_count": 2,
    "jobs": [
      {
        "completed_at": "2026-12-15T15:27:47Z",
        "conclusion": "failure",
        "head_sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
        "id": 152654243265,
        "name": "primary-fids-expiry",
        "run_attempt": 1,
        "run_id": 49576044352,
        "started_at": "2026-12-15T15:27:19Z",
        "status": "completed",
        "steps": [
          {
            "completed_at": "2026-12-15T15:27:45Z",
            "conclusion": "failure",
            "name": "Verify exact main and execute only bounded primary FIDS expiry",
            "number": 5,
            "started_at": "2026-12-15T15:27:40Z",
            "status": "completed"
          }
        ]
      },
      {
        "completed_at": "2026-12-15T15:27:46Z",
        "conclusion": "success",
        "head_sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
        "id": 152654244278,
        "name": "phase7-expiry",
        "run_attempt": 1,
        "run_id": 49576044352,
        "started_at": "2026-12-15T15:27:19Z",
        "status": "completed",
        "steps": [
          {
            "completed_at": "2026-12-15T15:27:43Z",
            "conclusion": "success",
            "name": "Bounded derived research and temporary link due-only expiry",
            "number": 5,
            "started_at": "2026-12-15T15:27:41Z",
            "status": "completed"
          }
        ]
      }
    ]
  },
  "log": "2026-12-15T15:27:44.8412108Z {\"providerCalls\":0,\"objectDeletions\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"distinctDbActorsVerified\":true,\"status\":\"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED\",\"before\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-15T15:27:42.844Z\",\"liveOriginals\":20,\"eligibleOriginals\":5,\"hardDueOriginals\":5,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"after\":{\"schema\":\"v39.phase5.primary-fids-expiry-status.v1\",\"observedAtUtc\":\"2026-12-15T15:27:44.803Z\",\"liveOriginals\":15,\"eligibleOriginals\":0,\"hardDueOriginals\":0,\"eligibleNextHour\":0,\"hardDueNextHour\":0,\"unboundLiveOriginals\":0,\"markedExpiredPayloadPresent\":0,\"unlinkedUnexpiredPopulation\":0,\"unexpiredPopulationWithoutLiveOriginal\":0,\"deletionStopUnresolved\":false,\"providerCalls\":0,\"databaseWrites\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false},\"receipts\":[{\"runId\":\"P5-PRIMARY-FIDS-SWEEP-80606bd9-7826-4ba0-8b9c-f02bb054d2b9\",\"originalsCleared\":5,\"populationCleared\":88,\"tombstones\":93,\"remainingEligibleAtCutoff\":0,\"remainingHardDueAtCutoff\":0,\"earliestClearedHardDeadlineUtc\":\"2026-12-15T14:00:04.466333+00:00\",\"commitAck\":true,\"independentReadback\":true,\"readbackObservedAtUtc\":\"2026-12-15T15:27:44.803Z\",\"deadlineEvidenceHold\":true}],\"deadlineEvidenceHold\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"7c17d960b1188ae5ef48dc0cb3021007d9402016\",\"primaryDeadlineProfile\":\"V0107_VERIFIED_FUTURE_POST_23H_MARGIN\"}\n2026-12-15T15:27:44.8416030Z {\"status\":\"PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED\",\"providerCalls\":0,\"phase6PaidGo\":false}\n2026-12-15T15:27:45.3619637Z {\"before\":{\"observedAtUtc\":\"2026-12-15T15:27:44.884882+00:00\",\"duePackets\":7,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":15,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"dueOperationalMetadataPackets\":0,\"deadlineDueObservedAtInitialRead\":true,\"providerCalls\":0,\"backupOrPitrVerified\":false,\"completeRetentionDeploymentVerified\":false,\"phase6PaidGo\":false,\"status\":\"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED\",\"after\":{\"observedAtUtc\":\"2026-12-15T15:27:45.326084+00:00\",\"duePackets\":0,\"dueIndexes\":0,\"expiredHeads\":0,\"foreignDuePackets\":0,\"foreignDueIndexes\":0,\"claims\":15,\"dueOperationalMetadataPackets\":0,\"deletionStopUnresolved\":false},\"receipts\":[{\"runId\":\"P6-PRIVATE-SWEEP-b9d97455-d630-4106-bb5b-f948c2d47e1b\",\"observedAtUtc\":\"2026-12-15T15:27:45.140927+00:00\",\"packets\":7,\"indexRevisions\":0,\"earlierIndexRevisionsRetired\":0,\"claimsPreserved\":15,\"remainingDuePackets\":0,\"remainingExpiredHeads\":0,\"hardDueAtSweep\":7,\"commitAck\":true,\"independentAggregateReceiptVerified\":true}],\"deadlineDueObservedAtReadback\":false,\"deadlineDueObservedDuringSweep\":true,\"databaseWritesPossible\":true,\"reviewedMainSha\":\"7c17d960b1188ae5ef48dc0cb3021007d9402016\"}\n2026-12-15T15:27:45.3856746Z ##[error]Process completed with exit code 2.",
  "sha": "7c17d960b1188ae5ef48dc0cb3021007d9402016",
  "now": "2026-12-16T06:04:00.000Z"
};
test("F015/W067/H067 T255: actual Dec15 V0107 late primary and current private readback preserve both incidents",()=>{
 const f=dec15ActualLateRetention;
 const result=verifyLatePrivateExpiryRecovery(f.run,f.jobs,f.log,f.sha,Date.parse(f.now));
 assert.deepEqual(result,{
  priorRunId:49576044352,primaryJobId:152654243265,phase7JobId:152654244278,
  completedAtUtc:"2026-12-15T15:27:47.000Z",cleanupReadbackVerified:true,
  deadlineIncidentPreserved:true,retentionDeadlineGuaranteed:false,
  privateExpiryContinuedAfterPrimaryDeadlineIncident:true,fullRetentionCleanupVerified:true
 });
 const edit=(i,mutate)=>f.log.split("\n").map((line,k)=>{
  if(k!==i)return line;
  const at=line.indexOf("{");const value=JSON.parse(line.slice(at));mutate(value);
  return line.slice(0,at)+JSON.stringify(value);
 }).join("\n");
 for(const [i,mutate] of [
  [0,x=>x.receipts[0].independentReadback=false],
  [0,x=>x.after.hardDueOriginals=1],
  [0,x=>x.deadlineEvidenceHold=false],
  [1,x=>x.status="UNREVIEWED_CONTINUATION"],
  [2,x=>x.deadlineDueObservedAtReadback=true],
  [2,x=>x.receipts[0].independentAggregateReceiptVerified=false],
  [2,x=>x.after.duePackets=1]
 ])assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,edit(i,mutate),f.sha,Date.parse(f.now)),/HOLD_FULL_RETENTION_RECOVERY_/);
});

// Exact second Dec15 retention incident: full backstop dispatch 49663845310,
// primary job 152969451281, independent Phase7 job 152969450319.
const dec15BackstopLateRetention={
 run:{id:49663845310,head_sha:"7c17d960b1188ae5ef48dc0cb3021007d9402016",
  path:".github/workflows/phase5-primary-fids-expiry-no-provider.yml",head_branch:"main",
  display_title:"P5 FULL RETENTION BACKSTOP CHILD",event:"workflow_dispatch",run_attempt:1,
  status:"completed",conclusion:"failure",created_at:"2026-12-15T22:30:36Z"},
 jobs:{total_count:2,jobs:[
  {id:152969451281,run_id:49663845310,head_sha:"7c17d960b1188ae5ef48dc0cb3021007d9402016",
   run_attempt:1,status:"completed",conclusion:"failure",name:"primary-fids-expiry",
   started_at:"2026-12-15T22:45:06Z",completed_at:"2026-12-15T22:45:39Z",
   steps:[{number:5,name:"Verify exact main and execute only bounded primary FIDS expiry",status:"completed",
    conclusion:"failure",started_at:"2026-12-15T22:45:31Z",completed_at:"2026-12-15T22:45:37Z"}]},
  {id:152969450319,run_id:49663845310,head_sha:"7c17d960b1188ae5ef48dc0cb3021007d9402016",
   run_attempt:1,status:"completed",conclusion:"success",name:"phase7-expiry",
   started_at:"2026-12-15T22:31:03Z",completed_at:"2026-12-15T22:31:32Z",
   steps:[{number:5,name:"Bounded derived research and temporary link due-only expiry",status:"completed",
    conclusion:"success",started_at:"2026-12-15T22:31:25Z",completed_at:"2026-12-15T22:31:29Z"}]}
 ]},
 log:`2026-12-15T22:45:36.1307246Z {"providerCalls":0,"objectDeletions":0,"backupOrPitrVerified":false,"completeRetentionDeploymentVerified":false,"phase6PaidGo":false,"distinctDbActorsVerified":true,"status":"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED","before":{"schema":"v39.phase5.primary-fids-expiry-status.v1","observedAtUtc":"2026-12-15T22:45:33.467Z","liveOriginals":15,"eligibleOriginals":15,"hardDueOriginals":15,"eligibleNextHour":0,"hardDueNextHour":0,"unboundLiveOriginals":0,"markedExpiredPayloadPresent":0,"unlinkedUnexpiredPopulation":0,"unexpiredPopulationWithoutLiveOriginal":0,"deletionStopUnresolved":false,"providerCalls":0,"databaseWrites":0,"backupOrPitrVerified":false,"completeRetentionDeploymentVerified":false,"phase6PaidGo":false},"after":{"schema":"v39.phase5.primary-fids-expiry-status.v1","observedAtUtc":"2026-12-15T22:45:36.042Z","liveOriginals":0,"eligibleOriginals":0,"hardDueOriginals":0,"eligibleNextHour":0,"hardDueNextHour":0,"unboundLiveOriginals":0,"markedExpiredPayloadPresent":0,"unlinkedUnexpiredPopulation":0,"unexpiredPopulationWithoutLiveOriginal":0,"deletionStopUnresolved":false,"providerCalls":0,"databaseWrites":0,"backupOrPitrVerified":false,"completeRetentionDeploymentVerified":false,"phase6PaidGo":false},"receipts":[{"runId":"P5-PRIMARY-FIDS-SWEEP-4be79b12-6f09-47d6-84a3-74867bebcf1a","originalsCleared":15,"populationCleared":1436,"tombstones":1451,"remainingEligibleAtCutoff":0,"remainingHardDueAtCutoff":0,"earliestClearedHardDeadlineUtc":"2026-12-15T21:30:03.496963+00:00","commitAck":true,"independentReadback":true,"readbackObservedAtUtc":"2026-12-15T22:45:36.042Z","deadlineEvidenceHold":true}],"deadlineEvidenceHold":true,"databaseWritesPossible":true,"reviewedMainSha":"7c17d960b1188ae5ef48dc0cb3021007d9402016","primaryDeadlineProfile":"V0107_VERIFIED_FUTURE_POST_23H_MARGIN"}
2026-12-15T22:45:36.1312694Z {"status":"PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED","providerCalls":0,"phase6PaidGo":false}
2026-12-15T22:45:37.0444785Z {"before":{"observedAtUtc":"2026-12-15T22:45:36.272267+00:00","duePackets":16,"dueIndexes":4,"expiredHeads":1,"foreignDuePackets":0,"foreignDueIndexes":0,"claims":16,"dueOperationalMetadataPackets":0,"deletionStopUnresolved":false},"dueOperationalMetadataPackets":0,"deadlineDueObservedAtInitialRead":true,"providerCalls":0,"backupOrPitrVerified":false,"completeRetentionDeploymentVerified":false,"phase6PaidGo":false,"status":"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED","after":{"observedAtUtc":"2026-12-15T22:45:36.958938+00:00","duePackets":0,"dueIndexes":0,"expiredHeads":0,"foreignDuePackets":0,"foreignDueIndexes":0,"claims":16,"dueOperationalMetadataPackets":0,"deletionStopUnresolved":false},"receipts":[{"runId":"P6-PRIVATE-SWEEP-4647c0db-a118-4f71-b002-bda9afdbe028","observedAtUtc":"2026-12-15T22:45:36.48859+00:00","packets":16,"indexRevisions":5,"earlierIndexRevisionsRetired":1,"claimsPreserved":16,"remainingDuePackets":0,"remainingExpiredHeads":0,"hardDueAtSweep":20,"commitAck":true,"independentAggregateReceiptVerified":true}],"deadlineDueObservedAtReadback":false,"deadlineDueObservedDuringSweep":true,"databaseWritesPossible":true,"reviewedMainSha":"7c17d960b1188ae5ef48dc0cb3021007d9402016"}
2026-12-15T22:45:37.1041368Z ##[error]Process completed with exit code 2.`,
 sha:"7c17d960b1188ae5ef48dc0cb3021007d9402016",now:"2026-12-16T06:34:00.000Z"
};
// Actual Dec15 12:49Z failure: primary remained before its hard deadline,
// while private retention already observed hard-due rows and cleared them.
const dec15PrimaryOnTimePrivateLate={
 run:{id:49543813158,head_sha:"7c17d960b1188ae5ef48dc0cb3021007d9402016",
  path:".github/workflows/phase5-primary-fids-expiry-no-provider.yml",head_branch:"main",
  display_title:"P5 FULL RETENTION BACKSTOP CHILD",event:"workflow_dispatch",run_attempt:1,
  status:"completed",conclusion:"failure",created_at:"2026-12-15T12:49:30Z"},
 jobs:{total_count:2,jobs:[
  {id:152539719912,run_id:49543813158,head_sha:"7c17d960b1188ae5ef48dc0cb3021007d9402016",
   run_attempt:1,status:"completed",conclusion:"failure",name:"primary-fids-expiry",
   started_at:"2026-12-15T12:49:34Z",completed_at:"2026-12-15T12:49:53Z",
   steps:[{number:5,name:"Verify exact main and execute only bounded primary FIDS expiry",status:"completed",
    conclusion:"failure",started_at:"2026-12-15T12:49:48Z",completed_at:"2026-12-15T12:49:51Z"}]},
  {id:152539720657,run_id:49543813158,head_sha:"7c17d960b1188ae5ef48dc0cb3021007d9402016",
   run_attempt:1,status:"completed",conclusion:"success",name:"phase7-expiry",
   started_at:"2026-12-15T12:49:39Z",completed_at:"2026-12-15T12:50:01Z",
   steps:[{number:5,name:"Bounded derived research and temporary link due-only expiry",status:"completed",
    conclusion:"success",started_at:"2026-12-15T12:49:56Z",completed_at:"2026-12-15T12:49:59Z"}]}
 ]},
 log:`2026-12-15T12:49:51.0321699Z {"providerCalls":0,"objectDeletions":0,"backupOrPitrVerified":false,"completeRetentionDeploymentVerified":false,"phase6PaidGo":false,"distinctDbActorsVerified":true,"status":"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED","before":{"schema":"v39.phase5.primary-fids-expiry-status.v1","observedAtUtc":"2026-12-15T12:49:49.295Z","liveOriginals":23,"eligibleOriginals":3,"hardDueOriginals":0,"eligibleNextHour":5,"hardDueNextHour":3,"unboundLiveOriginals":0,"markedExpiredPayloadPresent":0,"unlinkedUnexpiredPopulation":0,"unexpiredPopulationWithoutLiveOriginal":0,"deletionStopUnresolved":false,"providerCalls":0,"databaseWrites":0,"backupOrPitrVerified":false,"completeRetentionDeploymentVerified":false,"phase6PaidGo":false},"after":{"schema":"v39.phase5.primary-fids-expiry-status.v1","observedAtUtc":"2026-12-15T12:49:50.994Z","liveOriginals":20,"eligibleOriginals":0,"hardDueOriginals":0,"eligibleNextHour":5,"hardDueNextHour":0,"unboundLiveOriginals":0,"markedExpiredPayloadPresent":0,"unlinkedUnexpiredPopulation":0,"unexpiredPopulationWithoutLiveOriginal":0,"deletionStopUnresolved":false,"providerCalls":0,"databaseWrites":0,"backupOrPitrVerified":false,"completeRetentionDeploymentVerified":false,"phase6PaidGo":false},"receipts":[{"runId":"P5-PRIMARY-FIDS-SWEEP-0d417c58-e0f5-4c94-9327-a1a4f7ef4aa4","originalsCleared":3,"populationCleared":79,"tombstones":82,"remainingEligibleAtCutoff":0,"remainingHardDueAtCutoff":0,"earliestClearedHardDeadlineUtc":"2026-12-15T13:45:19.220726+00:00","commitAck":true,"independentReadback":true,"readbackObservedAtUtc":"2026-12-15T12:49:50.994Z","deadlineEvidenceHold":false}],"deadlineEvidenceHold":false,"databaseWritesPossible":true,"reviewedMainSha":"7c17d960b1188ae5ef48dc0cb3021007d9402016","primaryDeadlineProfile":"V0107_VERIFIED_FUTURE_POST_23H_MARGIN"}
2026-12-15T12:49:51.4868899Z {"before":{"observedAtUtc":"2026-12-15T12:49:51.081693+00:00","duePackets":6,"dueIndexes":2,"expiredHeads":1,"foreignDuePackets":0,"foreignDueIndexes":0,"claims":15,"dueOperationalMetadataPackets":0,"deletionStopUnresolved":false},"dueOperationalMetadataPackets":0,"deadlineDueObservedAtInitialRead":true,"providerCalls":0,"backupOrPitrVerified":false,"completeRetentionDeploymentVerified":false,"phase6PaidGo":false,"status":"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED","after":{"observedAtUtc":"2026-12-15T12:49:51.451657+00:00","duePackets":0,"dueIndexes":0,"expiredHeads":0,"foreignDuePackets":0,"foreignDueIndexes":0,"claims":15,"dueOperationalMetadataPackets":0,"deletionStopUnresolved":false},"receipts":[{"runId":"P6-PRIVATE-SWEEP-07194318-1e5b-4447-99fe-b6b0a38bf9f1","observedAtUtc":"2026-12-15T12:49:51.255707+00:00","packets":6,"indexRevisions":3,"earlierIndexRevisionsRetired":1,"claimsPreserved":15,"remainingDuePackets":0,"remainingExpiredHeads":0,"hardDueAtSweep":8,"commitAck":true,"independentAggregateReceiptVerified":true}],"deadlineDueObservedAtReadback":false,"deadlineDueObservedDuringSweep":true,"databaseWritesPossible":true,"reviewedMainSha":"7c17d960b1188ae5ef48dc0cb3021007d9402016"}
2026-12-15T12:49:51.5159399Z ##[error]Process completed with exit code 2.`,
 sha:"7c17d960b1188ae5ef48dc0cb3021007d9402016",now:"2026-12-16T06:34:00.000Z"
};
test("F015/W067/H067 T255: actual on-time primary plus late private sweep preserves both results",()=>{
 const f=dec15PrimaryOnTimePrivateLate;
 const result=verifyLatePrivateExpiryRecovery(f.run,f.jobs,f.log,f.sha,Date.parse(f.now));
 assert.deepEqual(result,{
  priorRunId:49543813158,primaryJobId:152539719912,phase7JobId:152539720657,
  completedAtUtc:"2026-12-15T12:50:01.000Z",cleanupReadbackVerified:true,
  deadlineIncidentPreserved:true,retentionDeadlineGuaranteed:false
 });
 const rows=f.log.split("\n");
 const edit=(i,mutate)=>rows.map((line,k)=>{
  if(k!==i)return line;
  const at=line.indexOf("{");const value=JSON.parse(line.slice(at));mutate(value);
  return line.slice(0,at)+JSON.stringify(value);
 }).join("\n");
 for(const [i,mutate] of [
  [0,x=>x.receipts[0].independentReadback=false],
  [0,x=>x.receipts[0].deadlineEvidenceHold=true],
  [1,x=>x.receipts[0].commitAck=false],
  [1,x=>x.receipts[0].hardDueAtSweep=7],
  [1,x=>x.receipts[0].claimsPreserved=14],
  [1,x=>x.after.duePackets=1],
  [1,x=>x.deadlineDueObservedDuringSweep=false]
 ])assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,edit(i,mutate),f.sha,Date.parse(f.now)),/HOLD_FULL_RETENTION_RECOVERY_/);
});
test("F015/W067/H067 T255: actual Dec15 full-backstop late cleanup preserves the deadline incident",()=>{
 const f=dec15BackstopLateRetention;
 const result=verifyLatePrivateExpiryRecovery(f.run,f.jobs,f.log,f.sha,Date.parse(f.now));
 assert.deepEqual(result,{
  priorRunId:49663845310,primaryJobId:152969451281,phase7JobId:152969450319,
  completedAtUtc:"2026-12-15T22:45:39.000Z",cleanupReadbackVerified:true,
  deadlineIncidentPreserved:true,retentionDeadlineGuaranteed:false,
  privateExpiryContinuedAfterPrimaryDeadlineIncident:true,fullRetentionCleanupVerified:true
 });
 const rows=f.log.split("\n");
 const edit=(i,mutate)=>rows.map((line,k)=>{
  if(k!==i)return line;
  const at=line.indexOf("{");const value=JSON.parse(line.slice(at));mutate(value);
  return line.slice(0,at)+JSON.stringify(value);
 }).join("\n");
 for(const [i,mutate] of [
  [0,x=>x.receipts[0].independentReadback=false],
  [0,x=>x.receipts[0].deadlineEvidenceHold=false],
  [0,x=>x.after.hardDueOriginals=1],
  [1,x=>x.status="UNREVIEWED_CONTINUATION"],
  [2,x=>x.receipts[0].independentAggregateReceiptVerified=false],
  [2,x=>x.after.duePackets=1],
  [2,x=>x.receipts[0].claimsPreserved=15]
 ])assert.throws(()=>verifyLatePrivateExpiryRecovery(f.run,f.jobs,edit(i,mutate),f.sha,Date.parse(f.now)),/HOLD_FULL_RETENTION_RECOVERY_/);
});

test("W067/S040 actual Dec14 failure class: missing prior job logs cannot prevent a new due-only wake; active and ambiguous dispatch still hold",async()=>{
 const p=pulse(clone(observed),{denyOldReceipt:true});const result=await p.run();
 assert.equal(result.targetRunId,9001);assert.equal(p.posts(),1);
 assert.equal(p.events.find(e=>e.status==="FULL_RETENTION_FRESH_DUE_ONLY_WAKE_PRIOR_OUTCOME_UNVERIFIED").previousCleanupVerified,false);
 const busy=pulse(clone(observed),{denyOldReceipt:true,active:true});await busy.run();assert.equal(busy.posts(),0);
});
