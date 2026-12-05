/**
 * 占い処 よすが — お支払い（PayPay オンライン決済「ウェブペイメント」を直接契約で使う）
 *
 * 流れ：ページ「払う」→ pay_create（ここで金額を決める。ページから金額は受け取らない）
 *       → PayPay の支払い画面（スマホはPayPayアプリが開く／PCはQRコードが出る）
 *       → 支払い後にページへ戻る → pay_status で PayPay に直接確かめる
 *       → 完了なら「通行証」（署名つき。期限・種類入り）を返す → ページが保存して会員になる
 *
 * 設定（スクリプトプロパティ。あつしさんが入力。キーは会話やコードに書かない）
 *   PAYPAY_API_KEY      : PayPay for Developers の API キー
 *   PAYPAY_API_SECRET   : 同 シークレット
 *   PAYPAY_MERCHANT_ID  : 同 加盟店ID（MID）
 *   PAYPAY_MODE         : sandbox（試験・既定）／production（本番）
 *   SITE_URL            : （任意）支払い後に戻るサイトの元URL。未設定ならページの今のURLに戻す
 *   PASS_SECRET         : 通行証の署名用。初回に自動で作られる（触らなくてよい）
 *
 * 認証方式は公式「HMAC認証」 https://www.paypay.ne.jp/opa/doc/jp/v1.0/api_authorization
 * 公式の計算例（sample_key / sample_secret）と一致することを testPayHmac() で確かめられる。
 */
const PLANS = {
  night:  { yen: 200, days: 1,  nights: 0, name: 'ひと晩だけ（24時間）' },
  member: { yen: 980, days: 30, nights: 0, name: 'よすが会員（30日）' },
  upgrade: { yen: 780, days: 30, nights: 0, name: 'よすが会員（ひと晩からの切り替え・30日）' }
};
const PAYPAY_HOST = { sandbox: 'https://apigw.sandbox.paypay.ne.jp', production: 'https://apigw.paypay.ne.jp' };
const PAY_ID = /^ysg-(night|pack|member|upgrade)-[0-9a-f]{32}$/;

/** doPost の先頭から呼ぶ。支払いの用件なら答えを返し、それ以外は null */
function payRoute_(p, req) {
  if (req.kind === 'pay_create') return payCreate_(p, req);
  if (req.kind === 'pay_status') return payStatus_(p, req);
  if (req.kind === 'pass_check') return passCheck_(p, req);
  return null;
}

function payCfg_(p) {
  const key = String(p.getProperty('PAYPAY_API_KEY') || '').trim();
  const secret = String(p.getProperty('PAYPAY_API_SECRET') || '').trim();
  const mid = String(p.getProperty('PAYPAY_MERCHANT_ID') || '').trim();
  if (!key || !secret || !mid) return null;
  const mode = String(p.getProperty('PAYPAY_MODE') || 'sandbox').trim() === 'production' ? 'production' : 'sandbox';
  return { key: key, secret: secret, mid: mid, host: PAYPAY_HOST[mode], mode: mode };
}

