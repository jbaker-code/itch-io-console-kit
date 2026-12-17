/**
 * placeholder.mjs — the one rule for "is this metadata value really set?", shared by the about screen (page code)
 * and the README writer (build code). Console-neutral, no imports, safe in the page and in Node.
 *
 * PLACEHOLDER  a `<something>` template marker, e.g. "<contact-email>" or "https://<itch-user>.itch.io/<game>"
 * isSet(v)     true for a non-blank string with no placeholder in it; false for null, undefined, "", whitespace,
 *              a non-string, or a string still holding a `<…>` marker. An unset value is left out of everything
 *              the player sees (the doctor tells the developer instead).
 */

export { PLACEHOLDER, isSet };

const PLACEHOLDER = /<[^<>\s][^<>]*>/;

const isSet = (v) => typeof v === 'string' && v.trim() !== '' && !PLACEHOLDER.test(v);
