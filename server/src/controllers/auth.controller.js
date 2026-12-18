import { User, RefreshToken } from '../models/index.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { createAccessToken, createRefreshToken, hashToken } from '../utils/tokens.js';
import { email, text } from '../utils/validate.js';
import { HttpError } from '../utils/httpError.js';
import { sendOtp, checkOtp, COOLDOWN_SECONDS } from '../services/auth/otp.js';

const DAYS_7 = 7 * 24 * 60 * 60 * 1000;
const COOKIE = 'nirvana_refresh';

const readCookie = (req) => (req.headers.cookie || '')
  .split(';').map((part) => part.trim().split('='))
  .find(([name]) => name === COOKIE)?.[1];

const userView = (user) => ({ id: String(user._id), name: user.name, email: user.email });

export function authController(config, mailer) {
  // httpOnly: page scripts cannot read it. SameSite=Strict: other sites cannot send it.
  const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: config.production, path: '/api/auth' };

  async function startSession(res, user, status = 200) {
    const refresh = createRefreshToken();
    await RefreshToken.create({ userId: user._id, tokenHash: hashToken(refresh), expiresAt: new Date(Date.now() + DAYS_7) });
    res.cookie(COOKIE, refresh, { ...cookieOptions, maxAge: DAYS_7 });
    res.status(status).json({ user: userView(user), accessToken: createAccessToken(String(user._id), config.jwtSecret) });
  }

  function password(value) {
    if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
      throw new HttpError(400, 'Password must be 8 to 128 characters.');
    }
    return value;
  }

  const requireMailer = () => {
    if (!mailer) throw new HttpError(503, 'Email is not configured on this server, so codes cannot be sent.', { expose: true });
  };
  const send = (address, purpose) => sendOtp({ email: address, purpose, secret: config.jwtSecret, mailer });
  // A code sent moments ago is still valid, so the cooldown is not an error here.
  const sendUnlessRecent = (address, purpose) => send(address, purpose).catch((error) => {
    if (error.status !== 429) throw error;
  });
  const wait = { cooldown: COOLDOWN_SECONDS };

  return {
    // The account stays inactive until the emailed code is confirmed.
    async register(req, res) {
      requireMailer();
      const body = req.body || {};
      const data = { name: text(body.name, 'Name', { min: 1, max: 80 }), email: email(body.email) };
      const passwordHash = await hashPassword(password(body.password));
      const taken = new HttpError(409, 'An account with this email already exists.');
      const existing = await User.findOne({ email: data.email });
      if (existing?.emailVerified) throw taken;
      if (existing) await User.updateOne({ _id: existing._id }, { name: data.name, passwordHash });
      else {
        await User.create({ ...data, passwordHash }).catch((error) => {
          throw error.code === 11000 ? taken : error;
        });
      }
      await sendUnlessRecent(data.email, 'verify');
      res.status(202).json({ needsVerification: true, email: data.email, ...wait });
    },

    // The password is asked again so that only the person who chose it can activate the account.
    async verifyEmail(req, res) {
      const body = req.body || {};
      const address = email(body.email);
      const user = await User.findOne({ email: address });
      if (!user || user.emailVerified || !(await verifyPassword(String(body.password || ''), user.passwordHash))) {
        throw new HttpError(400, 'Could not verify. Check the code, or register again.');
      }
      await checkOtp({ email: address, purpose: 'verify', code: body.code, secret: config.jwtSecret });
      await User.updateOne({ _id: user._id }, { emailVerified: true });
      await startSession(res, user, 201);
    },

    async resendCode(req, res) {
      requireMailer();
      const address = email(req.body?.email);
      const user = await User.findOne({ email: address });
      if (user && !user.emailVerified) await sendUnlessRecent(address, 'verify');
      res.json(wait);
    },

    async login(req, res) {
      const body = req.body || {};
      const user = await User.findOne({ email: email(body.email) });
      // Same message for unknown email and wrong password.
      if (!user || !(await verifyPassword(String(body.password || ''), user.passwordHash))) {
        throw new HttpError(401, 'Incorrect email or password.');
      }
      if (!user.emailVerified) {
        if (mailer) await sendUnlessRecent(user.email, 'verify');
        const error = new HttpError(403, 'Verify your email first. We have sent you a code.');
        error.code = 'EMAIL_NOT_VERIFIED';
        throw error;
      }
      await startSession(res, user);
    },

    // Always answers the same way, so it does not reveal who has an account.
    async forgotPassword(req, res) {
      requireMailer();
      const address = email(req.body?.email);
      if (await User.findOne({ email: address })) {
        send(address, 'reset').catch((error) => console.error(error.message));
      }
      res.json(wait);
    },

    async resetPassword(req, res) {
      const body = req.body || {};
      const address = email(body.email);
      const passwordHash = await hashPassword(password(body.password));
      await checkOtp({ email: address, purpose: 'reset', code: body.code, secret: config.jwtSecret });
      const user = await User.findOne({ email: address });
      if (!user) throw new HttpError(400, 'That code is wrong or has expired.');
      await User.updateOne({ _id: user._id }, { passwordHash, emailVerified: true });
      await RefreshToken.deleteMany({ userId: user._id });
      res.status(204).end();
    },

    // Each refresh token works once. Reusing an old one ends every session.
    async refresh(req, res) {
      const token = readCookie(req);
      const expired = new HttpError(401, 'Your session has expired. Please sign in.');
      if (!token) throw expired;
      const tokenHash = hashToken(token);
      const row = await RefreshToken.findOneAndUpdate({ tokenHash, revokedAt: null }, { revokedAt: new Date() });
      if (!row) {
        const reused = await RefreshToken.findOne({ tokenHash });
        if (reused) await RefreshToken.deleteMany({ userId: reused.userId });
        throw expired;
      }
      const user = row.expiresAt > new Date() ? await User.findById(row.userId) : null;
      if (!user?.emailVerified) throw expired;
      await startSession(res, user);
    },

    async logout(req, res) {
      const token = readCookie(req);
      if (token) await RefreshToken.deleteOne({ tokenHash: hashToken(token) });
      res.clearCookie(COOKIE, cookieOptions);
      res.status(204).end();
    },

    async logoutAll(req, res) {
      await RefreshToken.deleteMany({ userId: req.userId });
      res.clearCookie(COOKIE, cookieOptions);
      res.status(204).end();
    },

    async me(req, res) {
      const user = await User.findById(req.userId);
      if (!user) throw new HttpError(401, 'Please sign in again.');
      res.json({ user: userView(user) });
    },
  };
}
