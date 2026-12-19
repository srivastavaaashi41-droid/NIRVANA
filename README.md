<div align="center">

# 🕊️ NIRVANA

### *Beyond Memory. Beyond Time.*

**A private place to keep the memories of someone you love, and to ask them questions.**<br>
Every answer comes from your saved memories, shows its sources, and says *"I don't know"* when the memories do not say.

<br>

![Node](https://img.shields.io/badge/Node-22.13%2B-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/React-Vite-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-API-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini-optional-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)
![Server tests](https://img.shields.io/badge/server%20tests-51%20passed-2EA44F?style=for-the-badge)

[**▶ Watch the demo**](https://www.youtube.com/watch?v=QhO8zUGd9mE) &nbsp;·&nbsp;
[Features](#-features) &nbsp;·&nbsp;
[How it works](#-how-it-works) &nbsp;·&nbsp;
[Quick start](#-quick-start) &nbsp;·&nbsp;
[Screenshots](#-screenshots) &nbsp;·&nbsp;
[Tests](#-tests) &nbsp;·&nbsp;
[Limitations](#-known-limitations)

</div>

<br>

> [!IMPORTANT]
> **NIRVANA is an AI-generated memorial simulation. It is not the real person.** Every reply is labelled as AI, and the app never invents memories, conversations or personal experiences.

---

## 💡 Why NIRVANA

Photos, chats and stories of a loved one end up scattered across phones and files. NIRVANA gathers them in one private place that the family controls, and makes them easy to explore **without making anything up**.

| | |
|---|---|
| 🔒 **Private by design** | Strict owner and viewer permissions. One account can never reach another account's data. |
| 🧾 **Honest answers** | Each factual answer cites the memories behind it. No source means no answer. |
| 🗣️ **Natural to talk to** | English and Hinglish, with tone settings and a voice mode. |
| 🧭 **You stay in control** | Delete any source, export everything, revoke access at any time. |

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 🔐 Accounts
- Register with a 6-digit email code
- Login, logout, token refresh
- Forgot and reset password
- Salted password hashing (scrypt)

### 🕯️ Memorials
- Create, edit, delete
- Name, relationship, biography, personality, important details
- Owner and viewer roles

### 📥 Memory upload
- TXT, PDF and audio files
- Type, content and size checks
- Text extraction, chunking, embeddings
- Live upload and processing status
- Files stored privately

</td>
<td width="50%" valign="top">

### 💬 AI memory chat
- Retrieval-based answers (RAG)
- **Sources shown for every answer**
- Honest *"I don't know"*
- Conversation history
- English and Hinglish, tone and personality settings
- Learns the person's way of talking from uploaded chats (wording only, never facts)

### 🎙️ Voice
- Audio upload and speech-to-text
- Push-to-talk voice chat
- Spoken replies in a standard voice
- Voice cloning only with verified, spoken consent (optional)

### 🛡️ Privacy and safety
- Delete one source and its chunks
- Export all memorial data
- Grant and revoke viewer access
- Support message when the user seems to be in distress

</td>
</tr>
</table>

---

## 🧠 How it works

### Architecture

```mermaid
flowchart LR
    U([👤 User]) --> C[⚛️ React app<br/>Vite + Tailwind]
    C -- "/api" --> A[🟢 Express API]
    A --> DB[(🍃 MongoDB)]
    A --> F[📁 Private file store]
    A --> I[Ingestion<br/>extract, chunk, embed]
    A --> R[Retrieval<br/>best memory chunks]
    A --> H[Chat<br/>answer and citation check]
    A --> V[Voice<br/>consent checks]
    A --> M[Email<br/>OTP codes]
    H -.optional.-> G[✨ Gemini]
    I -.optional.-> G
    V -.optional.-> E[🔊 ElevenLabs]
```

### How one question is answered

```mermaid
sequenceDiagram
    actor You
    participant API as Express API
    participant DB as MongoDB
    participant AI as Gemini (optional)
    You->>API: "What did she cook on Sunday?"
    API->>API: Distress check first
    API->>DB: Find the best matching memory chunks
    DB-->>API: Chunks and profile facts
    API->>AI: Evidence + recent chat + strict rules
    AI-->>API: JSON: chat, memory or unknown + citations
    API->>API: Keep a factual answer only if it cites a real source
    API-->>You: Answer with sources, or "I don't know"
```

> [!NOTE]
> Without a Gemini key, the same pipeline still works: it ranks the saved passages and shows the matching excerpts, or says it does not know.

### Data models

`User` · `EmailOtp` · `RefreshToken` · `Memorial` · `Permission` · `MemorySource` · `MemoryChunk` · `Conversation` · `Message` · `VoiceProfile` · `AuditEvent`

Full details are in [docs/architecture.md](docs/architecture.md).

### Security at a glance

| Area | What NIRVANA does |
|---|---|
| Passwords | Salted and hashed with scrypt |
| Sessions | Short-lived access token, rotating refresh cookie (httpOnly), reuse ends the session |
| Email codes | Stored hashed, expire in 10 minutes, limited attempts, one use |
| Access | Owner and viewer roles. Strangers get a 404, not a "forbidden" |
| Secrets | Only in server environment variables, never in the frontend |
| Voice cloning | Off by default. Needs the voice owner's spoken, verified consent |

---

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Router |
| Backend | Node.js 22, Express |
| Database | MongoDB with Mongoose |
| AI (optional) | Google Gemini for chat, embeddings and speech-to-text |
| Voice (optional) | Browser speech synthesis, ElevenLabs for server voices and cloning |
| Email | Nodemailer (SMTP) |
| Files | pdfjs-dist for PDF text |
| Tests | Node's built-in test runner (server) and client unit tests |

---

## 🚀 Quick start

> [!TIP]
> You need **Node 22.13 or newer** (`node -v`) and a MongoDB database (free Atlas cluster or local).

### 1. Install

```bash
cd server && npm install
cd ../client && npm install
```

### 2. MongoDB

<details>
<summary><b>☁️ Atlas (no local install)</b></summary>

Create a free cluster, add a database user, allow your IP under **Network Access**, then copy the **Drivers** connection string. Put `/nirvana` before the `?`.

</details>

<details>
<summary><b>💻 Local MongoDB</b></summary>

Install MongoDB Community and use:

```
mongodb://127.0.0.1:27017/nirvana
```

</details>

### 3. Environment variables

```bash
cd server
cp .env.example .env        # Windows: copy .env.example .env
```

Generate a secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

<details>
<summary><b>📋 All variables</b></summary>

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

</details>

> [!WARNING]
> Never commit `.env`. It is listed in `.gitignore`. Keep API keys and passwords out of screenshots too.

<details>
<summary><b>✉️ Email (SMTP) setup</b></summary>

Signup and password reset send a 6-digit code (valid 10 minutes, 60-second resend cooldown).

Example for Gmail: turn on 2-step verification, create an **App Password**, then set:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=<app password>
EMAIL_FROM=NIRVANA <you@gmail.com>
```

Any SMTP provider works (Brevo, Mailgun, Outlook).

Without SMTP, registration is refused with a clear message. For local testing only, `EMAIL_MODE=console` prints the code in the server terminal.

</details>

<details>
<summary><b>🎙️ Voice setup</b></summary>

- **Free path:** nothing extra. Replies are spoken by your browser's standard voice and labelled as AI.
- **Server voices (optional):** set `ELEVENLABS_API_KEY` and `ELEVENLABS_STANDARD_VOICE_ID`.
- **Voice cloning (optional, paid plan):** also needs email, `LLM_API_KEY` and the steps below.

1. The owner grants the *voice* permission in Settings and uploads audio in Memories.
2. In Settings, choose the recordings and enter the voice owner's name and email.
3. The voice owner gets a link (no account needed), ticks agree, and **speaks a phrase containing a one-time code**. The server transcribes it and checks the code.
4. For a person who has died, a human reviewer must also approve after checking documents: `cd server && npm run approve-voice` (list), then `npm run approve-voice -- <id>`.
5. Only then can the owner press *Create voice*. The voice owner can withdraw from the same link, which deletes the cloned voice at the provider. Revoking permissions or deleting the memorial does the same.

Cloned audio is not used for replies that mention money, codes or passwords, or that repeat the user's words.

**Without `LLM_API_KEY`:** chat shows the saved passages that match your words (no generated answers), and audio files cannot be transcribed.

**With a free-tier key:** Google may use what you send to improve its products. Use only invented data for the demo.

After adding a key, press **Reprocess** on files uploaded earlier so they get embeddings. If you change `.env` after uploading files, restart the server.

</details>

### 4. Run

**Terminal 1: backend**

```bash
cd server
npm run seed      # optional: creates a fictional demo memorial and prints the login
npm run dev
```

**Terminal 2: frontend**

```bash
cd client
npm run dev
```

Open **http://localhost:5173** 🎉

---

## 🧪 Tests

```bash
cd server && npm test
cd client && npm test && npm run build
```

The first server test run downloads a temporary MongoDB (needs internet). To test against your own server instead, set `TEST_MONGODB_URI` to a database whose name contains `test` (it is erased).

| Suite | Result |
|---|---|
| Server | ✅ **51 tests, 51 passed, 0 failed** |
| Client | [add your result, for example "10 passed, 0 failed"] |

<details>
<summary><b>What the server tests cover</b></summary>

- Signup with email codes, resend cooldown, expiry and wrong-code limits
- Login, token refresh and reuse detection, logout, password reset
- Memorial permissions: **one account cannot reach another account's data**
- Viewer access: granted, limited and revoked
- File checks (type, content, size), TXT and PDF extraction, corrupt PDF handling
- Chat that cites sources, admits ignorance and keeps history
- Export, delete source and delete memorial
- Voice consent rules: a recording alone cannot create a voice
- Distress messages, style learning and the AI client

</details>

---

## 🖼️ Screenshots

<!-- SCREENSHOT GRID (hidden until you add the images).
Put your screenshots in docs/screenshots/ named: landing.png, dashboard.png, memorial.png, upload.png, chat.png, voice.png, register.png, settings.png.
Use only the fictional demo memorial. Then delete this line and the closing "-->" line below the table.

<table>
<tr>
<td align="center"><b>Landing</b><br><img src="docs/screenshots/landing.png" width="400"></td>
<td align="center"><b>Dashboard</b><br><img src="docs/screenshots/dashboard.png" width="400"></td>
</tr>
<tr>
<td align="center"><b>Memorial profile</b><br><img src="docs/screenshots/memorial.png" width="400"></td>
<td align="center"><b>Upload memories</b><br><img src="docs/screenshots/upload.png" width="400"></td>
</tr>
<tr>
<td align="center"><b>Chat with sources</b><br><img src="docs/screenshots/chat.png" width="400"></td>
<td align="center"><b>Voice</b><br><img src="docs/screenshots/voice.png" width="400"></td>
</tr>
<tr>
<td align="center"><b>Register and email code</b><br><img src="docs/screenshots/register.png" width="400"></td>
<td align="center"><b>Settings and privacy</b><br><img src="docs/screenshots/settings.png" width="400"></td>
</tr>
</table>
-->

<div align="center">

### 🎥 Watch the full walkthrough

[![Watch NIRVANA on YouTube](https://img.shields.io/badge/▶%20Watch%20NIRVANA%20Demo-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://www.youtube.com/watch?v=QhO8zUGd9mE)

</div>

---

## 🎬 Live demo script (about 3 minutes)

1. Sign in with the seeded account and open **Meera Rao (fictional)**.
2. Chat: *"What did she cook on Sunday?"* then open **Sources**.
3. Chat: *"What car did she drive?"* to show that it says it does not know.
4. Memories: upload a `.txt` or `.pdf` and watch the status change.
5. Settings: grant voice, then use the Voice tab (Chrome or Edge).
6. Register a second account in a private window. It sees nothing until it is added as a viewer.
7. Settings: export, then delete.

---

## 🤖 Development with Code0

I used the **Code0** VS Code extension (`frigga.code0`) for three development activities, and I checked each result myself.

<details>
<summary><b>Activity 1: Understanding the chat answer logic (<code>answer.js</code>)</b></summary>

- **What I asked:** "Explain how server/src/services/chat/answer.js answers a question using the saved memories."
- **How Code0 helped:** It summarised the flow in 7 steps: distress check, search query, evidence from the profile and memory chunks, optional ranking with embeddings, strict AI rules, JSON output (chat, memory or unknown) with citations, and "I don't know" when evidence is missing.
- **What I verified:** I read `answer.js` and checked every step against the code. The summary was correct, but it missed the `styleSamples` step and the `MEMORY_CLAIM` check, which I added from the code.
- **Outcome:** I understand the full answer pipeline.

</details>

<details>
<summary><b>Activity 2: Unit test for <code>styleSamples</code></b></summary>

- **What I asked:** "Write a unit test for the styleSamples function in style.js, in the style of unit.test.js."
- **How Code0 helped:** It added tests for WhatsApp and plain chat formats, filtering by person, duplicates, media messages and missing names.
- **What I verified:** I ran `npm test` myself in the server folder: 51 passed, 0 failed.
- **Outcome:** `styleSamples` now has test coverage.

</details>

<details>
<summary><b>Activity 3: Code review of <code>styleSamples</code></b></summary>

- **What I asked:** "Review style.js for bugs and edge cases."
- **How Code0 helped:** It found that the sampling takes mostly the first messages instead of an even spread, and that name matching uses a loose substring check.
- **What I verified:** I checked each point against the code. The sampling bug was real. Code0's suggested sampling code was wrong (it produced every index), so I rejected it and wrote the fix myself. I also rejected its advice about long lines, because skipping them is intentional.
- **Outcome:** [write what you really did, for example "Fixed the sampling; server tests still 51 passed"]

</details>

---

## ⚠️ Known limitations

| Limitation | Detail |
|---|---|
| 🔊 Voice cloning not tested end to end | Needs a paid ElevenLabs plan, which I have not run. The consent rules are covered by tests that use a fake provider. |
| 🔑 AI needs a Gemini key | Without it, chat only quotes matching passages and audio cannot be transcribed. |
| ✉️ Email needs SMTP | For example a Gmail App Password. `EMAIL_MODE=console` is for local testing only. |
| 📄 No scanned PDFs | There is no OCR. Only PDFs with real text work. |
| 💾 Local file storage | Files are on local disk, not in cloud storage such as S3. |
| 🚦 In-memory rate limits | They reset when the server restarts and do not work across several servers. |
| 🚩 No report button or admin panel | Not built. |
| 🎞️ CSS animations only | No animation library. |
| 📦 Dependency warnings | `npm install` reports vulnerabilities in some packages. They have not been updated yet. |
| 🌐 Browser voice | Depends on the browser. Best in Chrome or Edge. |

More detail is in [docs/features.md](docs/features.md).

---

## 🚢 Single-server deployment (optional)

```bash
cd client && npm install && npm run build
cd ../server && npm install
cd ../server && npm start
```

Use `NODE_ENV=production` along with the environment variables above.

> [!NOTE]
> Uploaded files are on local disk, so a host without a persistent disk loses the originals on redeploy. The extracted text stays in MongoDB.

<details>
<summary><b>What changed in version 2</b></summary>

- Email OTP signup and reset
- Natural English and Hinglish chat that stays an honest AI
- Personality settings
- Dark animated UI (CSS animations, no animation library)
- Voice chat with a live waveform
- Consent-gated voice cloning

Existing accounts from version 1 are unverified: use *Forgot password* to activate one, or run `npm run seed` for the demo account.

</details>

---

## 📚 Documentation

| | |
|---|---|
| 🔌 [API](docs/api.md) | Endpoints, requests and responses |
| 🏛️ [Architecture](docs/architecture.md) | Data models and how to explain the design |
| ✅ [Features and limitations](docs/features.md) | What is built and what is not |
| 🧪 [Test results](docs/test-results.md) | Test runs and notes |

<div align="center">

<br>

**NIRVANA** &nbsp;·&nbsp; *Beyond Memory. Beyond Time.*

<sub>An AI-generated memorial simulation. Not the real person.</sub>

</div>