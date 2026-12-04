import type { Language } from '@frontend/chat-core';

const TESSERACT_LANG: Record<Language, string> = {
  en: 'eng',
  de: 'deu+eng',
  fr: 'fra+eng',
  it: 'ita+eng',
};

/**
 * Runs client-side OCR on a single captured camera canvas or uploaded image
 * using Tesseract.js and returns the trimmed recognized text.
 */
export async function recognizeTextFromImage(
  source: HTMLCanvasElement | File,
  language: Language,
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(TESSERACT_LANG[language]);
  try {
    const result = await worker.recognize(source);
    return result.data.text.trim();
  } finally {
    await worker.terminate();
  }
}
