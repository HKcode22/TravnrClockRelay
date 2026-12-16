/** Pure receipt review for independently acknowledged late retention incident shapes.
 * A failed deadline observation stays failed. This proves only that its
 * acknowledged cleanup was independently read back, so a later existing
 * due-only sweep need not be blocked by that historical observation.
 * No I/O, authorization, retry, deletion, deadline change or provider call.
 */
const WORKFLOW=".github/workflows/phase5-primary-fids-expiry-no-provider.yml";
const TITLE="P5 FULL RETENTION BACKSTOP CHILD";
const PRIMARY_STEP="Verify exact main and execute only bounded primary FIDS expiry";
const P7_STEP="Bounded derived research and temporary link due-only expiry";
const fail=code=>{throw Error("HOLD_FULL_RETENTION_RECOVERY_"+code);};
const n=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>n(x)&&x>0;
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const exactKeys=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&
 Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const time=x=>typeof x==="string"?Date.parse(x):NaN;
const PRIVATE_COUNTS=["duePackets","dueIndexes","expiredHeads","foreignDuePackets","foreignDueIndexes"];
const PRIVATE_STATUS=["observedAtUtc",...PRIVATE_COUNTS,"claims","dueOperationalMetadataPackets","deletionStopUnresolved"];
const PRIMARY_COUNTS=["liveOriginals","eligibleOriginals","hardDueOriginals","eligibleNextHour","hardDueNextHour","unboundLiveOriginals","markedExpiredPayloadPresent","unlinkedUnexpiredPopulation","unexpiredPopulationWithoutLiveOriginal"];
const PRIMARY_STATUS=["schema","observedAtUtc",...PRIMARY_COUNTS,"deletionStopUnresolved","providerCalls","databaseWrites","backupOrPitrVerified","completeRetentionDeploymentVerified","phase6PaidGo"];

function inspectJobs(run,body,expectedSha,now){
 if(!id(run?.id)||!sha(expectedSha)||run.head_sha!==expectedSha||run.path!==WORKFLOW||
    run.head_branch!=="main"||run.run_attempt!==1||run.status!=="completed"||run.conclusion!=="failure"||
    !(run.event==="schedule"||run.event==="workflow_dispatch"&&run.display_title===TITLE)||
    !Number.isFinite(time(run.created_at))||!Number.isFinite(now)||time(run.created_at)>now)
  fail("RUN_IDENTITY");
 const jobs=body?.jobs;
 if(body?.total_count!==2||!Array.isArray(jobs)||jobs.length!==2||
    new Set(jobs.map(j=>j?.id)).size!==2||jobs.some(j=>!id(j?.id)||j.run_id!==run.id||
     j.head_sha!==expectedSha||j.run_attempt!==1||j.status!=="completed"||
     !Number.isFinite(time(j.started_at))||!Number.isFinite(time(j.completed_at))||
     time(j.started_at)<time(run.created_at)||time(j.completed_at)<time(j.started_at)||time(j.completed_at)>now))
  fail("JOB_SET");
 const primary=jobs.find(j=>j.name==="primary-fids-expiry"),research=jobs.find(j=>j.name==="phase7-expiry");
 if(!primary||!research||primary.conclusion!=="failure"||research.conclusion!=="success")fail("JOB_RESULT");
 for(const [job,name,outcome] of [[primary,PRIMARY_STEP,"failure"],[research,P7_STEP,"success"]]){
  if(!Array.isArray(job.steps)||job.steps.length<1||job.steps.length>20||
     new Set(job.steps.map(s=>s?.number)).size!==job.steps.length||
     job.steps.some(s=>!id(s?.number)||s.status!=="completed"||
      !(s.name===name?s.conclusion===outcome:["success","skipped"].includes(s.conclusion))))fail("STEP_SET");
  const selected=job.steps.filter(s=>s.name===name);
  if(selected.length!==1)fail("STEP_IDENTITY");
  const step=selected[0],a=time(step.started_at),z=time(step.completed_at);
  if(!Number.isFinite(a)||!Number.isFinite(z)||a<time(job.started_at)||z<a||z>time(job.completed_at))fail("STEP_CLOCK");
 }
 return {primary,research,step:primary.steps.find(s=>s.name===PRIMARY_STEP)};
}

