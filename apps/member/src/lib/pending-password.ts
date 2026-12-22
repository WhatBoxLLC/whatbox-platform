// The password typed on the Join form, held in memory until the emailed code is entered.
// Never in the address bar or on the device: after a page reload they simply join without one and can add it in Settings.
let pending: { challengeId: string; password: string } | null = null;

export function setPendingPassword(challengeId: string, password: string | null) {
  pending = password ? { challengeId, password } : null;
}
export function pendingPassword(challengeId: string): string | undefined {
  return pending?.challengeId === challengeId ? pending.password : undefined;
}
