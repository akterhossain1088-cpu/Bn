import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseClientConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseClientConfig {
  const configPath = path.join(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as FirebaseClientConfig;
}

const firebaseConfig = loadFirebaseConfig();
const DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const MASTER_ADMIN_EMAIL = 'akter.hossain.1088@gmail.com';
const MASTER_ADMIN_MOBILE = '01737102609';

// Ephemeral fallback secret prevents hardcoded literals while keeping HMAC secure within server process
const OTP_HMAC_SECRET = process.env.OTP_HMAC_SECRET || crypto.randomBytes(32).toString('hex');

function cleanSecretValue(raw: string | undefined, paramName?: string): string {
  let val = (raw || '').trim();
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
    val = val.slice(1, -1).trim();
  }
  if (paramName && /^https?:\/\//i.test(val)) {
    try {
      const u = new URL(val);
      const fromQuery = u.searchParams.get(paramName);
      if (fromQuery) return fromQuery.trim();
    } catch {
      // Ignore parse error
    }
  }
  if (paramName && val.toLowerCase().startsWith(`${paramName.toLowerCase()}=`)) {
    val = val.slice(paramName.length + 1).trim();
  }
  return val;
}

const MRAM_API_KEY = cleanSecretValue(process.env.MRAM_SMS_API_KEY, 'api_key');
const MRAM_SENDER_ID = cleanSecretValue(process.env.MRAM_SMS_SENDER_ID, 'senderid');
const RAW_MRAM_URL = cleanSecretValue(process.env.MRAM_SMS_API_URL) || 'https://msg.mram.com.bd/smsapi';

function getValidatedMramUrl(): string {
  try {
    const parsed = new URL(RAW_MRAM_URL);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      if (parsed.pathname === '/' || parsed.pathname === '') {
        parsed.pathname = '/smsapi';
      }
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return 'https://msg.mram.com.bd/smsapi';
}

const MRAM_API_URL = getValidatedMramUrl();

function isMramConfigured(): boolean {
  return Boolean(MRAM_API_KEY && MRAM_SENDER_ID);
}

// In-memory rate limits and challenge tracking
const otpCooldowns = new Map<string, number>();
const otpAttempts = new Map<string, number>();
const spentChallenges = new Set<string>();

// Periodic cleanup for expired cooldowns/attempts
setInterval(() => {
  const now = Date.now();
  for (const [key, ts] of otpCooldowns.entries()) {
    if (now - ts > 10 * 60 * 1000) {
      otpCooldowns.delete(key);
    }
  }
  if (spentChallenges.size > 5000) {
    spentChallenges.clear();
  }
  if (otpAttempts.size > 5000) {
    otpAttempts.clear();
  }
}, 5 * 60 * 1000).unref();

function normalizeBanglaDigits(input: string): string {
  const bnToEn: Record<string, string> = {
    '০': '0',
    '১': '1',
    '২': '2',
    '৩': '3',
    '৪': '4',
    '৫': '5',
    '৬': '6',
    '৭': '7',
    '৮': '8',
    '৯': '9',
  };
  return String(input || '').replace(/[০-৯]/g, (d) => bnToEn[d] || d);
}

function formatBdMsisdn(raw: string): string | null {
  const digits = normalizeBanglaDigits(raw).replace(/[^0-9]/g, '');
  let msisdn = '';
  if (digits.startsWith('8801') && digits.length === 13) {
    msisdn = digits;
  } else if (digits.startsWith('01') && digits.length === 11) {
    msisdn = '88' + digits;
  } else if (digits.startsWith('1') && digits.length === 10) {
    msisdn = '880' + digits;
  } else {
    return null;
  }
  return /^8801[3-9]\d{8}$/.test(msisdn) ? msisdn : null;
}

function maskMsisdn(msisdn: string): string {
  const local = msisdn.startsWith('880') ? '0' + msisdn.slice(3) : msisdn;
  if (local.length < 7) return '***';
  return `${local.slice(0, 3)}****${local.slice(-4)}`;
}

interface VerifiedUser {
  uid: string;
  email: string;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser | null> {
  if (!idToken || idToken.length < 20) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string }>;
    };
    const u = data.users?.[0];
    if (!u?.localId) return null;
    return {
      uid: u.localId,
      email: (u.email || '').toLowerCase(),
    };
  } catch {
    return null;
  }
}

