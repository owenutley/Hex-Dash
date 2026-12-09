export const COLOR_GLYPH_MAP: Record<string, string> = {
  '#3b82f6': '▲', // Blue: Triangle
  '#ef4444': '■', // Red: Square
  '#10b981': '★', // Green: Star
  '#f59e0b': '◆', // Amber: Diamond
  '#a855f7': '⬡', // Purple: Hexagon
  '#06b6d4': '●', // Cyan: Circle
  '#ec4899': '✦', // Pink: Sparkle
};

export const getColorGlyph = (colorHex: string): string => {
  const normalized = colorHex.toLowerCase();
  for (const [key, glyph] of Object.entries(COLOR_GLYPH_MAP)) {
    if (key.toLowerCase() === normalized) return glyph;
  }
  return '●';
};
