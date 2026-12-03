/* 画数と五格の計算（漢字はKANJIDICの新字体画数、かなは姓名判断で一般的な数え方） */
let ST={};fetch('assets/strokes.json').then(r=>r.json()).then(j=>{for(const [n,s] of Object.entries(j))for(const c of s)ST[c]=+n;});
const KANA={};('あ3い2う2え2お3か3き4く1け3こ2さ3し1す2せ3そ2た4ち2つ1て1と2な4に3ぬ2ね2の1は3ひ1ふ4へ1ほ4ま3み2む3め2も3や3ゆ2よ2ら2り2る1れ2ろ1わ2を3ん1'+
 'ア2イ2ウ3エ3オ3カ2キ3ク2ケ3コ2サ3シ3ス2セ2ソ2タ3チ3ツ3テ3ト2ナ2ニ2ヌ2ネ4ノ1ハ2ヒ2フ1ヘ1ホ4マ2ミ3ム2メ2モ3ヤ2ユ2ヨ3ラ2リ2ル2レ1ロ3ワ2ヲ3ン2ー1々3').replace(/(\D)(\d)/g,(m,c,n)=>{KANA[c]=+n;return'';});
function strokes(c){if(ST[c])return ST[c];if(KANA[c])return KANA[c];
  const n=c.normalize('NFD');if(n.length>1&&KANA[n[0]])return KANA[n[0]]+(n[1]==='゙'?2:1);
  const s=c.normalize('NFKC');if(s!==c)return strokes(s);if(/[A-Za-z0-9]/.test(c))return 2;return 0;}
const DAI=[1,3,5,6,11,13,15,16,21,23,24,29,31,32,33,35,37,39,41,45,47,48,52,57,61,63,65,67,68,81],KI=[7,8,17,18,25],CHU=[38,51,55,58,71,73,75];
const tier=n=>{while(n>81)n-=80;return DAI.includes(n)?0:KI.includes(n)?1:CHU.includes(n)?2:3;};
const TN=['大吉','吉','中吉','凶'];
const TT=['力強く、運を押し上げる数です。','安定と実りを表す数です。','良い面と波のある面をあわせ持つ数です。','試練を通して力を磨く数。意識して人の助けを借りると、ぐっと和らぎます。'];
const KAKU={天格:'家系から受け継いだ運。自分では変えにくいので、吉凶は重く見なくて大丈夫です。',人格:'あなたの中心となる運。性格と、働き盛りの時期を表します。',
 地格:'若いころの運と、物事の土台。生まれ持った才能を表します。',外格:'人とのつながりの運。周りからの助けや、人づきあいを表します。',総格:'人生全体の運。とくに後半の歩みを表します。'};
function calc(sei,mei){const a=[...sei].map(strokes),b=[...mei].map(strokes),sa=a.reduce((x,y)=>x+y,0),sb=b.reduce((x,y)=>x+y,0);
  const ten=sa+(a.length===1?1:0),chi=sb+(b.length===1?1:0),jin=a[a.length-1]+b[0],sou=sa+sb,gai=Math.max(2,ten+chi-jin);
  return{a,b,ten,jin,chi,gai,sou,miss:[...sei+mei].filter(c=>!strokes(c))};}
