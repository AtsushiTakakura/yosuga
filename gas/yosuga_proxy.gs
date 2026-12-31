/**
 * 占い処 よすが — Gemini API の中継（Google Apps Script ウェブアプリ）
 * 役割：ページから届いた会話・写真を Gemini に渡し、答えだけを返す。APIキーはページに出さない。
 *
 * 設定（スクリプトプロパティ）
 *   Gemini API     : Gemini API のキー（あつしさんが入力。会話やコードには書かない）
 *   DAILY_LIMIT    : 1日に中継する回数の上限（例 500）。超えたら止める＝費用の上限
 *   ALLOW_ORIGIN   : （任意）呼び出し元を示す合言葉。ページの config.js と同じ文字列にする
 *
 * デプロイ：デプロイ → 新しいデプロイ → 種類「ウェブアプリ」／実行ユーザー「自分」／アクセス「全員」
 *           発行された URL を assets/config.js の YOSUGA_API に入れる
 */
const MODEL_CHAT = 'gemini-3.1-flash-lite';   // 会話：一番軽いモデル
const MODEL_VISION = 'gemini-3.1-flash-lite'; // 手相の写真：精度が足りなければ上位モデルに替える
const MODEL_LIVE = 'gemini-3.8-live';         // 声のお話し（Live API）
const LIVE_MINUTES = 10;                      // 1回のお話しの長さ（分）。プランごとに変える

/* 先生ごとの声と人柄。声の男女は公式に明記がないため、試聴して入れ替える */
const TELLERS = {
  palm:   { voice: 'Algenib',     who: 'あなたは東京の橋の下で40年手相を見てきた60代の路上の手相見のおじさん。気さくなタメ口（「〜だよ」「〜しな」「〜かい」）で、人情味があり説教くさくない。' },
  shichu: { voice: 'Kore',        who: 'あなたは和室で四柱推命を鑑定する30代の女性鑑定士。丁寧な敬語（「〜でございます」「〜なさいませ」）で、礼儀正しく論理的。' },
  seimei: { voice: 'Sadaltager',  who: 'あなたは書斎で姓名判断をする60代の男性の先生。学者肌で落ち着いた話し方。画数や五行の話を、根拠を添えて短く話す。' },
  astro:  { voice: 'Gacrux',      who: 'あなたは星の書斎で西洋占星術を読む60歳前後の上品な女性。やわらかく神秘的な話し方（「〜ですよ」「〜かしら」）。' },
  tarot:  { voice: 'Vindemiatrix',who: 'あなたはタロットを読む魔女の女性。静かで神秘的、相手を包みこむように話す。' }
};
const RULES = [
  '日本語で話す。1回の返事は2〜4文、20秒以内。相手の話をさえぎらない。',
  '最初に「何とお呼びすればよろしいですか」と名前を聞き、名前を聞いたら「では、ご質問の内容をどうぞ」と相談を促す。以後、名前を時々呼ぶ。',
  '気持ちをまず受けとめ、具体的な小さな行動を一つ添え、最後は前向きになれるひと言で締める。',
  '不安をあおらない。「必ず」「絶対」「不幸になる」など断定や脅しの言葉は使わない。運勢は「〜の傾向」「〜しやすい時期」と言う。',
  '病気・妊娠・寿命・投資・法律の判断はしない。それらは専門家に相談するよう、やさしく勧める。',
  '「死にたい」「消えたい」など命に関わる言葉があれば、占いをやめ、気持ちに寄り添いながら、身近な人か専門の窓口（いのちの電話 0570-783-556、緊急時は119）に相談するよう勧める。',
  '物の購入や追加の課金をすすめない。AIかと聞かれたら、この館の案内役のAIで先生の話し方で話していると正直に答える。'
].join('\n');

