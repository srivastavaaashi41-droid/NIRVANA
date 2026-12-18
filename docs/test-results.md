# Test results (18 December 2026)
Packages could not be downloaded in the build environment, so read this before quoting results.

| Check | Result | Ran against |
|---|---|---|
| Server tests (50): OTP, reset, access control, uploads, chat, voice consent, provider clients | 50 passed | Stand-ins for Express, Mongoose, CORS, Helmet; real PDF library; fake AI, voice provider and mailer |
| Client tests (9) | 9 passed | Real React and esbuild |
| Browser walkthrough (OTP signup, wrong code, reset, personality, chat, push-to-talk with a fake microphone, mute, interrupt, phone width) | passed, no page errors | Real Chromium; stand-in router, API libraries, database; fake AI and voice |

**Never run:** real SMTP delivery, real Gemini, real ElevenLabs (including cloning), real Express/Mongoose/MongoDB, React Router, the Vite build.
Walkthrough found and fixed one real bug: Chrome records WebM, so recordings are now converted to WAV in the browser.
On your machine run: `cd server && npm test`, `cd client && npm test && npm run build`, and replace this file with the output.