function payCreate_(p, req) {
  const plan = PLANS[req.plan];
  if (!plan) return { error: 'bad_plan' };
  // 切り替え（差額780円）は、24時間以内の「ひと晩だけ」の通行証を持つ人だけ
  if (req.plan === 'upgrade') { const o = verify_(p, String(req.pass || '')); if (!o || o.plan !== 'night' || !(o.exp > Date.now())) return { error: 'need_night' }; }
  const cfg = payCfg_(p);
  if (!cfg) return { error: 'pay_not_configured' };
  const id = 'ysg-' + req.plan + '-' + Utilities.getUuid().replace(/-/g, '');
  const room = String(req.room || '').replace(/[^a-z]/g, '').slice(0, 10);
  let base = String(p.getProperty('SITE_URL') || '').trim();
  if (!base) base = String(req.back || '').split('?')[0].replace(/[^\/]*$/, '');
  if (!/^https:\/\//.test(base)) return { error: 'bad_back' };
  if (!/\/$/.test(base)) base += '/';
  const body = {
    merchantPaymentId: id,
    amount: { amount: plan.yen, currency: 'JPY' },
    codeType: 'ORDER_QR',
    orderDescription: '占い処 よすが ' + plan.name,
    isAuthorization: false,
    redirectUrl: base + 'chat.html?room=' + room + '&paid=' + id,
    redirectType: 'WEB_LINK',
    requestedAt: Math.floor(Date.now() / 1000)
  };
  if (req.ua) body.userAgent = String(req.ua).slice(0, 400);
  const r = paypay_(cfg, 'POST', '/v2/codes', body);
  const d = r.json && r.json.data;
  if (r.code >= 300 || !d || !d.url) return { error: 'pay_create', code: r.code, info: ((r.json || {}).resultInfo || {}).code || '' };
  return { id: id, url: d.url, deeplink: d.deeplink || '', yen: plan.yen, mode: cfg.mode };
}

function payStatus_(p, req) {
  const id = String(req.id || '');
  const m = id.match(PAY_ID);
  if (!m) return { error: 'bad_id' };
  const cfg = payCfg_(p);
  if (!cfg) return { error: 'pay_not_configured' };
  const r = paypay_(cfg, 'GET', '/v2/codes/payments/' + id, null);
  const d = r.json && r.json.data;
  if (r.code >= 300 || !d) return { status: 'UNKNOWN', code: r.code, info: ((r.json || {}).resultInfo || {}).code || '' };
  if (d.status !== 'COMPLETED') return { status: d.status };
  const plan = PLANS[m[1]];
  if (!d.amount || Number(d.amount.amount) !== plan.yen) return { error: 'amount_mismatch' };
  // 通行証は支払い時刻から決まるので、何度確かめても同じものが出る（保存不要）
  const paidAt = Number(d.acceptedAt || 0) * 1000 || Date.now();
  const pl = m[1] === 'upgrade' ? 'member' : m[1];
  const pass = sign_(p, { id: id.slice(-12), plan: pl, exp: paidAt + plan.days * 86400000, nights: plan.nights });
  return { status: 'COMPLETED', pass: pass, plan: pl, yen: plan.yen };
}

function passCheck_(p, req) {
  const o = verify_(p, String(req.pass || ''));
  if (!o) return { ok: false };
  return { ok: o.exp > Date.now(), plan: o.plan, exp: o.exp, nights: o.nights };
}

/* ---- 通行証（署名つき）---- */
function passSecret_(p) {
  let s = p.getProperty('PASS_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); p.setProperty('PASS_SECRET', s); }
  return s;
}
function sign_(p, obj) {
  const body = Utilities.base64EncodeWebSafe(JSON.stringify(obj), Utilities.Charset.UTF_8).replace(/=+$/, '');
  const mac = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(body, passSecret_(p), Utilities.Charset.UTF_8)).replace(/=+$/, '');
  return body + '.' + mac;
}
function verify_(p, t) {
  const a = t.split('.');
  if (a.length !== 2) return null;
  const mac = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(a[0], passSecret_(p), Utilities.Charset.UTF_8)).replace(/=+$/, '');
  if (mac !== a[1]) return null;
  try { return JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(a[0] + '==='.slice((a[0].length + 3) % 4))).getDataAsString()); } catch (e) { return null; }
}

/* ---- PayPay API 呼び出し（HMAC認証）---- */
function paypayAuth_(key, secret, path, method, nonce, epoch, contentType, bodyText) {
  let hash = 'empty';
  if (contentType !== 'empty') {
    hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, contentType + bodyText, Utilities.Charset.UTF_8));
  }
  const data = [path, method, nonce, epoch, contentType, hash].join('\n');
  const mac = Utilities.base64Encode(Utilities.computeHmacSha256Signature(data, secret, Utilities.Charset.UTF_8));
  return 'hmac OPA-Auth:' + key + ':' + mac + ':' + nonce + ':' + epoch + ':' + hash;
}
function paypay_(cfg, method, path, body) {
  const nonce = Utilities.getUuid().replace(/-/g, '').slice(0, 8);
  const epoch = String(Math.floor(Date.now() / 1000));
  const text = body ? JSON.stringify(body) : '';
  const ct = body ? 'application/json' : 'empty';
  const opt = { method: method.toLowerCase(), muteHttpExceptions: true,
    headers: { Authorization: paypayAuth_(cfg.key, cfg.secret, path, method, nonce, epoch, ct, text), 'X-ASSUME-MERCHANT': cfg.mid } };
  if (body) { opt.contentType = ct; opt.payload = text; }
  const res = UrlFetchApp.fetch(cfg.host + path, opt);
  let json = null;
  try { json = JSON.parse(res.getContentText()); } catch (e) {}
  return { code: res.getResponseCode(), json: json };
}

