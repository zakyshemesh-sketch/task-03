// The QR image pool. Each slip's QR opens ONE image file, alone, from the
// United States Holocaust Memorial Museum (USHMM) Holocaust Encyclopedia.
// Images rotate inside each category, so consecutive slips show different pictures.
// Denial points to EVIDENCE, not propaganda, and never to photographs of bodies.
const I = 'https://encyclopedia.ushmm.org/images/large/';
const img = (id, label) => ({ url: I + id, label });

export const IMAGE_POOLS = {
  money: [
    img('211a4458-4a06-44fa-8f27-8d235a53a322.jpg',  'POSTER · "THE ETERNAL JEW" · MUNICH 1937'),
    img('c7a952a3-7d45-47f0-81fd-311b862a939b.jpeg', "CHILDREN'S BOOK · \"THE JEW CHEATS\" · 1936"),
    img('df606c53-4d91-477e-895a-b95330bdbb66.jpeg', 'BOOK · "THE INTERNATIONAL JEW" · DEARBORN 1920'),
    img('2b450bc6-dd84-4463-b4b3-8d281995daed.jpeg', 'BOYCOTT POSTERS GO UP · GERMANY 1933'),
    img('1d366e83-ddca-4213-9562-4b52d6c4a4af.jpeg', '"DON\'T BUY FROM JEWS" · BERLIN 1933'),
    img('21fc891b-d530-4dcb-ba5e-cf86eb7418ae.jpeg', 'GOEBBELS AT THE BOYCOTT RALLY · BERLIN 1933'),
  ],
  control: [
    img('9fbd30a4-4d90-4de1-aa50-e1fd01ee0818.jpeg', 'POSTER · "BEHIND THE ENEMY POWERS: THE JEW"'),
    img('400b5cd0-62f3-4136-974c-f540f1146e4f.jpeg', 'CARTOON · THE OCTOPUS · GERMANY, WWII'),
    img('a7b0b02d-f949-4d84-898e-310f7b5423a3.jpg',  'BOOK · "THE INTERNATIONAL JEW" · LEIPZIG 1922'),
    img('ae0efaae-f77d-4d10-b23f-b05ef96fa532.jpg',  'POSTER · OCCUPIED POLAND · 1941'),
  ],
  conspiracy: [
    img('0b3ef9e3-c6d2-4c4f-a5ff-a926aafa8a75.jpeg', 'THE PROTOCOLS · FIRST GERMAN EDITION · 1920'),
    img('a83d93b7-7bad-4419-bbb0-2bb4367fa1ef.jpeg', 'THE PROTOCOLS · "THE JEWISH PERIL" · LONDON 1920'),
    img('9ca8c04f-617f-4380-9b37-1b890380aa56.jpeg', 'THE PROTOCOLS · FRENCH EDITION · PARIS 1920'),
    img('8b8f6b09-d249-4dc8-be7d-947e4bea67d4.jpg',  'THE PROTOCOLS · ROSENBERG COMMENTARY · 1933'),
    img('2aa2e00c-57f3-4db0-9138-94540d26bb80.jpg',  'THE PROTOCOLS · THE SNAKE'),
    img('1159d442-0822-4d47-a342-5c8671f1e64b.jpeg', '"A CRUEL AND TERRIBLE LIE" · NEW YORK 1921'),
  ],
  zionism: [
    img('beef8f36-b71e-43cf-87f5-0813b81b3c26.jpeg', 'THE PROTOCOLS · DAMASCUS 2005'),
    img('9732b352-3387-4b03-81ac-3f25e4bf71a0.jpg',  'THE PROTOCOLS · BEIRUT 1996'),
    img('c96925dc-bf1a-4d27-bda5-f692c4914996.jpeg', 'THE PROTOCOLS · KARACHI 1969'),
  ],
  denial: [
    img('e68b60b8-a57c-4e41-92c1-abb889060e00.jpeg', 'A SURVIVOR TESTIFIES · OHRDRUF 1945'),
    img('b1bebb35-1e53-4a1a-b185-8c800c0bd8e3.jpeg', 'ZYKLON B PELLETS · MAJDANEK 1944'),
    img('fa833e5e-1cdc-4288-acc4-35947845b98a.jpeg', "THE VICTIMS' SHOES · FLOSSENBURG 1945"),
    img('1144e26b-94cd-47a2-9b17-ca09c4dc116a.jpg',  "PRISONERS' VALUABLES · BUCHENWALD 1945"),
    img('0bbfdaca-ef0e-4bf3-afdc-250a30f35f8c.jpeg', 'THE GATE · AUSCHWITZ-BIRKENAU'),
    img('b0c33a6f-ea68-4dd1-bbc4-d79da6aac694.jpeg', 'DEPORTATION · LODZ GHETTO TO CHELMNO'),
  ],
  trope: [
    img('942a0224-7255-42a3-af98-b06aa39a24a7.jpeg', 'DER STURMER WINDOW · DANZIG 1939'),
    img('f81c4285-b2bf-41d8-a3fd-5f716e532253.jpeg', 'BOYS READ DER STURMER · DRESDEN 1937'),
    img('21168f2c-61a8-4033-8b72-6662080a15b7.jpeg', 'DER STURMER DISPLAY BOX · BERLIN 1930s'),
    img('5a2a96e0-5165-4ef3-84df-9f640b678710.jpeg', 'COVER · "THE POISONOUS MUSHROOM"'),
    img('210814de-ec41-40ba-ba56-50a5cac28c58.jpg',  'PAGE · "THE POISONOUS MUSHROOM"'),
    img('8a28a347-88c2-4d45-8b53-453cc5dbee78.jpeg', 'CHILDREN READ "THE POISONOUS MUSHROOM"'),
    img('819204a5-7c39-427e-8da4-2d541ed357fe.jpeg', "CHILDREN'S BOOK · THE FOX · NUREMBERG 1936"),
    img('685169b0-f7a7-40c6-a596-d9b594cc901f.jpeg', '"THE ETERNAL JEW" EXHIBITION · MUNICH 1937'),
  ],
  slur: [
    img('892d0a1c-9575-4f84-9fba-2288e115581d.jpeg', 'GRAFFITI ON A JEWISH CAFE · VIENNA 1938'),
    img('fb073ba3-0bf1-4d21-8e5c-de7536cae681.jpeg', 'SA GUARD A JEWISH SHOP · VIENNA 1938'),
    img('f49866be-9080-47ba-847d-863c89671e40.jpg',  'HANDBILLS AND STICKERS · GERMANY 1919'),
  ],
  dehuman: [
    img('e64e0dd4-1428-45e3-b5e6-a5c55717f09d.jpeg', 'DER STURMER · NUREMBERG EVIDENCE · 1939'),
    img('fe74a511-a242-4f23-aec8-ed748f1a0635.jpeg', 'BENCH "ONLY FOR JEWS" · AUSTRIA 1938'),
    img('c6d676fb-8490-495a-b65d-3ecbd99644b1.jpeg', 'PHONE BOOTH · NO JEWS · MUNICH 1942'),
    img('5ef4f207-ae38-401c-9caf-898e8b120361.jpeg', 'TOWN SIGN · GERMANS ONLY · HERSBRUCK 1935'),
    img('99863e0f-7508-4d2f-8130-753d6711d11d.jpeg', 'ROAD SIGN · JEWS NOT WELCOME · 1935'),
    img('73ee52d1-1854-4264-8250-779c6e9d3756.jpeg', 'STREET SIGN · BAVARIA 1937'),
    img('bd403e7d-1d90-465e-8ba4-20c2cc7b8369.jpeg', 'RESTAURANT · NO JEWS · VIENNA 1938'),
    img('61f66bb0-9db6-4402-af9e-b2fb46e0eb52.jpeg', 'SCHOOL PRIMER · "JEWS UNWELCOME" · 1936'),
  ],
  violence: [
    img('baff7ee2-e02f-4578-9f26-fd5ca907adb9.jpeg', 'JEWISH CEMETERY WALL · BERLIN 1938'),
    img('8b9b261a-a007-49ec-9891-3fe22dfcb560.jpeg', 'STREICHER ON TRIAL · NUREMBERG'),
    img('e64e0dd4-1428-45e3-b5e6-a5c55717f09d.jpeg', 'DER STURMER · NUREMBERG EVIDENCE · 1939'),
  ],
};
IMAGE_POOLS.mention = IMAGE_POOLS.money;
IMAGE_POOLS.israel = IMAGE_POOLS.zionism;

export const IMAGE_COUNT = new Set(Object.values(IMAGE_POOLS).flat().map(x => x.url)).size;

// n = the slip number, so consecutive slips of one category get different images
export function imageFor(tier, n = 0) {
  const pool = IMAGE_POOLS[tier] || IMAGE_POOLS.money;
  return pool[((n % pool.length) + pool.length) % pool.length];
}
