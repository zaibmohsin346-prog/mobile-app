// Push notifications are mobile-only; on web these are no-ops.
export async function registerForPush(_userId: string): Promise<string | null> { return null; }
export async function unregisterPush(_userId: string) {}
export function usePush(_userId: string | undefined) {}