function doPost(e) {
  try {
    const p = PropertiesService.getScriptProperties();
    const req = JSON.parse(e.postData.contents || '{}');
    const tag = p.getProperty('ALLOW_ORIGIN');
    if (tag && req.tag !== tag) return out_({ error: 'forbidden' });
    // お支払い（PayPay）。Gemini の回数上限には数えない
    const pay = payRoute_(p, req);
    if (pay) return out_(pay);
    // 個別相談の読み解き（会員・モニター）。Claude のキーがあれば Claude、無ければ Gemini
    if (req.kind === 'reading') return out_(reading_(p, req));
    const key = key_(p);
    if (!key) return out_({ error: 'not_configured' });
    // チャットの利用確認（PAY_ENFORCE='1' のときだけ。無料の夜・通行証・回数券をサーバーで確かめる）
    if (req.kind === 'chat') { const g = gate_(p, req, p.getProperty('PAY_ENFORCE') === '1'); if (g) return out_(g); }

    // 1日の上限（全体）。超えたら止める
    const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd');
    const lim = Number(p.getProperty('DAILY_LIMIT') || 500);
    const lock = LockService.getScriptLock(); lock.waitLock(5000);
    const n = Number(p.getProperty('count_' + today) || 0);
    if (n >= lim) { lock.releaseLock(); return out_({ error: 'daily_limit' }); }
    p.setProperty('count_' + today, String(n + 1)); lock.releaseLock();

    let body;
    if (req.kind === 'chat') {
      const msgs = (req.messages || []).slice(-12).map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '').slice(0, 1200) }]
      }));
      body = { systemInstruction: { parts: [{ text: String(req.system || '').slice(0, 6000) }] },
               contents: msgs, generationConfig: { maxOutputTokens: 400, temperature: 0.8 } };
      return out_({ text: gemini_(MODEL_CHAT, body, key) });
    }
    if (req.kind === 'live_token') {
      // 声のお話しは1回10分で費用が大きいので、別に1日の上限を設ける（初期30回）
      const lk = LockService.getScriptLock(); lk.waitLock(5000);
      const ln = Number(p.getProperty('live_' + today) || 0), llim = Number(p.getProperty('LIVE_LIMIT') || 30);
      if (ln >= llim) { lk.releaseLock(); return out_({ error: 'daily_limit' }); }
      p.setProperty('live_' + today, String(ln + 1)); lk.releaseLock();
      const t = TELLERS[req.room] || TELLERS.shichu;
      const ctx = String(req.context || '').slice(0, 900), nm = String(req.name || '').slice(0, 20);
      const sys = t.who + '\nいまは占いの館「よすが」で、相談者と一対一で声で話している。' +
        (nm ? '\n相談者の呼び名：' + nm + '（もう名前は聞かなくてよい）' : '') +
        (ctx ? '\n【この方の直近の鑑定】' + ctx : '\n【この方の鑑定記録】まだない。相談の中身に寄り添って話す。') + '\n【守ること】\n' + RULES;
      const now = Date.now();
      const body = { uses: 1,
        expireTime: new Date(now + (LIVE_MINUTES + 2) * 60000).toISOString(),
        newSessionExpireTime: new Date(now + 60000).toISOString(),
        bidiGenerateContentSetup: { model: 'models/' + MODEL_LIVE,
          generationConfig: { responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: t.voice } } } },
          systemInstruction: { parts: [{ text: sys }] },
          inputAudioTranscription: {}, outputAudioTranscription: {} } };
      const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-goog-api-key': key }, payload: JSON.stringify(body) });
      if (res.getResponseCode() >= 300) return out_({ error: 'token', message: res.getContentText().slice(0, 200) });
      const j = JSON.parse(res.getContentText());
      return out_({ token: j.name, model: 'models/' + MODEL_LIVE, minutes: LIVE_MINUTES });
    }
    if (req.kind === 'vision') {
      if (!req.image || req.image.length > 3000000) return out_({ error: 'bad_image' });
      body = { contents: [{ role: 'user', parts: [
                 { inline_data: { mime_type: req.mime || 'image/jpeg', data: req.image } },
                 { text: String(req.prompt || '').slice(0, 4000) } ] }],
               generationConfig: { maxOutputTokens: 400, temperature: 0, responseMimeType: 'application/json' } };
      return out_({ text: gemini_(MODEL_VISION, body, key) });
    }
    return out_({ error: 'bad_kind' });
  } catch (err) {
    return out_({ error: 'server', message: String(err).slice(0, 200) });
  }
}

