/* 占い師としての「見立て」を、質問ごとに占術の決まりで先に出す（AIは言葉にするだけ）。
   ・各部屋の鑑定結果（命式・手の線・五格・星の配置）を chart として保存しておき、
   ・質問を「何の相談か」に振り分け、
   ・その相談をその占術ではどこで見るか（四柱推命なら上司＝官星 など）を引き、
   ・この人の命式でそれがどうなっているか、今の時期はどうか、を文章（鑑定メモ）にする。
   AIへの指示では、このメモの根拠を必ず使い、一般論だけの助言を禁じる。 */
const READING=(()=>{
/* ---------- 相談の振り分け ---------- */
const TOPICS=[
  /* はっきりした言葉を先に見る（「取引先の気になる人」は恋愛、「課長として部下に」は部下、「共働きでマンション」はお金） */
  ['love',/気になる人|気になっている人|好きな人|片思い|告白|デート|彼氏|彼女|婚活|復縁|両思い|マッチング/],
  ['child',/部下|後輩/],
  ['family',/義母|義父|姑|舅|育休|保育園|介護|実家/],
  ['money',/マンション|家を買|持ち家|借金|投資|購入|大きな買い物/],
  ['boss',/上司|部長|課長|社長|店長|先輩|上の人|パワハラ|怒られ|叱られ|評価され|監督|師匠|先生に/],
  ['work',/仕事|職場|会社|転職|退職|辞め|昇進|異動|就職|働|キャリア|独立|起業|副業|業務|残業|案件|クライアント|取引先|顧客|お客様|商談|打ち合わせ|契約|事業|企画|プロジェクト|営業|受注|提案|面接/],
  ['money',/お金|金運|マンション|住宅|家を買|持ち家|購入|大きな買い物|収入|給料|借金|貯金|節約|投資|副収入|稼|ローン|支払/],
  ['love',/恋|好きな人|気になる人|気になっている人|お食事|食事に|片思い|彼氏|彼女|彼は|彼が|彼の|彼と|彼に|両思い|脈|元彼|元カノ|復縁|出会い|告白|デート|浮気|婚活|結婚|夫|妻|旦那|嫁|パートナー|離婚/],
  ['family',/母|父|親|家族|実家|兄|姉|弟|妹|義理|姑|舅|介護/],
  ['child',/子ども|子供|息子|娘|部下|後輩|生徒/],
  ['friend',/友達|友人|同僚|同期|ママ友|仲間|ライバル|人間関係|グループ|嫉妬/],
  ['health',/病気|体調|痛い|眠れ|不眠|妊娠|寿命|手術|薬/]];
const TNAME={boss:'上司・目上との関係',work:'仕事・職場',money:'お金',love:'恋愛・結婚',family:'家族・親',child:'子ども・部下',friend:'友人・同僚',self:'自分の生き方・全体の運',health:'体のこと'};
/* 相談の種類：言葉が当たった数で決める。最初の4行（はっきりした言葉）は2点、ほかは1点。同点なら表の上の方 */
function topic(q){const sc={},ord=[];TOPICS.forEach(([k,re],i)=>{const n=(String(q).match(new RegExp(re.source,'g'))||[]).length;if(!n)return;if(!(k in sc)){sc[k]=0;ord.push(k);}sc[k]+=n*(i<4?2:1);});
  let best='self',bv=0;for(const k of ord)if(sc[k]>bv){best=k;bv=sc[k];}return best;}

/* ---------- 四柱推命 ---------- */
const ST='甲乙丙丁戊己庚辛壬癸',BR='子丑寅卯辰巳午未申酉戌亥',EL='木火土金水';
const MAINQI=[9,5,0,1,4,2,3,5,6,7,4,8];/* 地支の本気（蔵干の主） */
const TG=[['比肩','劫財'],['食神','傷官'],['偏財','正財'],['偏官','正官'],['偏印','印綬']];
const GRP=['比劫','食傷','財星','官星','印星'];
const GMEAN={比劫:'自分と同じ気（同僚・友人・きょうだい・ライバル・自立心）',食傷:'自分が生み出す気（表現・アイデア・子ども・部下）',財星:'自分が動かす気（お金・成果・父・男性にとっての妻）',
  官星:'自分を律する気（上司・会社・規則・責任・女性にとっての夫）',印星:'自分を助ける気（母・学び・資格・守ってくれる目上）'};
function tenGod(me,s){const r=((Math.floor(s/2)-Math.floor(me/2))%5+5)%5;return{g:GRP[r],n:TG[r][(me%2)===(s%2)?0:1],r};}
function shichuMemo(c,t){
  const me=ST.indexOf(c.day[0]),pos=[['年干',c.year[0]],['年支',c.year[1]],['月干',c.month[0]],['月支',c.month[1]],['日支',c.day[1]]].concat(c.hour?[['時干',c.hour[0]],['時支',c.hour[1]]]:[]);
  const items=pos.map(([p,ch])=>{const isS=ST.includes(ch),s=isS?ST.indexOf(ch):MAINQI[BR.indexOf(ch)];return{p,ch,...tenGod(me,s),w:p==='月支'?3:1};});
  const cnt={},sup=items.reduce((a,x)=>a+((x.r===0||x.r===4)?x.w:0),0)+1,all=items.reduce((a,x)=>a+x.w,0)+1;
  items.forEach(x=>{(cnt[x.g]=cnt[x.g]||[]).push(x);});
  const strong=sup*2>=all;/* 日主自身を1と数え、月支を3倍にした簡易の身強・身弱 */
  const female=c.male===false;
  const want={boss:['官星','印星'],work:['官星','食傷'],money:['財星','食傷'],love:[female?'官星':'財星','食傷'],family:['印星','財星'],child:['食傷','官星'],friend:['比劫','財星'],self:[],health:[]}[t];
  const has=g=>(cnt[g]||[]);
  const L=[];
  L.push(`日主（この方自身）は「${c.day[0]}」＝${EL[Math.floor(me/2)]}の${me%2?'陰':'陽'}。命式の通変星：${items.map(x=>x.p+'「'+x.ch+'」'+x.n).join('、')}。`);
  L.push(`日主の強さ（月支を重く見た簡易判定）：${strong?'身強（自分の気が強く、外からの圧に負けにくい）':'身弱（自分の気が細く、外からの圧や負担を受けやすい）'}。`);
  for(const g of want){const h=has(g);L.push(`この相談は「${g}」で見る。${g}は${GMEAN[g]}。この方の命式では${h.length?h.map(x=>x.p+'の'+x.n).join('・')+'（'+h.reduce((a,x)=>a+x.w,0)+'点）':'命式に出ていない'}。`);}
  /* 古典の組み合わせ（子平の基本的な見方） */
  const K=[];
  const kan=has('官星').reduce((a,x)=>a+x.w,0),inn=has('印星').length,shoko=has('食傷').some(x=>x.n==='傷官'),zai=has('財星').reduce((a,x)=>a+x.w,0);
  if(want.includes('官星')){const B=t==='love'?'夫（相手）':t==='child'?'学校や決まりごと':'上司';
    if(!kan)K.push(`官星が命式にない：${B}の「型」に縛られにくい自由な気質。相手の期待が見えにくく、すれ違いは「期待の読み違い」から起きやすい。期待を言葉で確かめると収まる。`);
    else if(!strong)K.push(`身弱で官星がある（${kan}点）：${B}からの圧を正面から受けて消耗しやすい。古典では「殺印相生」といい、間に印星（資料・学び・信頼できる別の目上・第三者）をはさむと、圧が自分を育てる力に変わる。${inn?'この方には印星がある＝その道具をすでに持っている。':'この方は印星が薄い＝意識して「学び・記録・味方の目上」を足すと良い。'}`);
    else K.push(`身強で官星がある（${kan}点）：${B}に負けない芯があり、そのぶん正面からぶつかりやすい。官星は本来この方を律して格を上げる星。先に筋（期限・ルール）を自分から示すと、${B}は味方側に回る。`);
    if(shoko&&kan)K.push('傷官と官星が同じ命式にある（傷官見官）：正しいことを鋭く言いすぎて目上とこじれやすい形。言う前に一度紙に書き、相手の顔を立ててから伝えると、むしろ評価に変わる。');}
  if(want.includes('財星')){
    if(!zai)K.push('財星が命式にない：お金や成果を「追う」より、得意を磨くと後からついてくる型。');
    else if(!strong)K.push('身弱で財星がある（財多身弱）：お金や成果を一人で抱えると疲れて手放しやすい。比劫（仲間・同僚）と分け合う形にすると守れる。');
    else K.push('身強で財星がある：稼ぐ力・動かす力を受け止められる命。動いた分だけ入りやすい。');
    if(has('食傷').length&&zai)K.push('食傷と財星がそろう（食神生財）：表現・アイデアがそのまま成果やお金につながる形。');}
  if(want.includes('印星')&&!inn)K.push('印星が薄い：親や目上から「守られる」より、自分で道を作ってきた人。家族とは距離を少し取ったほうが楽になる。');
  if(want.includes('比劫')){const hk=has('比劫').length;K.push(hk>=2?'比劫が多い：自立心が強く、同じ立場の人と張り合いやすい。比劫は味方にもなる星なので、競うより組む相手を一人決めると良い。':'比劫が少ない：一人で背負い込みがち。同じ立場の仲間を一人つくると運が安定する。');}
  if(want.includes('食傷')&&!has('食傷').length)K.push('食傷が命式にない：気持ちを外に出すのが苦手な型。言葉より、行動や形（手紙・記録）で示すほうが伝わる。');
  if(!want.length)K.push(strong?'身強の方は、自分から動いて外に力を使う（食傷・財星・官星の方向）と運が回る。':'身弱の方は、学び・休息・味方（印星・比劫の方向）で自分を養うと運が回る。');
  /* 今の時期：大運・今年・今月 と、これからの半年 */
  const now=new Date(),cy=now.getFullYear(),cm=now.getMonth()+1,cur=ymAt(cy,cm,now.getDate(),12);
  const yg=tenGod(me,cur.yP.s),mg=tenGod(me,cur.mP.s);
  const T=[];
  if(c.luck){const lg=tenGod(me,ST.indexOf(c.luck[0]));T.push(`今の十年（大運）は「${c.luck}」＝${lg.n}（${lg.g}）の十年。${lg.g}は${GMEAN[lg.g]}が強まる巡り。${(strong?['食傷','財星','官星']:['印星','比劫']).includes(lg.g)?'この方（'+(strong?'身強':'身弱')+'）にとっては助けになる巡り。':'この方（'+(strong?'身強':'身弱')+'）にとっては負担も増えやすい巡り。'}`);}
  T.push(`今年は「${cur.yP.text}」＝${yg.n}（${yg.g}）の年。${yg.g}は${GMEAN[yg.g]}が表に出やすい年。${(strong?['食傷','財星','官星']:['印星','比劫']).includes(yg.g)?'この方にとっては助けになる年。':'この方にとっては負担も増えやすい年。'}`);
  if(want.length&&yg.g===want[0])T.push(`今年は「${want[0]}」が巡っている＝この相談のテーマが表に出やすい年。`);
  const good=strong?['食傷','財星','官星']:['印星','比劫'];
  const mon=i=>{const d=i?new Date(cy,cm-1+i,15):now,p=ymAt(d.getFullYear(),d.getMonth()+1,i?15:d.getDate(),12).mP,g=tenGod(me,MAINQI[p.b]);return{m:d.getMonth()+1,p,g,ok:good.includes(g.g)};};
  const KN={比劫:'自力（自分の力で進める）',印星:'追い風（助けや引き立てが入る）',食傷:'与える（人に力を注ぎ、表現する）',財星:'攻め（自分から取りに行けば結果が出る）',官星:'守り（責任や圧が増え、足元を固める）'};
  const lab=x=>`${x.m}月＝${KN[x.g.g]}の月（${x.g.n}）`;
  T.push('月ごとの巡り（この3つ以外の月の話はしない）：'+[0,1,3].map(i=>(i===0?'今月':i===1?'来月':'3か月後')+'の'+lab(mon(i))).join('／')+'。');
  return{facts:L,keys:K,timing:T,words:['命式','日主',c.day[0],...want,...items.map(x=>x.n)]};}

/* ---------- 手相 ---------- */
function palmMemo(c,t){
  const look={boss:['heart','head'],work:['head','life'],money:['head','life'],love:['heart'],family:['heart','life'],child:['heart'],friend:['heart'],self:['life','head','heart'],health:['life']}[t];
  const NAME={life:'生命線',head:'頭脳線',heart:'感情線'};
  const L=[`見た手：${c.hand}。手の形は「${c.shape}」：${c.shapeText}`];
  const why={boss:'目上との関係は、感情線（気持ちの出し方）と頭脳線（考え方の型）で見る',work:'仕事は頭脳線（考え方・判断の型）と生命線（踏ん張りの力）で見る',money:'お金は頭脳線（判断の型）と生命線（行動力）で見る',love:'恋愛は感情線（愛情の出し方）で見る',family:'家族は感情線と生命線で見る',child:'子ども・部下は感情線で見る',friend:'人付き合いは感情線で見る',self:'全体の運は三大線で見る',health:'体のことは手相では判断しない'}[t];
  L.push(why+'。');
  for(const k of look)L.push(`${NAME[k]}は「${c.lines[k].t}」：${c.lines[k].m}。${c.lines[k].d}`);
  const ROLE={boss:{heart:'目上への気持ちの出し方',head:'目上の言葉の受け止め方'},work:{head:'仕事の判断のしかた',life:'踏ん張りと回復のペース'},money:{head:'お金の使い道を決める判断の型',life:'稼ぐ・やりくりを続ける力'},love:{heart:'相手への気持ちの向け方'},family:{heart:'家族への気持ちの出し方',life:'家のことを支える体力'},child:{heart:'子どもへの気持ちの向け方'},friend:{heart:'人との距離のとり方'},self:{life:'暮らしの土台の強さ',head:'これからを考える型',heart:'人との関わり方'},health:{life:'体力の土台'}}[t]||{};
  const keys=look.map(k=>`${NAME[k]}の「${c.lines[k].t}」を、このご相談では「${ROLE[k]||NAME[k]}」として読みます。${c.lines[k].m}。`);
  return{facts:L,keys,timing:['手相そのものは、時期より性分と「今の手」を見る占い。上の月ごとの巡りは、手の形の元素（'+c.shape+'）と各月の星座の元素の相性から見た目安です。'],words:['手','線',...look.map(k=>NAME[k]),c.shape]};}

/* ---------- 姓名判断 ---------- */
const E10=n=>['水','木','木','火','火','土','土','金','金','水'][n%10];
const SEI={木:'火',火:'土',土:'金',金:'水',水:'木'},KOKU={木:'土',土:'水',水:'火',火:'金',金:'木'};
function relE(a,b){return a===b?'比和（同じ気で支え合う）':SEI[a]===b?`相生（${a}が${b}を育てる）`:SEI[b]===a?`相生（${b}が${a}を育てる）`:KOKU[a]===b?`相剋（${a}が${b}を抑える）`:`相剋（${b}が${a}を抑える）`;}
function seimeiMemo(c,t){
  const K={天格:'家系・受け継いだもの',人格:'その人の中心・性格',地格:'若い頃・家庭・恋愛',外格:'対人関係・職場・社会での顔',総格:'人生全体・晩年'};
  const look={boss:['外格','人格'],work:['人格','総格','外格'],money:['総格','人格'],love:['地格','人格'],family:['地格','人格','天格'],child:['人格','外格','地格'],friend:['外格','人格'],self:['人格','総格'],health:[]}[t];
  const L=[`五格：天格${c.ten}・人格${c.jin}・地格${c.chi}・外格${c.gai}・総格${c.sou}。`];
  for(const k of look)L.push(`${k}（${K[k]}）は${c[{天格:'ten',人格:'jin',地格:'chi',外格:'gai',総格:'sou'}[k]]}画＝${c.tiers[k]}。${c.texts[k]||''}`);
  const pj=E10(c.jin),pg=E10(c.gai),pc=E10(c.chi);
  const keys=[];
  if(look.includes('外格'))keys.push(`人格の五行「${pj}」と外格の五行「${pg}」の関係は${relE(pj,pg)}。自分の中心（人格）と、人との窓口（外格）の気の流れを表す。`);
  if(look.includes('地格'))keys.push(`人格の五行「${pj}」と地格の五行「${pc}」の関係は${relE(pj,pc)}。自分の中心（人格）と、身近な世界・土台（地格）の気の流れを表す。`);
  return{facts:L,keys,timing:['姓名判断は、名前が呼ばれるたびに働く「常にある運」を見る。時期は年齢で見る（地格＝若年、人格＝中年、総格＝晩年）。'],words:['画',...look,'五行']};}

/* ---------- 西洋占星術 ---------- */
const SG=['牡羊座','牡牛座','双子座','蟹座','獅子座','乙女座','天秤座','蠍座','射手座','山羊座','水瓶座','魚座'];
/* 土星・木星の在室（出典：土星の牡羊座入り 2026-02-13、木星の獅子座入り 2026-06-30） */
const SAT=[['2023-03-07',11],['2026-02-13',0],['2028-04-13',1]],JUP=[['2025-06-09',3],['2026-06-30',4],['2027-07-26',5]];
const at=(tbl,d)=>{let s=null;for(const [t,i] of tbl)if(d>=new Date(t))s=i;return s;};
const ASP=d=>({0:'合（重なる）',1:'隣り合わせ',2:'セクスタイル（穏やかな後押し）',3:'スクエア（緊張・試練）',4:'トライン（追い風）',5:'インコンジャンクト（調整が要る）',6:'オポジション（向かい合う）'})[Math.min(d,12-d)];
/* 角度の意味を「あなたにとって」の一文にする */
const JM=d=>{const a=Math.min(d,12-d);return a===0?'だからあなたは今、自分から動くほど広がりやすい時期です。':a===4||a===2?'だからあなたは今、人の紹介や誘いに乗ると広がりやすい時期です。':a===3||a===6?'だからあなたは今、広げすぎて手が回らなくなりやすい時期です。数を絞ると実ります。':'だからあなたは今、広がりは小さめ。今あるものを育てる時期です。';};
const SM=d=>{const a=Math.min(d,12-d);return a===0?'だからあなたは今、責任が増え、自分の土台を固め直す時期です。':a===3||a===6?'だからあなたは今、課題や締め切りの重さを感じやすい時期です。抱える量を決めて守ると乗り越えやすい。':a===4||a===2?'だからあなたは今、地道な積み重ねが評価されやすい時期です。':'だからあなたは今、試練は控えめ。決まりごとを整えるのに向く時期です。';};
function astroMemo(c,t){
  const sun=c.sun,asc=c.asc,h10=asc==null?null:(asc+9)%12,h7=asc==null?null:(asc+6)%12,h2=asc==null?null:(asc+1)%12;
  const now=new Date(),sat=at(SAT,now),jup=at(JUP,now);
  const SUNM=['まっすぐ挑み、先頭を切る力','ゆっくり確かに育て、五感で味わう力','好奇心と言葉で、軽やかにつなぐ力','身内を守り、気持ちに寄り添う力','自分らしさを堂々と表す力','細やかに整え、役に立つ力','調和を取り、人と釣り合いを保つ力','深く一つに打ち込み、絆を結ぶ力','遠くを目指し、自由に広げる力','目標に向けて着実に積み上げる力','枠にとらわれず、仲間と新しくする力','人の心に共感し、境目なく包む力'];
  const MOONM=['思い立ったらすぐ動くと心が満ちる','慣れた安心に包まれると心が落ち着く','話して考えを巡らせると心が軽くなる','身近な人と気持ちを分け合うと安らぐ','認められ、大事にされると心が満ちる','段取りが整うと心が落ち着く','空気が和やかで釣り合っていると安らぐ','信じられる相手と深くつながると安らぐ','先の楽しみや自由があると心が弾む','自分で決めた形を守れると落ち着く','一人の時間と気の合う仲間の両方で心が整う','優しさに触れ、ゆっくり浸ると回復する'];
  const L=[`太陽は${SG[sun]}${asc!=null?'':''}＝本質は「${SUNM[sun]}」。月は${SG[c.moon]}＝心の動きは「${MOONM[c.moon]}」${asc!=null?'。上昇点は'+SG[asc]:''}。`];
  const keys=[];
  if(t==='boss'||t==='work'){if(h10!=null)L.push(`仕事・目上・社会での立場は第10ハウスで見る。この方の第10ハウスは${SG[h10]}。`);else L.push('仕事・目上は第10ハウスで見るが、生まれた時刻が分からないため太陽の星座で代わりに見る。');
    if(sat!=null){const base=h10!=null?h10:sun,d=((sat-base)%12+12)%12;keys.push(`土星（責任・上司・試練の星）は今${SG[sat]}にあり、この方の${h10!=null?'第10ハウス':'太陽'}の${SG[base]}と${ASP(d)}の関係。${SM(d)}`);}}
  if(t==='love'){if(h7!=null)L.push(`恋愛・結婚の相手は第7ハウスで見る。この方の第7ハウスは${SG[h7]}。`);L.push(`気持ちの動きは月で見る。月は${SG[c.moon]}。`);}
  if(t==='money'&&h2!=null)L.push(`お金は第2ハウスで見る。この方の第2ハウスは${SG[h2]}。`);
  if(jup!=null){const d=((jup-sun)%12+12)%12;keys.push(`木星（広がり・幸運の星）は今${SG[jup]}にあり、この方の太陽${SG[sun]}と${ASP(d)}の関係。${JM(d)}`);}
  if(sat!=null&&t!=='boss'&&t!=='work'){const d=((sat-sun)%12+12)%12;keys.push(`土星は今${SG[sat]}にあり、この方の太陽${SG[sun]}と${ASP(d)}の関係。${SM(d)}`);}
  return{facts:L,keys,timing:[`今日の月は${c.todayMoon!=null?SG[c.todayMoon]:'—'}。`],words:['太陽',SG[sun],'土星','木星','ハウス','月']};}

/* ---------- 入口 ---------- */
function tarotMemo(c,t){
  const L=[`引いたテーマ：${c.genre}。7枚の六芒星展開（引くたびに変わる占い。この夜に引いたカードだけを根拠にする）`];
  c.cards.forEach(x=>L.push(`${x.pos}：${x.n}${x.rev?'（逆位置）':'（正位置）'}＝${String(x.m).replace(/。$/,'')}。${x.d}`));
  const hard=c.cards.filter(x=>x.rev).map(x=>x.pos);
  const K=[`助言の位置の「${c.cards[6].n}」が、この夜の答えの中心。今日の一歩：${c.cards[6].s}`];if(t==='love'||t==='friend'||t==='boss'||t==='family')K.unshift(`${c.cards[5].pos}の位置：「${c.cards[5].n}${c.cards[5].rev?'（逆）':''}」＝${c.cards[5].m}（相手のことは、まずこのカードで読む）`);if(hard.length)K.push(`逆位置は${hard.join('・')}。そこが今の引っかかり`);
  return{facts:L,keys:K,timing:['タロットは時期を言い切らない。「このままの未来」の位置のカードを、近い先の流れとして扱う。月日の断定はしない'],words:['カード',...c.cards.map(x=>x.n)]};}
function memo(chart,q){if(!chart)return null;const t=topic(q);
  const m=chart.sys==='shichu'?shichuMemo(chart,t):chart.sys==='palm'?palmMemo(chart,t):chart.sys==='seimei'?seimeiMemo(chart,t):chart.sys==='astro'?astroMemo(chart,t):chart.sys==='tarot'?tarotMemo(chart,t):null;
  if(!m)return null;const rel=/^(love|family|child|friend)$/.test(t);if(rel)m.timing=m.timing.filter(x=>!/月ごとの巡り|追い風|攻め|守り|自力|与える/.test(x));if(chart.note&&!rel&&!/^(palm|seimei)$/.test(chart.sys)){m.timing=m.timing.filter(x=>!/^月ごとの巡り/.test(x));}if(chart.note&&!rel&&!/^(palm|seimei)$/.test(chart.sys))m.timing.push('鑑定書でお伝えした流れ：'+chart.note+'（これと食い違うことは言わない）');if(rel&&!/^(palm|seimei|tarot)$/.test(chart.sys))m.timing.push('この相談（人との関係）では、月の巡り（追い風・攻め・守りなど）を言わない。月の巡りは暮らし全般の目安で、相手の気持ちは表さないため。');if(/^(palm|seimei)$/.test(chart.sys))m.timing.push('この占術では、月や時期の話をしない。答えは持ち味と「今の'+(chart.sys==='palm'?'手':'名前')+'の性質」から言う。');m.topic=t;m.tname=TNAME[t];
  m.text=`【この質問の鑑定メモ（${TNAME[t]}）】\n◆この方の${chart.sys==='shichu'?'命式':chart.sys==='palm'?'手':chart.sys==='seimei'?'名前':chart.sys==='tarot'?'引いたカード':'星の配置'}\n- ${m.facts.join('\n- ')}${m.keys.length?'\n◆占術の見立て\n- '+m.keys.join('\n- '):''}\n◆時期\n- ${m.timing.join('\n- ')}`;
  return m;}
/* 鑑定書に載せる「この方の〇〇で見ると」（相談の種類ごと、AIを使わず決まりだけで作る） */
const W2T={'恋愛・結婚':'love','仕事・転職':'work','お金・暮らし':'money','家族・人間関係':'family','これからの生き方':'self','とくに決めずに全体を':'self'};
const NOUN={shichu:'命式',palm:'手',seimei:'お名前',astro:'星の配置'};
function view(chart,worry){if(!chart)return null;const t=W2T[worry]||topic(worry);
  const m=chart.sys==='shichu'?shichuMemo(chart,t):chart.sys==='palm'?palmMemo(chart,t):chart.sys==='seimei'?seimeiMemo(chart,t):chart.sys==='astro'?astroMemo(chart,t):null;if(!m)return null;
  const clean=x=>String(x).replace(/（\d+点）/g,'').replace(/（この3つ以外の月の話はしない）/g,'').replace(/^この相談は「([^」]+)」で見る。/,'このご相談は「$1」で見ます。').replace(/この方の|この方に|この方は|この方/g,m=>({'この方の':'あなたの','この方に':'あなたに','この方は':'あなたは','この方':'あなた'})[m]);
  const facts=m.facts.filter(x=>/^この相談は|は第\d+ハウス|で見る|線は|格（/.test(x)).map(clean).map(x=>chart.sys==='palm'?x.replace(/^(生命線|頭脳線|感情線)は「([^」]+)」：.*$/,'$1は「$2」。くわしい読みは上の$1の欄のとおりで、このご相談ではこの線を軸に見ます。'):x);
  return{title:`あなたの${NOUN[chart.sys]}で見ると`,facts,keys:m.keys.map(clean),timing:m.timing.map(clean)};}
/* 返事がメモの根拠を使っているか（使っていなければ1回だけ書き直させる） */
function grounded(ans,m){if(!m)return true;return m.words.filter(Boolean).some(w=>String(ans).includes(w));}
return{memo,grounded,topic,TNAME,view};
})();
