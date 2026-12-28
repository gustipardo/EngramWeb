/** Site-wide settings that are not copy. Copy lives in src/i18n/*.json. */

export const SITE_URL = "https://engramcards.com";
export const SUPPORT_EMAIL = "support@engramcards.com";

/**
 * Google Play listing, public since 2026-12-28. If emptied, every download button
 * becomes "Join the test group" (mailto SUPPORT_EMAIL).
 */
export const PLAY_URL = "https://play.google.com/store/apps/details?id=com.engram.app";

/**
 * Pro's price is not set yet (App functions/src/plans.ts, 2026-11-17): the page shows
 * its minutes only and the JSON-LD lists the free offer. Add the Pro offer back to
 * Layout.astro when the Play Console price exists.
 */

/**
 * Where every download button goes: the Play listing once it exists; until then a mail
 * to support asking to join the closed test (the button says so: nav.ctaEarly).
 */
export function getEngramHref(mailSubject: string): string {
  return PLAY_URL || `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(mailSubject)}`;
}
