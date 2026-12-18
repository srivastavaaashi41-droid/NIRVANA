import { HttpError } from '../../utils/httpError.js';

async function smtpTransport(options) {
  const { default: nodemailer } = await import('nodemailer');
  return nodemailer.createTransport(options);
}

// Returns null when email is not configured.
export function createMailer(env, makeTransport = smtpTransport, log = console.log) {
  const { smtp = {}, emailMode, production } = env;

  if (smtp.host && smtp.user && smtp.pass) {
    let transport;

    return {
      mode: 'smtp',

      async send({ to, subject, text }) {
        try {
          transport ||= await makeTransport({
            host: smtp.host,
            port: 587,
            secure: false,
            requireTLS: true,
            auth: {
              user: smtp.user,
              pass: smtp.pass,
            },
          });

          await transport.sendMail({
            from: smtp.from || smtp.user,
            to,
            subject,
            text,
          });

        } catch (error) {
          console.error('Email failed:', error.message);

          throw new HttpError(
            502,
            'The email could not be sent. Please try again.',
            { expose: true }
          );
        }
      },
    };
  }

  // Local development only: prints email in terminal.
  if (emailMode === 'console' && !production) {
    return {
      mode: 'console',
      send: async ({ to, subject, text }) =>
        log(`\n--- EMAIL (not sent) to ${to}: ${subject}\n${text}\n---`),
    };
  }

  return null;
}