/** Select the only eligible failed job before fetching its bounded log. */
export function selectLatePrivateExpiryPrimaryJob(run,jobs,expectedSha,now){
 return inspectJobs(run,jobs,expectedSha,now).primary;
}

function readStepRecords(log,step){
 if(typeof log!=="string"||log.length>2*1024*1024)fail("LOG_SCOPE");
 const start=time(step.started_at),end=time(step.completed_at)+1000;
 const records=[];let exitAt=null;
 for(const line of log.split(/\r?\n/)){
  const m=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{1,9}Z) (.*)$/.exec(line);
  if(!m)continue;
  const at=time(m[1]),value=m[2];
  if(!Number.isFinite(at)||at<start||at>=end)continue;
  if(value.startsWith("{")){
   let receipt;try{receipt=JSON.parse(value);}catch{fail("RECEIPT_JSON");}
   records.push({at,receipt});
  }
  if(value.includes("##[error]")||/^HOLD_|^Error:/.test(value)){
   if(value!=="##[error]Process completed with exit code 2."||exitAt!==null)fail("UNRECOGNIZED_ERROR");
   exitAt=at;
  }
 }
 if(![2,3].includes(records.length)||exitAt===null||records.some((x,i)=>x.at>exitAt||(i>0&&x.at<records[i-1].at)))
  fail("RECEIPT_SET");
 return records;
}

function verifyPrimaryNoWork(record,expectedSha,start){
 const r=record.receipt,b=r?.before,a=r?.after;
 if(!exactKeys(r,["providerCalls","objectDeletions","backupOrPitrVerified","completeRetentionDeploymentVerified","phase6PaidGo","distinctDbActorsVerified","status","before","after","receipts","deadlineEvidenceHold","databaseWritesPossible","reviewedMainSha","primaryDeadlineProfile"])||
    r.status!=="PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED"||r.reviewedMainSha!==expectedSha||
    r.primaryDeadlineProfile!=="V0107_VERIFIED_FUTURE_POST_23H_MARGIN"||r.distinctDbActorsVerified!==true||
    r.providerCalls!==0||r.objectDeletions!==0||r.backupOrPitrVerified!==false||
    r.completeRetentionDeploymentVerified!==false||r.phase6PaidGo!==false||r.deadlineEvidenceHold!==false||
    r.databaseWritesPossible!==false||!Array.isArray(r.receipts)||r.receipts.length!==0||
    !exactKeys(b,PRIMARY_STATUS)||!exactKeys(a,PRIMARY_STATUS)||PRIMARY_STATUS.some(k=>a[k]!==b[k])||
    b.schema!=="v39.phase5.primary-fids-expiry-status.v1"||PRIMARY_COUNTS.some(k=>!n(b[k]))||
    ["eligibleOriginals","hardDueOriginals","unboundLiveOriginals","markedExpiredPayloadPresent","unlinkedUnexpiredPopulation","unexpiredPopulationWithoutLiveOriginal"].some(k=>b[k]!==0)||
    b.deletionStopUnresolved!==false||b.providerCalls!==0||b.databaseWrites!==0||b.backupOrPitrVerified!==false||
    b.completeRetentionDeploymentVerified!==false||b.phase6PaidGo!==false||
    !Number.isFinite(time(b.observedAtUtc))||time(b.observedAtUtc)<start||time(b.observedAtUtc)>record.at)
  fail("PRIMARY_NO_WORK_RECEIPT");
 return time(a.observedAtUtc);
}


