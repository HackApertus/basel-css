# 1. Challenge Overview

## Challenge Title

Voicebot for Swiss Health Insurance Customers
The voicebot that helps customers understand the Swiss health insurance system, with sources and clarifying questions.

## Sector / Domain

Health insurance, healthcare, customer service, conversational AI

## Summary (2-sentences)

Build a voicebot that helps e.g. young Swiss customers understand how the deductible (Franchise) and co-payment (Selbstbehalt) work together when they need medical care for the first time or after a long time without treatment. It understands Swiss German and everyday questions, answers in text with sourced public information, asks clarifying questions when needed, and never recommends a specific deductible or gives medical advice.

## Context and Background

Build a working voice prototype that processes spoken questions on publicly documented health insurance topics and answers them with sources. 

The prototype should cover at least one Swiss German or multilingual feature (French & Italian), ask clarifying questions when a request is ambiguous, refuse specific policy recommendations, and hand-over customer friendly when it cannot answer reliably to a customer advisor. 

Confidential CSS data and real customer data must not be used.


## Problem Description

Customers (especially young customers) may struggle to find and understand relevant insurance information, especially when they do not know the terminology. Imagine people that rarely need medical care and only learn how the deductible and co-payment work when a bill arrives. We want to test whether a spoken dialogue helps them get clear, sourced answers. This is a hypothesis to validate, not an established finding.

For example: The deductible and co-payment interact in ways that are hard to see: the co-payment applies only to costs above the deductible and is capped at CHF 700 per year for adults. The core idea: A spoken, step-by-step explanation with a worked example helps people understand their own cost situation better than static information.

The voicebot must understand dialect and everyday language, identify the intent behind a question and provide an answer based on trustworthy sources. The answer should be correct, understandable and traceable - even when the question is incomplete, ambiguous or outside the available information.

The prototype must not present itself as providing individual legal, medical or insurance advice. Also it must clearly state when it cannot provide a reliable answer and, where appropriate, suggest a suitable contact or next step. 

Optional: Ideally it can easily explain differences of health insurance systems of different countries or cantons.

## Main Objective

Build a working voice-input prototype that processes spoken questions about selected, publicly documented insurance topics and provides clear answers in text, supported by sources.

For example: Given one synthetic sample bill, the voicebot explains in Swiss German how the Franchise and the Selbstbehalt work together, so that the customer can work out what they pay and what the insurer pays. The voicebot makes no personal recommendation about which deductible to choose.

The prototype should cover at least one Swiss German or multilingual feature and support a clarifying question or a referral when it cannot answer reliably.

The prototype and submitted materials must be published freely as Open Commons in accordance with the hackathon terms.

All models, datasets, libraries and content must be used in compliance with their applicable licences. Confidential CSS data and real customer data must not be used.

Minimum scope: One end-to-end scenario, e.g. a young adult's medical bill first time or e.g. a customer has questions after a long time without treatments, using synthetic data. Topics: deductible, co-payment, annual cap, and where to find the official information.

Optional stretch goal: read the text answer aloud using an open-weights text-to-speech model.

Note: The challenge supports customers directly in understanding selected health insurance topics. Reduced advisor workload is a possible downstream benefit, not an outcome the hackathon project must demonstrate.


# 2. Resources, Tools & Support

## Datasets (type, format, access)

The challenge provides or prepares:
- Public information from CSS and public authorities on deductibles, co-payments, basic insurance, insurance models and the Swiss health system (e.g. hospital lists, premium reductions, family doctor models).
- Excerpts from BAG materials.
- A synthetic sample bill (Leistungsabrechnung) for the minimum scope.
- A test set of 10 questions with expected voicebot behaviour (answer, clarify, refuse, refer), including ambiguous and unanswerable questions.
- Synthetic voice examples, including Swiss German and French variants.
- Formats: JSON, CSV or Markdown. Access and terms of use are communicated before the hackathon. No personal customer or health data.

## Available APIs & Services

No connection to production CSS systems or customer-specific APIs is required.
Teams may use open-weights tools for speech recognition, speech synthesis and model inference, in line with the model requirements below.
External services may only be used with public or synthetic test data, and teams must document whether any information is sent to them.

