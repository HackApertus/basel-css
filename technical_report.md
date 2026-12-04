# Swiss Insurance Assistant — arc42 technical report

## 1. Introduction and goals

The Java service exposes two HTTP endpoints. `POST /api/transcribe` converts WAV or MP3 audio to text. `POST /api/ask` answers questions about Swiss basic-insurance cost sharing and the public myCSS portal using indexed sources. Separating the calls lets a client review the transcript before sending it to retrieval and generation.

The architecture priorities are traceable citations, a defined handoff when evidence is insufficient or a guardrail rejects a draft, and configurable Swiss-hosted inference.

## 2. Architecture constraints

- Use Java 21, Spring Boot for HTTP, and LangChain4j with one Apertus 1.5 model for transcription, text generation, and model-based checks.
- Restrict ingestion to allowlisted public FOPH and myCSS pages. Use public or fictional input for testing.
- Return transcription and text answers as JSON. Use an Apertus endpoint with OpenAI-compatible chat completions, audio input, and JSON Schema response formatting.
- Bind the HTTP service to loopback. Read the model ID, endpoint and API key from deployment configuration.

## 3. Context and scope

| External participant or system | Interaction |
| --- | --- |
| API client | Submits WAV or MP3 bytes or a text question and receives the transcript, answer, and source links. |
| Public FOPH and CSS sites | The ingestion command fetches the allowlisted HTML pages over HTTPS. |
| Apertus endpoint | The Java app sends audio for transcription and text for input screening, English search query generation, answer generation, and output checking. |
| myCSS portal | The API can return a public portal link as a handoff. It has no integration with personal myCSS accounts. |

| HTTP endpoint | Request | Successful response |
| --- | --- | --- |
| `POST /api/transcribe` | WAV or MP3 bytes up to 5 MiB, with optional `language` hint (`de`, `fr`, `it`, `en`) | JSON object with `transcript` |
| `POST /api/ask` | JSON with `question`, optional `language` (`de`, `fr`, `it`, `en`), and optional `previous` question. When omitted, the response language is detected from the question during screening, with English as the fallback. Each question field allows up to 1,800 UTF-16 units. | `mode`, `text`, and `sources` |

Each source has a URL, title and publisher. The four modes are `answer`, `clarify`, `guidance`, and `handoff`. Invalid input yields 400, an oversized request yields 413, missing API configuration yields 503, and an endpoint failure yields 502.

## 4. Solution strategy

One Spring Boot process exposes the HTTP API and runs the assistant. A separate invocation of the same JAR builds the public-source snapshot. Apertus screens the question and prepares an English search query in one call. Lucene ranks the indexed passages with BM25, and LangChain4j adds the top matches to the original question. Java validates citation IDs, and Apertus checks whether the cited evidence supports the draft.

## 5. Building block view

| Building block | Responsibility |
| --- | --- |
| `Main` and `AssistantConfiguration` | Run ingestion or start Spring Boot. Initialize Apertus and the retriever from deployment configuration. |
| `InsuranceApi` | Spring MVC controller for transcription and questions. Enforces request limits and maps responses to HTTP. |
| `SourceIngestion` | Fetch the six public pages, extract and chunk their main content with jsoup, and write the JSON snapshot atomically. |
| `InsuranceRetriever` | Build an in-memory Lucene index from the snapshot and return ranked passages with their IDs and source metadata. |
| `ApertusTranscriber` | Sends WAV and MP3 audio to Apertus and validates the returned transcript. |
| `InsuranceAssistant` and `AnswerGuardrails` | Run the RAG workflow, validate questions and drafts, and turn accepted citations into links. |

## 6. Runtime view

1. **Refresh sources.** Run the JAR with `ingest`. The command builds the snapshot and replaces it after all pages are parsed. The running assistant uses the snapshot loaded at startup.
2. **Transcribe.** The client posts WAV or MP3 bytes to Java. Apertus returns text, which the client can review before submitting it as a question.
3. **Answer or clarify.** Java checks for known identifier patterns. Apertus screens the question and prepares search terms. Lucene retrieves matching passages. The LangChain4j input guardrail stops generation when no passages match. Apertus drafts an answer using the original question and retrieved passages. Java validates its JSON and citation IDs before the model-based output check. A client can include the prior question in a follow-up.
4. **Social replies and fallback.** Standalone greetings, farewells, and thanks receive a short reply without retrieval. Off-topic requests get a localized scope message. A guardrail rejection, missing matches, or an invalid draft gets a generic fallback. Gateway errors return a retryable error message.

