# REST API
Base path `/api`. JSON in and out. Errors look like `{ "error": "message" }`.
Protected routes need `Authorization: Bearer <accessToken>`. Access: **any** signed-in user, **O** owner, **V** owner or viewer, **A** author of the conversation who still has access.

| Method and path | Access | Body / notes | Success |
|---|---|---|---|
| GET /health | public | database status | 200 / 503 |
| GET /config | public | `{ aiConfigured }` | 200 |
| POST /auth/register | public | name, email, password (8-128). Sends a code; no session | 202 |
| POST /auth/verify-email | public | email, password, code | 201 user, accessToken, refresh cookie |
| POST /auth/resend-code | public | email (60 s cooldown) | 200 |
| POST /auth/forgot-password | public | email (same answer for any email) | 200 |
| POST /auth/reset-password | public | email, code, password; ends all sessions | 204 |
| POST /auth/login | public | email, password. Unverified: 403 with `code: EMAIL_NOT_VERIFIED` and a new code is sent | 200 |
| POST /auth/refresh | cookie | rotates the refresh token | 200 |
| POST /auth/logout | cookie | | 204 |
| POST /auth/logout-all | any | ends all sessions (access tokens expire within 15 min) | 204 |
| GET /auth/me | any | | 200 |
| GET /memorials | any | own and shared | 200 |
| POST /memorials | any | displayName, relationship, biography, personality, memories, importantDetails, evidenceType, confirmed:true | 201 |
| GET /memorials/:id | V | | 200 |
| PATCH /memorials/:id | O | any profile field | 200 |
| DELETE /memorials/:id | O | removes files, chunks, chats, permissions | 204 |
| POST /memorials/:id/permissions | O | scope data or voice, evidenceType, confirmed, statement (voice: 10+ chars) | 201 |
| DELETE /memorials/:id/permissions/:scope | O | revoke | 200 |
| POST /memorials/:id/viewers | O | email of a registered user | 201 |
| DELETE /memorials/:id/viewers/:userId | O | also deletes that viewer's chats | 200 |
| GET /memorials/:id/export | O | JSON download | 200 |
| GET /memorials/:id/sources | V | | 200 |
| POST /memorials/:id/sources?filename=x.pdf | O + data | raw body, `Content-Type: application/octet-stream` | 202 |
| GET /sources/:sourceId/file | O | original file | 200 |
| POST /sources/:sourceId/process | O | retry or reprocess | 202 |
| DELETE /sources/:sourceId | O | file, chunks, answers that cited it | 204 |
| GET /memorials/:id/conversations | V | your own only | 200 |
| POST /memorials/:id/conversations | V | | 201 |
| GET /conversations/:id/messages | A | | 200 |
| POST /conversations/:id/messages | A + data | content (1-1000) | 201 two messages |
| DELETE /conversations/:id | A | | 204 |

| POST /memorials/:id/voice/transcribe?filename=x.wav | V + voice | raw audio; returns `{ text }` | 200 |
| GET/POST /memorials/:id/voice/profiles | O | POST: type living or estate, ownerName, ownerEmail, evidence, sampleIds. Emails the owner | 200 / 201 |
| POST /memorials/:id/voice/profiles/:voiceId/create | O + voice | only after consent (and review for estate) | 201 |
| DELETE /memorials/:id/voice/profiles/:voiceId | O | deletes the cloned voice at the provider | 204 |
| POST /messages/:messageId/speech | A + voice | audio/mpeg of a saved reply; header `X-Voice-Type` cloned or standard | 200 |
| GET /voice-consent/:token | emailed token | consent details and phrase | 200 |
| POST /voice-consent/:token/confirm?agree=yes&filename=x.wav | emailed token | raw audio of the spoken phrase | 200 |
| POST /voice-consent/:token/revoke | emailed token | withdraw and delete voice | 200 |

`evidenceType`: own-material, family-consent, legal-representative.
Codes: 400 invalid, 401 sign in, 403 not permitted, 404 missing or not yours, 409 conflict, 413 too large, 415 wrong type, 429 slow down, 502 AI service problem.

`GET /config` also returns `emailConfigured`, `voiceCloning` and `serverSpeech`. Without server keys, the browser's own speech tools are used.
