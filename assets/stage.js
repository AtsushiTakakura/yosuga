/* 部屋共通の土台：占い師の動画（待機ループ＋動作）、語りの枠、粒子。部屋ごとの見た目は各ページのCSSと ROOM 設定で変える */
const $=s=>document.querySelector(s);
/* 「← 前へ」：これまでの選択を記録しておき、最後の一手を除いて早送りで再現する */
const PKEY='replay:'+location.pathname;let REPLAY=[];try{REPLAY=JSON.parse(sessionStorage.getItem(PKEY)||'[]');sessionStorage.removeItem(PKEY);}catch(e){}
let STEPS=[],PENDING=null;const fast=()=>REPLAY.length>0;
const wait=ms=>new Promise(r=>setTimeout(r,fast()?0:ms));
const rnd=n=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n;};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ROOM=window.ROOM||{};
/* 背景：待機ループ（なければ静止画）。動作の動画は上に重ねて再生し、終わったら消す */
(function(){const st=$('#stage');
  const bg=document.createElement('div');bg.style.cssText=`position:fixed;inset:-40px;background:url(${ROOM.still}) center/cover;filter:blur(28px) brightness(.4);transform:scale(1.1);z-index:-1`;document.body.prepend(bg);
  const img=document.createElement('img');img.id='still';img.src=ROOM.still;img.alt='';st.prepend(img);
  if(ROOM.idle){const v=document.createElement('video');v.id='idle';Object.assign(v,{muted:true,loop:false,autoplay:true,playsInline:true});v.setAttribute('playsinline','');v.src=ROOM.idle;
    /* 同じ動きを延々くり返すと作り物に見えるので、一度動いたら止まり、15〜35秒おきに時々だけ動く */
    v.oncanplay=()=>{v.oncanplay=null;v.play().catch(()=>{});img.style.opacity=0;};
    v.onended=()=>{setTimeout(()=>{if(document.hidden)return v.onended();v.currentTime=0;v.play().catch(()=>{});},15000+rnd(20000));};img.after(v);}
  if(ROOM.talk){const t=document.createElement('video');t.id='talkv';Object.assign(t,{muted:true,loop:true,autoplay:true,playsInline:true});t.setAttribute('playsinline','');t.src=ROOM.talk;
    t.oncanplay=()=>t.play().catch(()=>{});(st.querySelector('#idle')||img).after(t);}
  const a=document.createElement('video');a.id='act';Object.assign(a,{muted:true,playsInline:true});a.setAttribute('playsinline','');(st.querySelector('#idle')||img).after(a);})();
const act=$('#act');
function playClip(name){const src=ROOM.clips&&ROOM.clips[name];if(!src||fast())return Promise.resolve(false);
  return new Promise(res=>{let done=false;const fin=ok=>{if(done)return;done=true;act.style.opacity=0;res(ok);};
    act.onerror=()=>fin(false);act.src=src;act.currentTime=0;
    act.oncanplay=()=>{act.oncanplay=null;act.play().catch(()=>fin(false));act.style.opacity=1;};
    act.onended=()=>fin(true);setTimeout(()=>fin(true),15000);});}
/* 先生が話している間だけ「話す動画」を重ねる（文字数から長さを見積もる） */
let talkT=0;function talkFor(t){const v=document.getElementById('talkv');if(!v||fast())return;clearTimeout(talkT);
  const n=String(t).replace(/\s/g,'').length;if(!n)return;v.style.opacity=1;talkT=setTimeout(()=>v.style.opacity=0,Math.min(7000,1200+n*110));}
/* 語りの枠 */
const msg=$('#msg');
function say(h,p,html){if(PENDING){STEPS.push(PENDING);PENDING=null;}
  talkFor((h||'')+(p||''));
  msg.innerHTML=`${h?`<h2>${esc(h)}</h2>`:''}${p?`<p>${esc(p)}</p>`:''}${html||''}`;msg.classList.remove('hide');
  if(REPLAY.length&&msg.querySelector('button')){const st=REPLAY.shift();setTimeout(()=>{for(const [k,v] of Object.entries(st.vals||{})){const el=document.getElementById(k);if(el)el.value=v;}
    const b=st.sel&&msg.querySelector(st.sel);if(b)b.click();else REPLAY=[];},30);}}
msg.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!msg.contains(b))return;const vals={};msg.querySelectorAll('input,select').forEach(i=>{if(i.id&&i.type!=='file')vals[i.id]=i.value;});
  PENDING={sel:b.dataset.i!=null?`button[data-i="${b.dataset.i}"]`:(b.id?'#'+b.id:null),vals};},true);
