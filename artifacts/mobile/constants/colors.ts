/**
 * Colour tokens shared with the Esraa Royal Honey website
 * (honey palette in resources/views/partials/head-assets.blade.php).
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#3a1a06',
    tint: '#ee960c',
    // Small gold text (links, active tab): a darker honey shade, readable on white.
    link: '#a65109',

    // Core surfaces
    background: '#fff8ec',
    foreground: '#3a1a06',

    // Cards / elevated surfaces
    card: '#ffffff',
    cardForeground: '#3a1a06',

    // Primary action color (buttons, links, active states)
    primary: '#f2a516',
    primaryForeground: '#3a1a06',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#ffefcc',
    secondaryForeground: '#6e350f',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#fdf0d8',
    mutedForeground: '#7d5a3c',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#ffd361',
    accentForeground: '#6e350f',

    // Destructive actions (delete, error states)
    destructive: '#b91c1c',
    destructiveForeground: '#ffffff',

    // Verified success state (e.g. an order successfully recorded)
    success: '#B7F5C8',
    successForeground: '#064B2A',

    // Borders and input outlines
    border: '#f3d9a4',
    input: '#f3d9a4',
  },

  dark: {
    text: '#ffefcc',
    tint: '#f9b021',
    link: '#f9b021',
    background: '#22100a',
    foreground: '#ffefcc',
    card: '#33190c',
    cardForeground: '#ffefcc',
    primary: '#f9b021',
    primaryForeground: '#2b1405',
    secondary: '#4a2611',
    secondaryForeground: '#ffefcc',
    muted: '#3d1f0e',
    mutedForeground: '#dcbd92',
    accent: '#86400e',
    accentForeground: '#ffefcc',
    success: '#254A35',
    successForeground: '#C5F7D2',
    destructive: '#EF8E81',
    destructiveForeground: '#211912',
    border: '#6b3a18',
    input: '#6b3a18',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 14,
};

export default colors;
