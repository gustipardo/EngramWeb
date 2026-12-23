/**
 * Copy of the "try it" demo (components/TryDemo.astro). It lives outside the
 * twelve JSON files because the demo exists only where its cards and the
 * tutor's clips do: App/functions/src/webDemoCards.ts. A language without an
 * entry here has no demo section and no hero link to it.
 */
import type { Locale } from './index';

const es = {
  hero: 'Probar con tu voz',
  title: 'Probalo con *tu voz.*',
  topics: { medicine: 'Medicina', languages: 'Inglés', world: 'Cultura general' },
  answer: 'Respuesta',
  sticker: 'Decí tu respuesta',
  hint: 'Pista',
  mic: 'Responder en voz alta',
  micStop: 'Terminar la respuesta',
  soundOn: 'Silenciar al tutor',
  soundOff: 'Activar la voz del tutor',
  typeLabel: 'O escribila',
  send: 'Enviar la respuesta',
  next: 'Siguiente',
  status: {
    asking: 'Escuchá la pregunta',
    ready: 'Tocá el micrófono y respondé',
    listening: 'Te escucho',
    grading: 'Corrigiendo',
    correct: 'Bien',
    incorrect: 'No es eso',
    incomplete: 'Falta una parte',
    no_answer: 'Esta es la respuesta',
    silence: 'No te escuché. Tocá el micrófono o escribila.',
    unclear: 'No te entendí. Probá de nuevo o escribila.',
    denied: 'El micrófono está bloqueado. Podés escribir la respuesta.',
    error: 'No se pudo corregir. Probá de nuevo.',
    rate_limited: 'Muchas respuestas seguidas. Esperá unos minutos.',
    daily_limit: 'La demo llegó a su límite de hoy. Mañana vuelve.',
  },
  end: 'Ahora con tus tarjetas.',
  back: 'Elegir otro mazo',
  ask: { hint: 'Una pista', repeat: 'Repetí', no_answer: 'No sé' },
  again: 'Otra vez',
  scoreLabel: 'Respuestas correctas',
};

const en: typeof es = {
  hero: 'Try it with your voice',
  title: 'Try it with *your voice.*',
  topics: { medicine: 'Medicine', languages: 'Spanish', world: 'General knowledge' },
  answer: 'Answer',
  sticker: 'Say your answer',
  hint: 'Hint',
  mic: 'Answer out loud',
  micStop: 'Finish the answer',
  soundOn: 'Mute the tutor',
  soundOff: 'Unmute the tutor',
  typeLabel: 'Or type it',
  send: 'Send the answer',
  next: 'Next',
  status: {
    asking: 'Listen to the question',
    ready: 'Tap the microphone and answer',
    listening: 'Listening',
    grading: 'Checking',
    correct: 'Right',
    incorrect: 'Not that',
    incomplete: 'Part of it is missing',
    no_answer: 'Here is the answer',
    silence: "I didn't hear you. Tap the microphone or type it.",
    unclear: "I didn't catch that. Try again or type it.",
    denied: 'The microphone is blocked. You can type your answer.',
    error: "That couldn't be checked. Try again.",
    rate_limited: 'Too many answers in a row. Wait a few minutes.',
    daily_limit: "The demo has reached today's limit. It's back tomorrow.",
  },
  end: 'Now with your own cards.',
  back: 'Choose another deck',
  ask: { hint: 'A hint', repeat: 'Repeat', no_answer: "I don't know" },
  again: 'Again',
  scoreLabel: 'Right answers',
};

export type TryCopy = typeof es;
export const TRY: Partial<Record<Locale, TryCopy>> = { es, en };
