# Creator Studio til Vercel og Supabase

Denne mappe er et selvstændigt Node.js-projekt. Brug den som roden af dit eget private GitHub-repository. Ingen adgang til den oprindelige hjemmeside er nødvendig for at køre kopien.

## 1. Opret databasen

Opret et nyt projekt på https://supabase.com/dashboard. Gem databaseadgangskoden privat. Åbn SQL Editor, indsæt hele indholdet af **supabase/setup.sql** og vælg Run. Det opretter et tomt workspace i det private schema creator. Brug standardbrugeren postgres som ejer af tabellerne.

Under Authentication → Users opretter du Mads og Patrick med hver sin e-mail og adgangskode. Sørg for, at e-mailadresserne er bekræftede. Slå offentlig brugeroprettelse fra under Authentication. Appen bruger kun login. Brugere uden en tildelt rolle afvises også af serveren.

## 2. Konfigurer adgang

Kopiér .env.example til .env.local for lokal udvikling. Angiv de samme værdier i Vercels Environment Variables ved import. Brug separate miljøer til test, hvis du vil holde testdata ude af produktion.

| Variabel | Værdi |
| --- | --- |
| SUPABASE_URL | Projektets URL fra Supabase Connect |
| SUPABASE_PUBLISHABLE_KEY | Offentlig nøgle med præfikset sb_publishable_ fra API Keys |
| DATABASE_URL | Connect → Transaction pooler, PostgreSQL-URL med port 6543 og din databaseadgangskode. URL-kod specialtegn i adgangskoden. |
| MADS_EMAIL | E-mailen på Mads’ bekræftede konto |
| PATRICK_EMAIL | E-mailen på Patricks bekræftede konto |
| ADMIN_EMAIL | Valgfri tredje konto til ejeren, der kan vælge begge profiler. Brug forskellige adresser til alle roller. |
| GEMINI_API_KEY | Valgfri servernøgle til introhjælp |
| GEMINI_KEY_ENCRYPTION_KEY | Valgfri hemmelighed til krypteret lagring, hvis Gemini forbindes inde i appen |
| YOUTUBE_API_KEY | Valgfri YouTube Data API-nøgle til Inspiration |

DATABASE_URL og de hemmelige nøgler må kun ligge i lokale miljøvariabler og i Vercels serverindstillinger. Del aldrig .env.local. Der kræves ingen Supabase service role-nøgle.

## 3. Start i PhpStorm

Åbn mappen med package.json. Brug Node.js 22.13+ i 22-serien og kør i terminalen

    npm ci
    npm test
    npm run dev

Åbn http://127.0.0.1:5173 og log ind. Efter ændringer i client eller public skal du genstarte npm run dev. Hvis du har sat DATABASE_URL lokalt, kan npm run db:setup bruges i stedet for SQL Editor. Din lokale app bruger den database, du angiver.

## 4. Udgiv

Læg denne mappe i et nyt privat GitHub-repository, inklusive package-lock.json og vercel.json. I https://vercel.com/new vælger du Import, vælger projektet og bruger Other som framework. Rodmappen skal indeholde package.json. Build kører npm run build og leverer dist samt serverfunktionen i api. Tilføj miljøvariablerne før Deploy. Ved nye værdier skal du genudgive. Du kan senere tilføje dit eget domæne under Settings → Domains.

Kontrollér login med begge konti i hver sit browservindue. Opret en prøvevideo som Patrick, tjek den i Mads’ ugeplan, og markér et trin som Mads. Patrick skal se status uden at kunne ændre den. Videoer opdateres normalt hvert femte sekund, mens fanen er aktiv. Kort, timer og andre browserlokale valg følger den enkelte browser.

## 5. Valgfri flytning af data

Den aktive database og eksisterende sessions er ikke i pakken. Hvis du får en lokal SQLite-kopi af de oprindelige D1-tabeller studio_videos og studio_meta, kan du før første brug køre

    npm run db:import -- "/sti/til/backup.sqlite"

Kilden åbnes skrivebeskyttet. Importen kræver en tom, klargjort måldatabase og overfører videoer, skabeloner, to-do, udseende og fulgte kanaler i én transaktion. Den udelader loginoplysninger, API-nøgler og cache. En SQL-tekstfil skal først indlæses i en lokal SQLite-database. Hold sikkerhedskopier uden for projektmappen.

## Projektet

Redigér client/ for brugerfladen og server/ for regler og data. api/index.js verificerer Supabase-login ved hvert API-kald. scripts/build.mjs samler appen, mediefiler og ikoner i dist. Undgå at redigere dist direkte. Den oprindelige Sites-udgivelse ændres ikke af dette projekt.
