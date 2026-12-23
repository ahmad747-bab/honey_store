import type { MotionAccess } from './motionSensor';

export type { MotionAccess } from './motionSensor';

// expo-sensors answers with the phone's tilt in a browser, so the real movement is read here.
type AskableMotionEvent = typeof DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

const motionEvent = () =>
  typeof DeviceMotionEvent === 'undefined' ? null : (DeviceMotionEvent as AskableMotionEvent);

export async function motionAccess(): Promise<MotionAccess> {
  const event = motionEvent();
  if (!event || !window.isSecureContext || !matchMedia('(pointer: coarse)').matches) return 'none';
  return event.requestPermission ? 'ask' : 'ready';
}

/** iPhone shows its question only when this runs straight from a tap. */
export async function askForMotion(): Promise<MotionAccess> {
  return (await motionEvent()?.requestPermission?.()) === 'granted' ? 'ready' : 'none';
}

export function watchMotion(listener: (x: number, y: number, z: number) => void): () => void {
  const onMotion = ({ accelerationIncludingGravity: force }: DeviceMotionEvent) => {
    if (force) listener((force.x ?? 0) / 9.81, (force.y ?? 0) / 9.81, (force.z ?? 0) / 9.81);
  };
  window.addEventListener('devicemotion', onMotion);
  return () => window.removeEventListener('devicemotion', onMotion);
}
