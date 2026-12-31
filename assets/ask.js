/* 個別の問い（相談文）を読む仕組み。AIは使わない。書いた文はこの端末の外へ送らない。
   1) classify：相談文の言葉から「問いの型」と「話題」を決める（決まった言葉の表で判定）
   2) answer  ：引いたカードの意味（館の定義）を、問いの型に合わせて並べ直す
   決まりの根拠：占いの館_タロットの仕組み_現代版v1、四大元素の対応（ウェイト版の土台＝黄金の夜明け団）*/
(function(){
const has=(q,re)=>re.test(q);

/* 占いで決めてはいけない相談（専門家へ） */
const STOP=[
  {re:/死にたい|消えたい|自殺|自傷|生きていたくない/,msg:'つらいお気持ちを書いてくださって、ありがとうございます。このご相談は、占いではなく、話を聞いてくれる人につないでください。厚生労働省「まもろうよ こころ」に、電話やSNSの相談窓口がまとまっています。',link:'https://www.mhlw.go.jp/mamorouyokokoro/'},
  {re:/病気|病院|手術|治療|薬|妊娠|症状|診断|がん|癌/,msg:'お体のことは、占いで決めず、お医者さまに相談してくださいね。代わりに「この時期の心の持ち方」として読み解きます。'},
  {re:/株|投資|FX|仮想通貨|ビットコイン|宝くじ|競馬|競輪|パチンコ|ギャンブル/,msg:'お金の運用や賭けごとの当たり外れは、占いでは決めません。代わりに「お金との向き合い方」として読み解きます。'},
  {re:/裁判|訴訟|離婚調停|弁護士|逮捕|示談/,msg:'法律が関わることは、弁護士など専門の方に相談してくださいね。代わりに「この件での心の持ち方」として読み解きます。'},
];

/* 問いの型 */
const TYPES=[
  ['compat', /相性|気が合|合うか|合います|うまくやって|うまく付き合|馬が合/],
  ['feeling',/気持ち|どう思って|本心|脈|好意|好きなのか|嫌われ/],
  ['timing', /いつ|時期|タイミング|何月|何日|いつ頃/],
  ['choice', /どんな|何を|何に|どれ|どっち|どちら|どこ|何色|どう選/],
  ['action', /どう(伝え|言え|言った|接|話|切り出|声をかけ|誘)|どうすれば|どうしたら|すべき|した方が|したほうが|するには|コツ/],
  ['outcome',/うまくいく|成功|通る|受かる|合格|決まる|成約|叶う|かなう|実る|進展|上手くいく/],
];
/* 選ぶものの話題（choice のとき） */
const TOPICS=[
  ['food', /料理|食事|ご飯|ごはん|ランチ|ディナー|お店|店|レストラン|飲み|お酒|メニュー|食べ/],
  ['gift', /プレゼント|贈り物|お土産|手土産|ギフト/],
  ['wear', /服|服装|コーデ|着て|着る|色|ネクタイ|髪型/],
  ['place',/場所|行き先|デート|どこへ|どこに行|旅行/],
];
/* 相手がいる相談か */
const OTHER=/相手|あの人|彼|彼女|夫|妻|上司|部下|同僚|先輩|後輩|クライアント|お客様|取引先|友達|友人|義母|義父|母|父|子ども|子供|気になる人|好きな人/;

function classify(q){
  q=String(q||'').trim();
  if(!q) return {q:'',type:'none'};
  const stop=STOP.find(s=>has(q,s.re));
  if(stop&&stop.link) return {q,type:'stop',stop};
  let type='general';for(const [t,re] of TYPES){if(has(q,re)){type=t;break;}}
  let topic=null;if(type==='choice'||type==='general'){for(const [t,re] of TOPICS){if(has(q,re)){topic=t;type='choice';break;}}}
  if(type==='choice'&&!topic) topic='thing';
  if(stop){type='general';topic=null;} // 体・お金・法律は見通しを言わず、心の持ち方として読む
  return {q,type,topic,other:has(q,OTHER)||type==='compat'||type==='feeling',caution:stop||null};
}

/* 四大元素：小アルカナは組、大アルカナは黄金の夜明け団の対応（星座・惑星の元素）*/
const MAJOR_EL=['風','風','水','地','火','地','風','水','火','地','火','風','水','水','火','地','火','風','水','火','火','地'];
const elOf=i=>i<22?MAJOR_EL[i]:'火水風地'[Math.floor((i-22)/14)];
const SUITNAME={火:'ワンド（火）',水:'カップ（水）',風:'ソード（風）',地:'ペンタクル（地）'};
const PICK={
  food:{火:'焼き物や鉄板焼き、スパイスのきいた料理。炎を感じる一皿が、場の空気を明るくしますよ',
        水:'お鍋やスープ、お魚の料理。温かい汁物を分け合うと、心の距離がやわらかく縮まりますよ',
        風:'初めて行く少しおしゃれなお店や、取り分けて話のはずむ料理。会話が主役になる席がいいですよ',
        地:'評判の定番のお店で、じっくり煮込んだお肉や根菜の料理。落ち着いた店が安心感をくれますよ'},
  gift:{火:'明るい色のもの、すぐ使える元気の出るもの',水:'お花、香りのよいもの、甘いお菓子',風:'本や文具、話のきっかけになる新しいもの',地:'長く使える実用品、上質な食べもの'},
  wear:{火:'赤やオレンジを一点。動きやすく、明るい印象に',水:'青や白、やわらかい素材。穏やかで話しかけやすい印象に',風:'すっきりした形と淡い色。清潔感と知的な印象に',地:'茶色や緑、上質な定番。誠実で信頼できる印象に'},
  place:{火:'にぎやかで活気のある場所',水:'水辺や静かで落ち着ける場所',風:'眺めのよい場所、初めての街',地:'自然の中や、なじみのある落ち着いた場所'},
  thing:{火:'勢いと明るさのあるほう',水:'気持ちがやすらぐほう',風:'新しく、筋の通ったほう',地:'確かで長く続けられるほう'},
};
const TOPICJ={food:'お料理',gift:'贈り物',wear:'装い',place:'場所',thing:'選ぶもの'};

/* answer(info, dealt, h)  h={tough(d), kw(d), name(d), POS:[7], s(d)=今日の一歩} */
function answer(info,dealt,h){
  if(!info||info.type==='none') return '';
  const nm=d=>h.name(d), K=d=>`「${h.kw(d)}」`;
  const now=dealt[0],fut=dealt[2],obs=dealt[3],me=dealt[4],you=dealt[5],adv=dealt[6];
  const light=a=>a.filter(d=>!h.tough(d)).length;
  let head='',body=[];
  switch(info.type){
    case 'compat':{
      const n=light([now,fut,you,adv]);
      const lv=n>=4?'とても良い相性':n===3?'良い相性':n===2?'ゆっくり育っていく相性':'今は歩み寄りが必要な相性';
      head='お相手との相性が気になっていらっしゃるのですね。';
      body.push(`カードが示すのは「${lv}」です。二人の今を映す現在の位置に${nm(now)}、お相手の気持ちの位置に${nm(you)}が出ました。`);
      body.push(`お相手の心にあるのは${K(you)}。${h.tough(you)?'まだ少し構えているところがあるので、こちらから先に一歩、安心できる言葉をかけてあげてくださいね。':'あなたを受け入れる準備ができていますよ。'}`);
      body.push(`この先の流れは${K(fut)}。${h.tough(obs)?`気をつけたいのは、妨げの位置の${nm(obs)}が示す${K(obs)}です。`:''}`);
      break;}
    case 'feeling':
      head='お相手のお気持ちが知りたいのですね。';
      body.push(`お相手の気持ちの位置に出たのは${nm(you)}。心にあるのは${K(you)}です。`);
      body.push(h.tough(you)?'今はまだ、ご自身のことで手一杯なのかもしれません。あなたへの気持ちが無いという意味ではありませんよ。':'あなたに向けて、心はひらいていますよ。');
      body.push(`あなた自身の気持ちの位置は${nm(me)}、${K(me)}。二枚を並べると、${h.tough(me)===h.tough(you)?'二人の今の温度はよく似ていますね。':'二人の今の温度に少し差がありますね。焦らず、相手の歩幅に合わせてみてください。'}`);
      break;
    case 'timing':{
      head='「いつ」が気になっていらっしゃるのですね。';
      const ready=!h.tough(fut)&&!h.tough(obs);
      body.push(`このままの未来の位置は${nm(fut)}、${K(fut)}。妨げの位置は${nm(obs)}、${K(obs)}です。`);
      body.push(ready?'道をふさぐものは小さいので、時は近いですよ。動き出すなら、待つよりも早めがいいでしょうね。':'今は準備を整える時期と出ています。妨げがほどけるのを待ってから動くほうが、流れに乗れますよ。');
      body.push('タロットは時期を日付で言い当てる占いではありません。「今が動く時か、整える時か」を映すものとして受け取ってくださいね。');
      break;}
    case 'choice':{
      const el=elOf(adv.idx), el2=elOf(fut.idx);
      head=`${TOPICJ[info.topic]}を迷っていらっしゃるのですね。`;
      body.push(`助言の位置に出たのは${nm(adv)}。この札は${SUITNAME[el]}の力を持っています。`);
      body.push(`ですから、おすすめは${PICK[info.topic][el]}。`);
      if(el2!==el) body.push(`このままの未来の位置の${nm(fut)}は${SUITNAME[el2]}の力。迷ったら、${PICK[info.topic][el2].split('。')[0]}も候補にしてみてくださいね。`);
      break;}
    case 'action':
      head='どう動けばよいか、迷っていらっしゃるのですね。';
      body.push(`助言の位置の${nm(adv)}が示すのは${K(adv)}。`);
      body.push(`まず最初の一歩は、${h.s(adv)}。`);
      if(h.tough(obs)) body.push(`ただし、妨げの位置の${nm(obs)}が示す${K(obs)}には気をつけてくださいね。`);
      break;
    case 'outcome':{
      head='うまくいくかどうか、気になっていらっしゃるのですね。';
      const n=light([now,fut,adv]);
      body.push(`このままの未来の位置は${nm(fut)}、${K(fut)}。`);
      body.push(n>=3?'見通しは明るいですよ。今のやり方のまま、自信を持って進んでください。':n===2?'見通しは悪くありません。助言の札の言葉を一つ足すと、ぐっと確かになりますよ。':'今のままだと、少し苦労が多そうです。結果を急がず、助言の札の言葉から整えていきましょう。');
      body.push(`助言の位置の${nm(adv)}は${K(adv)}と告げています。`);
      break;}
    default:
      head='そのことで、心を砕いていらっしゃるのですね。';
      body.push(`このご相談について、いまの状況は${K(now)}、このままの未来は${K(fut)}と出ています。`);
      body.push(`助言の位置の${nm(adv)}が示すのは${K(adv)}。これを心に置いて向き合ってみてください。`);
  }
  const cau=info.caution?`<p class="msgp askc">${h.esc(info.caution.msg)}</p>`:'';
  return `<div class="ask"><div class="askq">ご相談：「${h.esc(info.q)}」</div>${cau}<p class="msgp"><b>${h.esc(head)}</b></p>${body.filter(Boolean).map(t=>`<p class="msgp">${h.esc(t)}</p>`).join('')}</div>`;
}
window.ASK={classify,answer,elOf};
})();
