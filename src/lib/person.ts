/** "Alex Morgan (Demo User)" as "Alex Morgan", for tight spaces. */
export function shortName(name: string): string {
  return name.replace(/\s*\(.*\)\s*$/, '') || name;
}

/** First letters of the first and last names. */
export function initials(name: string): string {
  const words = shortName(name).trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters
    .map((word) => Array.from(word ?? '')[0] ?? '')
    .join('')
    .toUpperCase();
}