/** Exact positive primary sweep receipts; the historical deadline flag is
 * preserved. Only the already-reviewed V0107 profile and independently
 * acknowledged nonempty batches are eligible. Unknown commits remain held. */
function verifyPrimaryCompletedWork(record,expectedSha,start){
 const r=record.receipt,b=r?.before,a=r?.after;
 const zero=["unboundLiveOriginals","markedExpiredPayloadPresent","unlinkedUnexpiredPopulation","unexpiredPopulationWithoutLiveOriginal"];
 const validStatus=x=>exactKeys(x,PRIMARY_STATUS)&&x.schema==="v39.phase5.primary-fids-expiry-status.v1"&&
  PRIMARY_COUNTS.every(k=>n(x[k]))&&zero.every(k=>x[k]===0)&&
  x.hardDueOriginals<=x.eligibleOriginals&&x.eligibleOriginals<=x.liveOriginals&&
  // V0107 access_deadline <= hard_deadline. A hard deadline next hour
  // can belong to an original already eligible now. The future-only
  // buckets are not subsets; their cumulative populations are.
  x.eligibleNextHour<=x.liveOriginals-x.eligibleOriginals&&
  x.hardDueNextHour<=x.liveOriginals-x.hardDueOriginals&&
  x.hardDueNextHour<=x.eligibleOriginals-x.hardDueOriginals+x.eligibleNextHour&&
  x.deletionStopUnresolved===false&&x.providerCalls===0&&x.databaseWrites===0&&
  x.backupOrPitrVerified===false&&x.completeRetentionDeploymentVerified===false&&x.phase6PaidGo===false&&
  Number.isFinite(time(x.observedAtUtc));
 if(!exactKeys(r,["providerCalls","objectDeletions","backupOrPitrVerified","completeRetentionDeploymentVerified","phase6PaidGo","distinctDbActorsVerified","status","before","after","receipts","deadlineEvidenceHold","databaseWritesPossible","reviewedMainSha","primaryDeadlineProfile"])||
    r.status!=="PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED"||r.reviewedMainSha!==expectedSha||
    r.primaryDeadlineProfile!=="V0107_VERIFIED_FUTURE_POST_23H_MARGIN"||r.distinctDbActorsVerified!==true||
    r.providerCalls!==0||r.objectDeletions!==0||r.backupOrPitrVerified!==false||
    r.completeRetentionDeploymentVerified!==false||r.phase6PaidGo!==false||
    typeof r.deadlineEvidenceHold!=="boolean"||r.databaseWritesPossible!==true||
    !Array.isArray(r.receipts)||r.receipts.length<1||r.receipts.length>8||
    !validStatus(b)||!validStatus(a)||b.eligibleOriginals<1||a.eligibleOriginals!==0||a.hardDueOriginals!==0||
    time(b.observedAtUtc)<start||time(a.observedAtUtc)<time(b.observedAtUtc)||time(a.observedAtUtc)>record.at)
  fail("PRIMARY_WORK_RECEIPT");
 const keys=["runId","originalsCleared","populationCleared","tombstones","remainingEligibleAtCutoff","remainingHardDueAtCutoff","earliestClearedHardDeadlineUtc","commitAck","independentReadback","readbackObservedAtUtc","deadlineEvidenceHold"];
 const seen=new Set();let previous=time(b.observedAtUtc),remaining=b.eligibleOriginals,cleared=0,late=b.hardDueOriginals>0,priorEmpty=false;
 for(const x of r.receipts){
  const at=time(x?.readbackObservedAtUtc),deadline=time(x?.earliestClearedHardDeadlineUtc);
  if(!exactKeys(x,keys)||!/^P5-PRIMARY-FIDS-SWEEP-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x.runId??"")||seen.has(x.runId)||
     !Number.isFinite(at)||at<previous||at>time(a.observedAtUtc)||
     !n(x.originalsCleared)||x.originalsCleared>32||!n(x.populationCleared)||!n(x.tombstones)||
     x.tombstones!==x.originalsCleared+x.populationCleared||!n(x.remainingEligibleAtCutoff)||!n(x.remainingHardDueAtCutoff)||
     x.remainingHardDueAtCutoff>x.remainingEligibleAtCutoff||
     remaining>x.originalsCleared+x.remainingEligibleAtCutoff||
     x.commitAck!==true||x.independentReadback!==true||typeof x.deadlineEvidenceHold!=="boolean"||
     (x.remainingHardDueAtCutoff>0&&x.deadlineEvidenceHold!==true))
   fail("PRIMARY_BATCH_RECEIPT");
  const empty=x.originalsCleared===0;
  // An acknowledged empty sweep has no tombstones. It can only follow
  // complete positive accounting, never substitute for a missing deletion.
  if(empty){
   if(cleared===0||cleared<b.eligibleOriginals||remaining!==0||priorEmpty||at<=previous||
      x.populationCleared!==0||x.tombstones!==0||x.remainingEligibleAtCutoff!==0||
      x.remainingHardDueAtCutoff!==0||x.earliestClearedHardDeadlineUtc!==null||
      (x===r.receipts.at(-1)&&x.deadlineEvidenceHold))fail("PRIMARY_EMPTY_BATCH_UNACCOUNTED");
  }else if(!Number.isFinite(deadline)||(at>=deadline&&x.deadlineEvidenceHold!==true)||priorEmpty&&at<=previous)
   fail("PRIMARY_BATCH_RECEIPT");
  seen.add(x.runId);cleared+=x.originalsCleared;remaining=x.remainingEligibleAtCutoff;previous=at;priorEmpty=empty;
  late=late||x.deadlineEvidenceHold;
 }
 const last=r.receipts.at(-1);
 if(cleared<b.eligibleOriginals||b.liveOriginals-cleared!==a.liveOriginals||
    remaining!==0||last.remainingHardDueAtCutoff!==0||previous!==time(a.observedAtUtc)||
    r.deadlineEvidenceHold!==late)
  fail("PRIMARY_CLEANUP_ACCOUNTING");
 return {observed:time(a.observedAtUtc),late};
}