/* 左上「前へ」・右上「部屋の一覧」 */
(function(){const st=$('#stage');const bk=document.createElement('button');bk.className='back';bk.id='navback';bk.textContent='← 前へ';
  const hm=document.createElement('a');hm.className='back home';hm.href='index.html';hm.textContent='部屋の一覧';
  st.querySelectorAll('a.back').forEach(a=>{if(!a.closest('#read'))a.remove();});st.append(bk,hm);
  bk.onclick=()=>{if(!STEPS.length){location.href='index.html';return;}try{sessionStorage.setItem(PKEY,JSON.stringify(STEPS.slice(0,-1)));}catch(e){}location.reload();};})();
function hideMsg(){msg.classList.add('hide');}
function ask(h,p,opts){return new Promise(res=>{say(h,p,`<div class="opts">${opts.map((o,i)=>`<button class="opt" data-i="${i}">${o}</button>`).join('')}</div>`);
  msg.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>res(+b.dataset.i));});}
function btn(h,p,label,extra){return new Promise(res=>{say(h,p,(extra||'')+`<button class="main" id="go">${esc(label)}</button>`);$('#go').onclick=()=>res();});}
/* 粒子：部屋ごとに形と色を変える（ROOM.fx = ember|gold|ink|star） */
const cv=$('#fx'),cx=cv.getContext('2d');let P=[],bursts=[];const DPR=devicePixelRatio||1;
const fit=()=>{const r=cv.getBoundingClientRect();cv.width=r.width*DPR;cv.height=r.height*DPR;};addEventListener('resize',fit);fit();
const FX={ember:{h:[20,40],vy:-1.1,l:.012,s:1.4},gold:{h:[38,50],vy:-.5,l:.010,s:1.2},ink:{h:[0,0],vy:.25,l:.008,s:2.6,ink:1},star:{h:[200,240],vy:-.2,l:.012,s:1.0,tw:1}};
function emit(x,y,w,n,kind){const f=FX[kind||ROOM.fx||'gold'];for(let i=0;i<n;i++)P.push({x:(x+(Math.random()-.5)*w)*cv.width,y:y*cv.height+(Math.random()-.5)*14,
  vx:(Math.random()-.5)*.6,vy:f.vy*(.4+Math.random()),l:1,s:(1+Math.random()*2)*f.s*DPR,h:f.h[0]+Math.random()*(f.h[1]-f.h[0]),f});}
function burst(x,y,w,ms,kind){bursts.push({x,y,w,until:performance.now()+(ms||600),kind});}
function burstAt(el,ms,kind){const s=$('#stage').getBoundingClientRect(),r=el.getBoundingClientRect();
  burst((r.left+r.width/2-s.left)/s.width,(r.top+r.height/2-s.top)/s.height,Math.max(.05,r.width/s.width),ms,kind);}
function emitAt(cxp,cyp,n,kind){const s=$('#stage').getBoundingClientRect();emit((cxp-s.left)/s.width,(cyp-s.top)/s.height,.01,n,kind);}
(function loop(){cx.clearRect(0,0,cv.width,cv.height);const now=performance.now();bursts=bursts.filter(b=>b.until>now);for(const b of bursts)emit(b.x,b.y,b.w,2,b.kind);
  if(ROOM.ambient&&Math.random()<ROOM.ambient)emit(Math.random(),ROOM.fx==='ink'?-.02:1.02,0,1);
  P=P.filter(p=>(p.l-=p.f.l)>0&&p.y>-40&&p.y<cv.height+40);
  for(const p of P){p.x+=p.vx*DPR;p.y+=p.vy*DPR;p.vx+=(Math.random()-.5)*.06;
    if(p.f.ink){cx.globalCompositeOperation='source-over';cx.fillStyle=`rgba(20,16,12,${p.l*.35})`;cx.beginPath();cx.arc(p.x,p.y,p.s*2.2,0,7);cx.fill();continue;}
    cx.globalCompositeOperation='lighter';const a=p.f.tw?p.l*(.5+.5*Math.sin(now/90+p.x)):p.l;
    const g=cx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.s*4);g.addColorStop(0,`hsla(${p.h},100%,88%,${a})`);g.addColorStop(1,`hsla(${p.h},100%,60%,0)`);
    cx.fillStyle=g;cx.beginPath();cx.arc(p.x,p.y,p.s*4,0,7);cx.fill();}
  cx.globalCompositeOperation='source-over';requestAnimationFrame(loop);})();
function shade(on){$('#shade').classList.toggle('on',on);}
function showRead(html){const r=$('#read');r.innerHTML=html;r.classList.add('show');r.scrollTop=0;requestAnimationFrame(()=>r.classList.add('vis'));}
function countUp(el,to,ms){return new Promise(res=>{const t0=performance.now();(function f(){const k=Math.min(1,(performance.now()-t0)/ms);el.textContent=Math.round(to*k);k<1?requestAnimationFrame(f):res();})();});}
const LUCKY=['白いハンカチ','温かいコーヒー','赤いボールペン','ペットボトルの水','付箋','ミントのガム','小さな観葉植物','腕時計','手帳','お気に入りの財布','新しいノート','ハーブティー'];
