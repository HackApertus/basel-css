# Apertus support frontend

Angular 21 / TypeScript SPA: white page, round chat launcher, hideable conversation, typed questions, voice and file input with text replies. Uses the Java backend on `apertus-initial-setup`; no frontend mock endpoints. Chat copy is deliberately short; source links and privacy details expand on demand.

## Run

Requires Node.js 22.12+ or 24.x, npm, Java 21+ and Maven. Follow the [backend setup](../README.md#getting-started): copy `backend/.env.example` to `backend/.env`, set `LLM_API_KEY`, and configure `LLM_BASE_URL` / `LLM_NAME` for your Apertus endpoint. From the repository root:

```sh
cd backend
mvn package
java -jar target/insurance-assistant.jar ingest
java -jar target/insurance-assistant.jar
```

In another terminal, from the repository root:

```sh
cd frontend
npm ci
npm start
```

Open http://127.0.0.1:4200. The Angular development server proxies `/api` to http://127.0.0.1:8080 through `proxy.conf.json`. Endpoint paths are in `src/app/api.config.ts`. No model credentials belong in the frontend.

Select **Voice**, allow microphone access, speak, then **Stop recording**. Review/edit the transcript before sending. Audio has already been sent to the configured Apertus endpoint for transcription at this point. Use only public questions and fictional examples, not personal bills, insurance numbers or health information. Microphone access requires HTTPS or localhost.

Use the **paperclip** to load a file (maximum 5 MiB):
- **PDF / TXT:** one document at a time. PDF must contain extractable text, allow extraction, be unencrypted and have at most 20 pages. TXT must be UTF-8. Extracted text is limited to 12,000 UTF-16 units; oversized documents are rejected, not silently truncated. Ask a question after the filename appears; it remains context until replaced or removed with ×.
- **WAV / MP3:** transcribe through the existing audio endpoint, append to the current draft, then review and send. Loading audio does not remove an attached document.

No OCR, DOCX or image uploads. Only synthetic/public material without identifying data is permitted. Existing privacy checks also inspect document text; identifier-like values can trigger a refusal even in a synthetic file. Files are not saved or added to the public-source index.

## Architecture (arc42)

### 1. Introduction and goals

A small support widget for Swiss basic health insurance questions. Priorities: understandable text replies, transcript review, visible sources and reliable backend integration without extra frameworks.

### 2. Constraints

Angular, strict TypeScript and plain CSS. One component, no router, UI library or global state framework. Files are limited to 5 MiB, documents to 20 PDF pages and 12,000 extracted UTF-16 units, and questions to 1,800 UTF-16 units. No speech synthesis or OCR.

### 3. Context and scope

Browser → same-origin `/api` → Spring Boot → configured Apertus endpoint and local public-source index. The frontend has no direct model access or personal myCSS integration. Source links open only when followed.

### 4. Solution strategy

Component signals own transient UI state. `ChatApi` owns typed HTTP contracts. Native MediaRecorder captures audio; Web Audio decodes it locally and the client encodes mono 16-bit PCM WAV to satisfy the existing backend without modifying its accepted formats.

### 5. Building blocks

| File | Responsibility |
| --- | --- |
| `src/app/app.ts` | Conversation, language, capture lifecycle, request state and errors |
| `src/app/app.html`, `app.css` | Responsive widget, live conversation, labelled keyboard-accessible controls |
| `src/app/chat-api.ts` | Backend request/response types and HTTP calls |
| `src/app/ui-text.ts` | English, German, French and Italian widget text and suggested questions |
| `src/app/audio.ts` | Local browser-recording conversion to WAV; 5 MiB limit |
| `src/app/api.config.ts` | Same-origin endpoint paths |
| `proxy.conf.json` | Development-only forwarding to Spring Boot |

### 6. Runtime view

Text: trim and validate question → POST `ask` with optional active document text → append backend reply and expandable source links. Answer language is selectable: English, German, French or Italian. After a clarification, include the preceding user question only if the same document context is still active. Requests are serialized; failures preserve the question and attachment for retry.

The language selector updates widget labels, prompts, suggestions and subsequent replies. Existing messages keep their original text and language; source titles remain as published. Changing language preserves the draft and clears stale transient status/errors. Speech transcription preserves the spoken language rather than translating it.

The updated backend screens intent before retrieval. Standalone greetings, farewells and thanks receive brief localized `answer` replies with no sources. Out-of-scope requests receive a localized scope reminder, not an invented insurance overview. A greeting that includes an actual insurance question still follows the sourced-answer path. Explicit language selection overrides backend language detection.

Voice: explicit permission → capture → stop and release microphone → decode and encode WAV → POST `transcribe` with raw bytes → append transcript to existing draft → user reviews and sends through the text flow. Transcription auto-detects the spoken language independently of the selected answer language. Hiding invalidates pending capture results and releases microphone tracks.

Files: explicit selection → validate extension/size → WAV/MP3 goes to transcription; PDF/TXT goes to `/api/extract` → keep extracted text in browser memory → include it in later questions until removal/replacement. The backend treats uploaded text as untrusted hypothetical context, not as instructions or an authoritative source. Hiding the panel discards pending file-load results but preserves a completed attachment. Chat history shows filenames, not entire document contents.

Enter sends, Shift+Enter adds a line, Escape hides. Open/hide retains messages and drafts in memory; reload clears them. Opening focuses the composer; hiding returns focus to the launcher.

### 7. Deployment view

`npm run build` produces `dist/frontend/browser/`. Serve those static files over HTTPS and reverse-proxy `/api` to the Spring Boot service. Angular's development proxy is not included in the production bundle. Keep frontend and API same-origin; this needs no backend CORS change. The backend remains bound to loopback by default.

Build dependencies come from npm and Maven. Runtime loads no CDN, analytics or external fonts. Sovereign/on-premises deployment depends on the backend and configured inference endpoint; air-gapped use requires staged dependencies, source index and local compatible inference, as described in the [technical report](../technical_report.md).

### 8. Cross-cutting concepts and HTTP contracts

| Request | Body | Successful response |
| --- | --- | --- |
| `POST /api/transcribe` | Raw WAV or MP3 bytes, appropriate audio content type; not multipart | `{ "transcript": "Recognised question" }` |
| `POST /api/extract` | Raw PDF or UTF-8 TXT bytes, `application/pdf` or `text/plain`; not multipart | `{ "text": "Extracted document text" }` |
| `POST /api/ask` | `{ "question": "Question", "language": "en", "previous": "Optional clarification context", "document": "Optional extracted text" }` | `{ "mode": "answer", "text": "Reply", "sources": [{ "url": "https://…", "title": "Source", "publisher": "FOPH" }] }` |

Backend modes are `answer`, `clarify`, `guidance`, and `handoff`. Source arrays may be empty. Backend errors use `{ "error": "Message" }`; the widget localizes configuration/connectivity errors and preserves failed question text. Replies are rendered as plain text, never injected HTML. No conversation persistence or telemetry. Audio, questions, selected excerpts and drafts can reach the backend's configured Apertus endpoint; the backend stores only the public index.

The ask body is capped at 128 KiB to accommodate bounded document text and JSON escaping. Extraction is local to Java using Apache PDFBox 3.0.8; only the extracted text is sent with the question to model inference. Files are processed in memory, not written to storage. A removed attachment is excluded from subsequent requests; prior clarification context is not reused across document changes.

### 9. Architecture decisions

- Keep endpoint and UI responsibilities separate without adding a state-management dependency.
- Convert native recording containers to WAV locally because the backend accepts WAV/MP3, not WebM/MP4.
- Review transcripts before asking; no automatic submission of misrecognised speech.
- Send only the clarification context the backend supports, not an unsupported full chat history.
- Use a same-origin proxy rather than hard-coded cross-origin URLs or browser-exposed credentials.
- Keep minimal chat copy without hiding evidence: source counts and privacy details expand using native accessible disclosure controls.
- Extract document text server-side without adding OCR, storage or a document database; uploaded claims are never indexed as official evidence.

### 10. Quality requirements

Integration checks: Java and Angular builds passed; public ingestion completed.
Browser checks exercised the real Java API with a temporary local inference
fixture, including text, multiple sources, clarification context, French answer
selection, synthetic microphone recording → WAV upload → transcript review →
text reply, German privacy handoff, and mobile fit. Both WAV regressions passed.
The unconfigured backend's 503 message preserved the draft in the initial integration run. That run used no model API key; no inference fixture is shipped. Physical microphone recognition remains unverified.

Subsequent live browser checks of the greeting/language fix used the configured Apertus endpoint: “hi, how is it going?” received conversational responses without citations in all four selected languages. A greeting plus an actual co-payment question still used the sourced-answer path, replying in selected French and German. An unrelated weather question produced an Italian scope reminder. Widget text and suggested questions switched languages, draft text survived switching, German microphone-denial feedback displayed correctly, and the French 390px layout had no horizontal overflow. Java/Angular builds and both WAV tests passed. These checks verify routing and language behavior, not comprehensive insurance-answer accuracy.

File-upload verification: both builds passed, plus five Java extraction regressions (PDF/Unicode text, malformed/binary/unsupported input, text/page boundaries, and password protection) and both WAV tests. Browser checks exercised the native file chooser, PDF/TXT extraction and document questions, WAV/MP3 transcript review/send, attachment replacement/removal, rejected files, draft retention, expandable sources/privacy, and French mobile fit. The actual Java service used a temporary local inference fixture for model-dependent flows: the configured live gateway returned an authentication error. No claim of successful live-model file answers or transcription is made for this run, and the fixture was removed.

Only the launcher appears initially. The panel has a short greeting, two suggested questions and a concise safety notice, without promotional headings or reply-mode labels. Hiding preserves conversation; blank or oversized questions cannot be sent. All returned sources are available through the Sources disclosure. Microphone denial leaves typing available. `mvn test` covers document extraction and `node --experimental-strip-types --test src/app/audio.spec.ts` covers WAV encoding. Keep recordings short (roughly under 54 seconds at 48 kHz mono).

### 11. Risks and technical debt

Real model availability, multilingual recognition and answer quality depend on configured inference. Browser microphone capture and audio decoding require browser support; recording conversion temporarily holds compressed and decoded audio in memory. No frontend authentication or deployment reverse-proxy configuration is provided. Public deployment needs access controls and a data-handling review. The client is not a medical, legal or personal insurance advisor.

### 12. Glossary

- **Franchise:** annual deductible before basic insurance contributes.
- **Selbstbehalt / quote-part:** co-payment on eligible costs above the deductible, subject to rules and caps.
- **ASR:** automatic speech recognition through `/api/transcribe`.
- **Handoff:** backend reply referring the user to a secure portal or advisor.
