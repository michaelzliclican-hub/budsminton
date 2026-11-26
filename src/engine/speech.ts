import { getPointStatus, otherTeam } from './scoring';
import type { MatchState, SpeechSettings } from './types';

export const SPEECH_LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'ja-JP', label: '日本語 (Japanese)' },
  { code: 'id-ID', label: 'Bahasa Indonesia' },
  { code: 'th-TH', label: 'ภาษาไทย (Thai)' },
  { code: 'zh-CN', label: '中文 (Mandarin)' },
  { code: 'ko-KR', label: '한국어 (Korean)' },
  { code: 'es-ES', label: 'Español (Spanish)' },
  { code: 'fr-FR', label: 'Français (French)' },
  { code: 'de-DE', label: 'Deutsch (German)' },
];

export function formatScoreAnnouncement(
  state: MatchState,
  speech: SpeechSettings
): string {
  const left = state.teams[state.leftTeamId];
  const right = state.teams[state.rightTeamId];

  let firstPoints: number;
  let secondPoints: number;

  if (speech.order === 'left-right') {
    firstPoints = left.points;
    secondPoints = right.points;
  } else if (speech.order === 'scorer-first' && state.lastScorer) {
    firstPoints = state.teams[state.lastScorer].points;
    secondPoints = state.teams[otherTeam(state.lastScorer)].points;
  } else {
    // Default: 'server-receiver'
    firstPoints = state.teams[state.serverTeam].points;
    secondPoints = state.teams[otherTeam(state.serverTeam)].points;
  }

  const isEnglish = speech.lang.toLowerCase().startsWith('en');

  if (state.isMatchOver && state.matchWinner) {
    const winPts = state.teams[state.matchWinner].points;
    const losePts = state.teams[otherTeam(state.matchWinner)].points;
    return isEnglish
      ? `Game and match! ${winPts} to ${losePts}.`
      : `${firstPoints}, ${secondPoints}`;
  }

  if (state.pendingNextGame && state.gameWinner) {
    const winPts = state.teams[state.gameWinner].points;
    const losePts = state.teams[otherTeam(state.gameWinner)].points;
    return isEnglish
      ? `Game! ${winPts} to ${losePts}.`
      : `${firstPoints}, ${secondPoints}`;
  }

  if (isEnglish && speech.badmintonTerms) {
    const sayNum = (n: number) => (n === 0 ? 'love' : String(n));
    let base =
      firstPoints === secondPoints
        ? `${sayNum(firstPoints)} all`
        : `${sayNum(firstPoints)}, ${sayNum(secondPoints)}`;

    const serverStatus = getPointStatus(state, state.serverTeam);
    const receiverStatus = getPointStatus(state, otherTeam(state.serverTeam));

    if (serverStatus.isMatchPoint || receiverStatus.isMatchPoint) {
      base += '. Match point.';
    } else if (serverStatus.isGamePoint || receiverStatus.isGamePoint) {
      base += '. Game point.';
    }
    return base;
  }

  return `${firstPoints}, ${secondPoints}`;
}

export function speakScore(state: MatchState, speech: SpeechSettings): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const text = formatScoreAnnouncement(state, speech);
  if (!text) return;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speech.lang;
    utterance.rate = Math.max(0.7, Math.min(1.4, speech.rate));

    if (speech.voiceURI) {
      const voices = window.speechSynthesis.getVoices();
      const matched = voices.find((v) => v.voiceURI === speech.voiceURI);
      if (matched) utterance.voice = matched;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore browser speech errors gracefully
  }
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(kind: 'point' | 'deduct' | 'game' | 'timer'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'point') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (kind === 'deduct') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.07);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (kind === 'game') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.11);
      osc.frequency.setValueAtTime(783.99, now + 0.22);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.45);
    } else {
      // Timer complete double chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1046.5, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.55);
    }
  } catch {
    // Ignore audio context errors
  }
}
