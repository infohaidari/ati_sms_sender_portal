import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express, {type Request, type Response} from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.join(__dirname, '.local-data');
const STATE_FILE = path.join(DATA_DIR, 'portal-state.json');
const LOGO_DIR = path.join(__dirname, 'uploads', 'logo');

interface StoredUser {
  id: number;
  username: string;
  full_name: string;
  password_salt: string;
  password_hash: string;
  is_active: boolean;
}

interface StoredSession {
  id: number;
  user_id: number;
  token_hash: string;
  expires_at: string;
}

interface StoredSettings {
  org_name: string;
  org_details: string;
  logo_path: string;
}

interface PortalState {
  users: StoredUser[];
  sessions: StoredSession[];
  settings: StoredSettings;
  nextSessionId: number;
}

const DEFAULT_ADMIN_SALT = 'ati_portal_default_salt_v1';
const DEFAULT_ADMIN_SCRYPT_HASH =
  '779febbb02aa111b5445d3d633bd168614e486b8e6d29f7ba3840a15aaa4a648';

function createDefaultState(): PortalState {
  return {
    users: [
      {
        id: 1,
        username: process.env.DEFAULT_ADMIN_USER || 'admin',
        full_name: 'مدیر سیستم',
        password_salt: DEFAULT_ADMIN_SALT,
        password_hash: DEFAULT_ADMIN_SCRYPT_HASH,
        is_active: true,
      },
    ],
    sessions: [],
    settings: {
      org_name: 'موسسه آتیه سازان',
      org_details: 'پورتال ارسال پیامک',
      logo_path: 'uploads/logo/default.svg',
    },
    nextSessionId: 1,
  };
}

function loadState(): PortalState {
  try {
    if (!fs.existsSync(STATE_FILE)) {
      return createDefaultState();
    }
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PortalState>;
    if (!parsed || !Array.isArray(parsed.users) || !parsed.settings) {
      return createDefaultState();
    }
    return {
      users: parsed.users,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      settings: parsed.settings,
      nextSessionId: typeof parsed.nextSessionId === 'number' ? parsed.nextSessionId : 1,
    };
  } catch {
    return createDefaultState();
  }
}

