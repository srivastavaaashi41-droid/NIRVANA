# Completed
- Register, login, logout, sign out everywhere, rotating refresh tokens, rate limits
- Memorial create, edit, delete with profile fields
- Owner and viewer roles, grant and revoke
- Separate data and voice permissions with revoke
- TXT and PDF upload with checks, progress, status, retry, download, delete
- Chunking, embeddings, retrieval, cited answers, "I don't know", history
- Export (JSON with extracted text) and deletion of derived data
- Audio upload with transcription (needs API key), push-to-talk and spoken replies (browser)
- AI disclosure on every page; a support message for distress phrases

# Added in version 2
- Email OTP signup (activation only after the code), resend cooldown, expiry, 5-attempt limit, forgot/reset password
- Natural conversation: small talk, English and Hinglish, memory when relevant, honest "I don't know", companion or narrator mode, tone and language settings
- Voice chat: record, transcribe, reply, speak, live waveform, mute, pause, replay, interruption, history
- Voice cloning workflow with spoken consent, estate review, withdrawal and deletion (needs ElevenLabs plan)
- WAV, MP3, OGG, FLAC uploads

# Not built
- Framer Motion (could not be installed here; animations are CSS)
- Real-time streaming conversation (replies are turn-based: record, send, reply)
- Natural-pause detection (you press Send; interrupting works)
- Voice analysis beyond transcription
- S3 storage, encryption at rest by the app, virus scanning
- OCR for scanned PDFs, chat-export parser
- A "report" button, phone calls

# Limits
- Voice cloning has never been run against the real provider. The code follows ElevenLabs' documentation and is tested against a fake. Whether it works depends on your plan and their rules for the voice.
- Spoken consent is a transcribed phrase plus a code. It proves control of the email inbox and a recording, not identity. It cannot detect a recording played from another person's device.
- The AI persona is not meant to claim to be the person; a model may still occasionally phrase things imperfectly. Citations and the AI label are shown on every reply.
- Hinglish and tone quality depend on the Gemini model; I could not evaluate real model output here.
- Consent is self-declared and is not verified.
- Citations show which passages were used; they do not prove every sentence of an AI answer. Check the sources.
- Distress detection is a small English phrase list, not a safety system.
- Voice permission for push-to-talk and playback is enforced in the interface; audio upload is enforced by the server.
- Viewers can see quoted passages from the owner's files.
- Rate limits and processing run in one server process.
