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