Optional: Integration into the myCSS app (web and mobile) as a technical chat widget. Teams without access to the myCSS interfaces can design the integration on paper, e.g. as an interface description / mockup.

## Supporting Materials

- Documentation for the sources and datasets
- Description of the covered topics and the prototype's limitations
- The 10 test questions as voice files (.wav/.mp3) and expected answer characteristics
- A synthetic sample bill and its calculation
- Guidance on source references, uncertainty and responsible handling of insurance and health information

# 3. Technical Preferences

## Preferred Programming Languages / Frameworks

No mandatory languages or frameworks. Python is recommended for retrieval, model integration and backend development. 
Teams may choose their own frameworks for the voice interface and frontend, e.g. TypeScript, for Backend the official language at CSS is Java.

## Recommended Platforms

The solution must be deployable in a sovereign setting (air-gapped, on-premises or Swiss cloud).
The reference environment for the hackathon is the Phönix environment with Apertus inference from CSCS.
Local components are preferred. External services may only be used with synthetic or public test data, and teams must document whether information is sent to external services.

## Specific AI Models

Apertus 1.5 

## Model Sources

Teams must document every model and source they use, including versions, licences, role in development or at runtime, and relevant limitations (see rule 6).
Open models and datasets that can be run locally or in a sovereign environment are preferred (Phoeniqs & Apertus).
Apertus v1.5 (8B or 70B) from Hugging Face (huggingface.co/swiss-ai), accessed via the CSCS / Keera Gateway.

Check the specific model requirements here:
https://hackapertus.notion.site/zurich-challenges-model-requirements

# 4. Outputs & Evaluation

## Expected Outputs

- A working prototype demonstrating a voice-input interaction, with the answers shown in text.
- Selected results for:
   - A clear, sourced answer to a spoken question about the sample bill (deductible, co-payment, annual cap).
   - A helpful answer to a recommendation request, e.g. "Which deductible should I choose?": the relevant factors and a next step, without a personal recommendation (see also Ethical Guidelines).
   - A clarifying question for an ambiguous request.
   - A clear handover for a question outside the available information.
- Source code with installation and run instructions in a public Git repository based on template: https://github.com/HackApertus/basel-css
- Technical report (max. 6 pages, pdf): incl. documentation of models (including version and role, see rule 6), datasets, licences and architecture (arc42 recommended).
- A description of safety measures, known limitations and uncertainty handling.
- A usable demo video (max. 2 min)
- Pitch deck (max. 10 slides, pdf)


## Success Criteria

Solutions are assessed against a shared set of example questions:

- Spoken questions are recognised and processed meaningfully, including Swiss German.
- Answers are understandable, relevant and supported by the sources.
- The calculation for the sample bill is correct.
- The system makes uncertainty and knowledge limits visible.
- Ambiguous questions trigger a clarifying question.
- Requests for recommendations receive a helpful, scope-respecting response with a next step, not a blanket refusal.
- For questions outside the available information, the system avoids unsupported answers and suggests a next step.

## Evaluation Criteria

Submissions will be evaluated on:
- Quality of the voice input experience (recognition of spoken questions)
- Speech understanding, especially everyday language and Swiss German
- Accuracy, clarity and source grounding of answers
- Handling & robustness of uncertainty, unanswerable questions (see below under ethical guidelines) and recommendation requests
- Purposeful and transparent use of Apertus
- Technical quality and potential for practical use
- Sovereign deployability and compliance with licensing and data-protection requirements

# 5. Ethics & Compliance

## Ethical Guidelines

- The prototype provides information and orientation. 
- It does not provide individual legal, medical or insurance advice and never gives recommendations on which insurer, plan or option to choose. 
- Answers must not imply unwarranted certainty. 
- Sources and uncertainty must be visible, and the system asks a clarifying question or suggests a next step when needed. 
- No real customer data or sensitive personal data may be entered or stored. 
- Teams should consider differences in speech-recognition quality across dialects and disclose the prototype's limitations.

## Legal & Compliance Requirements

Swiss data-protection law and, where relevant, the GDPR apply, as do the licences of all models, data and content. The prototype must not make binding insurance decisions or process personal health data.
