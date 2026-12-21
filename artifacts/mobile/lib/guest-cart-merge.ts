type MergeAttempt = {
  mergeId: string;
  accessToken: string;
};

export function createGuestCartMergeGate() {
  let attempt: MergeAttempt | null = null;

  return {
    begin(mergeId: string, accessToken: string): boolean {
      if (
        attempt?.mergeId === mergeId &&
        attempt.accessToken === accessToken
      ) {
        return false;
      }
      attempt = { mergeId, accessToken };
      return true;
    },
    reset() {
      attempt = null;
    },
  };
}

export async function runGuestCartMerge<T>(
  merge: () => Promise<T>,
  onSuccess: (result: T) => Promise<void> | void,
  onFailure: () => void,
): Promise<void> {
  try {
    const result = await merge();
    await onSuccess(result);
  } catch {
    onFailure();
  }
}
