import { Accelerometer } from 'expo-sensors';

/** `ask` = the phone wants a tap before it shares its movement (iPhone browsers). */
export type MotionAccess = 'checking' | 'ready' | 'ask' | 'none';

export async function motionAccess(): Promise<MotionAccess> {
  if (!(await Accelerometer.isAvailableAsync())) return 'none';
  const permission = await Accelerometer.getPermissionsAsync();
  return permission.granted ? 'ready' : permission.canAskAgain ? 'ask' : 'none';
}

export async function askForMotion(): Promise<MotionAccess> {
  return (await Accelerometer.requestPermissionsAsync()).granted ? 'ready' : 'none';
}

/** Calls back with the acceleration in g, about 16 times a second. */
export function watchMotion(listener: (x: number, y: number, z: number) => void): () => void {
  Accelerometer.setUpdateInterval(60);
  const subscription = Accelerometer.addListener(({ x, y, z }) => listener(x, y, z));
  return () => subscription.remove();
}
