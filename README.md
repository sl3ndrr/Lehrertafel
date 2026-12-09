
# Tafelzeit

Tafelzeit ist eine kostenlose digitale Tafel für den Klassenraum. Beim Öffnen erscheint die Uhr mit dem heutigen Datum. Über **Werkzeuge öffnen** erreichst du den visuellen Timer, die Auftragsanzeige, Lose & Gruppen und die Linksammlung.

[Tafelzeit öffnen](https://sl3ndrr.github.io/Lehrertafel/)

## Im Unterricht

- **Visueller Timer.** Dauer einstellen und starten. Während du ein anderes Werkzeug verwendest, läuft der Timer weiter. Der Gong ist beim Öffnen ausgeschaltet.
- **Auftragsanzeige.** Text und Sozialform wählen und **Auftrag anzeigen** drücken. Lange Texte haben mehrere Seiten. Du kannst mit den Pfeiltasten oder den Blätter-Buttons wechseln.
- **Lose & Gruppen.** Namen eingeben oder eine UTF-8-Textdatei importieren, jeweils mit einem Namen pro Zeile. Markiere abwesende Kinder mit dem Anwesenheitsbutton. Für Gruppen kannst du den Vorschlag übernehmen oder jede Größe einzeln bearbeiten. Mit **Ergebnis anzeigen** rufst du eine vorhandene Ziehung wieder auf.
- **Linksammlung.** Ein Klick öffnet den gewählten Unterrichtslink in einem neuen Tab.

Über **Zur Bearbeitung** oder **Escape** gelangst du aus der Projektion zurück. Im Vollbild kann der Browser den ersten Druck auf **Escape** abfangen, um das Vollbild zu schließen.

## Datenschutz

Klassenlisten, Anwesenheit, Aufträge, Timer und Ziehungen bleiben im Arbeitsspeicher des aktuellen Tabs. Beim Neuladen werden sie gelöscht. Mit **Exportieren** kannst du alle Namen als Textdatei sichern, einschließlich der heute Abwesenden. Die Textdatei enthält je Zeile einen Namen. Nur die manuelle Farbwahl wird dauerhaft im Browser gespeichert. Die Anwendung läuft ohne Konto und Tracking. Schriften, Symbole und Gong werden mit der Website ausgeliefert. Unterrichtslinks werden erst beim Öffnen aufgerufen.

## Unterrichtslinks auf GitHub pflegen

1. Öffne [data/links.json auf GitHub](https://github.com/sl3ndrr/Lehrertafel/blob/main/data/links.json) und klicke auf das Stiftsymbol **Edit this file**. Dazu brauchst du Schreibzugriff auf das Repository.
2. Kopiere einen vorhandenen Block vollständig von seiner öffnenden bis zur schließenden geschweiften Klammer. Füge ihn an der Stelle ein, an der die Karte erscheinen soll.
3. Setze zwischen zwei Blöcken jeweils ein Komma. Nach dem letzten Block steht kein Komma. Die erste und letzte eckige Klammer gehören zur Datei.
4. Ändere die vier Werte in Anführungszeichen. `titel` ist der Kartenname, `emoji` das Symbol, `beschreibung` ein kurzer Text auf einer Zeile und `url` die vollständige Adresse mit `https://` oder `http://`.

```json
{
  "titel": "Die Maus",
  "emoji": "🐭",
  "beschreibung": "Sachgeschichten zum gemeinsamen Entdecken.",
  "url": "https://www.wdrmaus.de/"
}
```

5. Klicke **Commit changes**. Sobald die Änderung auf `main` liegt und der Durchlauf unter **Actions** erfolgreich ist, erscheint die neue Karte. Bei einem Fehler nennt die Build-Meldung den Eintrag und das betroffene Feld. Die vorhandene Website bleibt online.

## Lokal starten und testen

Verwende Node.js 24 LTS und npm.

```sh
npm ci
npm run dev
```

Öffne anschließend [localhost:5173/Lehrertafel/](http://localhost:5173/Lehrertafel/). Der Produktionsbuild landet in `dist/`.

```sh
npm run validate
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Die Browser-Tests starten die Vorschau des Produktionsbuilds. Mit `npm run preview` kannst du die Website selbst unter [localhost:4173/Lehrertafel/](http://localhost:4173/Lehrertafel/) prüfen.

## GitHub Pages einrichten

Wähle im Repository unter [Settings → Pages](https://github.com/sl3ndrr/Lehrertafel/settings/pages) bei **Build and deployment → Source** den Eintrag **GitHub Actions**. Der vorhandene Workflow `.github/workflows/pages.yml` prüft die Links, baut die Website, führt Tests aus und veröffentlicht nach einem erfolgreichen Durchlauf auf `main`. Für die erste Veröffentlichung kannst du den Workflow unter [Actions](https://github.com/sl3ndrr/Lehrertafel/actions/workflows/pages.yml) auf `main` manuell starten. Die Vite-Konfiguration setzt den Veröffentlichungspfad auf `/Lehrertafel/`.

## Werkzeug hinzufügen

1. Lege unter `src/tools/` ein Modul an und exportiere eine Funktion, die einen `ToolContext` entgegennimmt. Sie erhält Bereiche für die Bearbeitung und die Projektion sowie `present(opener)` und `openTool(id)`.
2. Trage ID, Titel, Kurzbezeichnung, Beschreibung, Symbol, Akzent und die Funktion in `src/app/tool-registry.ts` ein. Menü und Navigationsleiste entstehen automatisch.
3. Halte den Zustand in der Modulfunktion. Die Shell ruft sie beim ersten Öffnen auf und behält die Ansicht beim Werkzeugwechsel im Speicher. Wiederverwendbare Schaltflächen, Dialoge und Seitensteuerungen liegen unter `src/shared/ui/`, die Gestaltungsvorgaben unter `src/shared/styles/`.

Outfit und Inter werden über Fontsource unter der SIL Open Font License mitgeliefert. Die Lizenztexte liegen unter [public/licenses](public/licenses/).

## Mitwirkende

Die erste Version von Tafelzeit wurde mit [OpenAI Codex](https://github.com/codex) umgesetzt.
