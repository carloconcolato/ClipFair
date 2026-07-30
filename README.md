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
- echte Mitglieder mit optionalem TikTok-Namen
- ein eigener, bearbeitbarer Spielekatalog je Gruppe, basierend auf 27 Vorlagen
- faire, dauerhaft gespeicherte Clip-Zuteilung je Runde
- expliziter Session-Start mit anschließender Struktursperre
- automatisch gespeicherte Zwischenstände und explizit beendete Sessions
- schreibgeschützte vergangene Sessions mit automatischer Archivierung nach 30 Tagen
- ausschließlich eigene Clipdaten bearbeitbar
- Ersatzclips für verworfene Aufnahmen
- teilnahmebezogene Gruppenfairness
- unveränderliches Aktivitätsprotokoll
- gemeinsame Bestätigung kritischer Aktionen
- gruppenbezogener JSON-Export zur Datensicherung

## Technischer Aufbau

- Next.js 16 App Router, React 19 und TypeScript
- Prisma 6 mit PostgreSQL und dem JavaScript-Query-Engine-Modus
- `@prisma/adapter-pg` als PostgreSQL-Treiberadapter
- Better Auth mit E-Mail/Passwort, Datenbank-Sessions und Datenbank-Rate-Limit
- Zod für serverseitige Eingabevalidierung
- Vitest für Domain- und PostgreSQL-Integrationsprüfungen

Autorisierung findet in `lib/authz.ts` nahe an jedem Datenzugriff statt. Jede
gruppenbezogene Route prüft Anmeldung, aktive Mitgliedschaft, Gruppenzugehörigkeit
des Datensatzes und die konkrete Änderungsberechtigung. Eine Gruppen-ID aus dem
Browser allein gilt nie als Berechtigungsnachweis.

## Lokale PostgreSQL-Entwicklung

Voraussetzungen: Node.js 20.9+, npm 10+ und eine lokale PostgreSQL-Instanz.
SQLite wird auch lokal nicht mehr unterstützt.

Eine lokale PostgreSQL-Instanz kann beispielsweise mit Prisma Dev gestartet
werden. Die festen Ports machen die Instanz bei späteren Starts wiederauffindbar:

```powershell
npx prisma dev --detach --name clipfair --port 51213 --db-port 51214 --shadow-db-port 51215
```

Prisma Dev zeigt anschließend eine direkte PostgreSQL-Verbindungs-URL an.
Alternativ kann eine selbst verwaltete PostgreSQL-Instanz verwendet werden.

Danach:

```powershell
npm install
Copy-Item .env.example .env
# DATABASE_URL in .env durch die lokal ausgegebene PostgreSQL-URL ersetzen.
# Zusätzlich zwei unterschiedliche lokale Secrets eintragen.
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev
```

