// SPL-Theorie (Segelflug): neun Fächer mit Prüfungsumfang und die Fragen dazu.
// SPL_FAECHER: Kürzel -> [Name, Prüfungsfragen, Prüfungsminuten]. Umfang laut Infoblatt der Regierungspräsidien Baden-Württemberg.
const SPL_FAECHER={LR:["Luftrecht",20,40],ML:["Menschliches Leistungsvermögen",12,24],ME:["Meteorologie",20,40],KO:["Kommunikation",12,24],GF:["Grundlagen des Fluges",12,24],BV:["Betriebliche Verfahren",12,24],FP:["Flugleistung und Flugplanung",12,24],LK:["Allgemeine Luftfahrzeugkunde",12,24],NA:["Navigation",20,60]};
const SPL_STAND=""; // Herausgeber und Ausgabe des Katalogs, erscheint in der App
// Je Frage: [Nummer im Katalog, Fach, Frage, richtige Antwort, falsche Antworten ...]. Die Nummer nie ändern, daran hängt der Lernstand.
// Leer, solange keine Erlaubnis des Herausgebers vorliegt. Die App zeigt dann nur den Hinweis, dass die Fragen folgen.
const SPL_FRAGEN=[];
const SPL_ERKLAERUNG={}; // Nummer -> eigene Erklärung
