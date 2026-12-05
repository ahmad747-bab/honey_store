/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#3B291D',
    tint: '#D49A35',

    // Core surfaces
    background: '#FBF6EE',
    foreground: '#3B291D',

    // Cards / elevated surfaces
    card: '#FFFEFB',
    cardForeground: '#3B291D',

    // Primary action color (buttons, links, active states)
    primary: '#D49A35',
    primaryForeground: '#3B291D',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#FFF2D8',
    secondaryForeground: '#4B3525',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#F4EADD',
    mutedForeground: '#786958',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#E8BF72',
    accentForeground: '#4B3525',

    // Destructive actions (delete, error states)
    destructive: '#B84435',
    destructiveForeground: '#ffffff',

    // Verified success state (e.g. an order successfully recorded)
    success: '#B7F5C8',
    successForeground: '#064B2A',

    // Borders and input outlines
    border: '#EBD8B8',
    input: '#EBD8B8',
  },

  dark: {
    text: '#F8EBD7',
    tint: '#DDAE58',
    background: '#211912',
    foreground: '#F8EBD7',
    card: '#30251B',
    cardForeground: '#F8EBD7',
    primary: '#DDAE58',
    primaryForeground: '#211912',
    secondary: '#3A2D20',
    secondaryForeground: '#F8EBD7',
    muted: '#34281D',
    mutedForeground: '#C8B79F',
    accent: '#5D4527',
    accentForeground: '#F8EBD7',
    success: '#254A35',
    successForeground: '#C5F7D2',
    destructive: '#EF8E81',
    destructiveForeground: '#211912',
    border: '#59452F',
    input: '#59452F',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 8,
};

export default colors;
