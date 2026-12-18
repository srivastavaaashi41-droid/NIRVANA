# NIRVANA — Beyond Memory. Beyond Time.

**AI-generated memorial simulation — not the real person.**

A private web app to collect memories of someone who has died and ask questions answered only from those memories, with sources.

**Stack:** React + Vite + Tailwind, Node + Express, MongoDB + Mongoose, Google Gemini (optional).

## 1. Install

Needs **Node 22.13 or newer** (`node -v`) and MongoDB.

```bash
cd server && npm install
cd ../client && npm install
```

## 2. MongoDB

**Atlas (no local install):** Create a free cluster, add a database user, allow your IP under Network Access, then copy the "Drivers" connection string. Put `/nirvana` before the `?`.

**Local:** Install MongoDB Community and use:

`mongodb://127.0.0.1:27017/nirvana`

## 3. Environment Variables

```bash
cd server
cp .env.example .env
```

Windows:

```powershell
copy .env.example .env
```

| Variable | Required | Meaning |
|---|---|---|
| `MONGODB_URI` | Yes | Database connection string |
| `JWT_ACCESS_SECRET` | Yes | 32+ random characters |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Yes, for signup | Email for OTP codes |
| `EMAIL_MODE` | No | `console` prints codes in the server terminal instead of sending (development only, ignored in production) |
| `LLM_API_KEY` | No | Gemini API key. Needed for natural conversation, speech-to-text and checking spoken consent |
| `ELEVENLABS_API_KEY` | No | Voice provider key. Needed for spoken server voices and voice cloning |
| `ELEVENLABS_STANDARD_VOICE_ID` | No | A voice ID from your ElevenLabs account |
| `ELEVENLABS_MODEL` | No | Default `eleven_multilingual_v2` |
| `LLM_MODEL`, `EMBEDDING_MODEL` | No | Change if a model is retired |
| `PORT`, `CLIENT_ORIGIN`, `UPLOAD_DIR` | No | Defaults are fine locally |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | No | Used by the seed script |

Generate a secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

### 3a. Email (SMTP)

Signup and password reset send a 6-digit code (valid 10 minutes, 60-second resend cooldown).

Example for Gmail: Turn on 2-step verification, create an **App Password**, then set:

- `SMTP_HOST=smtp.gmail.com`
- `SMTP_PORT=587`
- `SMTP_USER=you@gmail.com`
- `SMTP_PASS=<app password>`
- `EMAIL_FROM=NIRVANA <you@gmail.com>`

Any SMTP provider works (Brevo, Mailgun, Outlook).

Without SMTP, registration is refused with a clear message. For local testing only, `EMAIL_MODE=console` prints the code in the server terminal.

### 3b. Voice

- **Free path:** Nothing extra. Replies are spoken by your browser's standard voice and labelled as AI.
- **Server voices (optional):** Set `ELEVENLABS_API_KEY` and `ELEVENLABS_STANDARD_VOICE_ID`.
- **Voice cloning (optional, paid plan):** Also needs email, `LLM_API_KEY` and the steps below.

1. Owner grants the *voice* permission in Settings and uploads audio in Memories.
2. In Settings, choose the recordings and enter the voice owner's name and email.
3. The voice owner gets a link (no account needed), ticks agree, and **speaks a phrase containing a one-time code**. The server transcribes it and checks the code.
4. For a person who has died, a human reviewer must also approve after checking documents: `cd server && npm run approve-voice` (list), then `npm run approve-voice -- <id>`.
5. Only then can the owner press *Create voice*. The voice owner can withdraw from the same link, which deletes the cloned voice at the provider. Revoking permissions or deleting the memorial does the same.

Cloned audio is not used for replies that mention money, codes or passwords, or that repeat the user's words.

**Without `LLM_API_KEY`:** Chat shows the saved passages that match your words (no generated answers), and audio files cannot be transcribed.

**With a free-tier key:** Google may use what you send to improve its products. Use only invented data for the demo.

After adding a key, press **Reprocess** on files uploaded earlier so they get embeddings.

**If you change `.env` after uploading files, restart the server.**

## 4. Run

Terminal 1:

```bash
cd server
npm run seed
npm run dev
```

`npm run seed` is optional. It creates a fictional demo memorial and prints the login.

Terminal 2:

```bash
cd client
npm run dev
```

Open: `http://localhost:5173`

## 5. Test

```bash
cd server && npm test
cd client && npm test && npm run build
```

The first server test run downloads a temporary MongoDB (needs internet).

To test against your own server instead: set `TEST_MONGODB_URI` to a database whose name contains `test` (it is erased).

## 6. Demo (about 3 minutes)

1. Sign in with the seeded account and open Meera Rao (fictional).
2. Chat: "What did she cook on Sunday?" then open **Sources**.
3. Chat: "What car did she drive?" to show it says it does not know.
4. Memories: Upload a `.txt` or `.pdf` and watch the status change.
5. Settings: Grant voice, then use the Voice tab (Chrome or Edge).
6. Register a second account in a private window: it sees nothing until added as a viewer.
7. Settings: Export, then delete.

## 🎥 Watch NIRVANA Project Demo

Watch the project walkthrough and see NIRVANA's features in action:

[▶ Watch NIRVANA Demo on YouTube](https://www.youtube.com/watch?v=QhO8zUGd9mE)

## 7. Single-Server Deployment (Optional)

Build:

```bash
cd client && npm install && npm run build
cd ../server && npm install
```

Start:

```bash
cd server && npm start
```

Use `NODE_ENV=production` along with the environment variables above.

Uploaded files are on local disk, so a host without a persistent disk loses the originals on redeploy (extracted text stays in MongoDB).

## What Changed in Version 2

- Email OTP signup and reset
- Natural English/Hinglish chat that stays an honest AI
- Personality settings
- Dark animated UI (CSS animations, no animation library)
- Voice chat with a live waveform
- Consent-gated voice cloning

Existing accounts from version 1 are unverified: use *Forgot password* to activate one, or run `npm run seed` for the demo account.

## Documentation

- [API](docs/api.md)
- [Architecture, data models, how to explain it](docs/architecture.md)
- [Features and limitations](docs/features.md)
- [Test results](docs/test-results.md)