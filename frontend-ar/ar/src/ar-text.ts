import type { Language } from '@frontend/chat-core';

const arEnglish = {
  sheetPrompt: 'Hold sheet close to read, then capture',
  sheetCapturing: 'Capturing photo...',
  sheetReading: 'Reading text from sheet...',
  sheetAttached: 'Sheet captured as file',
  sheetUnavailable: 'Headset camera unavailable in browser',
  sheetEmptyOcr: 'No readable text found. Hold the sheet closer and retry.',
  sheetOcrError: 'Could not read text from the captured image.',
  captureBtn: 'Capture Sheet',
  allowCamBtn: 'Allow Camera',
  enterXr: 'Enter XR',
  exitXr: 'Exit XR',
  typeBtn: 'Type',
  moveHint: 'Grab bar to move',
  followOn: 'Follow',
  followOff: 'Pinned',
};

export type ArText = typeof arEnglish;

export const AR_TEXT: Record<Language, ArText> = {
  en: arEnglish,
  de: {
    sheetPrompt: 'Blatt nah vor das Headset halten und aufnehmen',
    sheetCapturing: 'Foto wird aufgenommen...',
    sheetReading: 'Text wird vom Blatt gelesen...',
    sheetAttached: 'Blatt als Datei angehaengt',
    sheetUnavailable: 'Headset-Kamera im Browser nicht verfuegbar',
    sheetEmptyOcr:
      'Kein lesbarer Text erkannt. Blatt naeher halten und erneut versuchen.',
    sheetOcrError: 'Text konnte nicht aus dem Bild gelesen werden.',
    captureBtn: 'Blatt aufnehmen',
    allowCamBtn: 'Kamera erlauben',
    enterXr: 'Enter XR',
    exitXr: 'Exit XR',
    typeBtn: 'Schreiben',
    moveHint: 'Zum Bewegen greifen',
    followOn: 'Folgen',
    followOff: 'Fixiert',
  },
  fr: {
    sheetPrompt: 'Tenez la feuille pres du casque puis capturez',
    sheetCapturing: 'Capture de la photo...',
    sheetReading: 'Lecture du texte de la feuille...',
    sheetAttached: 'Feuille jointe en fichier',
    sheetUnavailable: 'Camera du casque indisponible dans le navigateur',
    sheetEmptyOcr:
      'Aucun texte lisible detecte. Approchez la feuille et reessayez.',
    sheetOcrError: 'Impossible de lire le texte de l image capturee.',
    captureBtn: 'Capturer feuille',
    allowCamBtn: 'Autoriser camera',
    enterXr: 'Enter XR',
    exitXr: 'Exit XR',
    typeBtn: 'Ecrire',
    moveHint: 'Saisir pour deplacer',
    followOn: 'Suivre',
    followOff: 'Fixe',
  },
  it: {
    sheetPrompt: 'Tieni il foglio vicino al visore poi scatta',
    sheetCapturing: 'Acquisizione foto...',
    sheetReading: 'Lettura testo dal foglio...',
    sheetAttached: 'Foglio allegato come file',
    sheetUnavailable: 'Fotocamera visore non disponibile nel browser',
    sheetEmptyOcr:
      'Nessun testo leggibile trovato. Avvicina il foglio e riprova.',
    sheetOcrError: 'Impossibile leggere il testo dall immagine acquisita.',
    captureBtn: 'Scatta foglio',
    allowCamBtn: 'Consenti camera',
    enterXr: 'Enter XR',
    exitXr: 'Exit XR',
    typeBtn: 'Scrivi',
    moveHint: 'Afferra per spostare',
    followOn: 'Segui',
    followOff: 'Fisso',
  },
};