function extractFirestoreValue(val: any): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = val.arrayValue?.values || [];
    return arr.map((item: any) => extractFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = extractFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function parseFirestoreDoc(docJson: any): Record<string, any> | null {
  if (!docJson || !docJson.fields) return null;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(docJson.fields)) {
    out[k] = extractFirestoreValue(v);
  }
  return out;
}

async function fetchFirestoreDoc(
  collectionName: string,
  docId: string,
  idToken: string
): Promise<Record<string, any> | null> {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(DATABASE_ID)}/documents/${encodeURIComponent(
      collectionName
    )}/${encodeURIComponent(docId)}`;

    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) return null;
    const json = await resp.json();
    return parseFirestoreDoc(json);
  } catch {
    return null;
  }
}

async function listFirestoreCollection(
  collectionName: string,
  idToken: string
): Promise<Array<Record<string, any>>> {
  const results: Array<Record<string, any>> = [];
  let pageToken = '';

  try {
    do {
      const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseConfig.projectId
      )}/databases/${encodeURIComponent(DATABASE_ID)}/documents/${encodeURIComponent(collectionName)}`;
      const qs = new URLSearchParams({ pageSize: '200' });
      if (pageToken) qs.set('pageToken', pageToken);

      const resp = await fetch(`${base}?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!resp.ok) break;
      const json = (await resp.json()) as {
        documents?: any[];
        nextPageToken?: string;
      };
      if (Array.isArray(json.documents)) {
        for (const d of json.documents) {
          const parsed = parseFirestoreDoc(d);
          if (parsed) results.push(parsed);
        }
      }
      pageToken = json.nextPageToken || '';
    } while (pageToken);
  } catch {
    // Return partial/empty safely
  }

  return results;
}

async function resolveCallerRole(uid: string, email: string, idToken: string): Promise<string> {
  if (email === MASTER_ADMIN_EMAIL) return 'PRESIDENT';
  const adminDoc = await fetchFirestoreDoc('admins', uid, idToken);
  if (adminDoc?.role) return String(adminDoc.role);
  const userDoc = await fetchFirestoreDoc('users', uid, idToken);
  if (userDoc?.role) return String(userDoc.role);
  return 'MEMBER';
}

function isAdminRole(role: string): boolean {
  return role === 'PRESIDENT' || role === 'GENERAL_SECRETARY' || role === 'DELEGATED_ADMIN';
}

function isFinanceAdminRole(role: string): boolean {
  return isAdminRole(role) || role === 'TREASURER';
}

function translateMramError(rawResponse: string): string {
  const text = (rawResponse || '').trim();
  const codeMatch = text.match(/\b(100[2-9]|101[0-5])\b/);
  const code = codeMatch?.[1];
  switch (code) {
    case '1002':
      return 'MRAM Sender ID বা Masking সঠিক নয় (Error 1002)।';
    case '1003':
      return 'MRAM API Key পাওয়া যায়নি বা সক্রিয় নয় / API Endpoint সঠিক নয় (Error 1003)। MRAM প্যানেলের Developers/API সেকশন থেকে সঠিক API Key কপি করে Secrets-এ দিন এবং অ্যাকাউন্টে API অ্যাক্সেস চালু আছে কিনা যাচাই করুন।';
    case '1004':
      return 'MRAM সার্ভার স্প্যাম প্রোটেকশন ব্লক (Error 1004)।';
    case '1005':
      return 'MRAM ইন্টারনাল API ত্রুটি (Error 1005)।';
    case '1006':
      return 'MRAM Internal Error (Error 1006)।';
    case '1007':
      return 'MRAM SMS অ্যাকাউন্টের ব্যালেন্স পর্যাপ্ত নয় (Error 1007)।';
    case '1008':
      return 'SMS বার্তার ধরন (Type) সঠিক নয় (Error 1008)।';
    case '1009':
      return 'আপনার MRAM অ্যাকাউন্ট নিষ্ক্রিয় অবস্থায় আছে (Error 1009)।';
    case '1010':
      return 'MRAM সর্বোচ্চ সংখ্যক রিকোয়েস্ট সীমা অতিক্রম করেছে (Error 1010)।';
    case '1011':
      return 'ইউজার আইডি পাওয়া যায়নি (Error 1011)।';
    case '1012':
      return 'প্রাপকের মোবাইল নম্বর সঠিক নয় (Error 1012)।';
    case '1013':
      return 'MRAM গেটওয়েতে প্রেরক নম্বর সক্রিয় নয় (Error 1013)।';
    case '1014':
      return 'রিসিভার টাইপ অবৈধ (Error 1014)।';
    case '1015':
      return 'MRAM প্যারামিটার ত্রুটি (Error 1015)।';
    default:
      return text ? `SMS গেটওয়ে ত্রুটি: ${text.slice(0, 120)}` : 'SMS গেটওয়ে থেকে কোনো উত্তর পাওয়া যায়নি।';
  }
}

function isMramSuccessResponse(rawText: string, httpOk: boolean): boolean {
  if (!httpOk) return false;
  const trimmed = (rawText || '').trim();
  if (!trimmed) return false;
  if (/^10\d{2}\b/.test(trimmed)) return false;
  if (/^(error|failed|invalid|unauthorized)/i.test(trimmed)) return false;
  if (/SMS SUBMITTED/i.test(trimmed) || /success/i.test(trimmed) || /^\d{6,}$/.test(trimmed)) {
    return true;
  }
  // Check JSON style response if gateway returns JSON
  try {
    const parsed = JSON.parse(trimmed) as Record<string, any>;
    if (parsed.error || parsed.status === 'error' || parsed.status === 'failed') return false;
    if (parsed.response_code && Number(parsed.response_code) >= 1000) return false;
    if (parsed.status === 'success' || parsed.message_id || parsed.sms_id) return true;
  } catch {
    // Plain text response handled above
  }
  return false;
}

async function sendMramSmsBatch(
  contacts: string[],
  message: string
): Promise<{ successCount: number; failedCount: number; lastError?: string }> {
  const uniqueContacts = Array.from(new Set(contacts)).filter((c) => /^8801[3-9]\d{8}$/.test(c));
  if (uniqueContacts.length === 0) {
    return { successCount: 0, failedCount: 0, lastError: 'কোনো বৈধ মোবাইল নম্বর পাওয়া যায়নি।' };
  }

  const hasNonAscii = /[^\x00-\x7F]/.test(message);
  const smsType = hasNonAscii ? 'unicode' : 'text';

  const BATCH_SIZE = 25;
  let successCount = 0;
  let failedCount = 0;
  let lastError: string | undefined;

  for (let i = 0; i < uniqueContacts.length; i += BATCH_SIZE) {
    const batch = uniqueContacts.slice(i, i + BATCH_SIZE);
    const params = new URLSearchParams({
      api_key: MRAM_API_KEY,
      type: smsType,
      contacts: batch.join('+'),
      senderid: MRAM_SENDER_ID,
      msg: message,
    });

    try {
      let resp = await fetch(MRAM_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      let respText = await resp.text();

      // Fallback once via GET query string (standard MRAM example format) if gateway returns 1003 or 405
      if (!isMramSuccessResponse(respText, resp.ok) && (/\b1003\b/.test(respText) || resp.status === 405)) {
        const getQuery = new URLSearchParams({
          api_key: MRAM_API_KEY,
          type: smsType,
          senderid: MRAM_SENDER_ID,
          msg: message,
        }).toString();
        const contactsPart = `contacts=${batch.join('+')}`;
        const sep = MRAM_API_URL.includes('?') ? '&' : '?';
        resp = await fetch(`${MRAM_API_URL}${sep}${getQuery}&${contactsPart}`, {
          method: 'GET',
        });
        respText = await resp.text();
      }

      if (isMramSuccessResponse(respText, resp.ok)) {
        successCount += batch.length;
      } else {
        failedCount += batch.length;
        lastError = translateMramError(respText);
      }
    } catch (err: any) {
      failedCount += batch.length;
      lastError = err?.message || 'MRAM SMS সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।';
    }
  }

  return { successCount, failedCount, lastError };
}

function signOtpChallenge(cid: string, uid: string, deviceId: string, code: string, exp: number): string {
  return crypto
    .createHmac('sha256', OTP_HMAC_SECRET)
    .update(`${cid}:${uid}:${deviceId}:${code}:${exp}`)
    .digest('hex');
}

interface AuthenticatedRequest extends Request {
  verifiedUser?: VerifiedUser;
  idToken?: string;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ ok: false, error: 'অননুমোদিত অ্যাক্সেস। লগইন টোকেন অনুপস্থিত।' });
    return;
  }
  const idToken = authHeader.slice(7).trim();
  const user = await verifyFirebaseIdToken(idToken);
  if (!user) {
    res.status(401).json({ ok: false, error: 'লগইন সেশন যাচাই ব্যর্থ হয়েছে। পুনরায় লগইন করুন।' });
    return;
  }
  req.verifiedUser = user;
  req.idToken = idToken;
  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  // 1. Check whether MRAM SMS credentials are configured on server
  app.get('/api/sms/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const role = await resolveCallerRole(user.uid, user.email, req.idToken!);
    res.json({
      ok: true,
      configured: isMramConfigured(),
      isAdmin: isAdminRole(role),
      isFinanceAdmin: isFinanceAdminRole(role),
      gatewayName: 'MRAM Bulk SMS (mram.com.bd)',
    });
  });

  // 2. Request OTP SMS for New Device Login Verification
  app.post('/api/otp/request', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const idToken = req.idToken!;
    const deviceId = String(req.body?.deviceId || '').trim();

    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(deviceId)) {
      res.status(400).json({ ok: false, error: 'অবৈধ ডিভাইস আইডি।' });
      return;
    }

    if (!isMramConfigured()) {
      res.json({
        ok: false,
        configured: false,
        error: 'MRAM SMS API Key বা Sender ID সার্ভার সেটিংসে যুক্ত করা হয়নি।',
      });
      return;
    }

    // Check cooldown (45 seconds per uid + deviceId)
    const cooldownKey = `${user.uid}:${deviceId}`;
    const lastSentAt = otpCooldowns.get(cooldownKey) || 0;
    const remainingCooldown = Math.ceil((45000 - (Date.now() - lastSentAt)) / 1000);
    if (remainingCooldown > 0) {
      res.status(429).json({
        ok: false,
        configured: true,
        cooldownSeconds: remainingCooldown,
        error: `অনুগ্রহ করে ${remainingCooldown} সেকেন্ড পর আবার OTP কোড পাঠান।`,
      });
      return;
    }

    // Resolve registered mobile from users/{uid} and members/{centralId}
    const userDoc = await fetchFirestoreDoc('users', user.uid, idToken);
    let candidateMobile = userDoc?.mobile ? String(userDoc.mobile) : '';
    const centralId =
      user.email === MASTER_ADMIN_EMAIL
        ? 'BDP-NAO-001'
        : String(userDoc?.memberCentralId || userDoc?.centralId || '');

    if (centralId) {
      const memberDoc = await fetchFirestoreDoc('members', centralId, idToken);
      if (memberDoc?.mobile) {
        candidateMobile = String(memberDoc.mobile);
      }
    }

    if (!candidateMobile && user.email === MASTER_ADMIN_EMAIL) {
      candidateMobile = MASTER_ADMIN_MOBILE;
    }

    const msisdn = formatBdMsisdn(candidateMobile);
    if (!msisdn) {
      res.json({
        ok: false,
        configured: true,
        noMobile: true,
        error: 'আপনার প্রোফাইলে কোনো বৈধ বাংলাদেশি মোবাইল নম্বর যুক্ত নেই।',
      });
      return;
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const cid = crypto.randomUUID();
    const exp = Date.now() + 5 * 60 * 1000;
    const sig = signOtpChallenge(cid, user.uid, deviceId, otpCode, exp);
    const otpToken = Buffer.from(JSON.stringify({ cid, exp, sig }), 'utf8').toString('base64url');

    const smsBody = `BDP Naogaon: Your new device login OTP is ${otpCode}. Valid for 5 minutes. Do not share this code.`;
    const sendResult = await sendMramSmsBatch([msisdn], smsBody);

    if (sendResult.successCount === 0) {
      res.json({
        ok: false,
        configured: true,
        error: sendResult.lastError || 'OTP SMS পাঠানো সম্ভব হয়নি।',
      });
      return;
    }

    otpCooldowns.set(cooldownKey, Date.now());
    res.json({
      ok: true,
      configured: true,
      otpToken,
      expiresAt: exp,
      maskedMobile: maskMsisdn(msisdn),
      cooldownSeconds: 45,
    });
  });

  // 3. Verify 6-digit OTP Code
  app.post('/api/otp/verify', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const deviceId = String(req.body?.deviceId || '').trim();
    const code = normalizeBanglaDigits(String(req.body?.code || '')).replace(/\D/g, '');
    const otpToken = String(req.body?.otpToken || '').trim();

    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(deviceId) || !/^\d{6}$/.test(code) || !otpToken) {
      res.status(400).json({ ok: false, error: '৬ সংখ্যার সঠিক OTP কোড লিখুন।' });
      return;
    }

    let payload: { cid?: string; exp?: number; sig?: string };
    try {
      payload = JSON.parse(Buffer.from(otpToken, 'base64url').toString('utf8'));
    } catch {
      res.status(400).json({ ok: false, error: 'OTP টোকেনটি সঠিক নয়। নতুন কোড পাঠান।' });
      return;
    }

    const { cid, exp, sig } = payload;
    if (!cid || !exp || !sig) {
      res.status(400).json({ ok: false, error: 'OTP টোকেনটি অসম্পূর্ণ। নতুন কোড পাঠান।' });
      return;
    }

    if (Date.now() > exp) {
      res.status(400).json({ ok: false, error: 'OTP কোডের মেয়াদ (৫ মিনিট) শেষ হয়ে গেছে। নতুন কোড পাঠান।' });
      return;
    }

    if (spentChallenges.has(cid)) {
      res.status(400).json({ ok: false, error: 'এই OTP কোডটি ইতোমধ্যে ব্যবহৃত হয়েছে।' });
      return;
    }

    const attempts = otpAttempts.get(cid) || 0;
    if (attempts >= 5) {
      res.status(429).json({
        ok: false,
        error: 'অতিরিক্ত ভুল চেষ্টার কারণে এই কোডটি বাতিল হয়েছে। নতুন OTP পাঠান।',
      });
      return;
    }

    const expectedSig = signOtpChallenge(cid, user.uid, deviceId, code, exp);
    const sigBuf = Buffer.from(sig, 'hex');
    const expectedBuf = Buffer.from(expectedSig, 'hex');
    const isMatch =
      sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);

    if (!isMatch) {
      const nextAttempts = attempts + 1;
      otpAttempts.set(cid, nextAttempts);
      res.status(400).json({
        ok: false,
        error: `ভুল OTP কোড! আর ${Math.max(0, 5 - nextAttempts)} বার চেষ্টা করতে পারবেন।`,
      });
      return;
    }

    spentChallenges.add(cid);
    otpAttempts.delete(cid);
    res.json({ ok: true, verified: true, deviceId });
  });

  // 4. Send Bulk SMS on Notice Publication (All Active Members)
  app.post('/api/sms/send-notice', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const idToken = req.idToken!;
    const role = await resolveCallerRole(user.uid, user.email, idToken);

    if (!isAdminRole(role)) {
      res.status(403).json({ ok: false, error: 'বিজ্ঞপ্তির Bulk SMS পাঠানোর অনুমতি আপনার নেই।' });
      return;
    }

    if (!isMramConfigured()) {
      res.json({
        ok: false,
        configured: false,
        error: 'MRAM SMS API Key বা Sender ID কনফিগার করা হয়নি। Settings → Secrets থেকে যুক্ত করুন।',
      });
      return;
    }

    const noticeTitle = String(req.body?.noticeTitle || '').trim();
    const categoryLabel = String(req.body?.categoryLabel || 'বিজ্ঞপ্তি').trim();
    if (!noticeTitle) {
      res.status(400).json({ ok: false, error: 'বিজ্ঞপ্তির শিরোনাম অনুপস্থিত।' });
      return;
    }

    const members = await listFirestoreCollection('members', idToken);
    const contacts: string[] = [];
    for (const m of members) {
      if (m.membershipStatus === 'INACTIVE') continue;
      if (!m.mobile) continue;
      const msisdn = formatBdMsisdn(String(m.mobile));
      if (msisdn) contacts.push(msisdn);
    }

    const uniqueContacts = Array.from(new Set(contacts));
    if (uniqueContacts.length === 0) {
      res.json({
        ok: false,
        configured: true,
        error: 'সদস্য তালিকায় কোনো বৈধ মোবাইল নম্বর পাওয়া যায়নি।',
      });
      return;
    }

    const shortTitle = noticeTitle.length > 90 ? `${noticeTitle.slice(0, 87)}...` : noticeTitle;
    const smsText = `বাংলাদেশ ডেন্টাল পরিষদ (BDP), নওগাঁ: [${categoryLabel}] "${shortTitle}" প্রকাশিত হয়েছে। বিস্তারিত জানতে পোর্টাল দেখুন।`;

    const result = await sendMramSmsBatch(uniqueContacts, smsText);
    res.json({
      ok: result.successCount > 0,
      configured: true,
      recipientCount: uniqueContacts.length,
      successCount: result.successCount,
      failedCount: result.failedCount,
      error: result.lastError,
    });
  });

  // 5. Send SMS ONLY to the Specific Paying Member for Monthly Subscription
  app.post('/api/sms/send-subscription', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const idToken = req.idToken!;
    const role = await resolveCallerRole(user.uid, user.email, idToken);

    if (!isFinanceAdminRole(role)) {
      res.status(403).json({ ok: false, error: 'মাসিক চাঁদার SMS পাঠানোর অনুমতি আপনার নেই।' });
      return;
    }

    if (!isMramConfigured()) {
      res.json({
        ok: false,
        configured: false,
        error: 'MRAM SMS API Key বা Sender ID কনফিগার করা হয়নি।',
      });
      return;
    }

    const memberCentralId = String(req.body?.memberCentralId || '').trim();
    const monthNameBn = String(req.body?.monthNameBn || '').trim();
    const year = Number(req.body?.year || 0);
    const paidAmount = Number(req.body?.paidAmount || 0);
    const receiptRef = String(req.body?.receiptRef || '').trim();

    if (!memberCentralId || !monthNameBn || !year || paidAmount <= 0) {
      res.status(400).json({ ok: false, error: 'মাসিক চাঁদা SMS এর তথ্য অসম্পূর্ণ।' });
      return;
    }

    // Fetch strictly ONLY the target member document from Firestore
    const memberDoc = await fetchFirestoreDoc('members', memberCentralId, idToken);
    if (!memberDoc) {
      res.json({
        ok: false,
        configured: true,
        error: `সংশ্লিষ্ট সদস্য (${memberCentralId}) ডাটাবেজে পাওয়া যায়নি।`,
      });
      return;
    }

    const msisdn = formatBdMsisdn(String(memberDoc.mobile || ''));
    if (!msisdn) {
      res.json({
        ok: false,
        configured: true,
        error: `${memberDoc.nameBn || memberCentralId}-এর প্রোফাইলে বৈধ মোবাইল নম্বর পাওয়া যায়নি।`,
      });
      return;
    }

    const memberName = String(memberDoc.nameBn || memberCentralId);
    const receiptPart = receiptRef ? ` (রসিদ: ${receiptRef.slice(0, 30)})` : '';
    const smsText = `BDP নওগাঁ শাখা: প্রিয় ${memberName}, আপনার ${monthNameBn} ${year} মাসের মাসিক চাঁদা ${paidAmount} টাকা সফলভাবে জমা হয়েছে${receiptPart}। ধন্যবাদ।`;

    const result = await sendMramSmsBatch([msisdn], smsText);
    res.json({
      ok: result.successCount > 0,
      configured: true,
      maskedMobile: maskMsisdn(msisdn),
      memberName,
      error: result.lastError,
    });
  });

  // 6. Send a Test SMS from Admin Console
  app.post('/api/sms/test', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.verifiedUser!;
    const idToken = req.idToken!;
    const role = await resolveCallerRole(user.uid, user.email, idToken);

    if (!isAdminRole(role)) {
      res.status(403).json({ ok: false, error: 'টেস্ট SMS পাঠানোর অনুমতি শুধুমাত্র অ্যাডমিনদের জন্য।' });
      return;
    }

    if (!isMramConfigured()) {
      res.json({
        ok: false,
        configured: false,
        error: 'MRAM_SMS_API_KEY ও MRAM_SMS_SENDER_ID পরিবেশ ভ্যারিয়েবল এখনও সেট করা হয়নি।',
      });
      return;
    }

    const msisdn = formatBdMsisdn(String(req.body?.mobile || ''));
    if (!msisdn) {
      res.status(400).json({ ok: false, error: 'সঠিক বাংলাদেশি ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।' });
      return;
    }

    const result = await sendMramSmsBatch(
      [msisdn],
      'BDP Naogaon: MRAM SMS Gateway connection verified successfully.'
    );
    res.json({
      ok: result.successCount > 0,
      configured: true,
      maskedMobile: maskMsisdn(msisdn),
      error: result.lastError,
    });
  });

  // Mount Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ ok: false, error: 'API endpoint not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BDP Naogaon server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
