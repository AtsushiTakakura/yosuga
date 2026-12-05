/* よすがのお支払い（PayPay）。
   会員かどうかは、サーバー（GAS）がPayPayに支払いを確かめてから出す「通行証」（署名つき）で決まる。
   金額はサーバー側で決める。ページから金額は送らない。 */
const PAY=(()=>{
const LS=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch(e){return null;}};
const PLANS={
  member:{yen:980,name:'よすが会員（30日）'},
  night:{yen:200,name:'ひと晩だけ（24時間）'},
  upgrade:{yen:780,name:'よすが会員（ひと晩からの切り替え・30日）'}};
function dec(t){try{let b=String(t).split('.')[0].replace(/-/g,'+').replace(/_/g,'/');while(b.length%4)b+='=';return JSON.parse(atob(b));}catch(e){return null;}}
const day=()=>new Date().toDateString();
function usedNights(p){try{return JSON.parse(LS('yosuga_pack_'+p.id)||'[]');}catch(e){return[];}}
/* 今使える通行証（なければ null）。回数券は「今夜すでに使い始めた」か「残りがある」ときだけ有効 */
function pass(){const t=LS('yosuga_pass');const p=t&&dec(t);if(!p||!(p.exp>Date.now()))return null;
  if(p.plan==='pack'){const u=usedNights(p);if(u.length>=p.nights&&!u.includes(day()))return null;}return p;}
/* 回数券：その夜の最初のご相談で1夜分を使う */
function useNight(){const p=pass();if(!p||p.plan!=='pack')return;const u=usedNights(p);if(!u.includes(day())){u.push(day());LS('yosuga_pack_'+p.id,JSON.stringify(u));}}
const tag=()=>window.YOSUGA_TAG||'';
async function create(plan,room){return AI.call({kind:'pay_create',tag:tag(),plan,room,back:location.href,ua:navigator.userAgent,pass:plan==='upgrade'?(LS('yosuga_pass')||''):''});}
async function status(id){return AI.call({kind:'pay_status',tag:tag(),id});}
/* 支払い画面へ。戻ってきたら続きが書けるよう、書きかけの文を残しておく */
async function start(plan,room,draft){const j=await create(plan,room);if(!j||j.error)return j||{error:'offline'};
  LS('yosuga_paying',JSON.stringify({id:j.id,t:Date.now(),room}));if(draft)LS('yosuga_draft',draft);location.href=j.url;return j;}
/* 支払い待ち（戻ってきた直後）の確認。最大60秒、3秒おきに確かめる */
function pending(){const q=new URLSearchParams(location.search).get('paid');if(q)return q;try{const o=JSON.parse(LS('yosuga_paying')||'null');if(o&&Date.now()-o.t<30*60000)return o.id;}catch(e){}return null;}
async function confirm(id,onTick){for(let i=0;i<20;i++){const j=await status(id);
    if(j&&j.pass){LS('yosuga_pass',j.pass);LS('yosuga_paying',null);return{ok:true,plan:j.plan,yen:j.yen};}
    if(j&&/CANCELED|EXPIRED|FAILED/.test(j.status||'')){LS('yosuga_paying',null);return{ok:false,why:'canceled'};}
    if(j&&j.error&&j.error!=='pay_not_configured')return{ok:false,why:j.error};
    if(onTick)onTick(i);await new Promise(r=>setTimeout(r,3000));}
  return{ok:false,why:'wait'};}
function draft(){const d=LS('yosuga_draft');LS('yosuga_draft',null);return d||'';}
return{PLANS,pass,useNight,start,pending,confirm,draft,dec};
})();
