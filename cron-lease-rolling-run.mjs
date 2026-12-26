/** Workflow entrypoint for cron-lease-rolling.mjs. Confined to the two exact existing job IDs,
 * GET/PATCH only, bounded reads/writes, relay main must equal the running commit. */
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {renewRolling,planRolling} from "./cron-lease-rolling.mjs";
const REPO="HKcode22/TravnrClockRelay",ROOT="https://api.github.com/repos/"+REPO;
const HOL=s=>{throw Error("HOLD_LEASE_ROLLING_"+s)};
async function run(){
 const e=process.env;
 if(e.GITHUB_ACTIONS!=="true"||e.GITHUB_REPOSITORY!==REPO||e.GITHUB_REF!=="refs/heads/main"||!["schedule","workflow_dispatch"].includes(e.GITHUB_EVENT_NAME)||
    e.GITHUB_RUN_ATTEMPT!=="1"||e.TRAVNR_LEASE_CONTINUITY_ARMED!=="1"||e.TRAVNR_LEASE_ENV_READY!=="1"||
    [e.TRAVNR_TARGET_ACTIONS_TOKEN,e.DATABASE_URL,e.AERODATABOX_API_KEY,e.RAPIDAPI_KEY].some(Boolean)||
    typeof e.GITHUB_TOKEN!=="string"||e.GITHUB_TOKEN.length<16||typeof e.TRAVNR_CRON_ACCOUNT_KEY!=="string"||e.TRAVNR_CRON_ACCOUNT_KEY.length<16||
    e.NODE_TLS_REJECT_UNAUTHORIZED==="0")HOL("WORKFLOW_SCOPE");
 const gh=async p=>{const r=await fetch(ROOT+p,{headers:{Authorization:"Bearer "+e.GITHUB_TOKEN,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"},redirect:"error",signal:AbortSignal.timeout(10000)});if(!r.ok)HOL("GITHUB_READ_"+r.status);return r.json()};
 const main=async()=>(await gh("/git/ref/heads/main")).object?.sha;
 let reads=0,writes=0;
 const request=async(method,p,body)=>{
  if(!["GET","PATCH"].includes(method)||!/^\/jobs(?:\/889047[56])?$/.test(p)||(method==="GET"?++reads>24:++writes>2))HOL("CRON_BOUND");
  const r=await fetch("https://api.cron-job.org"+p,{method,headers:{Authorization:"Bearer "+e.TRAVNR_CRON_ACCOUNT_KEY,"Content-Type":"application/json"},redirect:"error",signal:AbortSignal.timeout(12000),...(body?{body:JSON.stringify(body)}:{})});
  if(!r.ok)HOL("CRON_HTTP_"+r.status+"_NO_REPLAY");
  const a=await r.json();await new Promise(x=>setTimeout(x,250));return a;
 };
 const dry=e.GITHUB_EVENT_NAME==="workflow_dispatch";
 if(dry&&(await main())!==e.GITHUB_SHA)HOL("MAIN_DRIFT");
 const out=dry?await planRolling({env:e,now:Date.now()},{request}):await renewRolling({env:e,now:Date.now()},{request,main,emit:x=>console.log(JSON.stringify(x))});
 console.log(JSON.stringify({...out,cronApiReads:reads,cronApiWrites:writes}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))run().catch(e=>{console.error(/^HOLD_(LEASE_ROLLING|CRON_ADMIN)_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_LEASE_ROLLING_REDACTED");process.exit(2)});
