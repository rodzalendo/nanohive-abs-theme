#!/usr/bin/env node
/* ABS's own words that our code borrows ("Read", "Publisher", ...), taken from the ABS 3
   client's locale files and frozen in build3/abs-strings.json, which build.js reads:
     node build3/abs-strings.js <abs source>/client/src/locales
   FILL holds what ABS itself has not translated yet, plus one wrong ABS word. */
const fs = require('fs'), path = require('path');
const dir = process.argv[2], FILE = { en: 'en-us', pt: 'pt-br', vi: 'vi-vn', zh: 'zh-cn' };
const LANGS = fs.readdirSync(path.join(__dirname, '../theme3/i18n')).map((f) => f.slice(0, -3));
const KEYS = ('ButtonPrevious ButtonNext ButtonRemoveFromContinueReading ButtonRemoveFromContinueListening ButtonCancel ButtonRead ' +
  'LabelCover LabelDescription LabelAuthor LabelNarrator LabelSeries LabelGenres LabelTags LabelPublishYear LabelPublisher LabelLanguage LabelSubtitle LabelChapters ' +
  'LabelTracksSingleTrack LabelTracksMultiTrack LabelTracksNone LabelTracks HeaderYourStats ' +
  'LabelRecentlyAdded LabelContinueSeries LabelListenAgain LabelDiscover LabelNewestAuthors').split(' ');
// the search's section names; what ABS lacks is in MORE, not in FILL
const SEARCH = ['LabelNarrators', 'LabelEpisodes', 'LabelCollections', 'LabelPlaylists'];
// in KEYS order, used only where ABS has nothing
const FILL = {
  eu: 'Aurrekoa|Hurrengoa|Kendu Irakurtzen jarraitu ataletik|Kendu Entzuten jarraitu ataletik|Utzi|Irakurri|Azala|Deskribapena|Egilea|Narratzailea|Saila|Generoak|Etiketak|Argitaratze-urtea|Argitaletxea|Hizkuntza|Azpititulua|Kapituluak|Pista bakarra|Hainbat pista|Pistarik ez|Pistak|Zure estatistikak|Duela gutxi gehituak|Jarraitu seriea|Entzun berriro|Aurkitu|Egile berrienak',
  is: 'Fyrri|Næsta|Fjarlægja úr Halda áfram að lesa|Fjarlægja úr Halda áfram að hlusta|Hætta við|Lesa|Kápa|Lýsing|Höfundur|Lesari|Sería|Flokkar|Merki|Útgáfuár|Útgefandi|Tungumál|Undirtitill|Kaflar|Ein skrá|Margar skrár|Engar skrár|Skrár|Tölfræðin þín|Nýlega bætt við|Halda áfram með seríu|Hlusta aftur|Uppgötva|Nýjustu höfundar',
  fa: 'قبلی|بعدی|حذف از ادامهٔ خواندن|حذف از ادامهٔ شنیدن|لغو|خواندن|جلد|توضیحات|نویسنده|راوی|مجموعه|ژانرها|برچسب‌ها|سال انتشار|ناشر|زبان|زیرعنوان|فصل‌ها|تک‌قطعه|چندقطعه|بدون قطعه|قطعه‌ها|آمار شما|به‌تازگی افزوده‌شده|ادامهٔ مجموعه|دوباره گوش کن|کشف|جدیدترین نویسندگان',
  gu: '-|-|-|-|-|-|કવર|વર્ણન|લેખક|વાચક|શ્રેણી|પ્રકારો|ટૅગ|પ્રકાશન વર્ષ|પ્રકાશક|ભાષા|ઉપશીર્ષક|પ્રકરણો|એક ટ્રૅક|ઘણા ટ્રૅક|કોઈ ટ્રૅક નથી|ટ્રૅક|તમારા આંકડા|તાજેતરમાં ઉમેરાયેલ|શ્રેણી ચાલુ રાખો|ફરી સાંભળો|શોધો|નવીનતમ લેખકો',
  hi: '-|-|-|-|-|-|कवर|विवरण|लेखक|वाचक|शृंखला|विधाएँ|टैग|प्रकाशन वर्ष|प्रकाशक|भाषा|उपशीर्षक|अध्याय|एक ट्रैक|कई ट्रैक|कोई ट्रैक नहीं|ट्रैक|आपके आँकड़े|हाल में जोड़े गए|श्रृंखला जारी रखें|फिर से सुनें|खोजें|नवीनतम लेखक',
  lv: 'Iepriekšējais|Nākamais|Noņemt no Turpināt lasīt|Noņemt no Turpināt klausīties|Atcelt|Lasīt|Vāks|Apraksts|Autors|Lasītājs|Sērija|Žanri|Birkas|Izdošanas gads|Izdevējs|Valoda|Apakšvirsraksts|Nodaļas|Viens celiņš|Vairāki celiņi|Nav celiņu|Celiņi|Tava statistika|Nesen pievienots|Turpināt sēriju|Klausīties vēlreiz|Atklāt|Jaunākie autori',
  el: '-|-|-|-|-|-|-|-|-|-|-|-|Ετικέτες|-|Εκδότης|-|Υπότιτλος|-|Ένα κομμάτι|Πολλά κομμάτια|Χωρίς κομμάτια|-|-|-|-|-|-|-',
  ro: '-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|Subtitlu|-|O singură pistă|Mai multe piste|Fără piste|-|-|-|-|-|-|-',
  lt: '-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|Nėra takelių|-|-|-|-|-|-|-',
  vi: '-|-|-|-|-|-|-|-|Tác giả|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-|-'
};
// ABS says "already read" here
const FIX = { hi: { ButtonRead: 'पढ़ें' } };
const MORE = {
  eu: 'Narratzaileak|Atalak|Bildumak|Erreprodukzio-zerrendak', fa: 'راویان|قسمت‌ها|مجموعه‌ها|فهرست‌های پخش', gu: 'વર્ણનકારો|એપિસોડ્સ|સંગ્રહો|પ્લેલિસ્ટ્સ',
  hi: 'वाचक|एपिसोड|संग्रह|प्लेलिस्ट', is: 'Lesarar|Þættir|Söfn|Spilunarlistar', lv: 'Diktori|Epizodes|Kolekcijas|Atskaņošanas saraksti',
  el: '-|Επεισόδια|-|Λίστες αναπαραγωγής', et: '-|Episoodid|-|-', lt: '-|Epizodai|-|-', vi: '-|Tập|-|-'
};
const out = {}, bad = [];
LANGS.forEach((l) => {
  const t = JSON.parse(fs.readFileSync(path.join(dir, (FILE[l] || l) + '.json'), 'utf8')), f = (FILL[l] || '').split('|');
  if (FILL[l] && f.length !== KEYS.length) throw new Error(l + ': ' + f.length);
  out[l] = {};
  KEYS.forEach((k, i) => {
    const v = (FIX[l] && FIX[l][k]) || t[k] || (f[i] !== '-' && f[i]);
    if (v) out[l]['abs_' + k] = v; else bad.push(l + ':' + k);
  });
  SEARCH.forEach((k, i) => {
    const m = (MORE[l] || '').split('|')[i], v = (m && m !== '-' && m) || t[k];
    if (v) out[l]['abs_' + k] = v; else bad.push(l + ':' + k);
  });
});
if (bad.length) throw new Error('no word for ' + bad.join(' '));
fs.writeFileSync(path.join(__dirname, 'abs-strings.json'), JSON.stringify(out, null, 1) + '\n');
console.log(KEYS.length + ' words in ' + LANGS.length + ' languages');
