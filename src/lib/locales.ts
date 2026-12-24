const LOCALES = [
  { value: 'en-PK', label: 'English (Pakistan)' },
  { value: 'ur-PK', label: 'Urdu (Pakistan)' },
  { value: 'en-US', label: 'English (United States)' },
  { value: 'en-GB', label: 'English (United Kingdom)' },
];

/** Regions to choose from, keeping whatever the account already uses. */
export function localeOptions(current?: string) {
  if (!current || LOCALES.some((l) => l.value === current)) return LOCALES;
  return [{ value: current, label: current }, ...LOCALES];
}