## 7. Deployment view

The Spring Boot API listens at `127.0.0.1:8080` by default. The JAR loads `data/insurance_index.json` from the repository root and communicates with the configured Apertus endpoint. Public-site access is needed for ingestion. Ordinary requests use the existing snapshot.

Install Java 21 and Maven, copy `.env.example` to `.env`, and set `LLM_API_KEY`. Build with `mvn package`, run `java -jar target/insurance-assistant.jar ingest`, then run `java -jar target/insurance-assistant.jar`. For Keera, use the supplied `LLM_BASE_URL` and `LLM_NAME`. [Setup instructions](README.md)

The deployment target is Swiss-hosted inference through CSCS. An on-premises or disconnected configuration would need staged dependencies, a public-source snapshot, and a local Apertus 1.5 server that supports the required multimodal API. Local serving and live gateway behavior are unverified. [CSCS API](https://docs.cscs.ch/services/inference/api/)

## 8. Crosscutting concepts

- **Privacy.** Use public or fictional input. Audio goes to the configured endpoint before the transcript can be checked. Before the answer workflow, Java screens the current and prior text for common identifier patterns. Questions, retrieved excerpts, and drafts can go to the same endpoint. Java disables request and response logging in the model client. The service stores the public index on disk. Clients supply any clarification context with the request.
- **Evidence.** Citations resolve through server-side passage IDs to FOPH or CSS pages. The snapshot generated from the public pages stays out of Git. Publisher terms apply to the source text. [FOPH cost sharing](https://www.bag.admin.ch/en/health-insurance-premiums-and-co-payment) · [myCSS](https://www.css.ch/en/private-customers/quick-easy/mycss-client-portal.html)
- **Dependencies.** Apertus 1.5 8B supports transcription, query preparation, generation, and checking. The model card lists Apache 2.0 and an acceptable use policy. LangChain4j 1.23.0 provides retrieval and guardrail integration. Lucene 10.3.2 handles text analysis and search ranking. [Apertus model card](https://huggingface.co/swiss-ai/Apertus-v1.5-8B) · [LangChain4j](https://github.com/langchain4j/langchain4j) · [Apache Lucene](https://lucene.apache.org/core/10_3_2/)

## 9. Architectural decisions

| Decision | Rationale and consequence |
| --- | --- |
| Single Java service with LangChain4j | Keeps HTTP routing, retrieval and guardrails in one JVM and gives future clients one API to integrate with. The service pins the LangChain4j version. |
| Apertus query preparation and Lucene search | Uses one model and a local text index. The model translates the question into the source language. Lucene handles stemming, stop words, and ranking. Search quality depends on the generated terms. |
| Transcription before answering | Lets users fix speech recognition errors and supports the same RAG path for voice and text. Adds a separate inference call for audio. |
| Structured drafts with deterministic citation validation | Answer generation requests a JSON schema from the model endpoint. Server-side ID validation ensures displayed citations come from the current retrieval results. Apertus evaluates claims and advice, and that check remains probabilistic. |

## 10. Quality requirements

| Quality scenario | Expected result |
| --- | --- |
| Basel sample with a CHF 1,000 covered outpatient bill and CHF 300 remaining deductible | Under the standard adult assumptions and with the annual co-payment cap unused, explain CHF 70 co-payment, CHF 370 patient share, and CHF 630 insurer share. Cite the FOPH source. |
| French user asks how to submit an invoice in myCSS | Answer in French and cite the public myCSS page. |
| A question contains an insurance number, or the draft cites an unknown passage | Return a handoff. The identifier check occurs before answer inference. |
| The provider is unavailable | Return a clear API error that the client can handle. |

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

## 11. Risks and technical debt

Hypothetical calculations rely on Apertus and its answer checks. The service
has no separate arithmetic validator.

Live model quality, Swiss German transcription accuracy, inference latency, and on-premises serving need validation. Query preparation can mistranslate dialect or specialized terms, and keyword search can miss passages with different wording. Self-checks can miss unsupported claims. Identifier matching cannot cover all private information, especially in audio already sent for transcription. A public deployment needs its own access controls, limits, and endpoint data-handling review.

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
