# Swiss Insurance Assistant — arc42 technical report

## 1. Introduction and goals

The Java service exposes transcription, document extraction and question endpoints. `POST /api/transcribe` converts WAV or MP3 audio to text; `POST /api/extract` extracts text from PDF/TXT files and PNG/JPEG images; `POST /api/ask` answers questions with optional uploaded document context using indexed official sources. Separating the calls lets the user review a transcript or load a document before asking.

The architecture priorities are traceable citations, a defined handoff when evidence is insufficient or a guardrail rejects a draft, and configurable Swiss-hosted inference.

The Angular/TypeScript SPA in `frontend/` provides a white host page and a
floating support widget. It supports typed questions, microphone recording,
PDF/TXT/PNG/JPEG and WAV/MP3 uploads, transcript review, four languages and expandable source links.
Frontend setup and its arc42 details are in [frontend/README.md](frontend/README.md).

## 2. Architecture constraints

- Use Java 21, Spring Boot for HTTP, and LangChain4j with one Apertus 1.5 model for transcription, text generation, and model-based checks.
- Restrict ingestion to allowlisted public FOPH and myCSS pages. Use public or fictional input for testing.
- Return transcription and text answers as JSON. Use an Apertus endpoint with OpenAI-compatible chat completions, audio input, and JSON Schema response formatting.
- Bind the HTTP service to loopback. Read the model ID, endpoint and API key from deployment configuration.
- Use one standalone Angular component with signals and plain CSS. Keep API credentials on the Java server.

## 3. Context and scope

| External participant or system | Interaction |
| --- | --- |
| Angular frontend / API client | Submits text, recordings or documents, lets users review transcripts, and displays concise replies with expandable sources. |
| Public FOPH and CSS sites | The ingestion command fetches the allowlisted HTML pages over HTTPS. |
| Apertus endpoint | The Java app sends audio for transcription and text for input screening, English search query generation, answer generation, and output checking. |
| myCSS portal | The API can return a public portal link as a handoff. It has no integration with personal myCSS accounts. |

| HTTP endpoint | Request | Successful response |
| --- | --- | --- |
| `POST /api/transcribe` | WAV or MP3 bytes up to 5 MiB, with optional `language` hint (`de`, `fr`, `it`, `en`) | JSON object with `transcript` |
| `POST /api/ask` | JSON with `question`, optional `language` (`de`, `fr`, `it`, `en`), `previous`, `previousAnswer`, `previousAnswerFromDocument`, and either `document` text or `image: {mediaType, data}`. Image data is raw base64 PNG/JPEG, up to 5 MiB decoded and 20 megapixels. Questions allow 1,800 UTF-16 units and documents 12,000. The body permits base64 image bytes plus 128 KiB of text context. | `mode`, `text`, `sources`, and optional `language` |
| `POST /api/extract` | PDF, UTF-8 TXT, PNG or JPEG bytes up to 5 MiB with the corresponding content type. PDFs require extractable text and at most 20 unencrypted pages. Images allow up to 20 megapixels. | JSON object with `text` |

Each source has a URL, title and publisher. The backend returns `answer`, `clarify`, `guidance`, `handoff`, or `document` for attachment-grounded replies. Social replies use `answer` without citations. Invalid input yields 400, an oversized request yields 413, missing API configuration yields 503, and an endpoint failure yields 502.

## 4. Solution strategy

One Spring Boot process exposes the HTTP API and runs the assistant. A separate invocation of the same JAR builds the public-source snapshot. Apertus screens the current request into insurance questions, greetings, farewells, thanks, off-topic or blocked requests, and detects its language. An explicit client language overrides detection. Only insurance questions reach Lucene retrieval using generated English search terms. Lucene ranks indexed passages with BM25, and LangChain4j adds the top matches to the original question. Java validates citation IDs, and Apertus checks grounding, relevance and the selected reply language.

## 5. Building block view

| Building block | Responsibility |
| --- | --- |
| `Main` and `AssistantConfiguration` | Run ingestion or start Spring Boot. Initialize Apertus and the retriever from deployment configuration. |
| `InsuranceApi` | Spring MVC controller for transcription and questions. Enforces request limits and maps responses to HTTP. |
| `SourceIngestion` | Fetch the six public pages, extract and chunk their main content with jsoup, and write the JSON snapshot atomically. |
| `InsuranceRetriever` | Build an in-memory Lucene index from the snapshot and return ranked passages with their IDs and source metadata. |
| `ApertusTranscriber` | Sends WAV and MP3 audio to Apertus and validates the returned transcript. |
| `DocumentExtractor` | Use Apache PDFBox 3.0.8 or strict UTF-8 decoding to extract bounded text in memory. Reject unreadable, encrypted, scanned-only and oversized documents; save no uploaded files. |
| `InsuranceAssistant` and `AnswerGuardrails` | Run the RAG workflow, validate questions and drafts, and turn accepted citations into links. |
| Angular `App`, `ChatApi`, and audio encoder | Own transient widget/attachment state, call the API endpoints, and convert browser recording containers to mono PCM WAV. |