ClipFair ist anschließend unter
[http://localhost:3000](http://localhost:3000) erreichbar. Die erste Seite ist
die Anmeldung; nach der Registrierung folgt die Gruppenübersicht.

`BETTER_AUTH_SECRET` und `GROUP_CODE_ENCRYPTION_KEY` müssen unterschiedliche,
zufällige Geheimnisse sein. Die Platzhalter aus `.env.example` dürfen nicht in
Produktion verwendet werden. Echte `.env`-Dateien werden nicht versioniert.

## Prisma und Migrationen

Es gibt nur noch ein aktives Prisma-Schema und eine Migrationshistorie:

- Schema: `prisma/schema.prisma`
- Migrationen: `prisma/migrations`
- Seed: `prisma/seed.ts`

Die wichtigsten Befehle:

```powershell
npm run db:generate
npm run db:migrate
npm run db:deploy
npm run db:status
npm run db:seed
```

`db:migrate` ist ausschließlich für die Entwicklung gedacht. In Deployment und
CI wird immer `db:deploy` verwendet. Das Seed ist idempotent und legt exakt die
27 `GameTemplate`-Datensätze an; Konten, Gruppen, Mitglieder, Sessions und Clips
werden nicht automatisch erzeugt.

Die Migration `20260730180000_initial_postgresql` wurde aus einem leeren
PostgreSQL-Schema erzeugt. Sie enthält alle Tabellen, Enums, Indizes,
Eindeutigkeitsregeln und Fremdschlüssel für Better Auth, Gruppen,
Mitgliedschaften, Spiele, Sessions, Clips, Aktivitätsprotokolle und
Bestätigungsanfragen.

Die früheren SQLite-Migrationen sind bewusst nicht Teil der aktiven
Migrationshistorie. Diese Initialmigration ist für eine leere PostgreSQL-
Datenbank bestimmt und darf nicht ungeprüft auf eine bereits befüllte Datenbank
angewendet werden. Vor der Übernahme bestehender SQLite-Daten muss die
SQLite-Datei gesichert und ein separater, einmaliger Datentransfer in eine
bereits migrierte PostgreSQL-Datenbank durchgeführt und fachlich geprüft werden.
Die Umstellung verändert oder löscht keine lokale `.env`- oder SQLite-Datei.

## Integrationstests mit PostgreSQL

Die Integrationstests akzeptieren ausschließlich eine PostgreSQL-URL. Verwende
dafür eine isolierte Testdatenbank, niemals die Entwicklungs- oder
Produktionsdatenbank:

```powershell
$env:TEST_DATABASE_URL="<PostgreSQL-URL der isolierten Testdatenbank>"
$env:DATABASE_URL=$env:TEST_DATABASE_URL
npm run db:deploy
npm run db:seed
npm test
```

Die Tests prüfen unter anderem Account-Erstellung und Login, Zugriffsschutz,
mehrere Gruppen pro Nutzer, Codes und Rate-Limit, Einladungsgrenzen,
Cross-Group-IDOR, gleiche Gruppenrechte, persönliche Clip-Kontrolle,
Session-Sperre, Ersatzclips, historische Mitgliedschaften, Fairness und
Gemeinschaftsfreigaben.

## Session-Lebenszyklus

Neu erstellte Sessions beginnen als Entwurf. Änderungen am Entwurf sowie alle
Clip-Statusänderungen nach dem Aufnahmestart werden direkt in PostgreSQL
gespeichert; ein Verlassen der Session oder der App verwirft den Zwischenstand
nicht.

Nach dem Aufnahmestart kann jedes aktive Gruppenmitglied die Session explizit
beenden. Sie erscheint anschließend unter „Vergangene Sessions“ und ist
serverseitig vollständig schreibgeschützt. 30 Tage nach `endedAt` wird sie beim
nächsten Gruppen- oder Session-Aufruf automatisch archiviert und im
eingeklappten Archivbereich weiterhin lesbar gehalten. Das Zurückholen aus dem
Archiv benötigt wie bisher eine Gemeinschaftsfreigabe und verschiebt die
Session lediglich zurück zu den schreibgeschützten vergangenen Sessions.

## Serverless und Vercel

Der Prisma Client wird zentral in `lib/prisma-client.ts` erstellt. Er verwendet
den JavaScript-Query-Engine-Modus und den PostgreSQL-Treiberadapter; dadurch
werden keine nativen Prisma-Query-Engine-Binaries im Serverless-Bundle benötigt.
`lib/db.ts` verhindert in der Entwicklung zusätzliche Clients durch Hot Reload.

In Produktion ist die Poolgröße pro Instanz standardmäßig `1`. Sie kann über
`DATABASE_POOL_MAX` angepasst werden. Für Serverless muss `DATABASE_URL` auf
eine TLS-geschützte, gepoolte PostgreSQL-Verbindung des Datenbankanbieters
zeigen. Migrationen sollten über eine kontrollierte CI-/Release-Phase laufen,
nicht parallel in mehreren Vercel-Builds.

`postinstall` führt `prisma generate` aus. `prisma migrate deploy` verändert
ausschließlich das Schema; das idempotente Seed wird beim ersten Deployment
separat ausgeführt.

## Erstes Produktions-Deployment

1. Eine leere PostgreSQL-Datenbank anlegen und ein Backup-/Restore-Konzept
   einrichten.
2. Folgende Produktionsvariablen ausschließlich im Secret-Manager des Hosters
   setzen:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
BETTER_AUTH_URL="https://clipfair.example"
BETTER_AUTH_SECRET="<zufälliges Secret mit mindestens 32 Zeichen>"
GROUP_CODE_ENCRYPTION_KEY="<anderes zufälliges Secret>"
DATABASE_POOL_MAX="1"
NODE_ENV="production"
```

3. In einer einmalig laufenden CI-/Release-Umgebung mit diesen Variablen:

```powershell
npm ci
npm run db:generate
npm run db:deploy
npm run db:seed
npm run build
```

4. Erst nach erfolgreicher Migration und Seed-Prüfung das gebaute Vercel-
   Deployment freigeben. Vercel startet Next.js selbst; `npm start` ist dort
   nicht nötig. Auf einer klassischen Node-Plattform folgt stattdessen:

```powershell
npm start
```

Bei einer bereits befüllten Zieldatenbank müssen Migration und Datenübernahme
vorher separat geplant, gesichert und in einer Staging-Kopie getestet werden.

## Gemeinschaftsfreigaben

Offene Anfragen laufen nach 72 Stunden ab. Die anfragende Person bestätigt
automatisch. Es zählen nur unterschiedliche, zum Ausführungszeitpunkt aktive
Mitglieder:

- 1 aktives Mitglied: 1 Bestätigung
- 2 aktive Mitglieder: 2 Bestätigungen
- ab 3 aktiven Mitgliedern: 2 Bestätigungen

Bei einer erzwungenen Entfernung ist die betroffene Person nicht
bestätigungsberechtigt. Der Schwellenwert wird aus den übrigen aktiven
Mitgliedern berechnet. Alle Ausführungen geschehen atomar in einer
Datenbanktransaktion.

## Qualitätsprüfungen

Mit gesetzter PostgreSQL-Test-URL:

```powershell
$env:DATABASE_URL=$env:TEST_DATABASE_URL
npx prisma validate
npx tsc --noEmit
npm run lint
npm test
npm run build
```

## Bewusste Grenzen

- keine automatische E-Mail-Verifizierung oder Passwort-zurücksetzen-Mail
- keine echten Video-Uploads oder automatische TikTok-Veröffentlichung
- kein Import des JSON-Exports, um unkontrolliertes Überschreiben zu vermeiden
- kein Push- oder E-Mail-Versand für offene Gemeinschaftsanfragen

`node_modules`, `.next`, lokale Datenbanken, echte `.env`-Dateien,
Build-Artefakte und temporäre Dateien sind über `.gitignore` ausgeschlossen.
