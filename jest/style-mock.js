/**
 * Jest stub for stylesheet imports.
 *
 * `src/constants/theme.ts` imports `@/global.css` for the web target. Metro
 * handles CSS, Jest does not parse it; component tests only need the module to
 * resolve to an empty object.
 */
module.exports = {};
