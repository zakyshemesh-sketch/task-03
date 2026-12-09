// keywords.js
// Search lexicon for the "Receipt" installation.
// Starting point only: calibrate it against live data and document every change in the process log.
//
// Sources and logic:
// - Slurs, codes and tropes: ADL "Hate on Display" Hate Symbols Database
//   https://www.adl.org/resources/hate-symbols/search
//   (e.g. ZOG, Echo "(((...)))", "The Goyim Know", "Six Gorillion", "Muh Holocaust", YWNRU, TKD)
// - Identity mentions: neutral words. They do NOT mean hostility, they only mark a post as relevant.
// - "contested": terms whose classification depends on the definition you adopt (IHRA vs. JDA).
//   Off by default; turning it on is a curatorial decision.
//
// weight = how much a match adds to a post's score.
// A post is "printed" when its score reaches the threshold set in the UI (default 3),
// or when it mentions Jews AND the toxicity model scores it above its threshold.

// true: slurs are printed in full. false: only their first letter is shown.
export const SHOW_SLURS = true;

export const TIERS = {
  mention:   { label: 'אזכור',          weight: 1, color: '#9a9a9a' },
  discourse: { label: 'שיח על אנטישמיות', weight: 0, color: '#6fa8dc' },
  contested: { label: 'שנוי במחלוקת',    weight: 2, color: '#e0b04a' },
  trope:     { label: 'קוד / תבנית',     weight: 3, color: '#e06c4a' },
  denial:    { label: 'הכחשת שואה',      weight: 4, color: '#d33a2c' },
  slur:      { label: 'כינוי גנאי',      weight: 4, color: '#b0162a' },
  // Stereotype families. Weight 2: alone they are ordinary words ("money", "media"),
  // so a post reaches the print threshold (3) only when it also mentions Jews.
  money:      { label: 'כסף ובנקאים',       weight: 2, color: '#c2701f' },
  control:    { label: 'שליטה בעולם',       weight: 2, color: '#c2501f' },
  conspiracy: { label: 'קונספירציה',        weight: 2, color: '#a8401a' },
  dehuman:    { label: 'דה-הומניזציה',      weight: 3, color: '#8e1020' },
  // Political words. Alone they are NOT antisemitism (weight 1-2): they label the category,
  // and push a post over the threshold only together with other signals.
  zionism:    { label: 'ציונות',            weight: 2, color: '#b5651d' },
  israel:     { label: 'ישראל, עזה וצה"ל',  weight: 1, color: '#9c6b30' },
  violence:   { label: 'אלימות',            weight: 2, color: '#9e0f1e' },
};

