# Kräuterliste – Design

Abgeleitet von der Strichliste (klemonde1978/strichliste), als eigene App mit eigenem Link.
Mit dem Nutzer abgestimmt am 2026-12-06.

## Wozu
Wie die Strichliste: schnell zählen, übers Jahr auswerten, ohne Bewertung, Daten nur auf dem Handy.
Zusätzlich sollen Zigaretten gezählt werden – getrennt vom Alkohol.

## Was der Nutzer festgelegt hat
- Eigene App-Version mit eigenem Link.
- Standardgetränk: Kräuterschnaps; Größe und Vol-% einstellbar; das Standardgetränk selbst ist wählbar.
- Zwei Zigarettensorten: **braun** und **grün**, je ein Farbknopf, getrennt gezählt.
- Jahresauswertung: wie viele Zigaretten wann, genauso wie beim Alkohol.
- Salbeigrünes, naturnahes Layout statt Biergelb.

## Entscheidungen (meine Calls, korrigierbar)
- Name „Kräuterliste“, Link `klemonde1978.github.io/kraeuterliste/`.
- Kräuterschnaps-Vorgabe 2 cl / 35 % (zusätzlich 4 cl). Weitere Getränke wie in der Strichliste.
- Zigaretten sind Einträge mit `kind: 'smoke'`, `smokeId`, `ml = 0`, `abv = 0` im selben Speicher;
  sie zählen nie als Getränk, Liter oder Gramm.
- Jahr: Umschalter **Alkohol | Zigaretten**. Zigaretten-Kalenderstufen 0 · 1–3 · 4–7 · 8–12 · 13+.
- Verlauf: Woche zählt nur Getränke; Tagesliste zeigt Zigaretten mit Farbpunkt; Zigaretten-Einträge
  lassen sich in Zeit ändern und löschen.
- Eigene Datenbank (`kraeuterliste`) und eigener Cache-Name: beide Apps liegen unter derselben
  Adresse und dürfen sich nicht gegenseitig stören.
- Die Biersorten der Strichliste entfallen hier; stattdessen das wählbare Standardgetränk.