function saveState(state: PortalState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

function verifyPassword(password: string, salt: string, storedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 32);
    const stored = Buffer.from(storedHex, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function jsonOk(res: Response, data: Record<string, unknown> = {}, status = 200): void {
  res.status(status).json({result: 'ok', data});
}

function jsonError(
  res: Response,
  message: string,
  status = 400,
  code = 'error'
): void {
  res.status(status).json({result: 'error', data: {message, code}});
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(\S+)$/i);
  return match ? match[1] : null;
}

type AuthResult =
  | {ok: true; user: StoredUser; session: StoredSession}
  | {ok: false; error: string; status: number; code: string};

function getAuthenticatedUser(req: Request, state: PortalState): AuthResult {
  const token = getBearerToken(req);
  if (!token) {
    return {ok: false, error: 'نشست شما معتبر نیست. دوباره وارد شوید.', status: 401, code: 'unauthorized'};
  }

  const nowMs = Date.now();
  const tokenHash = hashToken(token);
  const session = state.sessions.find(
    (s) => s.token_hash === tokenHash && new Date(s.expires_at).getTime() > nowMs
  );
  if (!session) {
    return {ok: false, error: 'نشست شما منقضی شده است. دوباره وارد شوید.', status: 401, code: 'unauthorized'};
  }

  const user = state.users.find((u) => u.id === session.user_id);
  if (!user) {
    return {ok: false, error: 'نشست شما معتبر نیست. دوباره وارد شوید.', status: 401, code: 'unauthorized'};
  }
  if (!user.is_active) {
    return {ok: false, error: 'حساب کاربری شما غیرفعال است.', status: 403, code: 'inactive'};
  }

  return {ok: true, user, session};
}

function brandingPayload(req: Request, settings: StoredSettings) {
  const logoPath = (settings.logo_path || 'uploads/logo/default.svg').replace(/^\/+/, '');
  const absPath = path.join(__dirname, logoPath);
  const version = fs.existsSync(absPath)
    ? String(Math.floor(fs.statSync(absPath).mtimeMs / 1000))
    : String(Math.floor(Date.now() / 1000));

  const protocol =
    (typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim()
      : req.protocol) || 'http';
  const host = req.headers.host || `localhost:${PORT}`;

  return {
    org_name: settings.org_name,
    org_details: settings.org_details,
    logo_url: `${protocol}://${host}/${logoPath}?v=${version}`,
  };
}

interface ParsedMultipart {
  fields: Record<string, string>;
  files: Record<string, {filename: string; contentType: string; data: Buffer}>;
}

function parseMultipart(body: Buffer, contentType: string): ParsedMultipart {
  const fields: Record<string, string> = {};
  const files: Record<string, {filename: string; contentType: string; data: Buffer}> = {};

  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!boundaryMatch) return {fields, files};

  const boundary = boundaryMatch[1] || boundaryMatch[2].trim();
  const boundaryBuf = Buffer.from(`--${boundary}`);
  const parts: Buffer[] = [];

  let offset = 0;
  while (offset < body.length) {
    const start = body.indexOf(boundaryBuf, offset);
    if (start === -1) break;
    const afterStart = start + boundaryBuf.length;
    if (body[afterStart] === 45 && body[afterStart + 1] === 45) break; // --
    const partStart =
      body[afterStart] === 13 && body[afterStart + 1] === 10
        ? afterStart + 2
        : afterStart;
    const next = body.indexOf(boundaryBuf, partStart);
    if (next === -1) break;
    const partEnd =
      body[next - 2] === 13 && body[next - 1] === 10 ? next - 2 : next;
    parts.push(body.subarray(partStart, partEnd));
    offset = next;
  }

  for (const part of parts) {
    const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
    if (headerEnd === -1) continue;
    const headerText = part.subarray(0, headerEnd).toString('utf8');
    const content = part.subarray(headerEnd + 4);

    const nameMatch = headerText.match(/name="([^"]+)"/i);
    if (!nameMatch) continue;
    const fieldName = nameMatch[1];

    const fileMatch = headerText.match(/filename="([^"]*)"/i);
    if (fileMatch) {
      if (!fileMatch[1]) continue;
      const typeMatch = headerText.match(/Content-Type:\s*([^\r\n]+)/i);
      files[fieldName] = {
        filename: fileMatch[1],
        contentType: (typeMatch?.[1] || '').trim().toLowerCase(),
        data: content,
      };
    } else {
      fields[fieldName] = content.toString('utf8').trim();
    }
  }

  return {fields, files};
}