// Each entry: { t: term or regex source, re: true if t is a regex, w: optional weight override, mask: hide term on receipt }
export const LEXICON = {
  mention: [
    // en
    { t: 'jew' }, { t: 'jews' }, { t: 'jewish' }, { t: 'judaism' }, { t: 'rabbi' }, { t: 'synagogue' },
    // fr
    { t: 'juif' }, { t: 'juifs' }, { t: 'juive' }, { t: 'juives' },
    // de
    { t: 'jude' }, { t: 'juden' }, { t: 'jüdin' }, { t: 'jüdisch\\p{L}*', re: true },
    // es / pt / it
    { t: 'judío' }, { t: 'judíos' }, { t: 'judía' }, { t: 'judías' },
    { t: 'judeu' }, { t: 'judeus' }, { t: 'ebreo' }, { t: 'ebrei' }, { t: 'ebrea' },
    // ru
    { t: 'еврей' }, { t: 'евреи' }, { t: 'евреев' },
    // ar
    { t: 'يهود' }, { t: 'اليهود' }, { t: 'يهودي' },
    // he (common prefixes are handled automatically)
    { t: 'יהודי' }, { t: 'יהודים' }, { t: 'יהודיה' }, { t: 'יהדות' },
  ],

  discourse: [
    { t: 'antisemitism' }, { t: 'anti-semitism' }, { t: 'antisemitic' }, { t: 'anti-semitic' },
    { t: 'antisémitisme' }, { t: 'antisemitismus' }, { t: 'antisemitismo' },
    { t: 'אנטישמיות' }, { t: 'אנטישמי' },
  ],

  contested: [],

  zionism: [
    { t: 'zionist entity', w: 3 },
    { t: 'zionists?', re: true }, { t: 'zionism' }, { t: 'zios?', re: true, w: 3 },
    { t: 'sionistes?', re: true }, { t: 'sionistas?', re: true }, { t: 'zionisten' },
    { t: 'ציוני' }, { t: 'ציונים' }, { t: 'ציונות' },
    { t: 'صهيوني' }, { t: 'الصهاينة' },
  ],

  israel: [
    { t: 'israel' }, { t: 'israeli' }, { t: 'israelis' }, { t: 'israël' }, { t: 'israele' },
    { t: 'idf' }, { t: 'israel defense forces' }, { t: 'gaza' }, { t: 'west bank' },
    { t: 'settlers?', re: true }, { t: 'occupation' }, { t: 'apartheid' }, { t: 'netanyahu' },
    { t: 'genocide', w: 2 },
    { t: 'ישראל' }, { t: 'עזה' }, { t: 'צה"ל' }, { t: 'צהל' },
    { t: 'إسرائيل' }, { t: 'غزة' },
  ],

  violence: [
    { t: 'gas the', w: 4 }, { t: 'gas chambers?', re: true, w: 3 }, { t: 'ovens?', re: true },
    { t: 'final solution', w: 4 }, { t: 'hitler was right', w: 4 }, { t: 'death to', w: 3 },
    { t: 'exterminat\\p{L}*', re: true, w: 3 }, { t: 'should (?:all )?die', re: true, w: 3 },
    { t: 'kill(?:s|ed|ing)?', re: true }, { t: 'burn(?:s|ed|ing)?', re: true },
    { t: 'pogroms?', re: true }, { t: 'massacres?', re: true }, { t: '1488', w: 3 },
    { t: 'טבח' }, { t: 'פוגרום' },
  ],

  trope: [
    { t: 'zog' },
    { t: '\\(\\(\\(\\s*[^()]{1,40}\\s*\\)\\)\\)', re: true },        // ADL "Echo"
    { t: 'the goyim know' }, { t: 'goyim know' },
    { t: 'six gorillion' }, { t: '6 gorillion' },
    { t: 'muh holocaust' },
    { t: 'jews will not replace us' }, { t: 'ywnru' },
    { t: 'tkd', w: 2 },                                              // ambiguous abbreviation
    { t: 'synagogue of satan' },
    { t: 'jewish question' },
    { t: 'happy merchant' },
    { t: 'khazarian' }, { t: 'khazar', w: 2 },
    { t: 'rothschilds', w: 2 }, { t: 'rothschild', w: 1 },           // also a real surname: low weight
    { t: 'jews control\\p{L}*', re: true },
    { t: 'jewish lobby' },
  ],

  denial: [
    { t: 'holohoax' },
    { t: 'holocaust hoax' }, { t: 'holocaust lie' }, { t: 'holocaust never happened' },
    { t: 'six million lie' }, { t: '6 million lie' },
  ],

  money: [
    { t: '(?:jewish|jew)\\s+(?:bank\\p{L}*|money|gold|greed|financ\\p{L}*)', re: true, w: 3 },
    { t: 'bank\\p{L}*', re: true }, { t: 'money' }, { t: 'greed\\p{L}*', re: true }, { t: 'usur\\p{L}*', re: true },
    { t: 'shekels?', re: true }, { t: 'financiers?', re: true }, { t: 'soros', w: 1 },
  ],
  control: [
    { t: '(?:jews|jewish)\\s+(?:control|own|run)\\p{L}*', re: true, w: 3 },
    { t: 'control\\p{L}*', re: true }, { t: 'media' }, { t: 'hollywood' }, { t: 'puppets?', re: true },
    { t: 'globalists?', re: true }, { t: 'nwo' }, { t: 'new world order' }, { t: 'run the world' }, { t: 'own the world' },
  ],
  conspiracy: [
    { t: 'conspira\\p{L}*', re: true }, { t: 'agenda' }, { t: 'white genocide' }, { t: 'great replacement' },
    { t: 'replace(?:ment|d)?', re: true }, { t: 'cabal' }, { t: 'behind it' },
  ],
  dehuman: [
    { t: 'parasit\\p{L}*', re: true }, { t: 'vermin' }, { t: 'rats' }, { t: 'subhumans?', re: true },
    { t: 'cockroach\\p{L}*', re: true }, { t: 'disease' }, { t: 'cancer' },
  ],

  slur: [
    { t: 'kike', mask: true }, { t: 'kikes', mask: true },
    { t: 'heeb', mask: true }, { t: 'heebs', mask: true },
    { t: 'hymie', mask: true },
    { t: 'yid', w: 2, mask: true }, { t: 'yids', w: 2, mask: true },  // also football-fan usage: lower weight
    { t: 'zionazi', mask: true }, { t: 'zionazis', mask: true },
    { t: 'жид', mask: true }, { t: 'жиды', mask: true },
  ],
};
