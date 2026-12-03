/* 四柱推命の計算（日本標準時）。入力は端末内だけで使い、どこにも送らない。 */
const STEMS=['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const BRANCHES=['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
const STEM_EL=['木','木','火','火','土','土','金','金','水','水'];
const BRANCH_EL=['水','土','木','木','土','火','火','土','金','金','土','水'];
function jdn(y,m,d){const a=Math.floor((14-m)/12),yy=y+4800-a,mm=m+12*a-3;
  return d+Math.floor((153*mm+2)/5)+365*yy+Math.floor(yy/4)-Math.floor(yy/100)+Math.floor(yy/400)-32045;}
function validDate(y,m,d){if(![y,m,d].every(Number.isInteger))return false;if(y<1900||y>2100||m<1||m>12||d<1)return false;
  const dim=[31,(y%4===0&&y%100!==0)||y%400===0?29:28,31,30,31,30,31,31,30,31,30,31];return d<=dim[m-1];}
/* 太陽の見かけの黄経（度）。jd はユリウス日（世界時） */
function sunLon(jd){const r=Math.PI/180,T=(jd-2451545)/36525;
  const L0=280.46646+36000.76983*T+0.0003032*T*T, M=(357.52911+35999.05029*T-0.0001537*T*T)*r;
  const C=(1.914602-0.004817*T-0.000014*T*T)*Math.sin(M)+(0.019993-0.000101*T)*Math.sin(2*M)+0.000289*Math.sin(3*M);
  const om=(125.04-1934.136*T)*r; let l=L0+C-0.00569-0.00478*Math.sin(om);
  return ((l%360)+360)%360;}
/* 日本時間の年月日・時（小数）→ユリウス日（世界時） */
function jdFromJst(y,m,d,h){return jdn(y,m,d)-0.5+(h-9)/24;}
function pillar(i){i=((i%60)+60)%60;return{s:i%10,b:i%12,text:STEMS[i%10]+BRANCHES[i%12]};}
function sexIndex(s,b){for(let i=0;i<60;i++)if(i%10===s&&i%12===b)return i;return -1;}
/* ある時刻の年柱・月柱 */
function ymAt(y,m,d,h){const lon=sunLon(jdFromJst(y,m,d,h));
  const mIdx=Math.floor((((lon-315)%360)+360)%360/30);           /* 0=寅月（立春から） */
  let sy=y; if(m===1||(m===2&&lon<315&&lon>270))sy=y-1;            /* 立春前は前年 */
  const yP=pillar(((sy-4)%60+60)%60), mBranch=(mIdx+2)%12, mStem=((yP.s%5)*2+2+mIdx)%10;
  return{mIdx,yP,mP:{s:mStem,b:mBranch,text:STEMS[mStem]+BRANCHES[mBranch]}};}
/* hour: 0〜23 の整数、または null（不明） */
function bazi(y,m,d,hour){
  if(!validDate(y,m,d))return{error:'date'};
  if(hour!==null&&!(Number.isInteger(hour)&&hour>=0&&hour<=23))return{error:'hour'};
  const h=hour===null?12:hour+0.5;
  const cur=ymAt(y,m,d,h), yP=cur.yP, mP=cur.mP;
  const dIdx=((jdn(y,m,d)+49)%60+60)%60, dP=pillar(dIdx);
  /* 23時台の時干は翌日の日干から出す（当日扱い・翌日扱いのどちらの流派でも同じ時柱になる） */
  let hP=null; if(hour!==null){const hb=Math.floor((hour+1)/2)%12, base=hour===23?(dP.s+1)%10:dP.s, hs=((base%5)*2+hb)%10; hP={s:hs,b:hb,text:STEMS[hs]+BRANCHES[hb]};}
  /* 節入りの日かどうか（その日の0時と24時で月が変わる）。切り替わる時刻を二分法で探す */
  const a=ymAt(y,m,d,0), z=ymAt(y,m,d,24); let boundary=null;
  if(a.mIdx!==z.mIdx){let lo=0,hi=24;for(let i=0;i<30;i++){const mid=(lo+hi)/2;(ymAt(y,m,d,mid).mIdx===a.mIdx)?lo=mid:hi=mid;}
    const mins=Math.round(hi*60), hh=Math.min(23,Math.floor(mins/60)), mm=mins-hh*60;
    boundary={time:hh+'時'+String(Math.min(59,mm)).padStart(2,'0')+'分',hourOf:hh,
      before:{year:a.yP.text,month:a.mP.text},after:{year:z.yP.text,month:z.mP.text},yearChanges:a.yP.text!==z.yP.text};}
  const el={木:0,火:0,土:0,金:0,水:0};
  [yP,mP,dP].concat(hP?[hP]:[]).forEach(p=>{el[STEM_EL[p.s]]++;el[BRANCH_EL[p.b]]++;});
  return{year:yP.text,month:mP.text,day:dP.text,hour:hP?hP.text:null,
    dayStem:dP.s,elements:el,boundaryDay:!!boundary,boundary,lateNight:hour===23,nextDay:pillar(dIdx+1).text};
}
if(typeof module!=='undefined')module.exports={bazi,sunLon,jdFromJst,validDate,STEMS,BRANCHES};