function readRawBody(req: Request, maxBytes = 4 * 1024 * 1024): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('payload_too_large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
};

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({limit: '1mb'}));

  if (!fs.existsSync(LOGO_DIR)) {
    fs.mkdirSync(LOGO_DIR, {recursive: true});
  }

  // CORS for compatibility
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Serve uploaded logos safely
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

  // GET /api/settings.php
  app.get('/api/settings.php', (req, res) => {
    const state = loadState();
    const action = typeof req.query.action === 'string' ? req.query.action.trim() : '';

    if (action === 'branding') {
      jsonOk(res, brandingPayload(req, state.settings));
      return;
    }

    const auth = getAuthenticatedUser(req, state);
    if (!auth.ok) {
      jsonError(res, auth.error, auth.status, auth.code);
      return;
    }

    jsonOk(res, brandingPayload(req, state.settings));
  });

  // POST /api/settings.php
  app.post('/api/settings.php', async (req, res) => {
    const state = loadState();
    const auth = getAuthenticatedUser(req, state);
    if (!auth.ok) {
      jsonError(res, auth.error, auth.status, auth.code);
      return;
    }

    try {
      const contentType = String(req.headers['content-type'] || '');
      let orgName = '';
      let orgDetails = '';
      let logoFile: {filename: string; contentType: string; data: Buffer} | undefined;

      if (contentType.includes('multipart/form-data')) {
        const raw = await readRawBody(req, 4 * 1024 * 1024);
        const parsed = parseMultipart(raw, contentType);
        orgName = (parsed.fields.org_name || '').trim();
        orgDetails = (parsed.fields.org_details || '').trim();
        logoFile = parsed.files.logo;
      } else {
        const body = (req.body || {}) as Record<string, unknown>;
        orgName = String(body.org_name ?? '').trim();
        orgDetails = String(body.org_details ?? '').trim();
      }

      if (!orgName) {
        jsonError(res, 'نام موسسه را وارد کنید.', 422, 'validation');
        return;
      }
      if (orgName.length > 160) {
        jsonError(res, 'نام موسسه طولانی است.', 422, 'validation');
        return;
      }
      if (orgDetails.length > 255) {
        jsonError(res, 'مشخصات موسسه طولانی است.', 422, 'validation');
        return;
      }

      let logoPath = state.settings.logo_path || 'uploads/logo/default.svg';

      if (logoFile && logoFile.data.length > 0) {
        if (logoFile.data.length > 2 * 1024 * 1024) {
          jsonError(res, 'حجم آرم نباید بیشتر از ۲ مگابایت باشد.', 422, 'upload');
          return;
        }
        const ext = MIME_TO_EXT[logoFile.contentType];
        if (!ext) {
          jsonError(res, 'فرمت آرم باید PNG، JPG، WEBP یا SVG باشد.', 422, 'upload');
          return;
        }

        if (!fs.existsSync(LOGO_DIR)) {
          fs.mkdirSync(LOGO_DIR, {recursive: true});
        }
        for (const file of fs.readdirSync(LOGO_DIR)) {
          if (file.startsWith('custom.')) {
            fs.unlinkSync(path.join(LOGO_DIR, file));
          }
        }

        const relative = `uploads/logo/custom.${ext}`;
        fs.writeFileSync(path.join(__dirname, relative), logoFile.data);
        logoPath = relative;
      }

      state.settings = {
        org_name: orgName,
        org_details: orgDetails,
        logo_path: logoPath,
      };
      saveState(state);

      jsonOk(res, brandingPayload(req, state.settings));
    } catch (err) {
      if (err instanceof Error && err.message === 'payload_too_large') {
        jsonError(res, 'حجم آرم نباید بیشتر از ۲ مگابایت باشد.', 422, 'upload');
        return;
      }
      jsonError(res, 'ذخیره تنظیمات انجام نشد.', 500, 'server');
    }
  });

  // POST /api/login.php
  app.post('/api/login.php', (req, res) => {
    const state = loadState();
    const body = (req.body || {}) as Record<string, unknown>;
    const username = String(body.username ?? '').trim();
    const password = String(body.password ?? '');

    if (!username || !password) {
      jsonError(res, 'نام کاربری و کلمه عبور را وارد کنید.', 422, 'validation');
      return;
    }

    const user = state.users.find((u) => u.username === username);
    if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
      jsonError(res, 'نام کاربری یا کلمه عبور اشتباه است.', 401, 'invalid_credentials');
      return;
    }
    if (!user.is_active) {
      jsonError(res, 'حساب کاربری شما غیرفعال است.', 403, 'inactive');
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    state.sessions.push({
      id: state.nextSessionId++,
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: expiresAt,
    });
    // Prune expired sessions
    const nowMs = Date.now();
    state.sessions = state.sessions.filter((s) => new Date(s.expires_at).getTime() > nowMs);
    saveState(state);

    jsonOk(res, {
      token,
      expires_at: expiresAt,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
      },
    });
  });

  // GET /api/me.php
  app.get('/api/me.php', (req, res) => {
    const state = loadState();
    const auth = getAuthenticatedUser(req, state);
    if (!auth.ok) {
      jsonError(res, auth.error, auth.status, auth.code);
      return;
    }

    jsonOk(res, {
      user: {
        id: auth.user.id,
        username: auth.user.username,
        full_name: auth.user.full_name,
      },
      branding: brandingPayload(req, state.settings),
    });
  });

  // POST /api/logout.php
  app.post('/api/logout.php', (req, res) => {
    const state = loadState();
    const auth = getAuthenticatedUser(req, state);
    if (!auth.ok) {
      jsonError(res, auth.error, auth.status, auth.code);
      return;
    }

    state.sessions = state.sessions.filter((s) => s.id !== auth.session.id);
    saveState(state);
    jsonOk(res, {message: 'خروج انجام شد.'});
  });

  // Unknown API route fallback
  app.use('/api', (_req, res) => {
    jsonError(res, 'مسیر درخواستی یافت نشد.', 404, 'not_found');
  });

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      configFile: path.join(__dirname, 'vite.config.ts'),
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portal server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
