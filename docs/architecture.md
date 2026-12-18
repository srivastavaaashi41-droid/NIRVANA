# Architecture

    React (Vite) --/api--> Express --> MongoDB
                                  --> private upload folder
                                  --> Gemini (optional, server only)

## Folders
- `server/src/routes/api.routes.js`: every endpoint and its checks, in one list. Start reading here.
- `controllers/`: request handling. `services/`: the logic. `models/index.js`: the database.
- `client/src/pages/`, `features/`, `services/api.js`.

## How a question is answered
1. Check sign-in, conversation ownership, memorial access and data permission.
2. Load profile fields and the chunks of **this memorial only**.
3. Rank chunks by embedding similarity (or shared words) and keep the best 6.
4. Ask the model to answer in the third person using only that evidence, returning JSON with citations.
5. If it cites nothing real, reply "I don't know".
6. Save both messages with the sources.

## Data models (MongoDB collections)
| Model | Fields |
|---|---|
| User | name, email (unique), passwordHash |
| RefreshToken | userId, tokenHash (unique), expiresAt (auto-deleted), revokedAt |
| Memorial | ownerId, viewers[], displayName, relationship, biography, personality, memories, importantDetails |
| EmailOtp | email, purpose (verify or reset), codeHash (HMAC), attempts, sentAt, expiresAt (auto-deleted) |
| VoiceProfile | memorialId, requestedBy, ownerName, ownerEmail, type, status, tokenHash, code, consentKey, consentTranscript, providerVoiceId |
| Permission | memorialId, grantedBy, scope, evidenceType, statement, status |
| MemorySource | memorialId, uploadedBy, fileKey, originalName, kind, size, status, error, chunkCount |
| MemoryChunk | memorialId, sourceId, text, embedding[], page, chunkIndex |
| Conversation | memorialId, userId, title |
| Message | conversationId, role, content, mode, citations[] |
| AuditEvent | actorId, memorialId, action |
All have createdAt and updatedAt.

## Conversation design
`services/chat/answer.js` builds a system prompt from the memorial's name, mode, tone and language. The model returns JSON `{type, reply, citations}`. `chat` (small talk) may not make claims about a shared past; `memory` replies are kept only if they cite real evidence; anything else becomes a natural "I don't know". Distress phrases in English or Hinglish get a support message instead.

## Voice design
Browser records, converts to WAV, server transcribes (Gemini). Reply text is saved first; `POST /messages/:id/speech` then speaks the saved text only, so the browser cannot make a cloned voice say arbitrary words. `services/voice/elevenlabs.js` is the only provider-specific file.

## Security choices to explain
- Email codes: 6 digits, stored as HMAC, 10 minutes, 5 tries, single use, accounts inactive until verified.
- Passwords: salted scrypt hash.
- Access token: 15-minute JWT (HS256), kept in memory.
- Refresh token: random, httpOnly SameSite=Strict cookie, stored hashed, used once.
- Strangers get 404, so ids cannot be probed.
- Files: random names, content checked by first bytes, never served publicly.

## Differences from the blueprint
Local folder instead of S3; similarity computed in Node instead of a vector database; direct upload instead of signed upload URLs; browser speech instead of a voice provider.
