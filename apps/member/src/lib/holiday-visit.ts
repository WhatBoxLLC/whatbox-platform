// On its own so session.tsx can use it without importing holiday.ts, which needs the session.
/** The holiday effect plays once per visit. A visit starts when a member signs in, opens the site or app, or comes
 *  back to it after a while. Kept in memory on purpose: opening the site again is a new visit. */
export const visit = { played: '' };
