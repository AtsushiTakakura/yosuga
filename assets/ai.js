/* 占い師との会話・手相の写真読み取りの呼び出し口。
   1) YOSUGA_API（Gemini を中継する GAS）があればそれを使う
   2) なければ claude.ai の中で見ているときだけ Claude（sample）を使う
   3) どちらも無ければ null を返す（画面は手入力の流れに切り替える） */
const AI=(()=>{
let samp=undefined;
async function sample(){if(samp!==undefined)return samp;try{samp=window.claude&&window.claude.use?await Promise.race([window.claude.use('sample'),new Promise(r=>setTimeout(()=>r(null),6000))]):null;}catch(e){samp=null;}return samp;}
async function available(){return !!(window.YOSUGA_API||await sample());}
const b64=blob=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(',')[1]);f.readAsDataURL(blob);});
/* 写真は長辺1024pxに縮めてから送る（通信量と費用を抑える） */
async function shrink(file,max=1024){const img=await createImageBitmap(file);const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',.85));}
/* claude.ai の中で見ているときは外部への通信が止められるので、中継が使えなければ Claude に切り替える */
let apiOK=true;
async function post(body){if(!window.YOSUGA_API||!apiOK)return null;
  try{const r=await fetch(window.YOSUGA_API,{method:'POST',body:JSON.stringify(body)});return await r.json();}catch(e){apiOK=false;return null;}}
/* この端末の識別（乱数。サーバーが無料の夜と回数を確かめるのに使う。個人を特定する情報ではない） */
function did(){try{let d=localStorage.getItem('yosuga_did');if(!/^[0-9a-f]{32}$/.test(d||'')){const a=new Uint8Array(16);crypto.getRandomValues(a);d=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');localStorage.setItem('yosuga_did',d);}return d;}catch(e){return'';}}
async function chat(system,messages,turn){/* messages:[{role:'user'|'assistant',content}]。turn：同じ質問の書き直しは同じ値 */
  let pass='';try{pass=localStorage.getItem('yosuga_pass')||'';}catch(e){}
  const j=await post({kind:'chat',tag:window.YOSUGA_TAG||'',system,messages,did:did(),pass,turn:turn||''});if(j){if(j.error)throw j;return j.text;}
  const s=await sample();if(!s)throw{code:'unavailable'};
  const res=await s([{role:'user',content:system+'\n\n（ここから会話）'},{role:'assistant',content:'承知しました。'},...messages],{modelTier:'quick',cache:false});return res.text;}
async function vision(prompt,blob){
  const j=await post({kind:'vision',tag:window.YOSUGA_TAG||'',prompt,image:await b64(blob),mime:'image/jpeg'});if(j){if(j.error)throw j;return j.text;}
  const s=await sample();if(!s)throw{code:'unavailable'};
  let lim={};try{lim=await s.limits();}catch(e){}if(!lim.images)throw{code:'no_images'};
  const res=await s(prompt,{images:[blob],modelTier:'default',cache:false});return res.text;}
const json=t=>{const m=String(t).match(/\{[\s\S]*\}/);return m?JSON.parse(m[0]):null;};
return{available,chat,vision,shrink,json,call:post};
})();
