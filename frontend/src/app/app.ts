import { afterEveryRender, Component, ElementRef, inject, OnDestroy, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChatApi, Language, Message } from './chat-api';
import {
  appendTranscriptToDraft,
  AttachedDocument,
  getClarificationPrevious,
  MAX_QUESTION_LENGTH,
  validateAttachmentFile,
} from './chat-core';
import { HttpErrorResponse } from '@angular/common/http';
import { recordingToWav } from './audio';
import { UI_TEXT } from './ui-text';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnDestroy {
  private readonly api = inject(ChatApi);
  private readonly composer = viewChild<ElementRef<HTMLTextAreaElement>>('composer');
  private readonly log = viewChild<ElementRef<HTMLElement>>('log');
  private readonly launcher = viewChild<ElementRef<HTMLButtonElement>>('launcher');
  readonly open = signal(false);
  readonly busy = signal(false);
  readonly recording = signal(false);
  readonly error = signal('');
  readonly status = signal('');
  readonly messages = signal<Message[]>([]);
  readonly document = signal<AttachedDocument | null>(null);
  language: Language = 'en';
  draft = '';
  private recorder?: MediaRecorder;
  private stream?: MediaStream;
  private captureId = 0;
  private focusComposer = false;
  private renderedMessages = -1;
  private wasBusy = false;
  private replyDocument: AttachedDocument | null | undefined = null;

  get ui() { return UI_TEXT[this.language]; }

  changeLanguage(language: Language): void {
    this.language = language;
    this.error.set('');
    this.status.set('');
  }

  constructor() {
    afterEveryRender(() => {
      if (this.focusComposer && this.composer()) {
        this.composer()!.nativeElement.focus();
        this.focusComposer = false;
      }
      if (this.messages().length !== this.renderedMessages || this.busy() !== this.wasBusy) {
        const log = this.log()?.nativeElement;
        if (log) log.scrollTop = log.scrollHeight;
        this.renderedMessages = this.messages().length;
        this.wasBusy = this.busy();
      }
    });
  }

  toggle(): void {
    if (this.open()) this.close();
    else {
      this.open.set(true);
      this.renderedMessages = -1;
      this.focusComposer = true;
    }
  }

  close(): void {
    this.cancelCapture();
    this.open.set(false);
    this.launcher()?.nativeElement.focus();
  }

  async send(text = this.draft): Promise<void> {
    const question = text.trim();
    if (!question || this.busy() || this.recording()) return;
    if (question.length > MAX_QUESTION_LENGTH) {
      this.error.set(this.ui.questionTooLong);
      return;
    }
    const history = this.messages();
    const document = this.document();
    const previous = getClarificationPrevious(history, document, this.replyDocument);
    this.error.set('');
    this.status.set('');
    this.draft = '';
    this.messages.update(messages => [...messages, { role: 'user', text: question, fileName: document?.name }]);
    this.busy.set(true);
    try {
      const reply = await this.api.ask(question, this.language, previous, document?.text);
      this.replyDocument = document;
      this.messages.update(messages => [...messages, { role: 'assistant', ...reply, language: this.language }]);
    } catch (error) {
      this.messages.update(messages => messages.slice(0, -1));
      this.draft = question;
      this.error.set(this.requestError(error, this.ui.sendError));
    } finally {
      this.busy.set(false);
      this.focusComposer = true;
    }
  }

  onEnter(event: Event): void {
    const key = event as KeyboardEvent;
    if (!key.shiftKey && !key.isComposing) {
      key.preventDefault();
      void this.send();
    }
  }

  async loadFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // Allow selecting the same file again after removing it or an error.
    if (!file || this.busy() || this.recording()) return;
    this.error.set('');
    this.status.set('');
    const validation = validateAttachmentFile(file);
    if (validation.issue === 'empty') {
      this.error.set(this.ui.emptyFile);
      return;
    }
    if (validation.issue === 'tooLarge') {
      this.error.set(this.ui.tooLarge);
      return;
    }
    if (validation.issue === 'unsupported' || !validation.extension) {
      this.error.set(this.ui.fileUnsupported);
      return;
    }
    const extension = validation.extension;
    const id = ++this.captureId;
    this.busy.set(true);
    const audio = extension === 'wav' || extension === 'mp3';
    this.status.set(audio ? this.ui.transcribing : this.ui.loadingFile);
    try {
      if (audio) {
        const result = await this.api.transcribe(file);
        if (id !== this.captureId) return;
        if (!result.transcript.trim()) throw new Error(this.ui.emptyTranscript);
        this.draft = appendTranscriptToDraft(this.draft, result.transcript);
        this.status.set(this.ui.transcriptReady);
      } else {
        const result = await this.api.extract(file, extension === 'pdf' ? 'application/pdf' : 'text/plain');
        if (id !== this.captureId) return;
        this.document.set({ name: file.name, text: result.text });
        this.status.set(this.ui.fileReady);
      }
      this.focusComposer = true;
    } catch (error) {
      if (id === this.captureId) {
        this.error.set(this.requestError(error, audio ? this.ui.transcriptionError : this.ui.fileError));
        this.status.set('');
      }
    } finally {
      if (id === this.captureId) this.busy.set(false);
    }
  }

  removeDocument(): void {
    this.document.set(null);
    this.replyDocument = undefined;
    this.status.set('');
    this.error.set('');
    this.focusComposer = true;
  }

  async voice(): Promise<void> {
    if (this.recording()) {
      this.recorder?.stop();
      this.stream?.getTracks().forEach(track => track.stop());
      this.recording.set(false);
      this.busy.set(true);
      this.status.set(this.ui.transcribing);
      return;
    }
    if (this.busy()) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.error.set(this.ui.unsupportedVoice);
      return;
    }
    const id = ++this.captureId;
    this.error.set('');
    this.busy.set(true);
    this.status.set(this.ui.permission);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (id !== this.captureId) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      this.stream = stream;
      const recorder = new MediaRecorder(stream);
      this.recorder = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onerror = () => {
        this.cancelCapture();
        this.error.set(this.ui.recordingError);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        if (id !== this.captureId) return;
        this.recording.set(false);
        this.busy.set(true);
        this.status.set(this.ui.transcribing);
        try {
          const audio = await recordingToWav(new Blob(chunks, { type: recorder.mimeType }));
          if (id !== this.captureId) return;
          const result = await this.api.transcribe(audio);
          if (id !== this.captureId) return;
          if (!result.transcript.trim()) throw new Error(this.ui.emptyTranscript);
          this.draft = appendTranscriptToDraft(this.draft, result.transcript);
          this.status.set(this.ui.transcriptReady);
          this.focusComposer = true;
        } catch (error) {
          if (id === this.captureId) this.error.set(this.requestError(error, this.ui.transcriptionError));
        } finally {
          if (id === this.captureId) {
            this.busy.set(false);
            this.stream = undefined;
            this.recorder = undefined;
            if (this.error()) this.status.set('');
          }
        }
      };
      recorder.start();
      this.recording.set(true);
      this.busy.set(false);
      this.status.set(this.ui.recording);
    } catch {
      if (id === this.captureId) {
        this.cancelCapture();
        this.error.set(this.ui.microphoneError);
      }
    }
  }

  private requestError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 503) return this.ui.configurationError;
      if (error.status === 502 || error.status === 0) return this.ui.gatewayError;
      if (error.status === 413) return this.ui.tooLarge;
      return typeof error.error?.error === 'string' ? error.error.error : fallback;
    }
    return error instanceof Error ? error.message : fallback;
  }

  private cancelCapture(): void {
    this.captureId++;
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop();
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = undefined;
    this.recorder = undefined;
    if (this.recording() || this.status()) this.busy.set(false);
    this.recording.set(false);
    this.status.set('');
  }

  ngOnDestroy(): void { this.cancelCapture(); }
}