function verifyPrimaryHoldSkip(record){
 if(!exactKeys(record.receipt,["status","providerCalls","phase6PaidGo"])||
    record.receipt.status!=="PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD"||
    record.receipt.providerCalls!==0||record.receipt.phase6PaidGo!==false)
  fail("PRIVATE_SKIP_RECEIPT");
}

function verifyPrivateContinuationMarker(record){
 const r=record.receipt;
 if(!exactKeys(r,["status","providerCalls","phase6PaidGo"])||
    r.status!=="PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED"||
    r.providerCalls!==0||r.phase6PaidGo!==false)fail("PRIVATE_CONTINUATION_MARKER");
}
function verifyPrivateCleanup(record,expectedSha,primaryObserved,{primaryLate=false}={}){

 const r=record.receipt,b=r?.before,a=r?.after;
 // Exact historical and current target receipt shapes; the current worker
 // separately records a hard-due observation at an intermediate readback.
 // Never discard that evidence merely because a subsequent sweep is clear.
 const fields=["before","dueOperationalMetadataPackets","deadlineDueObservedAtInitialRead","providerCalls","backupOrPitrVerified","completeRetentionDeploymentVerified","phase6PaidGo","status","after","receipts","deadlineDueObservedDuringSweep","databaseWritesPossible","reviewedMainSha"];
 const hasReadback=Object.hasOwn(r??{},"deadlineDueObservedAtReadback");
 if(hasReadback)fields.push("deadlineDueObservedAtReadback");
 if(!exactKeys(r,fields)||(hasReadback&&typeof r.deadlineDueObservedAtReadback!=="boolean")||
    r.status!=="PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED"||r.reviewedMainSha!==expectedSha||
    r.providerCalls!==0||r.backupOrPitrVerified!==false||r.completeRetentionDeploymentVerified!==false||r.phase6PaidGo!==false||
    typeof r.databaseWritesPossible!=="boolean"||!Array.isArray(r.receipts)||r.receipts.length>4||
    (!primaryLate&&r.receipts.length===0)||
    [a,b].some(x=>!exactKeys(x,PRIVATE_STATUS)||PRIVATE_COUNTS.some(k=>!n(x[k]))||!n(x.claims)||x.claims>31||
     !n(x.dueOperationalMetadataPackets)||x.dueOperationalMetadataPackets>x.duePackets||
     x.expiredHeads>x.claims||x.expiredHeads>x.dueIndexes||x.deletionStopUnresolved!==false||
     !Number.isFinite(time(x.observedAtUtc)))||a.claims!==b.claims||
    ["foreignDuePackets","foreignDueIndexes"].some(k=>b[k]!==0)||
    PRIVATE_COUNTS.some(k=>a[k]!==0)||a.dueOperationalMetadataPackets!==0||
    r.dueOperationalMetadataPackets!==b.dueOperationalMetadataPackets||
    time(b.observedAtUtc)<primaryObserved||time(a.observedAtUtc)<time(b.observedAtUtc)||time(a.observedAtUtc)>record.at)
  fail("PRIVATE_CLEANUP_RECEIPT");
 const initialHard=b.duePackets-b.dueOperationalMetadataPackets+b.dueIndexes;
 // A zero-work private read is valid only after the separately verified
 // historical primary failure and the exact continuation marker.
 if(r.receipts.length===0){
  if(!primaryLate||PRIVATE_COUNTS.some(k=>b[k]!==0)||
     b.dueOperationalMetadataPackets!==0||
     PRIVATE_STATUS.some(k=>a[k]!==b[k])||
     r.databaseWritesPossible!==false||
     r.deadlineDueObservedAtInitialRead!==false||
     r.deadlineDueObservedDuringSweep!==false||r.deadlineDueObservedAtReadback===true)fail("PRIVATE_NO_WORK_RECEIPT");
  return;
 }
 if(r.databaseWritesPossible!==true)fail("PRIVATE_WORK_RECEIPT");
 if(r.deadlineDueObservedAtInitialRead!==(initialHard>0)||
    typeof r.deadlineDueObservedDuringSweep!=="boolean")fail("DEADLINE_EVIDENCE");
 const batchKeys=["runId","observedAtUtc","packets","indexRevisions","earlierIndexRevisionsRetired","claimsPreserved","remainingDuePackets","remainingExpiredHeads","hardDueAtSweep","commitAck","independentAggregateReceiptVerified"];
 const unique=new Set();let packets=0,indexes=0,early=0,positiveBatches=0,previous=time(b.observedAtUtc),remaining=b.duePackets,remainingHeads=b.expiredHeads,previousEmpty=false;
 for(const x of r.receipts){
  const at=time(x?.observedAtUtc);
  if(!exactKeys(x,batchKeys)||!/^P6-PRIVATE-SWEEP-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x.runId??"")||unique.has(x.runId)||
     !Number.isFinite(at)||at<previous||at>time(a.observedAtUtc)||
     !n(x.packets)||x.packets>128||!n(x.indexRevisions)||x.indexRevisions>1024||
     !n(x.earlierIndexRevisionsRetired)||x.earlierIndexRevisionsRetired>x.indexRevisions||x.claimsPreserved!==b.claims||
     !n(x.remainingDuePackets)||!n(x.remainingExpiredHeads)||x.remainingExpiredHeads>b.claims||!n(x.hardDueAtSweep)||
     x.commitAck!==true||remaining>x.packets+x.remainingDuePackets)fail("BATCH_RECEIPT");
  const empty=x.packets+x.indexRevisions===0;
  if(empty){
   // UV019 bounded continuation can observe an acknowledged empty sweep
   // after another worker clears a fresh due set. It has NO independent
   // deletion receipt and cannot explain any unaccounted initial work.
   // Only allow it after positive independently verified batches already
   // account for the entire original due inventory and remaining counts.
   if(!hasReadback||positiveBatches===0||previousEmpty||at<=previous||
      packets<b.duePackets||indexes-early<b.dueIndexes||remaining!==0||remainingHeads!==0||
      x.remainingDuePackets!==0||x.remainingExpiredHeads!==0||x.hardDueAtSweep!==0||
      x.independentAggregateReceiptVerified!==false)fail("EMPTY_BATCH_UNACCOUNTED_OR_UNVERIFIED");
  }else{
   if(x.independentAggregateReceiptVerified!==true||previousEmpty&&at<=previous)fail("BATCH_RECEIPT");
   positiveBatches++;
  }
  unique.add(x.runId);packets+=x.packets;indexes+=x.indexRevisions;early+=x.earlierIndexRevisionsRetired;
  previous=at;remaining=x.remainingDuePackets;remainingHeads=x.remainingExpiredHeads;previousEmpty=empty;
 }
 const hardDuring=r.receipts.some(x=>x.hardDueAtSweep>0),last=r.receipts.at(-1);
 if(r.deadlineDueObservedDuringSweep!==hardDuring||
    (!primaryLate&&!(initialHard>0||hardDuring||r.deadlineDueObservedAtReadback===true))||
    (r.deadlineDueObservedAtReadback===true&&positiveBatches<2)||
    r.receipts[0].hardDueAtSweep<initialHard)fail("DEADLINE_EVIDENCE");
 if(packets<b.duePackets||indexes-early<b.dueIndexes||last.remainingDuePackets!==0||last.remainingExpiredHeads!==0)
  fail("CLEANUP_ACCOUNTING");
}