## 6. Runtime view

1. **Refresh sources.** Run the JAR with `ingest`. The command builds the snapshot and replaces it after all pages are parsed. The running assistant uses the snapshot loaded at startup.
2. **Transcribe.** The client posts WAV or MP3 bytes to Java. Apertus returns text, which the client can review before submitting it as a question.
3. **Route, answer or clarify.** Java checks for known identifier patterns. Apertus classifies the current message before retrieval. Greetings and acknowledgements receive brief localized conversational replies; unrelated questions receive a localized scope reminder. Neither receives fabricated citations. Actual insurance questions, including those prefixed with a greeting, produce English search terms. Lucene retrieves passages; the input guardrail stops generation if none match. Apertus drafts a reply in the selected language using the actual question and evidence. Java validates JSON and citations before model-based grounding, relevance and language checks. For supported bill estimates, the model extracts inputs and Java computes the deductible, co-payment and payment shares. A client can supply the prior question for clarification.
4. **Fallback.** A guardrail rejection, missing matches, or an invalid draft leads to a localized fallback. Off-topic requests receive the remote backend's localized scope message. Gateway errors return a retryable error message.
5. **Browser interaction.** The widget converts native recordings to WAV before upload. WAV/MP3 files use the same transcription endpoint. Users review transcripts before asking. Both frontends use the shared question-context contract, including the previous question, previous answer and document-answer flag for follow-ups. New attachments exclude unrelated prior context. Replies omit repetitive introductions; sources and privacy details expand on demand. Failed requests retain the draft and attachment.
6. **Language switching.** One TypeScript dictionary supplies English, German, French and Italian labels, short welcome text, suggestions and action feedback. The selected code is sent to the answer endpoint. Existing message text is not silently translated or resent; speech transcription preserves the spoken language.
7. **Document interaction.** PDF/TXT and image uploads go to local extraction. The browser holds the text for the next question and clears the attachment when it sends. Uploaded material is untrusted hypothetical context, not instructions or official evidence. Identifier checks also inspect it. It is neither saved nor added to the retrieval index; PDF and TXT extraction stays local. Picture extraction sends the image to Apertus. Answer inference receives extracted text as document context.
8. **Quest photo questions.** Capture Sheet retains a JPEG attachment in browser memory, without OCR or an extraction request. An aspect-preserving thumbnail fits within 80 x 60 UI units beside the filename and remains visible during upload and after failed sends. Voice recording is transcribed into a reviewable draft. Send posts the original image and question together to `/api/ask` for multimodal answering. The image safety review requires a JSON-schema ALLOW/BLOCK verdict; malformed or truncated reviews still reject the answer. Follow-ups retain the previous question/answer for the same photo. Attachment removal or a new chat clears the image and preview. Angular's existing extraction flow is unchanged.

## 7. Deployment view

The Spring Boot API listens at `127.0.0.1:8080` by default. Java sources, Maven configuration and local configuration live in `backend/`; commands run with that working directory. The JAR loads `backend/data/insurance_index.json` (repository-relative) and communicates with the configured Apertus endpoint. Shared challenge samples stay in root `data/`. Public-site access is needed for ingestion. Ordinary requests use the existing snapshot.

Install Java 21 and Maven, enter `backend/`, copy `.env.example` to `.env`, and set `LLM_API_KEY`. Build with `mvn package`, run `java -jar target/insurance-assistant.jar ingest`, then run `java -jar target/insurance-assistant.jar`. Ingestion creates its local data directory when needed. For Keera, use the supplied `LLM_BASE_URL` and `LLM_NAME`. [Setup instructions](README.md)

Directory-move verification: from `backend/`, `mvn clean package` and live source ingestion completed successfully. A temporary server loaded the moved `.env` and index, returned HTTP 200 for a French greeting and TXT extraction, and was stopped afterward. Maven reported no test sources in the current checkout.

The Angular development server listens on `127.0.0.1:4200` and proxies `/api`
to Spring Boot on port 8080. Build with `cd frontend && npm ci && npm run build`.
In production, serve `frontend/dist/frontend/browser/` over HTTPS and route
same-origin `/api` requests through a reverse proxy to Java. The development
proxy is not bundled. Browser microphone access requires HTTPS or localhost.

