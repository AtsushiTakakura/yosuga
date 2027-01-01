/* ご相談（悩み）を聞いて、鑑定書に「いまの悩みへの見立て・これから1か月と3か月・意識すること・避けること・根拠」を足す。
   時期の読みは、東洋の部屋は五行（月の十二支の五行とあなたの五行の生剋）、西洋の部屋は四元素（その月に太陽が通る星座の元素とあなたの元素）で出す。 */
const YOSUGA=(()=>{
const WORRY=['恋愛・結婚','仕事・転職','お金・暮らし','家族・人間関係','これからの生き方','とくに決めずに全体を'];
const EL={
 木:{n:'木',s:'まっすぐ伸びようとする向上心',p:'正しさにこだわって、ひとりで抱えこむこと',a:'新しいことを、小さく一つ始める'},
 火:{n:'火',s:'場を明るくする情熱と行動力',p:'勢いで引き受けすぎて、あとで息切れすること',a:'思いついたことを、その日のうちに一つ動かす'},
 土:{n:'土',s:'人を受けとめる包容力と粘り強さ',p:'人の分まで背負って、自分の予定を後回しにすること',a:'週に一度、自分だけの予定を先に入れる'},
 金:{n:'金',s:'物事を見きわめる判断力とけじめ',p:'白黒をつけようとして、相手に厳しくなりすぎること',a:'要らないものを一つ手放して、身の回りを整える'},
 水:{n:'水',s:'人の気持ちを汲む柔らかさと知恵',p:'考えすぎて動けなくなり、気持ちを溜めこむこと',a:'気になっていることを、紙に書き出してから眠る'},
 地:{n:'地',s:'約束を守る誠実さと、こつこつ続ける力',p:'変化を怖がって、いい話まで見送ってしまうこと',a:'毎日同じ時刻にできる、小さな習慣を一つ決める'},
 風:{n:'風',s:'人と人をつなぐ軽やかさと、伝える力',p:'あれこれ手を広げて、どれも途中になること',a:'今週やることを三つに絞って書き出す'}};
const KIND={self:'自分の力で押し進められる時期',help:'周りから助けが入る、追い風の時期',give:'人に力を注ぐ時期。与えたぶんが後で返ってきます',take:'自分から取りに行けば、結果が出る時期',press:'外からの圧が強い時期。守りを固めるのが吉'};
const CATCH={self:'今夜決めたことは、あなたの力で動かせます。',help:'一人で抱えず、先に誰かを頼ってみて。',give:'人のために使った時間は、ちゃんとあなたに返ってきます。',take:'迷っていたことに、一歩だけ踏み出していい夜です。',press:'今夜は守りの夜。大事な返事は、明日の朝に。'};
const KNAME={self:'自力',help:'追い風',give:'与える',take:'攻め',press:'守り'};
const T={
 '恋愛・結婚':{self:'気持ちを自分から言葉にしてよい時期です。待つより、短い連絡をひとつ送ってみてください。',
  help:'人の紹介や集まりからご縁が入りやすい時期です。誘われたら、一度は顔を出してみて。',
  give:'相手を気づかう時間が増えそうです。尽くしすぎず、して欲しいことも一つだけ伝えて。',
  take:'迷っている関係に、はっきりさせる一歩を踏める時期です。日にちを決めて会う約束を。',
  press:'周りの声や、人と比べる気持ちに揺れやすい時期です。大事な返事は急がず、一晩おいてから。'},
 '仕事・転職':{self:'任されたことを、自分のやり方で進めて評価される時期です。進め方を自分で決めて提案を。',
  help:'上司や取引先から引き立てが入りやすい時期です。相談を先に持ちかけるのが近道です。',
  give:'後輩の世話や裏方の仕事が増えそうです。その働きは見られています。やったことを記録に残して。',
  take:'転職や異動の話は、条件を自分から聞きに行くとよい時期です。面談の申し込みは今月のうちに。',
  press:'締め切りや人の頼みごとが重なりやすい時期です。引き受ける前に「いつまでに」を確かめて。'},
 'お金・暮らし':{self:'自分で決めた予算を守るほど貯まる時期です。固定費を一つ見直すと効果が大きいです。',
  help:'思わぬ臨時収入や、得になる情報が入りやすい時期です。手当や還付の申請を忘れずに。',
  give:'人のための出費が増えそうです。贈り物は気持ちの額で十分。上限を先に決めておいて。',
  take:'働きに見合う対価を求めてよい時期です。昇給や値上げの相談は、根拠をそろえてから。',
  press:'急な出費が出やすい時期です。大きな買い物と契約は、来月以降に回すと安心です。'},
 '家族・人間関係':{self:'あなたが話の中心になる時期です。言いにくいことも、穏やかに伝えれば通ります。',
  help:'身近な人が力になってくれる時期です。ひとりで抱えず「手伝って」とひと言。',
  give:'家族や友人の相談役になりそうです。聞くだけで十分。答えを出そうとしなくて大丈夫です。',
  take:'こじれた関係を整えるよい機会です。先に一歩引いて、短く謝るか、短くお礼を。',
  press:'人の言葉が刺さりやすい時期です。距離をとる日をつくり、反論は書いてから一晩寝かせて。'},
 'これからの生き方':{self:'本当にやりたいことが、はっきりしてくる時期です。思いついたら手帳に一行で。',
  help:'人との出会いが次の道を示す時期です。久しぶりの人に連絡すると、流れが動きます。',
  give:'誰かのために動くなかで、ご自分の役目が見えてくる時期です。頼まれごとを一つ引き受けて。',
  take:'迷っていたことを決める時期です。決めたら、最初の一歩を一週間以内に。',
  press:'焦りが出やすい時期です。大きな決断は保留にして、体を整えることを先に。'},
 'とくに決めずに全体を':{self:'ご自分らしさが、そのまま運になる時期です。迷ったら「自分ならどうしたいか」で選んで。',
  help:'人に恵まれる時期です。受け取った親切には、その日のうちにお礼を。',
  give:'周りを支える役回りが増える時期です。疲れたら、遠慮なく休むことも運のうち。',
  take:'動いたぶんだけ結果が返る時期です。先延ばしにしていた用事を一つ片づけて。',
  press:'無理がきかない時期です。予定を詰めず、早く寝る日を週に二度つくって。'}};
/* 相談テーマごとの二つ目の助言（あなたの五行・元素で選ぶ。テーマからずれた助言を出さないため） */
/* 2つ目の助言：1つ目と同じ文にならないよう、同じなら次の候補にする */
function pick2(a,i,first){let x=a[i%a.length];if(x===first)x=a[(i+1)%a.length];return x;}
const ORD={木:0,火:1,土:2,金:3,水:4,地:2,風:0};
const DO2={'恋愛・結婚':['自分から、短い感謝の一言を送る','会う日の予定に、一つだけ新しい場所を入れる','相手の話を、最後までさえぎらずに聞く','言いにくいことは、昼間に短く伝える','気持ちを手紙やメモに一度書いてから話す'],
 '仕事・転職':['やってみたい仕事を一つ調べて、条件を書き出す','今週の成果を一行で書き、上司か同僚に共有する','任されたことの期限を、自分から確認する','やめたい作業を一つ決めて、手放す相談をする','気になる人に、仕事の話を一つだけ聞いてみる'],
 'お金・暮らし':['使わないサブスクを一つ止める','今月の楽しみのお金を、先に封筒に分けておく','冷蔵庫の中身で一食つくる日を決める','領収書を週に一度だけまとめて見る','買う前に一晩おくルールを一つ決める'],
 '家族・人間関係':['相手の好きなものを一つ、話題にしてみる','家族の誰かと、五分だけ二人で話す時間をつくる','頼みたいことを、一つだけ具体的に頼む','ありがとうを、言葉で一回多く伝える','距離を置きたい人とは、会う時間を短く決める'],
 'これからの生き方':['十年後にしていたいことを、三つ書き出す','前から気になっていた講座や本を一つ申し込む','一日の中に、自分だけの十五分をつくる','やめたいことを一つ決めて、来月からやめる','憧れの人に、一つだけ質問してみる'],
 'とくに決めずに全体を':['朝、窓を開けて深呼吸を三回する','寝る前に、今日よかったことを三つ思い出す','部屋の一か所だけ片づける','会いたい人に、短い連絡を一通送る','温かい飲み物をゆっくり飲む時間をとる']};
const NG2={'恋愛・結婚':['相手の返事の早さで、気持ちを決めつけること','過去の恋と比べること','疲れている日に大事な話をすること','友だちの意見だけで決めること','我慢を「やさしさ」と思い込むこと'],
 '仕事・転職':['ほかの人の評価だけで、自分の向き不向きを決めること','断れずに仕事を抱えすぎること','勢いで退職を口にすること','完璧になるまで提出しないこと','愚痴だけで一日を終えること'],
 'お金・暮らし':['疲れた日のご褒美買いが続くこと','人に合わせて出費を増やすこと','「いつか使う」で物を増やすこと','お金の不安を一人で抱えること','節約しすぎて楽しみをゼロにすること'],
 '家族・人間関係':['その場にいない人の話を、別の人にすること','正論で相手を言い負かすこと','頼まれる前に全部やってしまうこと','無理に笑顔でいること','返事を急かすこと'],
 'これからの生き方':['人と比べて、自分の歩みを小さく見ること','「もう遅い」と決めつけること','やりたいことを人の許可待ちにすること','予定で一日を埋めつくすこと','考えるだけで、試さないこと'],
 'とくに決めずに全体を':['夜遅くまで画面を見続けること','人の分まで背負うこと','大事な返事を勢いで決めること','休みの日まで予定を詰めること','食事を抜いて頑張ること']};
const DO={'恋愛・結婚':'会う前日に、話したいことを一つだけ決めておく','仕事・転職':'朝いちばんに、今日いちばん大事な仕事を書き出す','お金・暮らし':'今月の固定費を一つ、書き出して見直す',
 '家族・人間関係':'ありがとうを、言葉で一回多く伝える','これからの生き方':'「やってみたいこと」を十個、思いつくまま書く','とくに決めずに全体を':'寝る前に、今日よかったことを三つ思い出す'};
const NG={'恋愛・結婚':'深夜に長い連絡を送ること','仕事・転職':'疲れている夜に、辞める・続けるを決めること','お金・暮らし':'気分が落ちた日のまとめ買い',
 '家族・人間関係':'その場にいない人の話を、別の人にすること','これからの生き方':'人の成功と、ご自分の今を比べること','とくに決めずに全体を':'眠る直前まで、画面を見続けること'};
/* 悩みの中身ごとに、もう一段くわしく（よくある迷い方を三つ） */
const SITU={
 '恋愛・結婚':[['いい人がいない、と感じているなら','出会いの数より「また会いたいと思えた人」を数えてみてください。一人でもいれば、その方との次の約束を、あなたから一つ。'],
  ['関係が進まず、不安なら','相手の気持ちを当てようとするより、あなたがどうしたいかを先に決めて。決まったことは、責めない言い方で一度だけ伝えれば十分です。'],
  ['結婚を考えて焦っているなら','年齢や周りの声は一度横に置いて、「どんな暮らしなら安心できるか」を三つ書き出して。それが合う人を選ぶ物差しになります。']],
 '仕事・転職':[['辞めるか続けるか迷っているなら','決める前に「何があれば続けられるか」を一つ書いてみて。それが今の職場で叶わないなら、動く理由ははっきりしています。'],
  ['職場の人間関係に疲れているなら','全員とうまくやろうとしなくて大丈夫。信頼できる人を一人だけ見つけて、その人と話す時間を増やしてください。'],
  ['頑張りが評価されないと感じるなら','やったことを、数字か事実で週に一度、短く記録しておいて。評価の場で、あなたを守るのはその記録です。']],
 'お金・暮らし':[['貯金が増えない、と感じているなら','収入を増やす前に、毎月の「なんとなくの出費」を一つ止めるだけで、半年後の景色が変わります。'],
  ['将来のお金が不安なら','不安は、数字にすると小さくなります。今の貯え・毎月の収支・必要になりそうな額を、一枚の紙に並べてみて。'],
  ['家計を一人で背負っているなら','家族と「お金の話をする日」を月に一度決めて。一人で抱えると、実際より重く感じるものです。']],
 '家族・人間関係':[['家族とすれ違っているなら','正しさを分かってもらうより、相手の言い分を一度最後まで聞いてみて。聞いてもらえた人は、次にあなたの話を聞いてくれます。'],
  ['義理の家族や親との距離に悩むなら','会う回数と時間を、先に自分で決めておくと楽になります。断るときは理由を短く、気持ちだけ丁寧に。'],
  ['友人や職場で気を使いすぎるなら','「誘いを一回断っても、縁は切れない」と覚えておいて。離れて楽になる縁は、もう役目を終えた縁です。']],
 'これからの生き方':[['このままでいいのか、と思うなら','その問いが出るのは、次に進む準備ができたしるし。まずは「やめたいこと」を一つ決めるところから。'],
  ['何がしたいのか分からないなら','時間を忘れた経験を三つ思い出して。共通しているものが、あなたの進む方向のヒントです。'],
  ['子育てや仕事が一段落して、空白を感じるなら','空白は、あなたが自分のために使ってよい時間です。昔好きだったことを、小さく再開してみて。']],
 'とくに決めずに全体を':[['なんとなく疲れているなら','運を上げる近道は、睡眠です。今週は二日、いつもより一時間早く眠ってみて。'],
  ['いい流れをつかみたいなら','人に会う予定を一つ、自分から入れて。運は人が運んできます。'],
  ['気持ちを切り替えたいなら','部屋の一か所、引き出し一つだけ片づけて。目に見える場所が整うと、心も整います。']]};
/* 時期の読み：東洋＝月の十二支の五行 */
const GEN=['木','火','土','金','水'];
function monthEl(d){const m=d.getMonth()+1,day=d.getDate();let br=(m+(day>=6?0:-1)+12)%12;/* 節入りはおおむね毎月5〜8日。1月=丑…の並び */
  return['水','土','木','木','土','火','火','土','金','金','土','水'][br];}
function relE(me,mo){const a=GEN.indexOf(me),b=GEN.indexOf(mo);if(a===b)return'self';if((b+1)%5===a)return'help';if((a+1)%5===b)return'give';if((a+2)%5===b)return'take';return'press';}
/* 西洋＝その月の半ばに太陽が通る星座の元素 */
const WEL=['火','地','風','水'];
function sunEl(d){const m=d.getMonth()+1;const sg=(m+8)%12;/* 月の半ば：1月=山羊座(9)…の近似 */return WEL[sg%4];}
function relW(me,mo){if(me===mo)return'self';const ok={火:'風',風:'火',地:'水',水:'地'};if(ok[me]===mo)return'help';const sq={火:'水',水:'火',地:'風',風:'地'};if(sq[me]===mo)return'press';return me==='火'||me==='風'?'take':'give';}
function at(off){const d=new Date();d.setDate(15);d.setMonth(d.getMonth()+off);return d;}
const mn=d=>`${d.getMonth()+1}月`;
function timing(sys,el){const f=sys==='east'?(d=>relE(el,monthEl(d))):(d=>relW(el,sunEl(d)));const a=at(0),b=at(1),c=at(3);
  return[{d:a,k:f(a),src:sys==='east'?`${mn(a)}の月の気は「${monthEl(a)}」`:`${mn(a)}半ばの太陽は「${sunEl(a)}」の星座`},{d:b,k:f(b)},{d:c,k:f(c),src:sys==='east'?`${mn(c)}の月の気は「${monthEl(c)}」`:`${mn(c)}半ばの太陽は「${sunEl(c)}」の星座`}];}
/* 悩みを聞く（各部屋の口調で） */
async function askWorry(h,p){const q=new URLSearchParams(location.search).get('w');let w;if(q&&WORRY.includes(q)){await btn(h.replace(/[？?]$/,''),`「${q}」のことですね。承りました`,'お願いします');w=q;}else{const i=await ask(h,p,WORRY.map((w,k)=>k===5?`<span style="font-size:13px">${w}</span>`:w));w=WORRY[i];}
  window.YOSUGA_Q=await askQ(w);return w;}
/* 分野を選んだあとに、具体的な相談をひと言（任意）。書いた相談は、鑑定書のいちばん上でAIが読み解く */
const QEX={'恋愛・結婚':['気になる人とのお食事、どんなお店がいい？','あの人は私をどう思っている？'],'仕事・転職':['この案件は受けた方がいい？','明日はじめて会うクライアントとどう話を進めればいい？'],
 'お金・暮らし':['今年、大きな買い物をしてもいい？','引っ越しはいつがいい？'],'家族・人間関係':['母とうまく話すにはどうしたらいい？','同僚との関係をよくするには？'],
 'これからの生き方':['新しいことを始めるなら何がいい？','今年の自分はどう動けばいい？'],'とくに決めずに全体を':['今年の自分はどう動けばいい？','いま一番気をつけることは？']};
function askQ(w){return new Promise(res=>{const ex=QEX[w]||QEX['とくに決めずに全体を'];const S='width:100%;box-sizing:border-box;margin-top:10px;padding:10px 12px;border-radius:12px;border:1.5px solid rgba(216,184,120,.8);background:#0c0905;color:#f3e6c4;font:16px/1.5 inherit;font-family:inherit;resize:none';
  const C='padding:6px 10px;margin:3px;border-radius:99px;border:1px solid rgba(216,184,120,.55);background:transparent;color:#e6d3a0;font:13px inherit;font-family:inherit;cursor:pointer';
  const mic=(window.SpeechRecognition||window.webkitSpeechRecognition)?`<button id="yqm" style="${C}">🎤 話して入力</button>`:'';
  say('具体的に聞きたいことは、ございますか','誰のことか、今どんな状況かも書くと、深く読めます。書かなくても占えます',`<textarea id="yq" rows="2" maxlength="300" style="${S}" placeholder="例）${esc(ex[0])}"></textarea><div style="text-align:center;margin-top:6px">${ex.map(t=>`<button class="yqc" style="${C}">${esc(t)}</button>`).join('')}${mic}</div><button class="main" id="yqg">この相談で占う</button><button id="yqs" style="display:block;margin:8px auto 0;background:none;border:none;color:#cdbb92;font:14px inherit;font-family:inherit;text-decoration:underline;cursor:pointer">書かずに占う</button>`);
  const ta=$('#yq');msg.querySelectorAll('.yqc').forEach(b=>b.onclick=()=>{ta.value=b.textContent;});
  if(mic){let rec=null;$('#yqm').onclick=()=>{const m=$('#yqm');if(rec){rec.stop();return;}const R=window.SpeechRecognition||window.webkitSpeechRecognition;rec=new R();rec.lang='ja-JP';rec.interimResults=true;const base=ta.value;
    rec.onresult=ev=>{ta.value=base+[...ev.results].map(x=>x[0].transcript).join('');};rec.onend=()=>{rec=null;m.textContent='🎤 話して入力';};rec.onerror=rec.onend;m.textContent='■ 止める';rec.start();};}
  $('#yqg').onclick=()=>res(ta.value.trim());$('#yqs').onclick=()=>res('');});}
function worryHtml(ctx,w){const tm=timing(ctx.sys,ctx.el),e=EL[ctx.el];
  return`<div class="cons" id="cons" data-w="${w}"><h2>ご相談「${w}」について</h2>
   <p class="msgp">${ctx.voice.pre.replace('{w}',w)}</p>
   <p class="msgp"><b>あなたの持ち味：</b>${ctx.trait||e.s+'。'}</p>
   ${/^(恋愛・結婚|家族・人間関係)$/.test(w)&&!(ctx.chart&&/^(palm|seimei)$/.test(ctx.chart.sys))?`<p class="fine">下の月の巡りは、暮らし全般の目安です。お相手の気持ちを表すものではありません（お相手のことは、上の「あなたの${({shichu:'命式',astro:'星の配置'}[ctx.chart&&ctx.chart.sys]||'鑑定')}で見ると」で読みます）。</p>`:''}
   ${(ctx.chart&&/^(palm|seimei)$/.test(ctx.chart.sys))?`<p class="fine">${ctx.chart.sys==='palm'?'手相':'姓名判断'}そのものは、時期ではなく持ち味を見る占いです。下の月の巡りは、あなたの${ctx.sys==='east'?'五行':'元素'}「${ctx.el}」と暦の相性から見た、暮らしの目安として添えています。</p>`:''}
   <div class="when"><div><span>この1か月（${mn(tm[0].d)}〜）</span><b>${KNAME[tm[0].k]}</b></div><div><span>来月（${mn(tm[1].d)}）</span><b>${KNAME[tm[1].k]}</b></div><div><span>3か月後（${mn(tm[2].d)}）</span><b>${KNAME[tm[2].k]}</b></div></div>
   <p class="msgp"><b>この1か月</b><small>（${ctx.el}のあなた × ${mn(tm[0].d)}の巡り）</small><b>：</b>${KIND[tm[0].k]}。${T[w][tm[0].k]}</p>
   <p class="msgp"><b>3か月後に向けて</b><small>（${ctx.el}のあなた × ${mn(tm[2].d)}の巡り）</small><b>：</b>${KIND[tm[2].k]}。${T[w][tm[2].k].split('。')[0]}。</p>
   ${ctx.pair?(()=>{const pt=timing(ctx.sys,ctx.pair.el);return`<p class="msgp"><b>お相手（${ctx.pair.name}さん・五行は${ctx.pair.el}）</b>：この1か月は「${KNAME[pt[0].k]}」、来月は「${KNAME[pt[1].k]}」、3か月後は「${KNAME[pt[2].k]}」の巡り。お相手の持ち味は${EL[ctx.pair.el].s}。${pt[0].k===tm[0].k?'この1か月は、おふたりとも同じ巡りです。足並みをそろえやすい時期です。':'この1か月は、おふたりの巡りが違います。調子の違いを責めず、得意なほうが一歩先に動くとうまくいきます。'}</p>`;})():''}
   ${(()=>{const v=ctx.chart&&typeof READING!=='undefined'?READING.view(ctx.chart,w):null;
     if(ctx.pair)return`<ul class="ul dd"><li><b>話し合いの順番</b>大事な話は、巡りが「追い風」「自力」のほうから切り出すと、受け止めてもらいやすくなります。</li><li><b>すれ違ったとき</b>相手の気持ちを当てようとするより、自分がどうしたいかを一つだけ、責めない言い方で伝えてください。</li></ul>`;if(!v)return`<ul class="ul dd">${SITU[w].map(([h,t])=>`<li><b>${h}</b>${t}</li>`).join('')}</ul>`;
     return`<div class="mine"><h3>${v.title}</h3><ul class="ul dd">${v.facts.map(x=>`<li>${x}</li>`).join('')}${v.keys.map(x=>`<li><b>見立て</b>${x}</li>`).join('')}${v.keys.length?`<li class="fine">「見立て」は占術の古典の型（たとえば「身強で官星がある」「12画」など）ごとに決まった読みです。同じ型の方には同じ文が出ます。あなたの組み合わせは、上の行の${({shichu:'通変星と点数',palm:'線の形',seimei:'画数の並び',astro:'星座とハウス'}[ctx.chart&&ctx.chart.sys]||'内容')}に出ています。</li>`:''}${(()=>{const tt=v.timing.filter(x=>!/^鑑定書で/.test(x));return tt.length?`<li><b>時期の巡り</b>${tt.join('')}</li>`:'';})()}</ul></div>`;})()}
   <ul class="ul dd"><li><b>意識すると良いこと</b>${DO[w]}。それから、${pick2(DO2[w]||DO2['とくに決めずに全体を'],ORD[ctx.el]??0,DO[w])}。</li><li><b>避けたほうが良いこと</b>${NG[w]}。そして、${pick2(NG2[w]||NG2['とくに決めずに全体を'],ORD[ctx.el]??0,NG[w])}。</li></ul><p class="fine">この二つは、ご相談「${w}」と、あなたの${ctx.sys==='east'?'五行':'元素'}「${ctx.el}」の組み合わせから選んだ助言です。同じ組み合わせの方には同じ助言が出ます。${ctx.pair?'おふたりだけの読みは、上の画数の表と「おふたりへ」にあります。':ctx.chart?'あなただけの読みは、上の「あなたの'+({shichu:'命式',palm:'手',seimei:'お名前',astro:'星の配置'}[ctx.chart.sys]||'')+'で見ると」の欄にあります。':''}</p></div>`;}
/* 今日の巡り：東洋＝今日の日の干の五行、西洋＝今日の月の星座の元素。毎日変わり、同じ人でも明日は別のひと言になる */
function dayEl(d){const y=d.getFullYear(),m=d.getMonth()+1,dd=d.getDate(),a=Math.floor((14-m)/12),yy=y+4800-a,mm=m+12*a-3;
  const j=dd+Math.floor((153*mm+2)/5)+365*yy+Math.floor(yy/4)-Math.floor(yy/100)+Math.floor(yy/400)-32045,i=((j+49)%60+60)%60;
  return{st:'甲乙丙丁戊己庚辛壬癸'[i%10],br:'子丑寅卯辰巳午未申酉戌亥'[i%12],el:['木','木','火','火','土','土','金','金','水','水'][i%10]};}
const SGN=['牡羊座','牡牛座','双子座','蟹座','獅子座','乙女座','天秤座','蠍座','射手座','山羊座','水瓶座','魚座'];
function moonSign(d){const jd=d.getTime()/86400000+2440587.5;let L;
  if(typeof moonLon==='function')L=moonLon(jd);else{const T=(jd-2451545)/36525,r=Math.PI/180,D=(297.8502+445267.1115*T)*r,M=(357.5291+35999.0503*T)*r,Mp=(134.9634+477198.8676*T)*r,F=(93.2721+483202.0175*T)*r;
    L=218.3165+481267.8813*T+6.289*Math.sin(Mp)+1.274*Math.sin(2*D-Mp)+0.658*Math.sin(2*D)+0.214*Math.sin(2*Mp)-0.186*Math.sin(M)-0.114*Math.sin(2*F);}
  return Math.floor((((L%360)+360)%360)/30);}
const BR='子丑寅卯辰巳午未申酉戌亥',HE={子:'丑',丑:'子',寅:'亥',亥:'寅',卯:'戌',戌:'卯',辰:'酉',酉:'辰',巳:'申',申:'巳',午:'未',未:'午'};
function brNote(me,td){if(!me||!td)return'';if(me===td)return`今日の支「${td}」は、あなたの日柱の下の字と同じ。自分らしさが素直に出る日です。`;
  if(HE[me]===td)return`今日の支「${td}」は、あなたの日柱の「${me}」と結びつく（支合）日。人と約束を交わすと実りやすい日です。`;
  if((BR.indexOf(me)+6)%12===BR.indexOf(td))return`今日の支「${td}」は、あなたの日柱の「${me}」とぶつかる（冲）日。身近な人への言葉は、ひと呼吸おいてから。`;return'';}
function today(ctx){const d=new Date();if(ctx.sys==='east'){const x=dayEl(d);const me=ctx.chart&&ctx.chart.day?ctx.chart.day[1]:null;return{k:relE(ctx.el,x.el),src:`今日は「${x.st}${x.br}」の日（五行は${x.el}）。${ctx.el}のあなたには`,ex:brNote(me,x.br)};}
  const s=moonSign(d);return{k:relW(ctx.el,WEL[s%4]),src:`今日の月は${SGN[s]}（${WEL[s%4]}の星座）。${ctx.el}の元素をもつあなたには`};}
function remember(ctx,line,tp){try{const a=JSON.parse(localStorage.getItem('yosuga_lines')||'[]'),d=new Date().toDateString(),key=KEY[ctx.room]||'';
  const i=a.findIndex(x=>x.d===d&&x.r===key);const e={d,t:Date.now(),r:key,room:ctx.room,line,tip:tp||''};if(i>=0)a[i]=Object.assign(a[i],e);else a.unshift(e);
  localStorage.setItem('yosuga_lines',JSON.stringify(a.slice(0,30)));}catch(e){}}
/* 今宵のひと言に、ご相談に合わせた「今日の一歩」を添える（同じ日でも、相談と五行・元素が違えば変わる） */
/* 疲れていてもできる、自分に向けた小さな一歩（相手に何かを送らなくてよいもの） */
const EASY={'恋愛・結婚':['相手の好きなところを、一つだけ思い出す','返事を待つ間、好きな音楽を一曲聴く','今日の自分に「よくやった」と言う'],
 '仕事・転職':['明日いちばん先にやることを、一行だけ書く','今日できたことを一つ、手帳に書く','寝る前に、肩を三回まわす'],
 'お金・暮らし':['財布のレシートを、一枚だけ捨てる','今日使ったお金を、一つだけ思い出す','明日の朝ごはんを、今決めておく'],
 '家族・人間関係':['今日いちばんほっとした瞬間を、一つ思い出す','言えなかった言葉を、メモに一行だけ書く','五分だけ、誰とも話さない時間をとる'],
 'これからの生き方':['やってみたいことを、一つだけ書く','今日の自分に点数をつけずに眠る','窓を開けて、三回深く息をする'],
 'とくに決めずに全体を':['今日うれしかったことを、一つ書く','温かいものを一口飲んで、一息つく','明日の楽しみを、一つ決める']};
/* 今宵のひと言に添える「今日の一歩」。前回の答え合わせを受けて変える：やってみた→次の一歩へ進む／まだ・違った→もっと小さな一歩に。夜遅い日も小さな一歩に */
function lastAns(ctx){try{const a=JSON.parse(localStorage.getItem('yosuga_lines')||'[]'),key=KEY[ctx.room]||'',t=new Date().toDateString();return a.find(o=>o.r===key&&o.d!==t&&o.ans)||null;}catch(e){return null;}}
/* 一歩は「いちばん最近、先生に話した悩み」に合わせる（チャットで話した内容があればそちら。なければ鑑定書で選んだ相談） */
const T2W={love:'恋愛・結婚',work:'仕事・転職',boss:'仕事・転職',money:'お金・暮らし',family:'家族・人間関係',child:'家族・人間関係',friend:'家族・人間関係',self:'これからの生き方'};
function curWorry(ctx){try{const key=KEY[ctx.room]||'',n=JSON.parse(localStorage.getItem('yosuga_notes')||'[]').find(x=>x.room===key&&Date.now()-x.t<14*864e5);
  if(n&&typeof READING!=='undefined'){const q=String(n.text).replace(/^相談：/,'').split('／')[0];const w=T2W[READING.topic(q)];if(w&&q.length>4)return{w,from:q.slice(0,24)};}}catch(e){}return{w:ctx.worry,from:''};}
function tip(ctx){const cw=curWorry(ctx),w=cw.w,n=Math.floor(Date.now()/864e5),la=lastAns(ctx),late=new Date().getHours()>=22||new Date().getHours()<4;
  if((la&&la.ans==='miss')||late){const e=EASY[w]||EASY['とくに決めずに全体を'];return e[n%e.length];}
  const a=DO2[w]||DO2['とくに決めずに全体を'];return a[(n+(ORD[ctx.el]??0)+(la?1:0))%a.length];}
function yday(ctx){const la=lastAns(ctx);if(!la)return'';const dd=new Date(la.t);const md=`${dd.getMonth()+1}月${dd.getDate()}日`;
  return la.ans==='hit'?`${md}の一歩「${la.tip||'先生のひと言'}」は、やってみたとのこと。今日はその続きの一歩です。`:`${md}の一歩は、まだ・違ったとのこと。今日は、もっと小さな一歩にしました。`;}
function top(ctx){const td=today(ctx),dt=new Date(),tp=tip(ctx),yd=yday(ctx);remember(ctx,(ctx.voice.cat||CATCH)[td.k],tp);return`<div class="tonight"><div class="t">今宵のひと言　${dt.getMonth()+1}月${dt.getDate()}日</div>${ctx.anchor?`<div class="anc">${ctx.anchor}</div>`:''}<p>${(ctx.voice.cat||CATCH)[td.k]}</p><p class="tip">${(()=>{const cw=curWorry(ctx);return cw.from?`先日のご相談「${cw.from}…」に`:`ご相談「${ctx.worry.replace('とくに決めずに全体を','全体の運')}」に`;})()}、今日できる一歩：${tp}。</p>${yd?`<div class="why1">${yd}</div>`:''}<div class="why1">${td.src}「${KNAME[td.k]}」の巡り。${td.ex||''}ひと言は毎日変わります。</div></div><p class="jump"><a href="#cons">▼ ご相談「${ctx.worry.replace('とくに決めずに全体を','全体の運')}」の見立てを先に読む</a></p>`;}
function body(ctx){const tm=timing(ctx.sys,ctx.el);
  return worryHtml(ctx,ctx.worry)+
  `<div class="more"><p>ほかのことも、聞いてみますか</p><div class="mbtn">${WORRY.filter(w=>w!==ctx.worry).slice(0,5).map(w=>`<button data-w="${w}">${w.replace('とくに決めずに全体を','全体の運')}</button>`).join('')}</div></div>
   <div class="voice">${ctx.face?`<img src="assets/face_${ctx.face}.jpg" alt="">`:''}<p>${ctx.voice.close}</p></div>
   <div class="more"><p>同じご相談を、別の部屋の先生にも見てもらう</p><div class="mbtn">${ROOMS.filter(r=>r[0]!==ctx.room).map(r=>`<a href="${r[1]}?w=${encodeURIComponent(ctx.worry)}">${r[0]}へ</a>`).join('')}</div></div>
   <details class="basis" open><summary>今回の鑑定の根拠</summary><ul>${ctx.basis.map(b=>`<li>${b}</li>`).join('')}
   <li>時期の読み：${ctx.sys==='east'?`あなたの五行「${ctx.el}」と、各月の十二支の五行との生剋（相生・相剋）で見ています。${tm[0].src}、${tm[2].src}。月の切り替わりは節入り（毎月5〜8日ごろ）の目安です`:`あなたの元素「${ctx.el}」と、各月に太陽が通る星座の元素との相性で見ています。${tm[0].src}、${tm[2].src}`}。</li>
   <li>鑑定書は、入力したお名前や生年月日からこの端末の中で計算しています。入力した内容や結果を外へ送ることはありません。</li></ul></details>
   <div class="acts"><button class="save">この結果を残す</button><button class="night">${nightOn()?'明るい紙で読む':'夜の紙（暗め）で読む'}</button></div>`;}
const ROOMS=[['四柱推命','shichu.html'],['姓名判断','seimei.html'],['西洋占星術','astro.html'],['タロット','tarot.html']];
const KEY={'手相':'palm','四柱推命':'shichu','姓名判断':'seimei','西洋占星術':'astro','タロット':'tarot'};
const nightOn=()=>{try{return localStorage.getItem('yosuga_night')==='1';}catch(e){return false;}};
function wire(ctx){const r=$('#read');
  try{const all=JSON.parse(localStorage.getItem('yosuga_last')||'{}'),c=r.querySelector('#cons');
    const wn=r.querySelector('.when');if(ctx.chart&&wn)ctx.chart.note=wn.innerText.replace(/\s+/g,' ').trim();
    all[KEY[ctx.room]]={room:ctx.room,worry:ctx.worry,el:ctx.el,chart:ctx.chart||null,t:Date.now(),text:((r.querySelector('.tonight p')||{}).textContent||'')+' '+(c?c.innerText.replace(/\s+/g,' ').slice(0,700):'')};
    localStorage.setItem('yosuga_last',JSON.stringify(all));}catch(e){}
try{const yq=window.YOSUGA_Q||'';window.DEEP&&DEEP.mount(r,{room:ctx.room,chart:ctx.chart,paper:true,q:yq,auto:!!yq,before:yq?(r.querySelector('.tonight')||{}).nextElementSibling||r.querySelector('.acts'):r.querySelector('.acts')});}catch(e){}
r.classList.toggle('night',nightOn());const jl=r.querySelector('.jump a');if(jl)jl.onclick=e=>{e.preventDefault();r.querySelector('#cons').scrollIntoView({behavior:'smooth',block:'start'});};
  r.querySelectorAll('.mbtn button[data-w]').forEach(b=>b.onclick=()=>{const c=r.querySelector('#cons'),w=b.dataset.w;c.outerHTML=worryHtml(ctx,w);r.querySelector('#cons').scrollIntoView({behavior:'smooth',block:'start'});});
  r.querySelector('.save').onclick=e=>{try{const book=JSON.parse(localStorage.getItem('yosuga_book')||'[]');
      const clone=r.cloneNode(true);clone.querySelectorAll('.acts,.more,a.back,.deep .inp,.deep .more2,.deep .fol').forEach(x=>x.remove());
      book.unshift({t:Date.now(),room:ctx.room,title:ctx.title,html:clone.innerHTML});localStorage.setItem('yosuga_book',JSON.stringify(book.slice(0,30)));
      e.target.textContent='残しました（入口の「過去の結果を見る」から読めます）';e.target.disabled=true;}catch(err){e.target.textContent='この端末では保存できませんでした';}};
  r.querySelector('.night').onclick=e=>{const on=!r.classList.contains('night');r.classList.toggle('night',on);try{localStorage.setItem('yosuga_night',on?'1':'0');}catch(err){}
    e.target.textContent=on?'明るい紙で読む':'夜の紙（暗め）で読む';};}
return{WORRY,askWorry,top,body,wire,EL};
})();
