/** Rolling renewal of the two existing managed Cron leases. Replaces the one-shot,
 * hard-coded fixed-window extension: every run reads the LIVE expiry of each job and,
 * only when it is within 7 days of lapsing, extends it by 14 days using the existing
 * exact-readback renewExactLease primitive (same bounds: end <= now+32d, step <= 14d).
 * Never renews past TRAVNR_CRON_LEASE_CEILING_UTC, the owner's one-time standing
 * authorization of how long the clock may keep running. No new job, no enabling,
 * no credential change, no provider, database, paid authority or target dispatch. */
import {ACTUAL_PAIR,renewExactLease,managedSpec,auditedNotification} from "./cron-admin.mjs";
const HOL=s=>{throw Error("HOLD_LEASE_ROLLING_"+s)};
const sha=s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s);
const DAY=86400000,STEP=14*DAY,TRIGGER=7*DAY;
const zero={providerCalls:0,databaseWrites:0,targetDispatches:0,paidAuthorityGranted:false};
const iso=n=>new Date(n).toISOString();
/** cron-job.org stores expiresAt as the integer YYYYMMDDHHMMSS (UTC). */
export function expiryNumToMs(n){
 if(!Number.isSafeInteger(n)||n<20000101000000||n>29991231235959)HOL("EXPIRY_SHAPE");
 const s=String(n),ms=Date.parse(s.slice(0,4)+"-"+s.slice(4,6)+"-"+s.slice(6,8)+"T"+s.slice(8,10)+":"+s.slice(10,12)+":"+s.slice(12,14)+".000Z");
 if(!Number.isFinite(ms)||Number(iso(ms).slice(0,19).replace(/[-:T]/g,""))!==n)HOL("EXPIRY_SHAPE");
 return ms;
}
/** Pure decision: no write unless inside the trigger window; never past the ceiling. */
export function planRenewal({priorMs,now,ceilingMs}){
 if(!Number.isFinite(ceilingMs))HOL("CEILING");
 if(priorMs<now+30*60000)HOL("ALREADY_LAPSED_OR_TOO_CLOSE_DO_NOT_REPAIR");
 if(priorMs>now+TRIGGER)return {action:"NONE_FAR_ENOUGH"};
 if(priorMs>=ceilingMs)return {action:"NONE_AT_OWNER_CEILING"};
 return {action:"RENEW",untilMs:Math.min(priorMs+STEP,ceilingMs)};
}
/** Field names only, never values: what the renewal's comparison would refuse. */
export function differences(live,spec){
 const headers=Object.fromEntries(Object.entries(live?.extendedData?.headers??{}).map(([k,v])=>[k.toLowerCase(),v]));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 return [
  ...["title","url","saveResponses","requestMethod","type","requestTimeout","redirectSuccess"].filter(k=>!same(live?.[k],spec[k])),
  ...(live?.auth?.enable===false?[]:["auth.enable"]),
  ...(live?.extendedData?.body===spec.extendedData.body?[]:["body"]),
  ...(Object.keys(headers).length===4?[]:["headers.count"]),
  ...Object.entries(spec.extendedData.headers).filter(([k,v])=>headers[k.toLowerCase()]!==v).map(([k])=>"headers."+k.toLowerCase()),
  ...Object.entries(spec.schedule).filter(([k,v])=>!same(live?.schedule?.[k],v)).map(([k])=>"schedule."+k),
  ...Object.entries(spec.notification).filter(([k,v])=>!same(live?.notification?.[k],v)).map(([k])=>"notification."+k)];
}
/** Read-only dry run: same checks and decisions, zero writes. */
export async function planRolling({env,now},{request}){
 if(!sha(env.GITHUB_SHA)||!Number.isSafeInteger(now))HOL("SCOPE");
 const c=env.TRAVNR_CRON_LEASE_CEILING_UTC,ceilingMs=Date.parse(c);
 if(typeof c!=="string"||iso(ceilingMs)!==c||ceilingMs>now+400*DAY)HOL("CEILING");
 const rows=[];
 for(const x of ACTUAL_PAIR){
  const live=(await request("GET","/jobs/"+x.jobId)).jobDetails;
  if(live?.jobId!==x.jobId||live.enabled!==true)HOL("RENEW_ACTIVE_ONLY");
  const priorMs=expiryNumToMs(live.schedule?.expiresAt),plan=planRenewal({priorMs,now,ceilingMs});
  // Checked at every dry run, not first on the day a renewal is due.
  const token=/^github_pat_[A-Za-z0-9_]{25,}$/.test(env.TRAVNR_CRON_RELAY_TOKEN??"")?env.TRAVNR_CRON_RELAY_TOKEN:"github_pat_"+"x".repeat(40);
  const differs=differences(live,auditedNotification(managedSpec({lane:x.lane,until:iso(priorMs),token,now})));
  rows.push({...x,priorUntil:iso(priorMs),wouldDo:plan.action,differs,...(plan.untilMs?{wouldRenewTo:iso(plan.untilMs)}:{})});
 }
 return {status:"ROLLING_LEASE_DRY_RUN_READ_ONLY_NO_WRITE",ceiling:c,rows,cronMutations:0,...zero};
}
export async function renewRolling({env,now},{request,main,emit=()=>{}}){
 if(env.TRAVNR_LEASE_CONTINUITY_ARMED!=="1"||!sha(env.GITHUB_SHA)||!Number.isSafeInteger(now)||
    typeof env.TRAVNR_CRON_RELAY_TOKEN!=="string"||!/^github_pat_[A-Za-z0-9_]{25,}$/.test(env.TRAVNR_CRON_RELAY_TOKEN))HOL("SCOPE");
 const c=env.TRAVNR_CRON_LEASE_CEILING_UTC,ceilingMs=Date.parse(c);
 if(typeof c!=="string"||iso(ceilingMs)!==c||ceilingMs>now+400*DAY)HOL("CEILING");
 const pin=env.GITHUB_SHA,token=env.TRAVNR_CRON_RELAY_TOKEN,rows=[];
 for(const x of ACTUAL_PAIR){
  const live=(await request("GET","/jobs/"+x.jobId)).jobDetails;
  if(live?.jobId!==x.jobId||live.enabled!==true)HOL("RENEW_ACTIVE_ONLY");
  const priorMs=expiryNumToMs(live.schedule?.expiresAt),plan=planRenewal({priorMs,now,ceilingMs});
  if(plan.action!=="RENEW"){rows.push({...x,priorUntil:iso(priorMs),action:plan.action});continue;}
  const r=await renewExactLease({lane:x.lane,until:iso(plan.untilMs),priorUntil:iso(priorMs),token,now,jobId:x.jobId,
   confirm:"RENEW_ACTIVE_MANAGED_CRON_LEASE_ONLY",pin},{request,main,emit});
  rows.push({...x,priorUntil:iso(priorMs),until:iso(plan.untilMs),action:"RENEWED",status:r.status});
 }
 return {status:rows.some(r=>r.action==="RENEWED")?"ROLLING_LEASE_RENEWED_VERIFIED":"ROLLING_LEASE_NO_WRITE_NEEDED",relayPin:pin,ceiling:c,rows,...zero};
}
