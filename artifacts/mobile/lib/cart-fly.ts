import type { ImageSourcePropType } from 'react-native';

export type FlyOrigin = { x: number; y: number; image: ImageSourcePropType | null };

let pending: (FlyOrigin & { at: number }) | null = null;

/** Called when an "add to cart" button is pressed: where the product takes off from. */
export function setFlyOrigin(origin: FlyOrigin) {
  pending = { ...origin, at: Date.now() };
}

/** Called once the cart really grew. An old press (a failed one, for example) is ignored. */
export function takeFlyOrigin(): FlyOrigin | null {
  const origin = pending;
  pending = null;
  return origin && Date.now() - origin.at < 8000 ? origin : null;
}
