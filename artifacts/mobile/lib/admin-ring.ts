import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };
let audio: AudioContext | null = null;

/** Browsers allow sound only after a touch, so the first touch on the dashboard prepares it. */
export function prepareRing() {
  if (Platform.OS !== 'web' || audio) return;
  try {
    const Context = window.AudioContext || (window as AudioWindow).webkitAudioContext;
    audio = Context ? new Context() : null;
    void audio?.resume();
  } catch {
    audio = null;
  }
}

/** A new order: a small bell in the web app (the same three notes as the website), a buzz on the phone. */
export function ringNewOrder() {
  if (Platform.OS !== 'web') {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    return;
  }
  if (audio?.state !== 'running') return;
  const context = audio;
  const start = context.currentTime + 0.03;
  [1046.5, 1318.5, 1568].forEach((note, i) => {
    const at = start + i * 0.17;
    const tone = context.createOscillator();
    const level = context.createGain();
    tone.frequency.value = note;
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(0.28, at + 0.015);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
    tone.connect(level).connect(context.destination);
    tone.start(at);
    tone.stop(at + 0.95);
  });
}
