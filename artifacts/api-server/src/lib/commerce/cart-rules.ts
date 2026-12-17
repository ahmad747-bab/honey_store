export function canIncreaseCartQuantity(input: {
  available: boolean;
  stockQuantity: number | null;
  quantity: number;
  currentPriceAvailable: boolean;
}): boolean {
  return (
    input.available &&
    input.currentPriceAvailable &&
    input.stockQuantity !== null &&
    input.stockQuantity > input.quantity
  );
}

export function isCartQuantityIncrease(
  existingQuantity: number,
  requestedQuantity: number,
): boolean {
  return requestedQuantity > existingQuantity;
}
