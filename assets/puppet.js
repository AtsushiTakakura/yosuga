/* 静止画の「目」と「口」だけを差し替えて動かす（パラパラ漫画を顔の一部だけで行う方式）。
   PUPPET.mount(親要素, {base:'…jpg', parts:{eyes:{src,x,y,w,h}, mouthA:{…}, mouthO:{…}}})
   x,y,w,h は元画像に対する割合（0〜1）。差し替え部分は周りをぼかした楕円で重ねるので、境目は見えない。
   ・まばたき：2.5〜6秒おきにランダム（0.12秒）。ときどき2回続ける
   ・話す：talk(true) の間、口を「あ」「お」「閉」で切り替える（1秒に約8回）
   ・呼吸：全体をごくわずかに拡大縮小 */
const PUPPET=(()=>{
function mount(host,cfg){
  if(cfg.talkVideo)return mountVideo(host,cfg);
  const wrap=document.createElement('div');wrap.className='pp';
  wrap.innerHTML=`<img class="pp-base" src="${cfg.base}" alt="">`+Object.entries(cfg.parts).map(([k,p])=>`<img class="pp-part" data-k="${k}" src="${p.src}" alt=""
     style="left:${p.x*100}%;top:${p.y*100}%;width:${p.w*100}%;height:${p.h*100}%">`).join('');
  host.appendChild(wrap);
  /* 元画像の縦横比のまま、親を覆うように置く（object-fit:cover と同じ計算。縦位置は cfg.posY） */
  const fit=()=>{const W=host.clientWidth,H=host.clientHeight,r=cfg.ratio;let w=W,h=W/r;if(h<H){h=H;w=H*r;}
    Object.assign(wrap.style,{width:w+'px',height:h+'px',left:(W-w)/2+'px',top:(H-h)*(cfg.posY??.5)+'px',inset:'auto'});};
  fit();addEventListener('resize',fit);
  const part=k=>wrap.querySelector(`[data-k="${k}"]`);
  const show=(k,on)=>{const e=part(k);if(e)e.style.opacity=on?1:0;};
  let alive=true,talking=false;
  (function blink(){if(!alive)return;setTimeout(()=>{show('eyes',true);setTimeout(()=>{show('eyes',false);
      if(Math.random()<.2)setTimeout(()=>{show('eyes',true);setTimeout(()=>show('eyes',false),110);},160);blink();},120);},2500+Math.random()*3500);})();
  let mt=0;function mouth(){if(!alive)return;clearTimeout(mt);if(!talking){show('mouthA',false);show('mouthO',false);return;}
    const r=Math.random();show('mouthA',r<.45);show('mouthO',r>=.45&&r<.7);mt=setTimeout(mouth,90+Math.random()*80);}
  return{talk(on){talking=on;mouth();},stop(){alive=false;talking=false;},el:wrap};}
/* 動画方式：待機ループと「話している」ループの2本を重ね、話している間だけ上の動画を出す。
   cfg = {base:'静止画（読み込み前に表示）', idleVideo:'…mp4', talkVideo:'…mp4', ratio, posY} */
function mountVideo(host,cfg){
  const wrap=document.createElement('div');wrap.className='pp pv';
  const v=src=>`<video src="${src}" muted loop playsinline autoplay preload="auto" poster="${cfg.base}"></video>`;
  wrap.innerHTML=`<img class="pp-base" src="${cfg.base}" alt="">`+(cfg.idleVideo?v(cfg.idleVideo):'')+v(cfg.talkVideo);
  host.appendChild(wrap);
  const vids=[...wrap.querySelectorAll('video')],tv=vids[vids.length-1];
  tv.classList.add('pv-talk');
  wrap.style.animation='none';
  vids.forEach(x=>Object.assign(x.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'cover'}));
  Object.assign(tv.style,{opacity:'0',transition:'opacity .35s ease'});
  const fit=()=>{const W=host.clientWidth,H=host.clientHeight,r=cfg.ratio;let w=W,h=W/r;if(h<H){h=H;w=H*r;}
    Object.assign(wrap.style,{width:w+'px',height:h+'px',left:(W-w)/2+'px',top:(H-h)*(cfg.posY??.5)+'px',inset:'auto'});};
  fit();addEventListener('resize',fit);
  vids.forEach(x=>{const p=x.play();if(p&&p.catch)p.catch(()=>{});});
  /* 一瞬の無音でちらつかないよう、話し終わりは0.7秒待ってから戻す */
  let off=0,on=false;
  function talk(t){if(t){clearTimeout(off);if(!on){on=true;tv.style.opacity=1;}}
    else if(on){clearTimeout(off);off=setTimeout(()=>{on=false;tv.style.opacity=cfg.idleVideo?0:1;},700);}}
  if(!cfg.idleVideo)tv.style.opacity=1;
  window.__pup=null;
  return window.__pup={talk,stop(){vids.forEach(x=>x.pause());},el:wrap};}
return{mount};
})();