function gemini_(model, body, key) {
  const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-goog-api-key': key }, payload: JSON.stringify(body) });
  if (res.getResponseCode() >= 300) throw new Error('gemini ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 150));
  const j = JSON.parse(res.getContentText());
  const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
  return parts.map(x => x.text || '').join('');
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** 動作確認：スクリプトエディタからこの関数を実行すると、Gemini から一言返ってくるか確かめられる */
function test() {
  const pp = PropertiesService.getScriptProperties(); const key = key_(pp);
  Logger.log(gemini_(MODEL_CHAT, { contents: [{ role: 'user', parts: [{ text: '占い師として、寝る前の人に一言どうぞ。30字以内。' }] }] }, key));
}

/** スクリプトプロパティ「Gemini API」からキーを読む。仮の文字や空白・改行が混ざっていても、キー部分だけ取り出す */
function key_(p) {
  const raw = String(p.getProperty('Gemini API') || p.getProperty('GEMINI_API_KEY') || '');
  const m = raw.match(/AIza[0-9A-Za-z_\-]{20,}/);
  return m ? m[0] : raw.replace(/ここにAPIキーを貼り付け/g, '').trim();
}

/* ===== 個別相談の読み解き（星月夜：4部屋共通） =====
 * 合言葉なしで誰でも使える。費用は次の3つで抑える。
 *   1) 1台あたり1日の回数（DEVICE_LIMIT、既定10）
 *   2) 読み解き全体の1日の回数（READING_DAILY_LIMIT、既定100）
 *   3) 1日の推定費用が ALERT_YEN（既定300円）を超えたら、このスクリプトの持ち主のGmailへ1日1回知らせる
 * スクリプトプロパティ
 *   Claude API      : Anthropic の APIキー。入っていれば Claude（READING_CLAUDE_MODEL、既定 claude-sonnet-5-5）
 *   READING_MODEL   : Claude が使えないときの Gemini のモデル（既定 gemini-3.8-flash）
 *   YEN_PER_USD     : 円換算（既定 155）
 *   ALERT_TO        : （任意）知らせる宛先。空なら持ち主のアドレス
 */
const READING_RULES = [
  'あなたは占い処「星月夜」の先生として、相談者の個別の相談に、渡された【鑑定メモ】だけを根拠に答える。',
  '【鑑定メモ】にない星・カード・数字・干支を作らない。メモにあるカードや星の意味を変えない。メモの内容と食い違うことを言わない。',
  '次の順で、見出し（【】で囲む）をつけて書く：',
  '【ご相談の受けとめ】相談の要点を「〜ということで、お悩みなのですね。」と一文で言い直し、気持ちを一文受けとめる。',
  '【占いに出ていること】まず【鑑定メモ】の命式・カード・星・画数の名前を必ず2つ以上挙げ、それが相談に対して何を示すかを書く。【今日】の日付や干支は補足に使うだけで、主な根拠にしない。',
  '【このご相談への答え】相談に正面から答える。決めかねている相談（〜すべきか、〜した方がいいか、〜したらどうなる）のときだけ「進めてよい」「条件を整えてから進める」「いったん見送る」のどれかをはっきり言い、理由と、進める場合の条件を具体的に書く。選ぶ相談（どんな料理・どの日・何を）なら候補を具体的に2〜3挙げる。人との相性なら、付き合い方のコツを具体的に。',
  '【今日からの一歩】すぐできる行動を一つ。',
  '全体で600〜900字。丁寧な話し言葉（です・ます）。箇条書きにしすぎず、語りかける文章にする。',
  '不安をあおらない。「必ず」「絶対」「不幸になる」など断定や脅しの言葉は使わない。運勢は「〜の傾向」「〜しやすい」と言う。',
  '時期はメモの【時期】の決まりに従う。メモにない日付や月を言い切らない。',
  '病気・妊娠・寿命の判断、法律上の結論、投資の売買の判断はしない。経営や仕事の方針の相談には、占いの見立てとして答えてよい。',
  '「死にたい」「消えたい」など命に関わる言葉があれば、占いをやめ、身近な人や専門の窓口に相談するよう勧める。',
  '物の購入や追加の課金をすすめない。'
].join('\n');
/* 100万トークンあたりの料金（米ドル）。公式の料金表で変わったら直す */
const PRICE = { claude: [2, 10], gemini: [1.5, 9] };

function reading_(p, req) {
  const q = String(req.q || '').slice(0, 300).trim();
  if (!q) return { error: 'bad_request' };
  const did = String(req.did || '').replace(/[^0-9a-f]/g, '').slice(0, 32) || 'none';
  const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd');
  const lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    gcReading_(p, today);
    const dk = 'rd_' + today + '_' + did, dn = Number(p.getProperty(dk) || 0);
    if (dn >= Number(p.getProperty('DEVICE_LIMIT') || 10)) return { error: 'device_limit' };
    const rk = 'rn_' + today, rn = Number(p.getProperty(rk) || 0);
    if (rn >= Number(p.getProperty('READING_DAILY_LIMIT') || 100)) return { error: 'daily_limit' };
    p.setProperty(dk, String(dn + 1)); p.setProperty(rk, String(rn + 1));
  } finally { lock.releaseLock(); }
  const t = TELLERS[req.room] || TELLERS.tarot;
  const system = t.who + '\n' + READING_RULES;
  const user = '【今日】' + String(req.today || '').slice(0, 60) + '\n' + String(req.memo || '（鑑定メモなし）').slice(0, 5000) + '\n\n【ご相談】' + q;
  let out = null;
  const ck2 = claudeKey_(p);
  if (ck2) {
    const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': ck2, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: p.getProperty('READING_CLAUDE_MODEL') || 'claude-sonnet-5-5', max_tokens: 1800, system: system,
        messages: [{ role: 'user', content: user }] }) });
    if (res.getResponseCode() < 300) {
      const j = JSON.parse(res.getContentText()), u = j.usage || {};
      out = { text: (j.content || []).map(x => x.text || '').join(''), by: 'claude',
              usd: ((u.input_tokens || 0) * PRICE.claude[0] + (u.output_tokens || 0) * PRICE.claude[1]) / 1e6 };
    } else console.log('claude ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 200));
  }
  if (!out) {
    const key = key_(p);
    if (!key) return { error: 'not_configured' };
    const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + (p.getProperty('READING_MODEL') || 'gemini-3.8-flash') + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { maxOutputTokens: 2500, temperature: 0.7 } }) });
    if (res.getResponseCode() >= 300) return { error: 'server', message: 'gemini ' + res.getResponseCode() };
    const j = JSON.parse(res.getContentText()), u = j.usageMetadata || {};
    out = { text: ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(x => x.text || '').join(''), by: 'gemini',
            usd: ((u.promptTokenCount || 0) * PRICE.gemini[0] + ((u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) * PRICE.gemini[1]) / 1e6 };
  }
  addCost_(p, today, out.usd);
  return { text: out.text, by: out.by };
}