/** 公式の計算例と同じ値になるか確かめる（キー不要）。ログに OK と出れば認証の作り方は正しい */
function testPayHmac() {
  const body = '{\n"merchantPaymentId": "TEST_QR_Payment",\n"amount": {\n"amount":10,\n"currency": "JPY"\n},\n"codeType": "ORDER_QR",\n"isAuthorization":false,\n"redirectUrl":"https://about.paypay.ne.jp/",\n"redirectType":"WEB_LINK"\n}';
  const got = paypayAuth_('sample_key', 'sample_secret', '/v2/codes', 'POST', 'fedaa4', '1743138611', 'application/json', body);
  const want = 'hmac OPA-Auth:sample_key:MJHYLgd2tS40b8br2KDNGrZ8ADNpK/BkmnZhXNcVH/Y=:fedaa4:1743138611:MLxlUQr2VdWLJeFBlUgm6g==';
  Logger.log(got === want ? 'OK 公式の計算例と一致' : 'NG\n' + got + '\n' + want);
}

/** 試験環境で、200円の支払い画面URLを1つ作ってみる（キー入力後に実行。URLをスマホで開くと試験用PayPayで払える） */
function testPayCreate() {
  const p = PropertiesService.getScriptProperties();
  Logger.log(JSON.stringify(payCreate_(p, { plan: 'night', room: 'shichu', back: 'https://atsushitakakura.github.io/yosuga/chat.html' })));
}

/* ---- チャットの利用確認（サーバー側）----
 * スクリプトプロパティ PAY_ENFORCE が '1' のときだけ働く（PayPay本番開始と同時に '1' にする。試作中は空のまま）。
 * ・無料：その端末の最初の夜（日本時間の1日）だけ、FREE_TURNS 回（3往復）まで
 * ・ひと晩／会員：通行証の期限内、1日 NIGHT_TURNS 回まで
 * ・回数券：通行証の期限内、使った夜が nights 夜まで（夜ごとに NIGHT_TURNS 回）
 * ・書き直し（同じ質問への2回目の呼び出し）は1回まで同じ質問として数える
 * 限界：端末の識別はページが作る乱数なので、ブラウザのデータを消せば無料をもう一度使える。全体の上限 DAILY_LIMIT で費用は抑える。
 */
