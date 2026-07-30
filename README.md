# ClipFair

ClipFair ist eine deutschsprachige, mobile-first Mehrbenutzer-Web-App für faire
TikTok-Aufnahmesessions in privaten Gruppen.

Alle aktiven Gruppenmitglieder sind funktional gleichberechtigt. Persönliche
Clips bleiben unter persönlicher Kontrolle; Änderungen mit Auswirkungen auf die
gesamte Gruppe werden gemeinsam bestätigt.

## Funktionsumfang

- Registrierung, Login und Logout mit E-Mail und Passwort
- sichere Datenbank-Sessions und HttpOnly-Cookies über Better Auth
- private Gruppen per sicher gespeichertem Gruppencode oder begrenztem
  Einladungslink
- vollständiger Gruppen-Kontext in URLs (`/g/[slug]/…`) und serverseitige
  Mandantentrennung
- echte Mitglieder statt manuell angelegter Personen
- 27 unabhängige Spielkopien je neu erstellter Gruppe
- faire, dauerhaft gespeicherte Clip-Zuteilung je Runde
- expliziter Session-Start mit anschließender Struktursperre
- ausschließlich eigene Clipdaten bearbeitbar
- Ersatzclips für verworfene Aufnahmen
- teilnahmebezogene Gruppenfairness
- unveränderliches Aktivitätsprotokoll
- gemeinsame Bestätigung kritischer Aktionen
- gruppenbezogener JSON-Export

## Technischer Aufbau

- Next.js 16 App Router, React 19 und TypeScript
- Prisma 6
- SQLite für die unkomplizierte lokale Entwicklung
- separates PostgreSQL-Schema und Initialmigration für Produktion
- Better Auth mit E-Mail/Passwort, Datenbank-Sessions und Datenbank-Rate-Limit
- Zod für serverseitige Eingabevalidierung
- Vitest für Domain- und Integrationsprüfungen

Autorisierung findet in `lib/authz.ts` nahe an jedem Datenzugriff statt. Jede
gruppenbezogene Route prüft Anmeldung, aktive Mitgliedschaft, Gruppenzugehörigkeit
des Datensatzes und die konkrete Änderungsberechtigung. Eine Gruppen-ID aus dem
Browser allein gilt nie als Berechtigungsnachweis.

## Lokale Entwicklung

Voraussetzungen: Node.js 20.9+ und npm 10+.

```powershell
npm install
Copy-Item .env.example .env
npm run db:deploy
npm run db:seed
npm run dev
```

Danach ist ClipFair unter [http://localhost:3000](http://localhost:3000)
erreichbar. Die erste Seite ist die Anmeldung; nach der Registrierung folgt die
Gruppenübersicht.

Die Werte für `BETTER_AUTH_SECRET` und `GROUP_CODE_ENCRYPTION_KEY` müssen
unterschiedliche, zufällige Geheimnisse sein. Die im Beispiel enthaltenen
Platzhalter dürfen nicht öffentlich eingesetzt werden. Ohne gesetzte Secrets
verwendet die App ausschließlich in lokaler Nicht-Produktionsumgebung klar
gekennzeichnete Entwicklungswerte.

## Datenbank und Migrationen

Lokale SQLite-Befehle:

```powershell
npm run db:generate
npm run db:deploy
npm run db:seed
npm run db:status
```

Das Seed legt idempotent exakt 27 `GameTemplate`-Datensätze an. Es erzeugt keine
Konten, Mitglieder, Gruppen, Sessions oder Clips.

Die Migration `20260730120000_accounts_groups` übernimmt das bisherige Modell
verlustfrei in die historische Gruppe `clipfair-bestand`:

- bisherige Personen werden historische Mitgliedschaften,
- Spiel-IDs, Session-IDs und Clip-IDs bleiben erhalten,
- Session-Teilnahmen, Clip-Zuteilungen und Ersatzbeziehungen bleiben verknüpft,
- kontolose historische Personen sind keine aktiven Abstimmenden.

Nach Registrierung eines Kontos kann die Bestandsgruppe einmalig und bewusst
zugeordnet werden:

```powershell
$env:LEGACY_CLAIM_EMAIL="konto@example.com"
npm run db:legacy:claim
```

Das Skript gibt keine Gruppencodes aus. Nach der Zuordnung ist der Code nur
angemeldet in den Gruppeneinstellungen sichtbar.

## PostgreSQL in Produktion

Für Produktion wird `prisma/postgresql/schema.prisma` mit der zugehörigen
Initialmigration verwendet. `DATABASE_URL` muss eine PostgreSQL-Verbindung sein.

```powershell
npm run db:prod:generate
npm run db:prod:deploy
npm run db:prod:seed
npm run build
npm start
```

Erforderliche Produktionsvariablen:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
BETTER_AUTH_URL="https://clipfair.example"
BETTER_AUTH_SECRET="<zufälliges Secret>"
GROUP_CODE_ENCRYPTION_KEY="<anderes zufälliges Secret>"
NODE_ENV="production"
```

Migrationen, Seed und Build sollten im Deployment in dieser Reihenfolge laufen.
Backups, TLS, Datenbank-Pooling und Secret-Rotation gehören in die
Hosting-Infrastruktur.

## Gemeinschaftsfreigaben

Offene Anfragen laufen nach 72 Stunden ab. Die anfragende Person bestätigt
automatisch. Es zählen nur unterschiedliche, zum Ausführungszeitpunkt aktive
Mitglieder:

- 1 aktives Mitglied: 1 Bestätigung
- 2 aktive Mitglieder: 2 Bestätigungen
- ab 3 aktiven Mitgliedern: 2 Bestätigungen

Bei einer erzwungenen Entfernung ist die betroffene Person ausdrücklich nicht
bestätigungsberechtigt. Der Schwellenwert wird deshalb aus den übrigen aktiven
Mitgliedern berechnet: eine übrige Person genügt allein, bei mindestens zwei
übrigen Personen werden zwei Bestätigungen verlangt. Die betroffene Person kann
ihre eigene Entfernung weder beantragen noch bestätigen. Alle Ausführungen
geschehen atomar in einer Datenbanktransaktion.

## Qualitätsprüfungen

```powershell
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Die Integrationstests prüfen unter anderem Account-Erstellung und Login,
Zugriffsschutz, mehrere Gruppen pro Nutzer, Codes und Rate-Limit,
Einladungsgrenzen, Cross-Group-IDOR, gleiche Gruppenrechte, persönliche
Clip-Kontrolle, Session-Sperre, Ersatzclips, historische Mitgliedschaften,
teilnahmebezogene Fairness und Gemeinschaftsfreigaben.

## Bewusste Grenzen

- keine automatische E-Mail-Verifizierung oder Passwort-zurücksetzen-Mail;
  das Auth-Modell enthält bereits Verifizierungsdatensätze und kann erweitert
  werden
- keine echten Video-Uploads oder automatische TikTok-Veröffentlichung
- kein Import des JSON-Exports, um unkontrolliertes Überschreiben zu vermeiden
- kein Push- oder E-Mail-Versand für offene Gemeinschaftsanfragen

`node_modules`, `.next`, lokale Datenbanken, echte `.env`-Dateien,
Build-Artefakte und temporäre Dateien sind über `.gitignore` ausgeschlossen.