export function verifyLatePrivateExpiryRecovery(run,jobs,log,expectedSha,now){
 const {primary,research,step}=inspectJobs(run,jobs,expectedSha,now);
 const records=readStepRecords(log,step);
 const start=time(step.started_at);
 const first=records[0].receipt;
 const checked=Array.isArray(first?.receipts)&&first.receipts.length>0?
  verifyPrimaryCompletedWork(records[0],expectedSha,start):
  {observed:verifyPrimaryNoWork(records[0],expectedSha,start),late:false};
 let continuation={};
 if(checked.late){
  // Old target: explicit skip. UV011 target: exact continuation marker
  // plus independently checked final private receipt. Never infer cleanup
  // from the marker alone, and never replay the failed run.
  if(records.length===2){
   verifyPrimaryHoldSkip(records[1]);
   continuation={privateExpirySkippedAfterPrimaryDeadlineIncident:true,fullRetentionCleanupVerified:false};
  }else{
   verifyPrivateContinuationMarker(records[1]);
   if(time(records[2].receipt?.before?.observedAtUtc)<checked.observed||
      records[1].at<checked.observed)fail("PRIVATE_CONTINUATION_CLOCK");
   verifyPrivateCleanup(records[2],expectedSha,checked.observed,{primaryLate:true});
   continuation={privateExpiryContinuedAfterPrimaryDeadlineIncident:true,fullRetentionCleanupVerified:true};
  }
 }else{
  if(records.length!==2)fail("UNEXPECTED_CONTINUATION_MARKER");
  verifyPrivateCleanup(records[1],expectedSha,checked.observed);
 }
 return {priorRunId:run.id,primaryJobId:primary.id,phase7JobId:research.id,
  // The combined receipt set is complete only when both independently
  // executed retention jobs have finished.
  completedAtUtc:new Date(Math.max(time(primary.completed_at),time(research.completed_at))).toISOString(),
  cleanupReadbackVerified:true,deadlineIncidentPreserved:true,retentionDeadlineGuaranteed:false,...continuation};
}
