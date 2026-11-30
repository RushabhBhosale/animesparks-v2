import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import type { Db } from 'mongodb';
import { withDatabase } from '../../lib/content/mongodb';
import { ATTRIBUTION_KEYS, CONTACT_EMAIL, serviceByValue } from '../../lib/advertise/config';

export const prerender = false;

const MAX_BODY_BYTES = 24_000;
const PER_IP_PER_HOUR = 5;
const ALL_PER_HOUR = 60;

type Env = {
  MONGODB_URI?: string;
  TURNSTILE_SECRET_KEY?: string;
  /** Optional Cloudflare Email Routing `send_email` binding. */
  INQUIRY_EMAIL?: { send(message: unknown): Promise<void> };
  INQUIRY_EMAIL_FROM?: string;
  INQUIRY_EMAIL_TO?: string;
};
const config = env as unknown as Env;

const json = (payload: unknown, status = 200) => new Response(JSON.stringify(payload), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
});
const fail = (status: number, message: string, field?: string) => json({ ok: false, error: message, field }, status);

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max) : '');
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function normaliseUrl(value: string) {
  if (!value) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') ? url.toString().slice(0, 300) : null;
  } catch { return null; }
}

async function verifyTurnstile(token: string, ip: string) {
  const form = new FormData();
  form.append('secret', config.TURNSTILE_SECRET_KEY!);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const result = await response.json() as { success?: boolean };
    return result.success === true;
  } catch { return false; }
}

/** Counts this hour's submissions per IP (hashed) and overall; returns false when a limit is exceeded. */
async function withinRateLimit(db: Db, ipHash: string) {
  const hour = Math.floor(Date.now() / 3_600_000);
  const limits = db.collection<{ _id: string; count: number; expiresAt: Date }>('advertiseRateLimits');
  const expiresAt = new Date((hour + 2) * 3_600_000);
  const bump = (key: string) => limits.findOneAndUpdate({ _id: key }, { $inc: { count: 1 }, $setOnInsert: { expiresAt } }, { upsert: true, returnDocument: 'after' });
  const [mine, all] = await Promise.all([bump(`ip:${ipHash}:${hour}`), bump(`all:${hour}`)]);
  await limits.deleteMany({ expiresAt: { $lte: new Date() } });
  return (mine?.count ?? 0) <= PER_IP_PER_HOUR && (all?.count ?? 0) <= ALL_PER_HOUR;
}

const header = (value: string) => value.replace(/[\r\n]+/g, ' ');
async function notify(inquiry: Record<string, unknown>) {
  if (!config.INQUIRY_EMAIL || !config.INQUIRY_EMAIL_FROM) return 'not_configured';
  try {
    // @ts-expect-error cloudflare:email is a workerd runtime module without bundled types.
    const { EmailMessage } = await import('cloudflare:email');
    const to = config.INQUIRY_EMAIL_TO || CONTACT_EMAIL;
    const lines = [
      `Service: ${inquiry.serviceLabel}`,
      `Name: ${inquiry.name}`,
      `Email: ${inquiry.email}`,
      `Company: ${inquiry.company || '-'}`,
      `Website: ${inquiry.website || '-'}`,
      '',
      'Message:',
      String(inquiry.message || '-'),
      '',
      `Attribution: ${JSON.stringify(inquiry.attribution)}`,
      `Received: ${inquiry.createdAt}`,
      `Inquiry ID: ${inquiry._id}`,
    ];
    const raw = [
      `From: AnimeSparks Advertise <${config.INQUIRY_EMAIL_FROM}>`,
      `To: ${to}`,
      `Reply-To: ${header(String(inquiry.email))}`,
      `Subject: ${header(`New advertising inquiry: ${inquiry.serviceLabel} from ${inquiry.name}`)}`,
      `Message-ID: <${inquiry._id}@animesparks.blog>`,
      `Date: ${new Date().toUTCString()}`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      lines.join('\r\n'),
    ].join('\r\n');
    await config.INQUIRY_EMAIL.send(new EmailMessage(config.INQUIRY_EMAIL_FROM, to, raw));
    return 'sent';
  } catch (error) {
    console.error('[advertise] email notification failed:', (error as Error).message);
    return 'failed';
  }
}