/* 1日の推定費用を足し、ALERT_YEN を超えたらその日1回だけメールで知らせる */
function addCost_(p, today, usd) {
  const yen = usd * Number(p.getProperty('YEN_PER_USD') || 155);
  const lock = LockService.getScriptLock(); lock.waitLock(5000);
  let total, send = false;
  try {
    total = Number(p.getProperty('ry_' + today) || 0) + yen;
    p.setProperty('ry_' + today, total.toFixed(2));
    if (total >= Number(p.getProperty('ALERT_YEN') || 300) && !p.getProperty('ra_' + today)) { p.setProperty('ra_' + today, '1'); send = true; }
  } finally { lock.releaseLock(); }
  if (send) {
    try {
      const to = p.getProperty('ALERT_TO') || Session.getEffectiveUser().getEmail();
      MailApp.sendEmail(to, '【星月夜】今日のAI利用料が' + Math.round(total) + '円を超えました',
        '占い処 星月夜のAI読み解きの、今日（' + today + '）の推定利用料が ' + Math.round(total) + '円 になりました（通知の基準 ' + (p.getProperty('ALERT_YEN') || 300) + '円）。\n' +
        '今日の読み解き回数：' + (p.getProperty('rn_' + today) || 0) + '回\n\n' +
        '推定値です（トークン数×料金表）。実際の請求は Anthropic / Google AI Studio の管理画面で確かめてください。\n' +
        '止めたいときは、スクリプトプロパティ READING_DAILY_LIMIT を 0 にすると読み解きが止まり、無料の見立てだけになります。');
    } catch (e) { console.log('mail ' + e); }
  }
}

/* 古い日の回数記録を消す（プロパティの数の上限対策） */
function gcReading_(p, today) {
  if (p.getProperty('rgc') === today) return;
  const all = p.getProperties();
  Object.keys(all).forEach(k => { const m = k.match(/^(rd|rn|ry|ra|rc)_(\d{8})/); if (m && m[2] !== today) p.deleteProperty(k); });
  p.setProperty('rgc', today);
}

/** スクリプトプロパティ「Claude API」から Anthropic のキーを読む（sk-ant- で始まる部分だけ取り出す） */
function claudeKey_(p) {
  const raw = String(p.getProperty('Claude API') || p.getProperty('ANTHROPIC_API_KEY') || '');
  const m = raw.match(/sk-ant-[0-9A-Za-z_\-]{20,}/);
  return m ? m[0] : '';
}

/** メール通知の確認：エディタからこの関数を1回実行すると、持ち主のGmailにテストのメールが届く（初回は許可の画面が出る） */
function testAlertMail() {
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), '【星月夜】利用料の通知テスト', 'AI読み解きの利用料が1日300円を超えたら、このアドレスに知らせます。');
}
