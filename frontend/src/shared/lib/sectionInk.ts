/**
 * Ink of a section. Neighbouring sections get neighbouring hues, like the split-colour
 * printing of a diploma; lightness and saturation stay equal so no section shouts.
 */
const hue = (n: number) => (150 + n * (360 / 13)) % 360;

// By id, not by position: talks carry only the id of their section
type SectionLike = { id?: number } | null | undefined;
const order = (s: SectionLike) => (s?.id || 1) - 1;

/** For text, marks and fills on light paper; white text on it is readable */
export const sectionInk = (s: SectionLike) => (s ? `oklch(0.5 0.115 ${hue(order(s)).toFixed(1)})` : "var(--brand)");
/** For lines on the dark cover */
export const sectionGlow = (s: SectionLike) => `oklch(0.82 0.115 ${hue(order(s)).toFixed(1)})`;