export const POST: APIRoute = async ({ request }) => {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return fail(403, 'Invalid request origin.');
  if (!(request.headers.get('content-type') || '').includes('application/json')) return fail(415, 'Send the form as JSON.');
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return fail(413, 'Your message is too long. Please shorten it and try again.');
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return fail(400, 'The form could not be read. Please try again.'); }
  if (!body || typeof body !== 'object') return fail(400, 'The form could not be read. Please try again.');

  // Honeypot: real visitors never see or fill this field.
  if (text(body.company_website, 200)) return json({ ok: true, id: crypto.randomUUID() });

  const submissionId = text(body.submissionId, 40);
  const name = text(body.name, 120);
  const email = text(body.email, 200).toLowerCase();
  const company = text(body.company, 160);
  const websiteInput = text(body.website, 300);
  const message = text(body.message, 5000);
  const service = serviceByValue(text(body.service, 60));
  const website = normaliseUrl(websiteInput);

  if (!UUID.test(submissionId)) return fail(400, 'The form could not be submitted. Please reload the page and try again.');
  if (name.length < 2) return fail(422, 'Please enter your full name.', 'name');
  if (!EMAIL.test(email)) return fail(422, 'Please enter a valid email address.', 'email');
  if (!service) return fail(422, 'Please choose what you are interested in.', 'service');
  if (website === null) return fail(422, 'Please enter a valid website URL, or leave it blank.', 'website');

  const ip = request.headers.get('cf-connecting-ip') || '';
  if (config.TURNSTILE_SECRET_KEY) {
    const token = text(body.turnstileToken, 2048);
    if (!token || !await verifyTurnstile(token, ip)) return fail(403, 'Spam check failed. Please complete the verification and try again.', 'turnstile');
  }

  const attributionInput = (body.attribution && typeof body.attribution === 'object' ? body.attribution : {}) as Record<string, unknown>;
  const attribution = Object.fromEntries(ATTRIBUTION_KEYS.map(key => [key, text(attributionInput[key], 300)]).filter(([, value]) => value));
  const landingPage = text(attributionInput.landing_page, 500);
  const referrer = text(attributionInput.referrer, 500);

  try {
    return await withDatabase(config.MONGODB_URI, async db => {
      const inquiries = db.collection<Record<string, unknown> & { _id: string }>('advertiseInquiries');
      // A retried submission (double click, network retry) returns the original result.
      const existing = await inquiries.findOne({ _id: submissionId }, { projection: { _id: 1 } });
      if (existing) return json({ ok: true, id: submissionId, duplicate: true });

      const ipHash = ip ? await sha256(`advertise:${ip}`) : 'unknown';
      if (!await withinRateLimit(db, ipHash)) return fail(429, 'Too many inquiries were sent from your connection. Please wait a while or email us directly.');

      // The same person asking for the same service again within ten minutes is treated as a duplicate.
      const recent = await inquiries.findOne({ email, service: service.value, createdAt: { $gte: new Date(Date.now() - 600_000).toISOString() } }, { projection: { _id: 1 } });
      if (recent) return json({ ok: true, id: recent._id, duplicate: true });

      const inquiry = {
        _id: submissionId, status: 'new', name, email, company, website: website || '', service: service.value, serviceLabel: service.label,
        price: service.price ?? null, message, attribution, landingPage, referrer, ipHash,
        userAgent: text(request.headers.get('user-agent'), 300), country: text(request.headers.get('cf-ipcountry'), 4),
        createdAt: new Date().toISOString(),
      };
      try {
        await inquiries.insertOne(inquiry);
      } catch (error) {
        if ((error as { code?: number }).code === 11000) return json({ ok: true, id: submissionId, duplicate: true });
        throw error;
      }
      const emailState = await notify(inquiry);
      await inquiries.updateOne({ _id: submissionId }, { $set: { notification: emailState } });
      return json({ ok: true, id: submissionId, value: service.price ?? null });
    });
  } catch (error) {
    console.error('[advertise] inquiry failed:', (error as Error).message);
    return fail(503, `We could not save your inquiry right now. Please try again in a minute or email ${CONTACT_EMAIL}.`);
  }
};

export const ALL: APIRoute = () => fail(405, 'Method not allowed.');