const FREE_TURNS = 3, NIGHT_TURNS = 12, GATE_KEEP_DAYS = 60;
function gate_(p, req, enforce) {
  if (!enforce) return null;
  const did = String(req.did || '');
  if (!/^[0-9a-f]{32}$/.test(did)) return { error: 'need_pass', why: 'no_device' };
  const day = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd');
  const turn = String(req.turn || '').slice(0, 40);
  const lock = LockService.getScriptLock(); lock.waitLock(5000);
  try {
    gateClean_(p, day);
    let pass = null;
    if (req.pass) { const o = verify_(p, String(req.pass)); if (o && o.exp > Date.now()) pass = o; }
    let key, limit;
    if (pass) {
      if (pass.plan === 'pack') {
        const k = 'pn_' + pass.id, v = JSON.parse(p.getProperty(k) || '{"d":[]}');
        if (v.d.indexOf(day) < 0) {
          if (v.d.length >= pass.nights) return { error: 'need_pass', why: 'pack_used' };
          v.d.push(day); v.exp = pass.exp; p.setProperty(k, JSON.stringify(v));
        }
      }
      key = 'pt_' + pass.id + '_' + day; limit = NIGHT_TURNS;
    } else {
      const dk = 'd_' + did; let first = p.getProperty(dk);
      if (!first) { first = day; p.setProperty(dk, day); }
      if (first !== day) return { error: 'need_pass', why: 'trial_used' };
      key = 'ft_' + did + '_' + day; limit = FREE_TURNS;
    }
    const a = String(p.getProperty(key) || '0||0').split('|');
    let n = Number(a[0]), last = a[1], calls = Number(a[2]);
    if (turn && turn === last) { if (calls >= 2) return { error: 'need_pass', why: 'retry_limit' }; calls++; }
    else { if (n >= limit) return { error: 'need_pass', why: pass ? 'night_full' : 'trial_full' }; n++; last = turn; calls = 1; }
    p.setProperty(key, [n, last, calls].join('|'));
    return null;
  } finally { lock.releaseLock(); }
}
/* 1日1回、古い記録を消す（当日以外の回数、期限切れの回数券、GATE_KEEP_DAYS日より前の端末記録） */
function gateClean_(p, day) {
  if (p.getProperty('gate_gc') === day) return;
  const all = p.getProperties(), old = Utilities.formatDate(new Date(Date.now() - GATE_KEEP_DAYS * 86400000), 'Asia/Tokyo', 'yyyyMMdd');
  Object.keys(all).forEach(function (k) {
    if (/^(ft|pt)_/.test(k) && k.slice(-8) !== day) p.deleteProperty(k);
    else if (/^pn_/.test(k)) { try { if (JSON.parse(all[k]).exp < Date.now()) p.deleteProperty(k); } catch (e) { p.deleteProperty(k); } }
    else if (/^d_/.test(k) && all[k] < old) p.deleteProperty(k);
  });
  p.setProperty('gate_gc', day);
}
/** 動作確認：エディタから実行。試験用の端末・通行証で無料／ひと晩／回数券の判定を確かめ、試験の記録は消す */
function testGate() {
  const p = PropertiesService.getScriptProperties(), log = [];
  const did = 'f'.repeat(31) + '0', did2 = 'e'.repeat(31) + '0';
  const day = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd');
  const r = (req) => { const g = gate_(p, req, true); return g ? g.why : 'ok'; };
  log.push('端末IDなし→' + r({}));
  log.push('無料1回目→' + r({ did: did, turn: 't1' }));
  log.push('同じ質問の書き直し→' + r({ did: did, turn: 't1' }));
  log.push('書き直し2回目→' + r({ did: did, turn: 't1' }));
  for (let i = 2; i <= FREE_TURNS; i++) r({ did: did, turn: 't' + i });
  log.push('無料の上限超え→' + r({ did: did, turn: 'tx' }));
  p.setProperty('d_' + did2, '20000101');
  log.push('2日目以降の無料→' + r({ did: did2, turn: 'a' }));
  log.push('にせの通行証→' + r({ did: did2, turn: 'b', pass: 'abc.def' }));
  const night = sign_(p, { id: 'testnight001', plan: 'night', exp: Date.now() + 86400000, nights: 0 });
  log.push('ひと晩の通行証→' + r({ did: did2, turn: 'c', pass: night }));
  const expd = sign_(p, { id: 'testexpd0001', plan: 'night', exp: Date.now() - 1000, nights: 0 });
  log.push('期限切れの通行証→' + r({ did: did2, turn: 'd', pass: expd }));
  const pack = sign_(p, { id: 'testpack0001', plan: 'pack', exp: Date.now() + 86400000, nights: 4 });
  p.setProperty('pn_testpack0001', JSON.stringify({ d: ['20000101', '20000102', '20000103', '20000104'], exp: Date.now() + 86400000 }));
  log.push('4夜使い切った回数券→' + r({ did: did2, turn: 'e', pass: pack }));
  p.setProperty('pn_testpack0001', JSON.stringify({ d: ['20000101'], exp: Date.now() + 86400000 }));
  log.push('残りのある回数券→' + r({ did: did2, turn: 'f', pass: pack }));
  ['d_' + did, 'd_' + did2, 'ft_' + did + '_' + day, 'ft_' + did2 + '_' + day, 'pt_testnight001_' + day, 'pt_testpack0001_' + day, 'pn_testpack0001'].forEach(k => p.deleteProperty(k));
  Logger.log(log.join('\n'));
  return log;
}
