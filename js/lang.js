// lang.js - language code -> Hebrew name + estimated region.
// Platforms do not expose a post's country, only the language it was written in.
// The "region" is an explicit estimate, and the receipt says so.
export const LANGS = {
  en: ['אנגלית', 'US / UK / CA / AU'],
  de: ['גרמנית', 'DE / AT / CH'],
  fr: ['צרפתית', 'FR / BE / CA'],
  es: ['ספרדית', 'ES / LATAM'],
  pt: ['פורטוגזית', 'BR / PT'],
  it: ['איטלקית', 'IT'],
  nl: ['הולנדית', 'NL / BE'],
  pl: ['פולנית', 'PL'],
  ru: ['רוסית', 'RU / UA / BY'],
  uk: ['אוקראינית', 'UA'],
  ar: ['ערבית', 'MENA'],
  he: ['עברית', 'IL'],
  tr: ['טורקית', 'TR'],
  ja: ['יפנית', 'JP'],
  sv: ['שוודית', 'SE'],
};
export function langInfo(code) {
  const c = (code || '').slice(0, 2).toLowerCase();
  const [name, region] = LANGS[c] || [c ? c.toUpperCase() : 'לא ידוע', '?'];
  return { code: c.toUpperCase() || '??', name, region };
}
