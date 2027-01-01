/* 「このご相談を、もっと深く」— 4部屋共通の個別相談の欄
   ・「読み解く」：鑑定メモ（READING.memo＝占術の根拠）と相談文を中継（GAS）に送り、AIが相談に当てはめて書く。
     AIが使えないとき（回数の上限・通信できない）は、決まりだけの見立てを出す。
     AIは鑑定メモにない星・札・数字を作らない（中継側の指示で固定）。
   使い方：DEEP.mount(親要素, {room:'タロット'|'四柱推命'|'西洋占星術'|'姓名判断', chart, q:最初の相談文, before:差し込み位置の要素}) */
const DEEP=(()=>{
const KEY={'四柱推命':'shichu','姓名判断':'seimei','西洋占星術':'astro','タロット':'tarot'};
const EX={
  'タロット':['この案件は受けた方がいい？','新しい取引先に、どんな条件で話を進めればいい？'],
  '四柱推命':['今の仕事のやり方を変えるべき？','明日はじめて会うクライアントとどう付き合えばいい？'],
  '西洋占星術':['今月、新しいことを始めてもいい？','気になる人とのお食事、どんなお店がいい？'],
  '姓名判断':['この名前で事業を始めていい？','人前で話すとき、どんなことに気をつけるといい？']};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=k=>{try{return localStorage.getItem(k)||'';}catch(e){return'';}};
const put=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
function today(){const d=new Date(),y=d.getFullYear(),m=d.getMonth()+1,dd=d.getDate();
  const jdn=Math.floor(Date.UTC(y,m-1,dd)/864e5)+2440588,i=(jdn+49)%60;
  return `${y}年${m}月${dd}日（今日の日の干支は「${'甲乙丙丁戊己庚辛壬癸'[i%10]}${'子丑寅卯辰巳午未申酉戌亥'[i%12]}」）`;}
function did(){let d=get('yosuga_did');if(!/^[0-9a-f]{32}$/.test(d)){const a=new Uint8Array(16);crypto.getRandomValues(a);d=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');put('yosuga_did',d);}return d;}
const CSS=`.deep{margin:18px 0 22px;padding:14px;border:1.5px solid rgba(216,184,120,.75);border-radius:14px;background:rgba(216,184,120,.06);text-align:left}
.deep h3{margin:0 0 4px;font-size:18px;color:#ecd59c;text-align:center}.deep .dp{margin:0 0 8px;font-size:13px;color:#cfc6b4;line-height:1.7;text-align:center}
.deep textarea{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;border:1.5px solid rgba(216,184,120,.8);background:#0c0905;color:#f3e6c4;font:16px/1.6 inherit;font-family:inherit;resize:vertical}
.deep .row2{display:flex;gap:8px;margin-top:8px}.deep .row2 button{flex:1;min-height:46px;border-radius:999px;border:1.5px solid #d8b878;background:linear-gradient(#2a1d0c,#140d05);color:#f3dfa8;font:700 15px inherit;font-family:inherit;cursor:pointer}
.deep .row2 .mic{flex:0 0 auto;padding:0 14px;font-weight:400}.deep .mic.on{background:#5a1d14}
.deep .ex{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0}.deep .ex button{padding:5px 10px;border-radius:99px;border:1px solid rgba(216,184,120,.5);background:none;color:#e6d3a0;font:12.5px inherit;font-family:inherit;cursor:pointer}
.deep .out{margin-top:12px}.deep .out p{font-size:15px;line-height:1.95;color:#ece6da;margin:0 0 10px}.deep .out h4{margin:14px 0 6px;font-size:15px;color:#f3dfa8}
.deep .out .src{font-size:12px;color:#a99d80;border-top:1px dashed rgba(216,184,120,.4);padding-top:8px;margin-top:10px}
.deep .wait{text-align:center;color:#cdbb92;font-size:14px;padding:14px 0}.deep .wait::after{content:'';display:inline-block;width:1em;animation:dots 1.4s steps(4) infinite;text-align:left}
@keyframes dots{0%{content:''}25%{content:'.'}50%{content:'..'}75%{content:'...'}}
.deep details{margin-top:12px;font-size:12.5px;color:#bfb390}.deep details input{width:60%;padding:6px 8px;border-radius:8px;border:1px solid rgba(216,184,120,.6);background:#0c0905;color:#f3e6c4;font:14px inherit}
.deep details button{padding:6px 12px;border-radius:99px;border:1px solid rgba(216,184,120,.6);background:none;color:#ecd59c;font:13px inherit;font-family:inherit;margin-left:6px;cursor:pointer}
.deep .note3{font-size:12.5px;color:#bfb390;line-height:1.7;margin-top:10px}
#read:not(.night) .deep.paper{background:#fffaf0;border-color:#b98a3e}#read:not(.night) .deep.paper h3{color:#7a1f14}
#read:not(.night) .deep.paper .dp,#read:not(.night) .deep.paper .note3,#read:not(.night) .deep.paper .out .src{color:#5a4a36}
#read:not(.night) .deep.paper .out p{color:#2a1c10}#read:not(.night) .deep.paper .out h4{color:#7a1f14}
#read:not(.night) .deep.paper textarea{background:#fff;color:#2a1c10;border-color:#b98a3e}
#read:not(.night) .deep.paper .ex button{color:#6b4a1c;border-color:#c9a66b}#read:not(.night) .deep.paper .wait{color:#6b4a1c}
#read:not(.night) .deep.paper .row2 button{background:#7a1f14;border-color:#7a1f14;color:#fff7e6}
#read:not(.night) .deep.paper .sv{color:#7a1f14;border-color:#b98a3e}
.deep .aq{font-size:14px;font-weight:700;color:#f3dfa8;text-align:center;margin:0 0 8px;line-height:1.6}#read:not(.night) .deep.paper .aq{color:#5a1a10}
.deep .more2{display:block;margin:10px auto 0;padding:8px 16px;border-radius:99px;border:1px solid rgba(216,184,120,.6);background:none;color:#ecd59c;font:14px inherit;font-family:inherit;cursor:pointer}#read:not(.night) .deep.paper .more2{color:#7a1f14;border-color:#b98a3e}
.deep .sv{display:block;margin:10px auto 0;padding:8px 16px;border-radius:99px;border:1px solid rgba(216,184,120,.6);background:none;color:#ecd59c;font:14px inherit;font-family:inherit;cursor:pointer}`;
function style(){if(document.getElementById('deepcss'))return;const s=document.createElement('style');s.id='deepcss';s.textContent=CSS;document.head.appendChild(s);}

/* 無料の見立て（AIなし） */
function freeHtml(o,q){
  if(o.fallback)return o.fallback;
  if(o.room==='タロット'){return `<p>カードの決まりによる答えは、この結果の一番上の「ご相談」の欄に出ています。</p>`;}
  const v=(typeof READING!=='undefined')&&READING.view(o.chart,q);if(!v)return'<p>このご相談の見立てを作れませんでした。</p>';
  return `<h4>${esc(v.title)}</h4>${v.facts.map(x=>`<p>${esc(x)}</p>`).join('')}${v.keys.length?`<h4>占術の見立て</h4>${v.keys.map(x=>`<p>${esc(x)}</p>`).join('')}`:''}${v.timing.length?`<h4>時期</h4>${v.timing.map(x=>`<p>${esc(x)}</p>`).join('')}`:''}`;}
function render(t){return String(t).split(/\n+/).map(x=>x.trim()).filter(Boolean).map(x=>/^【.+】$/.test(x)?`<h4>${esc(x.slice(1,-1))}</h4>`:`<p>${esc(x.replace(/^[#*\-・\s]+/,'').replace(/\*\*/g,''))}</p>`).join('');}

async function call(o,q,memo){
  const body={kind:'reading',tag:window.YOSUGA_TAG||'',room:KEY[o.room]||'tarot',q:q.slice(0,300),memo:String(memo||'').slice(0,5000),today:today(),did:did()};
  const r=await fetch(window.YOSUGA_API,{method:'POST',body:JSON.stringify(body)});return await r.json();}

function mount(parent,o){
  if(!parent||parent.querySelector('.deep'))return;style();
  const box=document.createElement('div');box.className='deep'+(o.paper?' paper':'');
  const hasMic=!!(window.SpeechRecognition||window.webkitSpeechRecognition);
  const asked=!!(o.auto&&o.q);
  box.innerHTML=`${asked?`<h3>ご相談への答え</h3><div class="aq">ご相談：「${esc(o.q)}」</div><div class="out"></div><button class="more2">別のご相談をする</button>`:''}
   <div class="inp"${asked?' hidden':''}><h3>${asked?'別のご相談':'このご相談を、もっと深く'}</h3>
   <p class="dp">聞きたいことを一つ、具体的に書いてください。${o.room==='タロット'?'いま引いたカード':'あなたの鑑定'}をもとに、そのご相談に答えます。</p>
   <textarea rows="3" maxlength="300" placeholder="例）${esc(EX[o.room][0])}">${asked?'':esc(o.q||'')}</textarea>
   <div class="ex">${EX[o.room].map(t=>`<button>${esc(t)}</button>`).join('')}</div>
   <div class="row2">${hasMic?'<button class="mic" aria-label="話して入力">🎤 話す</button>':''}<button class="go">読み解く</button></div></div>
   ${asked?'':'<div class="out"></div>'}`;
  (o.before&&o.before.parentNode===parent)?parent.insertBefore(box,o.before):parent.appendChild(box);
  const ta=box.querySelector('textarea'),out=box.querySelector('.out'),inp=box.querySelector('.inp'),aq=box.querySelector('.aq');
  if(asked){box.querySelector('.more2').onclick=e=>{inp.hidden=false;e.target.remove();ta.focus();};}
  box.querySelectorAll('.ex button').forEach(b=>b.onclick=()=>{ta.value=b.textContent;ta.focus();});
  if(hasMic){const mic=box.querySelector('.mic');let rec=null;
    mic.onclick=()=>{if(rec){rec.stop();return;}const R=window.SpeechRecognition||window.webkitSpeechRecognition;rec=new R();rec.lang='ja-JP';rec.interimResults=true;
      const base=ta.value;rec.onresult=ev=>{ta.value=base+[...ev.results].map(x=>x[0].transcript).join('');};
      rec.onend=()=>{rec=null;mic.classList.remove('on');mic.textContent='🎤 話す';};rec.onerror=rec.onend;
      mic.classList.add('on');mic.textContent='■ 止める';rec.start();};}
  const go=box.querySelector('.go');
  go.onclick=async()=>{
    const q=(ta.value.trim()||(asked&&!box.dataset.done?o.q:''));if(!q){ta.focus();return;}box.dataset.done='1';if(aq)aq.textContent=`ご相談：「${q}」`;
    const info=window.ASK?ASK.classify(q):{type:'general'};
    if(info.type==='stop'){out.innerHTML=`<p>${esc(info.stop.msg)}</p><p><a href="${info.stop.link}" target="_blank" rel="noopener" style="color:#f3dfa8">相談窓口を見る</a></p>`;return;}
    const memo=(typeof READING!=='undefined')&&READING.memo(o.chart,q);
    if(!window.YOSUGA_API){out.innerHTML=freeHtml(o,q);return;}
    out.innerHTML='<div class="wait">先生が読み解いています</div>';
    try{const j=await call(o,q,memo&&memo.text);
      if(j.error){const M={device_limit:'今日の読み解きの回数を使い切りました。また明日どうぞ。代わりに、占いの決まりによる見立てをお出しします。',daily_limit:'今日は館の受付が上限に達しました。また明日どうぞ。代わりに、占いの決まりによる見立てをお出しします。',not_configured:'ただいま準備中です。'};
        out.innerHTML=`<p>${esc(M[j.error]||'うまく読み解けませんでした。少し時間をおいてもう一度どうぞ。')}</p>`+freeHtml(o,q);return;}
      out.innerHTML=render(j.text);if(asked)out.scrollIntoView({behavior:'smooth',block:'start'});
    }catch(e){out.innerHTML='<p>通信できませんでした。電波のよい所でもう一度どうぞ。</p>'+freeHtml(o,q);}
  };
  if(o.auto&&o.q)setTimeout(()=>go.click(),300);
}
return{mount};
})();
window.DEEP=DEEP;
