/** Site-wide settings that are not copy. Copy lives in src/i18n/*.json. */

export const SITE_URL = "https://engramcards.com";
export const SUPPORT_EMAIL = "support@engramcards.com";

/**
 * Google Play listing. Empty until the app is published: the download buttons then
 * become "Join the test group" (mailto SUPPORT_EMAIL). Set it and every CTA switches.
 */
export const PLAY_URL = "";

/**
 * Pro's price is not set yet (App functions/src/plans.ts, 2026-11-17): the page shows
 * its minutes only and the JSON-LD lists the free offer. Add the Pro offer back to
 * Layout.astro when the Play Console price exists.
 */

/** Day / night choices, as in the app's Account (Day / Night / System). */
export const MODES = ["day", "night", "system"] as const;
export type Mode = (typeof MODES)[number];

/**
 * Where every download button goes: the Play listing once it exists; until then a mail
 * to support asking to join the closed test (the button says so: nav.ctaEarly).
 */
export function getEngramHref(mailSubject: string): string {
  return PLAY_URL || `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(mailSubject)}`;
}
