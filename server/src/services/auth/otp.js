import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { EmailOtp } from '../../models/index.js';
import { HttpError } from '../../utils/httpError.js';

export const OTP_MINUTES = 10;
export const COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS = 5;

const hash = (code, email, purpose, secret) => createHmac('sha256', secret).update(`${purpose}:${email}:${code}`).digest('hex');

const SUBJECTS = { verify: 'Verify your NIRVANA account', reset: 'Reset your NIRVANA password' };

export async function sendOtp({ email, purpose, secret, mailer }) {
  const previous = await EmailOtp.findOne({ email, purpose });
  if (previous && Date.now() - previous.sentAt.getTime() < COOLDOWN_SECONDS * 1000) {
    throw new HttpError(429, 'Please wait a minute before asking for another code.');
  }
  const code = String(randomInt(1_000_000)).padStart(6, '0');
  await EmailOtp.deleteMany({ email, purpose });
  const row = await EmailOtp.create({
    email, purpose, codeHash: hash(code, email, purpose, secret), attempts: 0,
    sentAt: new Date(), expiresAt: new Date(Date.now() + OTP_MINUTES * 60_000),
  });
  try {
    await mailer.send({
      to: email,
      subject: SUBJECTS[purpose],
      text: `Your code is ${code}. It expires in ${OTP_MINUTES} minutes.\nIf you did not ask for it, ignore this email.`,
    });
  } catch (error) {
    await EmailOtp.deleteOne({ _id: row._id });
    throw error;
  }
}

export async function checkOtp({ email, purpose, code, secret }) {
  const invalid = new HttpError(400, 'That code is wrong or has expired.');
  const row = await EmailOtp.findOne({ email, purpose });
  if (!row || row.expiresAt < new Date()) throw invalid;
  // Count the attempt first, in one database step, so parallel guesses cannot skip the limit.
  const counted = await EmailOtp.updateOne({ _id: row._id, attempts: { $lt: MAX_ATTEMPTS } }, { $inc: { attempts: 1 } });
  if (!counted.matchedCount) throw new HttpError(429, 'Too many wrong codes. Ask for a new one.');
  if (!timingSafeEqual(Buffer.from(row.codeHash, 'hex'), Buffer.from(hash(String(code || ''), email, purpose, secret), 'hex'))) throw invalid;
  const used = await EmailOtp.deleteOne({ _id: row._id });
  if (!used.deletedCount) throw invalid;
}
