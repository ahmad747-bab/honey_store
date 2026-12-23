import { useEffect, useEffectEvent, useState } from 'react';
import { askForMotion, motionAccess, watchMotion, type MotionAccess } from '@/lib/motionSensor';

/** Walking with the phone stays well under this; a real shake is several times more. */
const JOLT = 0.9;

/**
 * Listens to the phone while `enabled` and reports every jolt with its strength (in g).
 * The difference between two readings is used, so the way the phone is held does not matter.
 */
export function useShake(enabled: boolean, onJolt: (force: number) => void) {
  const [access, setAccess] = useState<MotionAccess>('checking');
  const report = useEffectEvent(onJolt);

  useEffect(() => {
    let mounted = true;
    motionAccess()
      .catch((): MotionAccess => 'none')
      .then((value) => mounted && setAccess(value));
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled || access !== 'ready') return;
    let last: [number, number, number] | null = null;
    return watchMotion((x, y, z) => {
      const force = last ? Math.hypot(x - last[0], y - last[1], z - last[2]) : 0;
      last = [x, y, z];
      if (force > JOLT) report(force);
    });
  }, [access, enabled]);

  const ask = async () => setAccess(await askForMotion().catch((): MotionAccess => 'none'));
  return { access, ask };
}
