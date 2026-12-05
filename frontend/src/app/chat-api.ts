import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { API_CONFIG } from './api.config';

export type Language = 'en' | 'de' | 'fr' | 'it';
export type ReplyLanguage = Language | 'gsw';
export type ReplyMode = 'answer' | 'clarify' | 'guidance' | 'handoff' | 'conversation' | 'document';
export type EstimateAmountField = 'COVERED_BILL' | 'REMAINING_DEDUCTIBLE';

export interface Source {
  title: string;
  url: string;
  publisher: string;
}

export interface Reply {
  mode: ReplyMode;
  text: string;
  sources: Source[];
  language?: ReplyLanguage;
  missingAmount?: EstimateAmountField;
}

export interface Message {
  role: 'user' | 'assistant';
  text: string;
  mode?: ReplyMode;
  language?: ReplyLanguage;
  missingAmount?: EstimateAmountField;
  fileNames?: string[];
  sources?: Source[];
}

@Injectable({ providedIn: 'root' })
export class ChatApi {
  private readonly http = inject(HttpClient);

  ask(question: string, context: {
    previous?: string;
    previousAnswer?: string;
    previousAnswerFromDocument?: boolean;
    previousMissingAmount?: EstimateAmountField;
    previousReplyLanguage?: ReplyLanguage;
    document?: string;
  }): Promise<Reply> {
    return firstValueFrom(this.http.post<Reply>(
      API_CONFIG.ask, { question, ...context },
    ).pipe(timeout(45_000)));
  }

  transcribe(audio: Blob): Promise<{ transcript: string }> {
    return firstValueFrom(this.http.post<{ transcript: string }>(API_CONFIG.transcribe, audio, {
      headers: { 'Content-Type': audio.type || 'application/octet-stream' },
    }));
  }

  extract(file: File, contentType: string): Promise<{ text: string }> {
    return firstValueFrom(this.http.post<{ text: string }>(API_CONFIG.extract, file, {
      headers: { 'Content-Type': contentType },
    }));
  }
}