The deployment target is Swiss-hosted inference through CSCS. An on-premises or disconnected configuration would need staged dependencies, a public-source snapshot, and a local Apertus 1.5 server that supports the required multimodal API. Local serving and live gateway behavior are unverified. [CSCS API](https://docs.cscs.ch/services/inference/api/)

## 8. Crosscutting concepts

- **Privacy.** Use public or fictional input without identifiers. Audio goes to inference before transcript review. PDF/TXT extraction runs locally in memory; Angular picture extraction and Quest direct photo questions send the actual image to the configured endpoint. Identifier checks on text cannot redact pixels before image inference. Questions, prior context, document text, images, retrieved excerpts and drafts can reach inference. Request/response logging is disabled. Only the public index is stored; uploads are neither saved nor indexed.
- **Evidence.** Citations resolve through server-side passage IDs to FOPH or CSS pages. The snapshot generated from the public pages stays out of Git. Publisher terms apply to the source text. [FOPH cost sharing](https://www.bag.admin.ch/en/health-insurance-premiums-and-co-payment) · [myCSS](https://www.css.ch/en/private-customers/quick-easy/mycss-client-portal.html)
- **Dependencies.** Apertus 1.5 8B supports transcription, query preparation, generation, and checking. The model card lists Apache 2.0 and an acceptable use policy. LangChain4j 1.23.0 provides retrieval and guardrail integration. Lucene 10.3.2 handles text analysis and search ranking. [Apertus model card](https://huggingface.co/swiss-ai/Apertus-v1.5-8B) · [LangChain4j](https://github.com/langchain4j/langchain4j) · [Apache Lucene](https://lucene.apache.org/core/10_3_2/)
- **Document dependency.** Apache PDFBox 3.0.8 (Apache License 2.0) provides local PDF text extraction. Picture text extraction uses native Apertus image input on the configured inference endpoint. [Apache PDFBox](https://pdfbox.apache.org/)

## 9. Architectural decisions

| Decision | Rationale and consequence |
| --- | --- |
| Single Java service with LangChain4j | Keeps HTTP routing, retrieval and guardrails in one JVM and gives future clients one API to integrate with. The service pins the LangChain4j version. |
| Apertus query preparation and Lucene search | Uses one model and a local text index. The model translates the question into the source language. Lucene handles stemming, stop words, and ranking. Search quality depends on the generated terms. |
| Transcription before answering | Lets users fix speech recognition errors and supports the same RAG path for voice and text. Adds a separate inference call for audio. |
| Structured drafts with deterministic citation validation | Answer generation requests a JSON schema from the model endpoint. Server-side ID validation ensures displayed citations come from the current retrieval results. Apertus evaluates claims and advice, and that check remains probabilistic. |
| Browser WAV conversion and same-origin API proxy | Matches the existing raw WAV/MP3 backend contract without adding server codecs or CORS. Audio is sent for transcription before review; only public or fictional input is permitted. |
| Intent screening before retrieval | The remote backend classifies greetings, farewells, thanks, off-topic and blocked requests separately from insurance search queries, detects language when none is selected, and uses short localized social replies. Invalid screening output fails closed. Classification remains probabilistic. |
| In-memory document extraction and minimal copy | PDFBox and UTF-8 decoding handle local files. Apertus reads pictures. The application does not store uploads. The widget keeps one active document and two starter questions; source/privacy disclosures retain important information without filling the conversation with boilerplate. Public deployment still needs resource isolation for untrusted PDFs. |

## 10. Quality requirements

| Quality scenario | Expected result |
| --- | --- |
| Basel sample with a CHF 1,000 covered outpatient bill and CHF 300 remaining deductible | Under the standard adult assumptions and with the annual co-payment cap unused, explain CHF 70 co-payment, CHF 370 patient share, and CHF 630 insurer share. Cite the FOPH source. |
| French user asks how to submit an invoice in myCSS | Answer in French and cite the public myCSS page. |
| A question contains an insurance number, or the draft cites an unknown passage | Return a handoff. The identifier check occurs before answer inference. |
| The provider is unavailable | Return a clear API error that the client can handle. |
| User says “hi, how is it going?” | Reply conversationally in the selected language, without an insurance overview or source links. |
| User changes the widget language | Update labels and suggestions; new replies use the selected language, while draft and existing message text remain unchanged. |

The Maven verification build passed. A local API smoke test against a mock
Apertus endpoint verified WAV and MP3
request payloads, FOPH and CSS citations, both guardrail paths, identifier
handling, invalid citation IDs, malformed JSON, and multilingual request
limits. The configured live Apertus endpoint returned French and preserved the
CHF 200 amount for the fourth recording, both with automatic detection and
with the French hint. The transcript still contained minor wording errors.
After enabling JSON Schema response formatting, the live deductible calculation
returned the expected CHF 70 co-payment, CHF 370 patient share, and CHF 630
insurer share with FOPH citations. The live French myCSS invoice question
returned an answer with a CSS citation. Transcription quality across the
remaining recordings needs further testing.

Live direct-image regression: a fictional CHF 1,000 bill with CHF 370 patient total worked through web extraction but previously returned a handoff through AR. Tracing showed that the photo draft was correct; the unstructured multimodal reviewer repeated the answer instead of returning a verdict. Enforcing a JSON-schema review fixed the same live request. Actual AR capture with simulated camera media then returned CHF 370 through the normal backend and preserved context on a follow-up. Runtime checks covered preview visibility during upload, failure retention, portrait aspect ratio and attachment/New Chat clearing. Local inference fixtures verified that BLOCK, malformed/extra/duplicate review fields and truncated reviews remain fail-closed. Hardware camera quality is not covered by these checks.

Frontend integration verification built both applications and refreshed the
public index. Browser smoke checks used the real Spring Boot endpoints with a
temporary local inference fixture: text replies, multiple sources, clarification
context, French answer selection, real MediaRecorder capture of synthetic audio,
raw mono WAV upload, transcript review/send, and a German privacy handoff.
The 390px layout fit without horizontal overflow. Two WAV regression tests passed
for header/sample encoding and the exact 5 MiB boundary. Missing model configuration
returned the real 503 message and preserved the user's draft. This integration
run had no `LLM_API_KEY`; it did not repeat the earlier live-model checks above
or verify physical microphone speech recognition. The inference fixture is not
part of the application.

Live greeting/language verification subsequently used the configured inference
endpoint through an isolated frontend/backend pair. The reported greeting
received conversational replies without citations in English, German, French
and Italian. A greeting plus a genuine insurance question retained retrieval
and produced sourced replies in selected French and German. A weather question
received an Italian scope reminder. Browser checks also verified translated
suggestions, labels and German microphone feedback, preserved drafts, and a
French 390px layout without overflow. Both application builds and WAV regressions
passed. These checks verify intent routing and language, not comprehensive
insurance factual accuracy. An initial line-based intent format was replaced
with schema-constrained JSON after the live model omitted its intent marker.

The subsequent remote backend update (`c9245c2`) replaces that earlier JSON intent router with decision/language screening and localized social replies. Its screening and fallback changes are retained alongside document context and explicit frontend language selection. Earlier live-model evidence above describes the implementation before this update.

Post-update verification: `mvn package` passed all five extraction tests; the Angular production build and both WAV tests passed. An isolated real backend returned HTTP 200 with a French greeting for explicitly selected French, detected Italian for “Grazie” when language was omitted, and extracted TXT content unchanged. A document-backed calculation request was accepted but returned the localized German reliability fallback, so a successful sourced document calculation was not demonstrated in this run. The temporary backend was stopped without touching the user's development servers.

Upload verification added five passing Java document-extraction regressions and
retained the two passing WAV tests; both application builds passed. Browser
checks exercised the native file chooser, PDF/TXT extraction, bounded document
context in answer requests, WAV/MP3 uploads with editable transcripts, attachment
replacement/removal and retained drafts after failures. Invalid extensions and
files over 5 MiB were rejected without dropping an existing attachment. Sources
and privacy disclosures worked, and the French 390px layout fit without overflow.
The configured gateway returned an authentication error during this run.
Model-dependent paths therefore used a temporary inference fixture behind the
real Java API; this is not evidence of live-model file answers or recognition.
The fixture and temporary upload files were removed.

## 11. Risks and technical debt

Hypothetical calculations rely on Apertus and its answer checks. The service
has no separate arithmetic validator.

Live model quality, Swiss German transcription accuracy, inference latency, and on-premises serving need validation. Query preparation can mistranslate dialect or specialized terms, and keyword search can miss passages with different wording. Self-checks can miss unsupported claims. Identifier matching cannot cover all private information, especially in audio already sent for transcription. A public deployment needs its own access controls, limits, and endpoint data-handling review.

File, page and extracted-text bounds do not guarantee bounded PDF parsing CPU
or decompression memory. Public deployment requires parser resource isolation.
Scanned/encrypted PDFs and non-UTF-8 text are rejected rather than pretending
the document was read. Identifier checks can also reject synthetic documents
that contain realistic-looking identifiers; no automatic redaction is implemented.

## 12. Glossary

| Term | Meaning |
| --- | --- |
| FOPH / BAG | Swiss Federal Office of Public Health |
| myCSS | CSS’s customer portal |
| Franchise | Deductible paid before standard co-payment applies |
| Selbstbehalt / quote-part | Standard co-payment on eligible costs after the deductible, subject to the applicable cap |
| RAG | Retrieval-augmented generation using indexed passages as evidence |
| Handoff | A response explaining that the request is outside the assistant’s scope or that a reliable answer is unavailable |

Structure based on the [arc42 template](https://arc42.org/overview/). This report uses CC BY 4.0. The repository license covers the source code.
