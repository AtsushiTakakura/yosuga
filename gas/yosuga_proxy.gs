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
 * スクリプトプロパティ
 *   Claude API      : （任意）Anthropic の APIキー。入っていれば Claude（READING_CLAUDE_MODEL）で書く
 *   READING_MODEL   : （任意）Claude のキーが無いときの Gemini のモデル名（既定 gemini-3.8-flash）
 *   READING_CLAUDE_MODEL : （任意）既定 claude-sonnet-5-5
 *   MONITOR_CODES   : 合言葉をカンマ区切りで（例 hoshi-kaneko）。ここに無い合言葉は断る
 *   CODE_LIMIT      : 合言葉ごとの1日の回数（既定 30）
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

function reading_(p, req) {
  const code = String(req.code || '').trim();
  const codes = String(p.getProperty('MONITOR_CODES') || '').split(',').map(x => x.trim()).filter(Boolean);
  if (!code || codes.indexOf(code) < 0) return { error: 'bad_code' };
  const q = String(req.q || '').slice(0, 300).trim();
  if (!q) return { error: 'bad_request' };
  const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd');
  const lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    const ck = 'rc_' + today + '_' + Utilities.base64EncodeWebSafe(code).slice(0, 40);
    const cn = Number(p.getProperty(ck) || 0), clim = Number(p.getProperty('CODE_LIMIT') || 30);
    if (cn >= clim) return { error: 'code_limit' };
    const n = Number(p.getProperty('count_' + today) || 0), lim = Number(p.getProperty('DAILY_LIMIT') || 500);
    if (n >= lim) return { error: 'daily_limit' };
    p.setProperty(ck, String(cn + 1)); p.setProperty('count_' + today, String(n + 1));
  } finally { lock.releaseLock(); }
  const t = TELLERS[req.room] || TELLERS.tarot;
  const system = t.who + '\n' + READING_RULES;
  const user = '【今日】' + String(req.today || '').slice(0, 60) + '\n' + String(req.memo || '（鑑定メモなし）').slice(0, 5000) + '\n\n【ご相談】' + q;
  const ck2 = claudeKey_(p);
  if (ck2) {
    const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'x-api-key': ck2, 'anthropic-version': '2023-06-01' },
      payload: JSON.stringify({ model: p.getProperty('READING_CLAUDE_MODEL') || 'claude-sonnet-5-5', max_tokens: 1800, system: system,
        messages: [{ role: 'user', content: user }] }) });
    if (res.getResponseCode() < 300) {
      const j = JSON.parse(res.getContentText());
      return { text: (j.content || []).map(x => x.text || '').join(''), by: 'claude' };
    }
    console.log('claude ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 200)); // 失敗したら Gemini で書く
  }
  const key = key_(p);
  if (!key) return { error: 'not_configured' };
  const text = gemini_(p.getProperty('READING_MODEL') || 'gemini-3.8-flash', {
    systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: { maxOutputTokens: 2500, temperature: 0.7 } }, key);
  return { text: text, by: 'gemini' };
}

/** スクリプトプロパティ「Claude API」から Anthropic のキーを読む（sk-ant- で始まる部分だけ取り出す） */
function claudeKey_(p) {
  const raw = String(p.getProperty('Claude API') || p.getProperty('ANTHROPIC_API_KEY') || '');
  const m = raw.match(/sk-ant-[0-9A-Za-z_\-]{20,}/);
  return m ? m[0] : '';
}

/** 動作確認：エディタからこの関数を実行すると、読み解きが1件ログに出る（合言葉は MONITOR_CODES の先頭を使う） */
function testReading() {
  const p = PropertiesService.getScriptProperties();
  const code = String(p.getProperty('MONITOR_CODES') || '').split(',')[0];
  Logger.log(JSON.stringify(reading_(p, { code: code, room: 'tarot', today: '2027年1月1日', q: 'この案件は受けた方がいい？',
    memo: '【この質問の鑑定メモ】\n- 現在：ワンドの3（正位置）＝視野を広げると次の展開が見える\n- このままの未来：太陽（正位置）＝成功と明るさ\n- 原因・妨げ：ソードの5（逆位置）＝もめごとの後始末\n- 助言・最終結論：ペンタクルの8（正位置）＝地道な積み重ね' })));
}
