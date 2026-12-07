# Decision Log — Turnora (nome interno: Bookly)

Una voce per ogni decisione architetturale significativa. Le voci non si cancellano: se una decisione cambia, quella vecchia diventa `Superseded` e se ne aggiunge una nuova.

Stato: **Approved** = scelta da Massimo · **Proposed** = proposta tecnica di Claude in attesa di approvazione.

---

```text
Decision:
DEC-001 — Prodotto: booking app multi-tenant per attività locali

Date:
2026-11-18

Context:
Massimo vuole un progetto costruito end-to-end, utile per il portfolio e vendibile alle
attività individuate dal Lead Engine.

Decision:
Web app di prenotazioni con pagina pubblica per attività, area cliente, dashboard admin e super-admin.

Alternatives:
Dashboard Lead Engine (uso interno); template sito vetrina (piccolo, solo frontend); portfolio v2.

Motivation:
Copre tutto lo stack full-stack (auth, multi-tenancy, concorrenza, email, CI/CD) e ha valore commerciale.

Status:
Approved
```

```text
Decision:
DEC-002 — Monorepo (apps/web + apps/api)

Date:
2026-11-18

Context:
Un solo sviluppatore, frontend e backend rilasciati insieme in un unico container.

Decision:
Un repository GitHub con apps/web e apps/api, CI unica, tipi TS generati dall'OpenAPI.

Alternatives:
Due repository (deploy indipendenti, ma più overhead e contratto più facile da far divergere).

Motivation:
Modifiche full-stack atomiche in una sola PR; il contratto API resta verificato in CI.

Status:
Approved
```

```text
Decision:
DEC-003 — Backend .NET 10 LTS + ASP.NET Core Controllers + EF Core 10

Date:
2026-11-18

Context:
Massimo lavora con C# ed EF Core; .NET 10 è LTS (supporto fino a novembre 2028).

Decision:
ASP.NET Core 10 con Controllers e struttura semplice (Controllers/Services/Entities/DTOs/Data).
Niente Clean Architecture, CQRS, MediatR né Repository.

Alternatives:
Minimal APIs (meno codice, ma Massimo è abituato ai Controllers); Supabase (meno valore full-stack).

Motivation:
Familiarità, LTS, OpenAPI 3.1 nativo; complessità proporzionata.

Status:
Approved
```

```text
Decision:
DEC-004 — Database PostgreSQL

Date:
2026-11-18

Context:
Serve un DB relazionale con piano gratuito permanente e un vincolo anti-overlap sugli intervalli.

Decision:
PostgreSQL 17 (Neon in produzione, Docker in locale).

Alternatives:
SQL Server (coerente col lavoro, ma tier cloud gratuiti limitati e niente exclusion constraint nativo).

Motivation:
Hosting gratuito disponibile; exclusion constraint con btree_gist per bloccare le doppie prenotazioni.

Status:
Approved
```

```text
Decision:
DEC-005 — Autenticazione con cookie HttpOnly (ASP.NET Core Identity)

Date:
2026-11-18

Context:
SPA e API sullo stesso origin. La preferenza permanente di Massimo è JWT; gli sono state presentate le alternative.

Decision:
Identity con cookie HttpOnly/Secure/SameSite=Lax, antiforgery (XSRF-TOKEN + X-XSRF-TOKEN),
validazione del security stamp per la revoca, Data Protection keys persistite su Postgres.

Alternatives:
JWT + refresh token (più codice; token esposto se salvato in JS); cookie + passkey (rimandato a nice-to-have).

Motivation:
Token non leggibile da JS (meno rischio XSS), revoca immediata, nessun refresh da gestire.

Status:
Approved
```

```text
Decision:
DEC-006 — Multi-tenancy con database condiviso e TenantId

Date:
2026-11-18

Context:
Un deploy deve servire più attività.

Decision:
Schema condiviso con colonna TenantId, global query filter EF Core, tenant risolto dallo slug
(rotte pubbliche) o dalla membership dell'utente (rotte admin), mai da input libero del client.

Alternatives:
Single-tenant (un deploy per cliente); schema per tenant o DB per tenant (overkill per l'MVP).

Motivation:
Un solo deploy, costo zero, isolamento verificabile con test.

Status:
Approved
```

```text
Decision:
DEC-007 — Account cliente obbligatorio

Date:
2026-11-18

Context:
Scelta tra prenotazione come ospite e account.

Decision:
Il cliente deve registrarsi e confermare l'email prima di prenotare.

Alternatives:
Ospite + email (meno attrito, meno dati); entrambi (più complesso).

Motivation:
Storico prenotazioni, meno prenotazioni false, gestione delle disdette dall'area personale.
Costo accettato: più flussi auth e più obblighi GDPR (export e cancellazione).

Status:
Approved
```

```text
Decision:
DEC-008 — Frontend: React + Vite 8 + TS + React Router v8 + TanStack Query + Tailwind v4

Date:
2026-11-18

Context:
Stack di default di Massimo; progetto medio-grande con dashboard.

Decision:
Vite 8 (Rolldown), React Router v8 data mode (createBrowserRouter, import da "react-router"),
TanStack Query + Axios, RHF + Zod, Tailwind v4, react-i18next (solo IT), react-hot-toast, lucide-react.
Nessuno store globale finché non serve.

Alternatives:
CSS puro / CSS Modules (default di Massimo per i progetti piccoli).

Motivation:
Molti componenti e viste admin: Tailwind riduce il CSS da mantenere e mantiene il responsive coerente.

Status:
Approved
```

```text
Decision:
DEC-009 — Doppie prenotazioni impedite dal database (exclusion constraint)

Date:
2026-11-18

Context:
Due clienti possono confermare lo stesso slot nello stesso istante; un controllo
"leggi poi scrivi" nel service non basta in concorrenza.

Decision:
EXCLUDE USING gist (staff_member_id WITH =, tstzrange(start_utc, blocked_until_utc) WITH &&)
WHERE status = 'Confirmed'. L'errore 23P01 diventa HTTP 409 booking.slot_unavailable.

Alternatives:
Lock applicativo o SERIALIZABLE (più fragile e più lento); controllo solo nel service (race condition).

Motivation:
Garanzia atomica gestita da Postgres; poco codice; testabile con Testcontainers.

Status:
Approved
```

```text
Decision:
DEC-010 — Single container: ASP.NET serve anche la SPA

Date:
2026-11-18

Context:
Con l'auth a cookie, SPA e API sullo stesso origin evitano CORS e i problemi dei cookie cross-site.

Decision:
Dockerfile multi-stage; la build Vite finisce in wwwroot; fallback a index.html per le route client.
Deploy su Render free + Neon free + Resend free.

Alternatives:
Cloudflare Pages + API separata con dominio custom (più scalabile, ma serve un dominio e la config CORS).

Motivation:
Costo 0 €, setup minimo, sicurezza dei cookie più semplice.

Status:
Approved
```

```text
Decision:
DEC-011 — Email transazionali con Resend (Mailpit in locale)

Date:
2026-11-18

Context:
Servono email di conferma, reset, prenotazione e promemoria. Web3Forms non è adatto (è per form di contatto).

Decision:
Resend in produzione dietro un'interfaccia IEmailSender; Mailpit via SMTP in development; fake nei test.

Alternatives:
Brevo; solo SMTP.

Motivation:
Free tier sufficiente per l'MVP (3.000 al mese, 100 al giorno), SDK .NET, provider sostituibile grazie all'interfaccia.

Status:
Approved
```

```text
Decision:
DEC-012 — Promemoria tramite cron GitHub Actions + endpoint protetto

Date:
2026-11-18

Context:
Su Render free l'istanza va in pausa: un BackgroundService non gira mentre dorme.

Decision:
Workflow schedulato ogni 15 minuti che chiama POST /api/jobs/send-reminders con il segreto
X-Job-Secret; invio idempotente tramite ReminderSentAt.

Alternatives:
BackgroundService/Hangfire (richiede un'istanza sempre attiva, quindi a pagamento); pg_cron (non chiama HTTP).

Motivation:
Gratuito; funziona anche con l'istanza in pausa (la sveglia); tiene parzialmente calda l'app.

Status:
Approved
```

```text
Decision:
DEC-013 — Tipi TypeScript generati dall'OpenAPI

Date:
2026-11-18

Context:
Rischio di divergenza tra DTO C# e tipi frontend.

Decision:
openapi-typescript genera src/types/api.gen.ts dal documento OpenAPI dell'API; la CI fallisce
se il file generato non è aggiornato. Le chiamate restano con Axios.

Alternatives:
Tipi scritti a mano (divergono); client generato completo come Orval o NSwag (più dipendenze, sostituisce Axios).

Motivation:
Unica fonte di verità per il contratto, costo minimo, Axios resta il client.

Status:
Approved
```

```text
Decision:
DEC-014 — Test di integrazione con Testcontainers (Postgres reale)

Date:
2026-11-18

Context:
Exclusion constraint, global filter e migrazioni non si testano con il provider InMemory né con SQLite.

Decision:
WebApplicationFactory + Testcontainers.PostgreSql in xUnit, in locale e in CI.

Alternatives:
EF InMemory (non applica i vincoli); DB condiviso di test (fragile).

Motivation:
I test girano sullo stesso motore della produzione; i vincoli di sicurezza critici vengono verificati davvero.

Status:
Approved
```

```text
Decision:
DEC-015 — Lingua UI italiana con i18n predisposta

Date:
2026-11-18

Context:
Clienti italiani; inglese possibile in futuro.

Decision:
react-i18next con solo "it"; codici d'errore stabili dal backend tradotti dal client; template email localizzabili.

Alternatives:
IT + EN subito; testi hardcoded.

Motivation:
Costo iniziale basso, traduzione futura senza refactoring.

Status:
Approved
```

```text
Decision:
DEC-016 — Direzione visuale C "Brand del tenant"

Date:
2026-11-18

Context:
Tre direzioni proposte: A Bottega (calda/serif), B Clinica pulita (minimale), C Brand del tenant.

Decision:
Base neutra (stile B) e design token CSS caricati per tenant: colore primario e logo.
Il colore primario scelto viene validato automaticamente (contrasto WCAG AA del testo su primario,
con fallback a un colore accessibile). La personalizzazione del brand passa da nice-to-have a MVP.

Alternatives:
A (caratterizzata ma meno universale); B (più veloce, ma tutte le attività appaiono uguali).

Motivation:
Coerente con il multi-tenant: ogni attività riconosce la propria pagina, quindi il prodotto è più vendibile.

Status:
Approved
```

```text
Decision:
DEC-017 — Formato dei commit

Date:
2026-11-18

Context:
Il formato dei commit era da definire nel profilo.

Decision:
`tipo: descrizione in italiano` con tipi feat | fix | docs | refactor | test | chore.

Alternatives:
Solo descrizione in italiano.

Motivation:
Storico leggibile e filtrabile, compatibile con changelog automatici.

Status:
Approved
```

```text
Decision:
DEC-018 — Stili centralizzati in design token (colori, font, raggi) facilmente sostituibili

Date:
2026-11-18

Context:
Massimo vuole poter cambiare idea su colori e font senza toccare i componenti.

Decision:
Un unico file `apps/web/src/styles/tokens.css` definisce tutte le variabili CSS (--bk-*):
colori del brand Bookly, colori semantici (success, warning, danger), famiglie di font, raggi.
Tailwind v4 le espone come utility tramite `@theme inline` (es. `bg-primary`, `font-heading`),
quindi i componenti usano solo nomi semantici e mai valori esadecimali o font diretti.
I font sono self-hosted (@fontsource) e importati in un solo file (`src/styles/fonts.css`).
Il brand del tenant sovrascrive a runtime solo le variabili --bk-tenant-* sul layout pubblico.
Regola ESLint/review: niente colori arbitrari (`bg-[#...]`) nei componenti.

Alternatives:
Valori diretti nelle classi Tailwind (veloce ma cambiare colore richiede modifiche ovunque);
tema JS (CSS-in-JS: runtime più pesante, non necessario).

Motivation:
Cambiare palette o font = modificare una riga in un file; compatibile con il brand per tenant (DEC-016).

Status:
Approved
```

```text
Decision:
DEC-019 — Sidebar admin costruita lato server da tabelle dedicate

Date:
2026-11-18

Context:
Massimo vuole che la navigazione dell'area admin e piattaforma arrivi dal server, da un archivio dedicato.

Decision:
Schema Postgres dedicato `ui` nello stesso database: tabelle `ui.navigation_items`
(key, label_key i18n, icon, route, area admin|platform, sort_order, parent_id, is_enabled)
e `ui.navigation_item_roles` (item, ruolo: Owner | Staff | SuperAdmin).
Dati iniziali da seed/migrazione; il SuperAdmin può abilitare, disabilitare e riordinare le voci.
`GET /api/navigation?area=admin` restituisce solo le voci abilitate per il ruolo dell'utente
nel tenant corrente. Il frontend le disegna: icone da una allowlist (registry lucide-react),
route che devono esistere nel router client (voci sconosciute ignorate, test di coerenza).
Il filtro della sidebar è solo UX: ogni endpoint resta autorizzato sul backend.

Alternatives:
Database separato (secondo progetto Neon, secondo DbContext: più isolato ma più complesso);
menu definito nel codice frontend (più semplice ma non configurabile dal server);
override del menu per tenant (rimandato: non serve all'MVP).

Motivation:
Menu configurabile senza deploy, unica sorgente dei permessi di visualizzazione, costo zero.

Status:
Approved
```

```text
Decision:
DEC-020 — TypeScript 6.0 + ESLint (invece di TypeScript 7 + oxlint del template Vite)

Date:
2026-11-18

Context:
A novembre 2026 il template ufficiale `create-vite` usa TypeScript 7 (compilatore nativo in Go)
e oxlint al posto di ESLint. La preferenza permanente di Massimo è ESLint + Prettier.
typescript-eslint 8.x supporta TypeScript fino a < 6.1.

Decision:
Mantengo ESLint + Prettier (preferenza di Massimo) e quindi fisso TypeScript ~6.0.
La regola custom contro i colori hardcoded (DEC-018) è scritta in ESLint.

Alternatives:
TypeScript 7 + oxlint: type-check e lint molto più veloci, ma niente regole type-aware equivalenti
a typescript-eslint e niente regola custom DEC-018 senza plugin JS.

Motivation:
Preferenza di Massimo, ecosistema di regole più maturo. Il passaggio a TS 7 è tracciato in TD-004.

Status:
Approved (preferenza permanente) — alternativa da rivalutare
```

```text
Decision:
DEC-021 — Nessuna enumerazione degli account; niente login automatico dopo la registrazione

Date:
2026-11-18

Context:
Registrazione, login e recupero password non devono rivelare se un'email è già registrata
(OWASP A07). Un login automatico dopo la registrazione renderebbe distinguibili i due casi.

Decision:
- register, forgot-password e resend-confirmation rispondono sempre 202.
  Se l'email esiste già, il titolare riceve un'email "hai già un account" con il link di reset.
- login risponde lo stesso 401 `auth.invalid_credentials` per email sconosciuta, password errata
  e account bloccato (lockout dopo 5 tentativi per 15 minuti).
- Dopo la registrazione l'utente conferma l'email e poi accede; il wizard conserva la selezione.
- Il link di reset conferma anche l'email (dimostra il possesso della casella).

Alternatives:
Errore "email già in uso" + login automatico (UX più rapida, ma permette l'enumerazione).

Motivation:
Privacy dei clienti delle attività e resistenza ad attacchi di credential stuffing.

Status:
Approved (scelta tecnica di Claude nello Step 3, reversibile)
```

```text
Decision:
DEC-022 — Email via SMTP con MailKit (Mailpit in sviluppo, Resend SMTP in produzione)

Date:
2026-11-18

Context:
DEC-011 sceglie Resend. Resend offre anche un endpoint SMTP standard.

Decision:
Un unico IEmailSender SMTP (MailKit). Sviluppo: Mailpit (localhost:1025). Produzione:
smtp.resend.com:465, utente "resend", password = API key. Timeout di 15 s; un errore di invio
viene registrato nei log ma non interrompe il flusso (l'utente può chiedere un nuovo invio).

Alternatives:
SDK HTTP di Resend (dipendenza in più, codice diverso fra sviluppo e produzione).

Motivation:
Stesso codice in tutti gli ambienti, provider sostituibile cambiando solo la configurazione.

Status:
Approved (specifica DEC-011)
```

```text
Decision:
DEC-023 — Tenant attivo dell'area admin: header X-Bookly-Tenant validato + store Zustand

Date:
2026-11-18

Context:
Un utente può essere Owner/Staff di più attività. Le rotte admin devono sapere su quale tenant
lavorare senza mai fidarsi di un valore del client (DEC-006).

Decision:
- Il client invia l'id del tenant attivo nell'header `X-Bookly-Tenant`.
- Il server (TenantMembershipResolver) lo accetta solo se l'utente ha una membership attiva su
  quel tenant; senza header serve una sola membership. Il tenant risolto alimenta il filtro EF.
- Policy `TenantMember`, `TenantOwner`, `PlatformAdmin` applicate sugli endpoint.
- Frontend: il tenant attivo vive in uno store Zustand persistito (unico stato globale: lo
  usano client HTTP, sidebar e selettore di attività).

Alternatives:
Slug del tenant nell'URL admin (/admin/{slug}/...): URL più lunghi e route del menu non statiche;
cookie di sessione con il tenant (stato lato server in più).

Motivation:
Semplice, verificato a ogni richiesta, compatibile con il menu dal server (DEC-019).

Status:
Approved (scelta tecnica di Claude nello Step 4, reversibile)
```

```text
Decision:
DEC-024 — Calendario del wizard: react-day-picker con i design token (invece della CLI shadcn/ui)

Date:
2026-11-18

Context:
Proposto shadcn/ui per il date picker (accessibilità e tastiera complesse). Il Calendar di shadcn è
un wrapper di react-day-picker che usa le proprie variabili di tema (--primary, --accent,
--muted-foreground…), che non esistono nel nostro sistema: la palette Tailwind è ridotta ai soli
token semantici (DEC-018).

Decision:
Usare direttamente react-day-picker (v10, la stessa libreria del Calendar shadcn): locale it,
settimana da lunedì, giorni non disponibili disabilitati, stile solo con classi dei nostri token
(componente DatePicker). Nessuna CLI shadcn, nessun secondo set di variabili.

Alternatives:
shadcn/ui Calendar (richiede di mappare il suo tema sui nostri token e porta clsx/tailwind-merge);
calendario custom (navigazione da tastiera e ARIA da riscrivere).

Motivation:
Stessa accessibilità del componente shadcn, un solo sistema di token, una dipendenza in meno.

Status:
Approved (Massimo ha dato il via a shadcn per il calendario; questa è l'implementazione
equivalente senza la CLI, reversibile)
```

```text
Decision:
DEC-025 — Assenze inserite in ora locale del tenant, convertite in UTC dal server

Date:
2026-11-18

Context:
Le assenze dello staff (ferie, permessi) si inseriscono nell'area admin. Convertire nel browser
un'ora locale del tenant in UTC richiede di calcolare l'offset per quella data (ora legale) e il
browser può essere in un altro fuso (booking-domain, regole 3 e 6).

Decision:
L'API riceve data e ora locali (startDate, startTime?, endDate, endTime?): senza orari l'assenza
copre giornate intere [inizio 00:00, giorno dopo la fine 00:00). Il server converte per data con
lo stesso helper della disponibilità (AvailabilityCalculator.ToUtc) e restituisce gli istanti con
l'offset del tenant.

Alternatives:
DateTimeOffset calcolato dal frontend (logica DST duplicata nel browser, rischio di errori con
fusi diversi dal tenant).

Motivation:
Una sola implementazione della conversione, testata anche sul cambio d'ora di marzo.

Status:
Approved (dettaglio implementativo dello Step 8)
```

```text
Decision:
DEC-026 — Logo del tenant: cache con rivalidazione (no-cache + ETag)

Date:
2026-11-18

Context:
Il logo pubblico era servito con max-age=3600: dopo un nuovo caricamento la pagina pubblica
avrebbe mostrato il logo vecchio fino a un'ora.

Decision:
Cache-Control "public, no-cache" con ETag: il browser rivalida a ogni visita e riceve 304 se il
logo non è cambiato. L'area admin aggiunge anche un parametro di versione dopo l'upload.

Alternatives:
URL versionato (?v=) anche sulla pagina pubblica (richiede di esporre la data del logo nell'API).

Motivation:
Logo aggiornato subito, costo trascurabile (richiesta condizionale di pochi byte).

Status:
Approved (dettaglio implementativo dello Step 8)
```

```text
Decision:
DEC-027 — Calendario admin: regole delle azioni dell'attività e avvisi di disdetta

Date:
2026-11-18

Context:
Step 9: il titolare (e lo staff sui propri appuntamenti) sposta, annulla e chiude gli appuntamenti.
La skill booking-domain chiede che ogni spostamento ripassi dalla validazione di disponibilità e
lascia al tenant la scelta su come essere avvisato delle disdette dei clienti.

Decision:
- Sposta: stesso id, stessa durata e buffer; nuova data/ora locale convertita dal server; deve
  stare negli orari di lavoro dell'operatore, fuori dalle assenze, nel futuro; la sovrapposizione
  la blocca il vincolo del database (409). Preavviso minimo e orizzonte NON si applicano
  all'attività. Il promemoria viene azzerato. Email al cliente.
- Annulla: sempre possibile su un appuntamento confermato, con motivo facoltativo (mostrato al
  cliente nell'email).
- Completato / Non presentato: solo dopo l'inizio. Gli stati finali non tornano a Confermato.
- Staff: vede e gestisce solo i propri appuntamenti; non può spostarli su un collega (403).
- Disdetta del cliente: email al titolare e all'operatore con accesso, disattivabile nelle
  impostazioni (Tenant.NotifyOnCustomerCancellation, default attivo).

Alternatives:
Permettere al titolare di forzare orari fuori turno (rimandato: si può aggiungere una fascia).

Motivation:
Stesse garanzie della prenotazione online, nessun appuntamento fuori orario per errore.

Status:
Approved (dettaglio implementativo dello Step 9)
```

```text
Decision:
DEC-028 — Piattaforma: creazione attività, inviti ai titolari e primo super-admin

Date:
2026-11-18

Context:
Step 10: il super-admin crea le attività e ne invita i titolari; serve anche un modo sicuro per
avere il primo super-admin in produzione senza accesso a una shell (Render free).

Decision:
- Nuova attività = tenant + invito del titolare. Email nuova: account senza password e link
  /invito valido 7 giorni (token Identity dedicato "Invitation", legato al security stamp: smette
  di valere appena la password è impostata). Il link conferma l'email; all'attivazione si accetta
  l'informativa e si entra direttamente nell'area dell'attività. Email già registrata: diventa
  titolare e riceve un avviso. Reinvitare un titolare in attesa re-invia il link.
- Slug: 3–40 caratteri a-z 0-9 e trattini, parole riservate escluse, unico (409).
- Sospensione: pagina pubblica 404, prenotazioni bloccate, area admin non accessibile; dati
  conservati; riattivabile.
- Il super-admin vede solo dati aggregati (operatori, servizi), mai appuntamenti o clienti.
- Primo super-admin: Platform__SuperAdminEmails in configurazione. All'avvio il ruolo viene dato
  solo ad account esistenti con email confermata (registrarsi con quell'indirizzo non basta);
  il ruolo non viene mai tolto automaticamente.

Alternatives:
Comando CLI one-off (non disponibile senza shell sul piano gratuito); seed con password in
configurazione (segreto in più da gestire).

Motivation:
Nessuna password condivisa: ogni titolare sceglie la propria, e il possesso della casella email
è sempre verificato.

Status:
Approved (dettaglio implementativo dello Step 10)
```

```text
Decision:
DEC-029 — Promemoria: regole d'invio e idempotenza

Date:
2026-11-18

Context:
Step 11: promemoria email ~24 h prima (booking-domain), eseguito da un cron di GitHub Actions
ogni 15 minuti (DEC-012, TD-002), con run che possono ritardare, ripetersi o sovrapporsi.

Decision:
- Si invia per appuntamenti Confermati che iniziano entro le prossime 24 ore, di attività attive,
  prenotati almeno 12 ore prima (altrimenti la conferma appena ricevuta basta).
- Ogni appuntamento viene "prenotato" con un UPDATE condizionale su ReminderSentAt prima di
  inviare l'email: due run sovrapposti non mandano mai due email. Se l'invio fallisce il campo
  torna NULL e il run successivo riprova. Uno spostamento azzera ReminderSentAt (Step 9).
- POST /api/jobs/send-reminders con segreto X-Job-Secret (≥ 32 caratteri, confronto a tempo
  costante), senza antiforgery; senza segreto configurato l'endpoint risponde 404.
- L'email indica fino a quando si può disdire online, oppure il telefono dell'attività se la
  finestra di disdetta è già chiusa.

Alternatives:
BackgroundService con PeriodicTimer (non gira mentre l'istanza Render free è in pausa: TD-002).

Motivation:
Nessun doppio invio anche con run concorrenti, nessun promemoria perso per un errore SMTP.

Status:
Approved (dettaglio implementativo dello Step 11)
```

```text
Decision:
DEC-030 — GDPR: diritti dell'interessato, cancellazione con anonimizzazione e conservazione

Date:
2026-11-18

Context:
Step 12. La skill booking-domain chiede export, rettifica e cancellazione, con lo storico passato
anonimizzato (serve alle attività) e un periodo di conservazione (proposta 24 mesi).

Decision:
- Accesso/portabilità: GET /api/me/export scarica un JSON con profilo, ruoli e appuntamenti presso
  tutte le attività. Rettifica: PUT /api/me/profile (nome, cognome, telefono; l'email no, TD-006).
- Cancellazione: POST /api/me/delete con la password (ri-autenticazione). Appuntamenti futuri
  disdetti, note e motivi cancellati, legami staff e ruoli rimossi; la riga utente resta ma
  anonimizzata ("Cliente eliminato", email segnaposto @deleted.invalid, niente telefono né
  password, bloccata, security stamp rinnovato → tutte le sessioni e i link scadono). Lo storico
  resta all'attività senza contatti. Email di conferma all'indirizzo originale. I titolari di
  un'attività devono prima trasferirla (409).
- Conservazione: job giornaliero POST /api/jobs/apply-retention (cron retention.yml): note e
  motivi degli appuntamenti cancellati 24 mesi dopo l'appuntamento; account mai confermati,
  inutilizzati, cancellati dopo 30 giorni.
- Testi legali: informativa privacy e cookie, termini di servizio, come bozze (TD-005).
  Solo strumenti tecnici → nessun banner cookie.

Alternatives:
Cancellare la riga utente e gli appuntamenti (l'attività perderebbe lo storico); chiave esterna
nullable sugli appuntamenti (più modifiche al codice, nessun vantaggio per la privacy rispetto
all'anonimizzazione della riga).

Motivation:
Diritti esercitabili in autonomia, storico utile alle attività senza dati personali.

Status:
Approved (dettaglio implementativo dello Step 12)
```

```text
Decision:
DEC-031 — Hardening: header di sicurezza e CSP, meta tag delle pagine attività, Sentry, E2E

Date:
2026-11-18

Context:
Step 13 (overview §OWASP A02, §20, R7/Q4). Massimo ha confermato i meta tag server-side nell'MVP.

Decision:
- Header su ogni risposta: CSP (default-src 'self'; script-src 'self' senza unsafe-inline né
  eval; style-src con 'unsafe-inline' per le variabili CSS del tema nei style attribute e lo
  style element dei toast; img data:/blob:; frame-ancestors 'none'; object-src 'none';
  upgrade-insecure-requests fuori da Development), nosniff, X-Frame-Options DENY,
  Referrer-Policy, Permissions-Policy, COOP e CORP same-origin; HSTS 1 anno.
  Origini extra per connect-src solo da configurazione (Security:ExtraConnectSources, https).
- Compatibilità con la CSP: font mai inline come data: (assetsInlineLimit), Zod in modalità
  jitless (niente new Function), source map "hidden" e rimosse dall'immagine Docker.
- /b/{slug}: il server inserisce title, description, canonical e Open Graph (og:image = logo)
  nell'index.html; attività sconosciute o sospese → 404 con noindex. robots.txt esclude le aree
  private.
- Sentry facoltativo (Sentry__Dsn, VITE_SENTRY_DSN): nessun utente, cookie, header né query
  string (i token dei link email), niente tracing; l'SDK web è un chunk caricato solo con DSN.
  Per provarlo in produzione `POST /api/jobs/monitoring-test` (segreto dei job, workflow
  «Monitoring test» a mano) lancia un errore apposta; 409 se il DSN manca (aggiunto il 7/12/2026).
- I log non contengono più oggetto e destinatario delle email (dati personali): solo il tipo.
- Rate limit anche su eliminazione account (verifica password) ed export.
- E2E Playwright in CI contro lo stack reale (build di produzione servita dall'API): prenotazione
  completa, calendario, header e meta, axe WCAG 2.1 AA, zero errori in console e violazioni CSP,
  su mobile e desktop.

Alternatives:
CSP con nonce (inutile: nessuno script inline); prerender delle pagine attività (più complesso
dell'iniezione dei meta); Sentry tunnel via API (rimandato: basta connect-src).

Motivation:
Difesa in profondità contro XSS e clickjacking verificata da test automatici, anteprime dei link
condivisi, errori di produzione visibili senza esporre dati personali.

Status:
Approved (Q4 confermata da Massimo il 2026-11-18)
```

---

```text
Decision:
DEC-032 — Pipeline di rilascio: CI verde → migrazioni → deploy hook Render → verifica

Date:
2026-11-19

Context:
Fase 4. Render free non offre il pre-deploy command, Neon free mette il compute in pausa dopo
5 minuti, e le migrazioni non devono girare all'avvio dell'app (overview §23).

Decision:
- render.yaml (Blueprint): un web service Docker free a Frankfurt, autoDeployTrigger off,
  health check di liveness (/api/health), variabili fisse nel file e segreti chiesti alla
  creazione (sync: false), Jobs__Secret generato da Render.
- deploy.yml parte con workflow_run dopo CI verde su push a main (solo da questo repo, il filtro
  di branch da solo accetterebbe PR da fork chiamate "main") o a mano su main:
  1. migration bundle EF Core applicato a Neon con il ruolo owner (endpoint diretto);
  2. deploy hook di Render con ?ref=<commit>;
  3. polling di GET /api/version finché riporta il commit (RENDER_GIT_COMMIT);
  4. smoke test: readiness, /api/auth/me = 204 (rileva il caso F4), CSP, HSTS, HTML.
  Con solo il secret del database esegue le migrazioni e basta (primo setup: lo schema esiste
  prima del primo avvio su Render).
- Segreti nell'environment GitHub "production"; BOOKLY_BASE_URL resta variabile di repo.
- A runtime l'app usa il ruolo bookly_app con solo SELECT/INSERT/UPDATE/DELETE (default
  privileges su schemi, tabelle e sequenze create dall'owner). Verificato: 28 E2E Chromium verdi
  con quel ruolo, nessun 42501; CREATE TABLE negato.
- Connessione diretta (non il pooler PgBouncer) con Maximum Pool Size=20 e Connection Idle
  Lifetime=60, per lasciare andare Neon in pausa; la retry di EF Core copre le connessioni chiuse.
- Rollback: Rollback di Render (riusa l'immagine) + restore di Neon entro 6 ore; branch Neon di
  backup prima delle migrazioni distruttive; regola expand → contract.

Alternatives:
Auto-deploy di Render a ogni push (le migrazioni andrebbero all'avvio o dopo il deploy);
migrazioni all'avvio (più istanze o crash a metà lasciano lo schema incoerente, e l'app
avrebbe bisogno dei permessi DDL); pre-deploy command di Render (solo piani a pagamento);
immagine costruita su GitHub e pubblicata su GHCR (doppio registry senza vantaggi sul free);
pooler di Neon (inutile con un'istanza sola, e le migrazioni non possono usarlo).

Motivation:
Il codice nuovo va live solo dopo test verdi e schema aggiornato, il workflow conferma che sia
proprio quel commit a rispondere, e un'eventuale SQL injection non può alterare lo schema.

Status:
Approved (PR #24 unita da Massimo, 19/11/2026)
```

---

```text
Decision:
DEC-033 — SMTP Resend sulla porta 2465 in produzione

Date:
2026-11-19

Context:
Dal 26/09/2025 i web service free di Render bloccano il traffico in uscita verso le porte SMTP
25, 465 e 587: le prime email di produzione non partivano.

Decision:
Email__Port=2465 con TLS implicito (SslOnConnect), porta alternativa offerta da Resend.
Nessuna modifica al codice (MailKit, DEC-022).

Alternatives:
API HTTP di Resend sulla 443 (nuovo client da scrivere e testare); piano Render a pagamento
(costo fisso mensile solo per sbloccare la porta).

Motivation:
Risolve con una sola variabile, mantiene l'invio via SMTP indipendente dal provider.

Status:
Approved (PR #26 unita da Massimo, 19/11/2026)
```

---

```text
Decision:
DEC-034 — cron-job.org come pianificatore di promemoria e retention

Date:
2026-11-19

Context:
In produzione il cron di GitHub Actions ogni 15 minuti è partito 2 volte in 18 ore (TD-002):
promemoria in ritardo o persi, e l'istanza Render free non resta sveglia.

Decision:
cron-job.org (gratuito) chiama POST /api/jobs/send-reminders ogni 15 minuti e
/api/jobs/apply-retention ogni giorno, con l'header X-Job-Secret e le notifiche dei fallimenti
attive. I workflow GitHub restano come riserva e per l'avvio manuale: gli endpoint sono
idempotenti (claim con UPDATE condizionale), quindi due pianificatori non producono doppioni.
Nessuna modifica al codice.

Alternatives:
Solo GitHub Actions (irregolare); BackgroundService nell'app (non gira mentre Render free è in
pausa, DEC-012); piano Render a pagamento con BackgroundService (costo fisso).

Motivation:
Puntualità dei promemoria e istanza sveglia a costo zero. Rischio accettato: il segreto dei job
è custodito da un terzo; può solo avviare job idempotenti, l'account ha la verifica in due
passaggi e il segreto si ruota come gli altri (docs/deploy.md §9).

Status:
Approved (Massimo, 19/11/2026)
```

---

```text
Decision:
DEC-035 — Promemoria solo in orario diurno, retention al mattino

Date:
2026-11-19

Context:
Con DEC-034 cron-job.org chiamava i promemoria ogni 15 minuti anche di notte. Ogni chiamata
sveglia Neon per 5 minuti (CU-ore gratuite) e tiene accesa l'istanza Render, ma gli appuntamenti,
e quindi i loro promemoria a 24 ore, cadono in orario di negozio. La retention alle 03:43 trovava
l'app in pausa e rischiava il timeout di 30 secondi di cron-job.org.

Decision:
- Promemoria: minuti 0, 15, 30, 45 dalle 7 alle 21 (Europe/Rome), ultima chiamata 21:45.
  Precisione invariata di giorno (tra 24 h e 23 h 45 min prima); un appuntamento dopo le 21:45
  riceve il promemoria alle 7:00 del giorno prima.
- Retention: ogni giorno alle 07:20, quando i promemoria hanno già svegliato l'app.
- Workflow GitHub di riserva allineati (05-20 UTC; retention 06:20 UTC).

Alternatives:
Ogni 15 minuti h24 (spreco di notte); ogni ora (promemoria meno precisi e Render in pausa di giorno,
quindi attese per i clienti).

Motivation:
Circa il 35% di CU-ore Neon e metà delle ore Render in meno, senza perdere puntualità di giorno.
Costo accettato: di notte il primo visitatore aspetta il risveglio dell'app (TD-001).

Status:
Approved (Massimo, 19/11/2026)
```

---

```text
Decision:
DEC-036 — Backup notturno del database con test di ripristino

Date:
2026-11-20

Context:
Neon free ripristina solo le ultime 6 ore: un errore scoperto il giorno dopo (cancellazione,
migrazione sbagliata, bug che corrompe dati) non sarebbe recuperabile.

Decision:
Workflow GitHub Actions `Backup`, ogni notte e a mano:
- pg_dump 17 (formato custom) con la connessione owner già salvata per le migrazioni
  (DATABASE_MIGRATION_CONNECTION, convertita da Npgsql a variabili libpq da uno script testato);
- ripristino di prova in un PostgreSQL 17 usa e getta: senza storico delle migrazioni il run fallisce;
  il riepilogo mostra i conteggi di attività, appuntamenti e utenti;
- cifratura AES-256 (gpg simmetrico) con BACKUP_PASSPHRASE, perché gli artifact di un repo
  pubblico sono scaricabili da qualsiasi utente GitHub;
- artifact conservato 30 giorni. Ripristino documentato in docs/deploy.md §9.

Alternatives:
Solo il restore di Neon (6 ore); piano Neon a pagamento (fino a 7-30 giorni, costo fisso);
storage esterno S3/R2 (un altro account e altre credenziali); backup senza test di ripristino
(si scopre che non funziona quando serve).

Motivation:
30 giorni di storico a costo zero, con la prova ogni notte che il backup si ripristina davvero.
Limite accettato: il cron di GitHub può ritardare o saltare una notte (TD-002).

Status:
Approved (Massimo, 20/11/2026)
```

---

```text
DEC-037 — Appuntamenti inseriti dall'attività e rubrica clienti

Date:
2026-11-20

Context:
Le attività prendono molti appuntamenti per telefono o di persona, spesso da clienti senza
account Bookly. Finora ogni appuntamento richiedeva un account (CustomerId obbligatorio).

Decision:
- Nuova tabella TenantCustomers (per attività): nome, cognome, telefono (+ cifre normalizzate
  per ricerca e anti-doppioni), email facoltativa. L'attività è titolare di questi dati.
- Appointment: CustomerId facoltativo + TenantCustomerId, con vincolo nel database
  CK_Appointments_OneCustomer (esattamente uno dei due); Origin (Online/Business),
  CreatedByUserId e NotifyCustomer (email di conferma, promemoria e modifiche).
- POST /api/admin/appointments: titolare per tutti, staff solo per sé; niente preavviso né
  orizzonte; fuori orario o durante un'assenza serve allowOutsideHours (422
  admin.outside_working_hours, la UI chiede conferma); sovrapposizioni sempre bloccate dal
  vincolo (409); niente orari nel passato.
- Cliente: un account che ha già prenotato presso l'attività, una voce della rubrica o un nuovo
  cliente (stesso nome e telefono = stessa voce). Un account mai visto dall'attività non si
  può agganciare né trovare: la ricerca non rivela gli utenti della piattaforma.
- GET /api/admin/customers?q=: rubrica + account che hanno prenotato qui (min 2 caratteri).
- Email solo se c'è un indirizzo e l'attività lascia attiva la casella; senza account il link
  porta alla pagina dell'attività e per disdire si chiama l'attività.
- Retention: le voci della rubrica senza appuntamenti negli ultimi 24 mesi vengono anonimizzate.
- Migrazione compatibile con la versione precedente (default Online e NotifyCustomer = true).

Alternatives:
Dati del cliente scritti sull'appuntamento (niente rubrica: clienti abituali da riscrivere);
account "ombra" senza password (la piattaforma creerebbe account a persone che non l'hanno
chiesto, email obbligatoria); solo orari liberi come online (non copre il cliente dopo la chiusura).

Motivation:
Copre il caso più frequente delle attività locali senza obbligare il cliente a registrarsi,
mantiene la garanzia anti-sovrapposizione nel database e separa chiaramente i dati di cui è
titolare l'attività da quelli dell'account Bookly.

Status:
Approved (Massimo, 20/11/2026)
```

---

```text
DEC-038 — Pagina "Clienti" (rubrica e clienti con account)

Date:
2026-11-20

Context:
La rubrica dell'attività (DEC-037) si alimentava solo dal dialog "Nuovo appuntamento": nessun
modo di correggere una voce né di rispondere alle richieste GDPR di chi non ha un account (TD-008).

Decision:
- Pagina "Clienti" solo per i titolari: elenco unico con la rubrica e gli account che hanno già
  prenotato presso l'attività (in sola lettura: i loro dati li gestiscono loro dal profilo),
  ricerca e filtro, numero di appuntamenti, ultima visita e prossimo appuntamento.
- Scheda cliente a due schede: "Dati" e "Appuntamenti". Un cliente abituale può avere centinaia
  di appuntamenti, quindi la scheda riceve solo i conteggi (totali, prossimi, passati, completati,
  non presentati, annullati, ultima visita, prossimo) e gli appuntamenti arrivano a pagine di 10
  (prossimi dal più vicino, passati dal più recente) con "Mostra altri". Il dialog ha altezza fissa.
- Voci della rubrica: correzione (stesse regole del nuovo cliente), "Scarica dati" (JSON con
  anagrafica, appuntamenti e note: diritto di accesso) e "Cancella dati" (diritto all'oblio).
- La cancellazione anonimizza la voce, cancella le note dei suoi appuntamenti e annulla quelli
  futuri senza email (motivo interno "Dati del cliente cancellati"); lo storico passato resta
  come "Cliente anonimo".
- API: GET /api/admin/customers/list, GET .../address-book/{id} e .../account/{id},
  GET .../{address-book|account}/{id}/appointments?when=upcoming|past&page=&pageSize=10,
  PUT e DELETE .../address-book/{id}, GET .../address-book/{id}/export (tutti TenantOwner).
  Un account che non ha mai prenotato presso l'attività risponde 404.
- L'elenco unisce le due fonti in memoria e poi pagina: dimensioni da attività locale.
- Voce di menu "Clienti" (solo titolari) subito dopo "Calendario" (migrazione CustomersPage).
  Interfaccia: schede su telefono e tablet, tabella da 1024 px; dialog a due schede ad altezza fissa.

Alternatives:
Solo la rubrica (il titolare non vedrebbe in un posto solo tutti i suoi clienti); cancellazione
fisica (perderebbe lo storico e i conti dell'attività); bloccare la cancellazione finché esistono
appuntamenti futuri (un passaggio in più per il titolare).

Motivation:
Chiude lo step 1 e dà al titolare, che è il titolare del trattamento, gli strumenti per gestire
accesso, rettifica e cancellazione dei clienti senza account.

Status:
Approved (Massimo, 20/11/2026)
```


---

```text
Decision:
DEC-039 — Sospensione con annullamento degli appuntamenti futuri e avviso ai clienti

Date:
2026-11-23

Context:
La sospensione di un'attività (DEC-028) blocca pagina pubblica, prenotazioni e area dell'attività,
ma lascia confermati gli appuntamenti futuri: i clienti si presentano a un'attività chiusa senza
saperlo. Massimo ha scelto il miglioramento n. 11 e ha deciso le regole il 23/11/2026; il dialog
è stato prototipato in Claude Design («Bookly – Sospensione attività») e approvato.

Decision:
- Dialog di sospensione: il super-admin vede solo il numero di appuntamenti futuri confermati
  (GET /api/platform/tenants/{id}/future-appointments → { count }), mai chi né quando. Con
  appuntamenti sceglie tra «Sospendi e annulla N appuntamenti futuri» e «Sospendi soltanto»;
  nessuna scelta è preselezionata e confermare senza scegliere mostra un errore. Senza
  appuntamenti resta solo «Sospendi». Se il conteggio fallisce, «Riprova» e niente sospensione.
- PUT /api/platform/tenants/{id}/status con cancelFutureAppointments=true (solo con Suspended,
  altrimenti 400 platform.cancel_requires_suspension): in una transazione l'attività diventa
  Suspended, gli appuntamenti Confirmed con inizio futuro diventano CancelledByBusiness (senza
  motivo) e le email vanno in coda. Un appuntamento cambiato nel frattempo dà 409
  booking.concurrent_update e non cambia nulla.
- Email ai clienti: una per cliente, con l'elenco dei suoi appuntamenti annullati, solo per gli
  appuntamenti con NotifyCustomer e un'email. Template nuovo e neutro: niente «sospesa», niente
  motivo, niente link alla pagina pubblica (è 404), pulsante «Chiama» col telefono dell'attività se
  c'è. Nessuna email a chi ha solo appuntamenti passati.
- Email a ogni titolare: riepilogo (appuntamenti annullati, clienti avvisati) e tabella dei clienti
  da chiamare (nome, telefono, data e ora) per gli appuntamenti senza email o con avvisi disattivati.
- Coda: tabelle TenantSuspensions e SuspensionNotices. Le righe contengono solo id e contatori:
  nomi, indirizzi e date si leggono al momento dell'invio, così un dato cancellato nel frattempo
  non parte (la riga diventa Skipped). Ordine: riepiloghi ai titolari, poi clienti dal primo
  appuntamento più vicino.
- Invio in background, a blocchi e idempotente: ogni email si prenota con un UPDATE condizionale
  (come i promemoria, DEC-012) prima di partire. Un errore ferma il giro e la riprova dopo 5 min,
  30 min, 2 h, poi ogni 6 h; dopo 8 tentativi l'email risulta non inviata. Limite di 80 email di
  sospensione al giorno UTC (Resend free: 100 al giorno in tutto, TD-009): oltre, l'invio riprende
  il giorno dopo.
- Chi invia: un BackgroundService nell'app, svegliato subito dalla sospensione, all'avvio e ogni
  10 minuti mentre l'app è sveglia; più POST /api/jobs/send-suspension-notices (20 secondi al
  massimo per chiamata) dal workflow GitHub «Suspension notices» tre volte al giorno e,
  facoltativo, da cron-job.org (docs/deploy.md §6).
- Piattaforma: la scheda di un'attività sospesa mostra lo stato degli avvisi dell'ultima
  sospensione (in invio, in pausa per il limite giornaliero, in pausa dopo un errore, completati;
  solo conteggi) e si aggiorna ogni 5 secondi durante l'invio. La riattivazione non ripristina
  gli appuntamenti annullati.

Alternatives:
Annullare sempre (il super-admin può voler sospendere per poche ore senza toccare nulla); mostrare
l'elenco degli appuntamenti nel dialog (contro la minimizzazione: il super-admin non consulta gli
appuntamenti); inviare tutte le email nella richiesta (lenta e soggetta al limite di Resend); solo
il job pianificato (con Render free in pausa le email partirebbero tardi); un'email per
appuntamento (più email, più quota).

Motivation:
I clienti non trovano un'attività chiusa senza preavviso e il titolare sa chi chiamare. La coda con
soli id evita copie di dati personali; prenotazione condizionale, riprova e limite giornaliero
rendono l'invio sicuro con il piano gratuito di Resend.
Rischio accettato: una prenotazione online partita pochi millisecondi prima della sospensione può
essere salvata dopo il conteggio della transazione e restare confermata; è molto improbabile e il
titolare la vede nel calendario alla riattivazione.

Status:
Approved (Massimo, 23/11/2026)
```

---

```text
Decision:
DEC-040 — Email al titolare per ogni nuova prenotazione online

Date:
2026-11-23

Context:
Il titolare scopre le prenotazioni online solo aprendo il calendario. Massimo ha scelto il
miglioramento n. 2 e ha deciso le regole il 23/11/2026, chiedendo di riusare il meccanismo delle
disdette (DEC-027). Interruttore ed email sono stati prototipati in Claude Design
(«Bookly – Avviso nuova prenotazione») e approvati.

Decision:
- Quando: solo per le prenotazioni del cliente dalla pagina pubblica (BookingService.BookAsync).
  Gli appuntamenti inseriti dall'attività dal calendario (DEC-037) non mandano avvisi.
- Destinatari: come le disdette, i titolari e il login dell'operatore dell'appuntamento. Un'email
  per persona (il titolare che è anche l'operatore ne riceve una). Si scrive solo a chi è ancora
  membro dell'attività e non ha eliminato l'account: la regola, in un metodo condiviso, vale ora
  anche per le disdette.
- Interruttore: nuovo, Tenant.NotifyOnOnlineBooking, separato da NotifyOnCustomerCancellation e
  attivo di default, anche per le attività esistenti (la migrazione mette true). Nelle
  Impostazioni i due interruttori stanno nel nuovo pannello «Avvisi via email».
- Email OnlineBookingNotice: oggetto «Nuova prenotazione: <cliente>, <data e ora>»; tabella con
  servizio, data e ora, operatore, telefono (se c'è, link tel:), email (link mailto:) e nota (se
  c'è). Pulsante «Apri il calendario» su /admin?data=AAAA-MM-GG, il giorno dell'appuntamento nel
  fuso dell'attività.
- Frequenza: un'email per ogni prenotazione, subito, inviata nella richiesta dopo la conferma al
  cliente. Un errore d'invio viene solo registrato nel log: la prenotazione resta salvata e gli
  altri destinatari ricevono comunque l'email (booking-domain: notifications).

Alternatives:
Solo i titolari (l'operatore saprebbe della prenotazione solo dal calendario); un interruttore
unico per prenotazioni e disdette (non si potrebbe tenere solo uno dei due avvisi); spento di
default (la funzione resterebbe sconosciuta); email essenziale senza contatti (il titolare
dovrebbe aprire il calendario per richiamare il cliente); riepilogo giornaliero (quota prevedibile,
ma avviso in ritardo e un job pianificato in più); invio in coda come le email di sospensione
(DEC-039: più robusto, ma più complesso; rimandato, TD-011).

Motivation:
Il titolare e l'operatore sanno subito chi arriva e possono richiamare il cliente dall'email.
Riusare il flusso delle disdette mantiene un solo modo di avvisare l'attività.
Costi accettati: ogni prenotazione online consuma fino a 2 email in più della quota di Resend
(100 al giorno col piano free, TD-009) e la risposta alla prenotazione aspetta anche questi invii
(TD-011). Il link al calendario apre l'attività selezionata in quel momento (TD-010).

Status:
Approved (Massimo, 23/11/2026)
```

---

```text
Decision:
DEC-041 — Revisione grafica: calendario su telefono, barra di salvataggio, campi e hover

Context:
Massimo ha chiesto il 24/11/2026 un giro sull'aspetto grafico: layout, link, hover, campi di
input con un ring animato, bottoni in fondo ai form e il calendario su telefono, dove «Nuovo
appuntamento» andava su una riga a sé e i filtri occupavano circa 300 px prima del primo
appuntamento. Ha scelto le soluzioni con domande a scelta e approvato il prototipo Claude Design
«Bookly – Revisione grafica e mobile».

Decision:
- Calendario, telefono: «Nuovo appuntamento» è un pulsante «+» flottante in basso a destra
  (PageAction, anche in Servizi, Staff e nella lista attività della piattaforma: da 640 px torna
  un bottone accanto al titolo). La data tra le frecce è il campo «Vai alla data» (un input date
  trasparente la copre). Giorno/Settimana a tutta larghezza. Operatore e «Mostra annullati» sono
  in un pannello «Filtri» con bozza (Azzera / Applica), badge col numero di filtri attivi e chip
  che li tolgono. Nella vista Settimana una striscia dei 7 giorni sceglie il giorno da elencare.
- Calendario, desktop: toolbar su una riga da 1280 px; sotto, il pannello Filtri. Passando su uno
  spazio libero della griglia compare l'anteprima «+ 10:30» dello slot (solo per slot non
  passati). Nella vista Giorno le intestazioni degli operatori non sono più colorate come «oggi».
- Form lunghi (Impostazioni, Orari, Brand, Profilo): una barra «Modifiche non salvate» con
  Annulla e Salva compare solo quando c'è qualcosa da salvare; su telefono è fissa in basso, da
  640 px è una card sticky in fondo al form. Annulla riporta i valori salvati.
- Dialog e conferme su telefono: Annulla e l'azione affiancati (1/3 e 2/3) invece che impilati;
  bottom sheet con altezza in dvh e animazione di apertura.
- Campi: stile unico in components/ui/fieldStyles.ts per TextField, SelectField, TextAreaField e
  gli input scritti a mano. Bordo più scuro in hover; al focus bordo primario e ring di 3 px che
  si allarga in 150 ms (sostituisce l'outline); ring rosso negli errori; etichetta colorata al
  focus. Solo token semantici: sulle pagine pubbliche segue il brand dell'attività.
- Hover e stati: Button senza hover quando è disabilitato e con effetto pressione; variante
  ghostDanger (rosso in hover) per cestini e rimozioni; hover su link, opzioni non selezionate,
  card cliccabili e blocchi della griglia. Un padding passato a Button sostituisce quello di
  default (prima vinceva px-4 per l'ordine del CSS generato).
- Link: percorsi da paths.ts con gli helper tenantPath, bookingPath, loginPath, registerPath
  (niente percorsi scritti a mano); telHref tiene solo cifre e «+» (il telefono accetta anche
  «.», «/» e «-», non validi in un link tel:); «Vedi pagina pubblica» si apre in una nuova
  scheda come in Impostazioni; i link in una nuova scheda lo dicono agli screen reader
  (NewTabHint); il logo dell'area gestione porta al calendario, non alla landing pubblica.
- Testi: ruolo tradotto nel riquadro dell'attività («Titolare» invece di «Owner»); NotFound e
  RouteError in i18n; «Ricordami» del login con CheckboxField.

Alternatives:
Icona «+» nella riga del titolo o «+ Nuovo» compatto (scartate da Massimo per il FAB); chip dei
filtri sempre visibili in una riga scorrevole o solo riordino dei controlli (scartate per il
pannello); salvataggio solo allineato in fondo al form o barra sempre visibile (scartate per la
barra che compare con le modifiche); due navigatori della data separati per telefono e desktop
(doppioni nel DOM e nei test).

Motivation:
Su telefono il calendario mostra gli appuntamenti dal primo schermo e l'azione principale è a
portata di pollice. Le modifiche non salvate si vedono subito anche in fondo a pagine lunghe.
Campi, bottoni e link hanno stati coerenti in tutta l'app e nei brand delle attività.
La safe area di iPhone è già nei padding (env(safe-area-inset-bottom)) ma resta inattiva senza
viewport-fit=cover (TD-012).

Status:
Approved (Massimo, 24/11/2026)
```

```text
Decision:
DEC-042 — Nuovo nome del prodotto: Turnora (solo il marchio visibile)

Context:
Il nome Bookly è già usato da altri prodotti. Il 24/11/2026 Massimo ha scelto Turnora
(«turno» + «ora», suona come «tornerà») tra quattro candidati verificati sul web: nessuna app o
software con quel nome; i più vicini sono Turno (pulizie per affitti brevi, USA) e Turnito
(prenotazioni, America Latina). Domini e marchi registrati non sono verificabili dalla sandbox:
li controlla Massimo (turnora.it / turnora.com, TMview e UIBM, classi 9 e 42).

Decision:
- Cambia solo ciò che vede chi usa l'app: logo e favicon, <title> e og:site_name (index.html e
  TenantPageMeta), testi i18n (anche note legali e pagina pubblica), oggetti e testi delle email,
  nome del file «Scarica dati» (turnora-dati-<data>.json), mittente di sviluppo, README e guide.
- Marchio scelto con il prototipo Claude Design «Turnora – Logo e rinomina» (proposta B):
  una freccia che gira attorno alle lancette, nel riquadro verde di sempre (#0f766e), accanto
  alla scritta «turnora» in Space Grotesk. Il segno è il componente BrandMark (stroke
  currentColor), usato da BrandLogo (ex BooklyLogo), dal fondo della pagina pubblica accanto a
  «Prenotazioni gestite con Turnora» e disegnato con gli stessi tracciati in public/favicon.svg.
  Sulla pagina pubblica il segno è senza riquadro e nel colore del testo, perché lì i token
  primari sono quelli dell'attività.
- «turnora» entra tra gli slug riservati; «bookly» resta riservato.
- Restano «Bookly» di proposito: namespace e progetti (Bookly.Api, BooklyApiFactory), variabili
  BOOKLY_*, token CSS --bk-*, header X-Bookly-Tenant, nomi dei cookie (__Host-bookly.auth,
  __Host-bookly.af), nome applicativo di Data Protection, chiavi di localStorage, account demo
  @bookly.local, file openapi/bookly-api.json, servizio Render e repository.

Alternatives:
Rinominare tutto, anche il codice interno (scartata da Massimo: tocca CI, segreti su GitHub e
Render, cron-job.org, e cambiare cookie o nome di Data Protection disconnetterebbe tutti gli
utenti); proposte di marchio A (calendario con la spunta, il segno di prima) e C (monogramma «t»).

Motivation:
Il cambio è tutto in superficie: nessuna migrazione, nessuna variabile d'ambiente nuova, nessun
utente disconnesso. Il componente BrandMark/BrandLogo ha un nome neutro, così un futuro cambio di
marchio tocca solo il suo contenuto.
In produzione va aggiornata a mano la variabile Email__From su Render («Turnora <…>»), che
decide il nome del mittente delle email.

Status:
Approved (Massimo, 24/11/2026)
```

```text
Decision:
DEC-043 — Icona e nome sulla schermata Home (iPhone e Android)

Context:
Aggiungendo Turnora alla schermata Home, iOS usava uno screenshot della pagina come icona
(c'era solo la favicon SVG) e Android non trovava un manifest. iOS rende nere le parti trasparenti
dell'icona, e i loghi delle attività sono spesso PNG trasparenti. Il server non elabora immagini:
salva il logo così com'è (DEC su loghi PNG/WebP, max 200 KB).

Decision (scelte da Massimo il 25/11/2026):
- Apertura in Safari/Chrome normale (display "browser"): niente modalità app a schermo intero,
  che toglierebbe il tasto indietro, separerebbe il login da Safari e richiederebbe la safe area
  (TD-012). Si può rivalutare nella revisione UI/UX.
- Turnora: apple-touch-icon.png (180), icon-192.png, icon-512.png (anche maskable), quadrati
  verdi pieni con il segno bianco al 56%, generati da apps/web/scripts/generate-icons.mjs
  (`npm run icons`) con gli stessi tracciati di BrandMark e favicon.svg. public/manifest.webmanifest
  senza start_url (vale la pagina aggiunta) e scope "/".
- Pagina pubblica /b/{slug}: nome e icona dell'attività. Quando il titolare carica il logo, il
  browser crea un PNG 256×256 senza trasparenza (logo opaco a tutto quadrato; logo trasparente al
  76% su bianco, o su #18181b se è chiaro) e lo invia insieme al logo (campo facoltativo "icon").
  Il server controlla firma PNG e misure (IHDR 256×256, max 256 KB) e lo salva in
  TenantLogos.IconData (migrazione AddTenantLogoIcon). Un logo inviato senza icona cancella quella
  vecchia. Nuovi endpoint pubblici: /api/public/tenants/{slug}/icon e
  /api/public/tenants/{slug}/manifest.webmanifest (nome dell'attività, start_url e scope
  /b/{slug}, icona dell'attività o quelle di Turnora). PublicTenantDto.brand.hasHomeIcon.
- TenantPageMeta sostituisce apple-touch-icon, manifest e apple-mobile-web-app-title di index.html
  (stringhe in ShellTags, controllate da IndexHtmlContractTests); useHomeScreenMeta fa lo stesso
  nella navigazione interna e rimette quelli di Turnora uscendo dalla pagina.

Alternatives:
Icona creata dal server con SkiaSharp (scartata: libreria nativa nel container e immagini degli
utenti lette dal server); sempre l'icona Turnora anche per le attività; modalità app a schermo
intero.

Consequences:
I loghi caricati prima di questa modifica non hanno icona: la Home mostra l'icona Turnora con il
nome dell'attività finché il titolare non ricarica il logo. Se il browser non riesce a disegnare
il logo, il logo si salva comunque, senza icona.

Status:
Approved (Massimo, 25/11/2026)
```

```text
Decision:
DEC-044 — Dettaglio appuntamento: pannello con azioni per stato e orari liberi

Context:
Il dettaglio aperto dal calendario era un dialog centrato con quattro bottoni sempre mescolati
(Completato, Non presentato, Sposta, Annulla). Per spostare si scrivevano data e ora a mano e
l'errore (orario occupato o fuori turno) arrivava solo dopo l'invio. Su telefono il dialog copriva
tutto, su desktop nascondeva il calendario. Prototipo approvato da Massimo in Claude Design
(«Turnora – Dettaglio appuntamento», 25/11/2026).

Decision:
- Componente Sheet (components/ui/Sheet.tsx): pannello dal basso con maniglia sotto 768 px,
  pannello laterale a tutta altezza (28rem) da 768 px, con lo sfondo leggero per lasciare in vista
  il calendario. Escape e sfondo chiudono; il comportamento comune con Dialog è nell'hook useModal.
  Ogni passo porta il focus sul proprio titolo, che dà il nome al pannello.
- Dettaglio: orario grande, data, servizio con durata e prezzo, operatore con la pausa, card del
  cliente con i tasti Chiama ed Email, nota del cliente. Le azioni seguono lo stato che l'API
  calcola già (canMove, canCancel, canMark):
  - futuro: [Annulla] e [Sposta];
  - iniziato o passato: «Com'è andata?» con [Completato] (verde) e [Non presentato] (arancio),
    più il link «Annulla appuntamento»;
  - completato, non presentato o annullato: sola lettura con un riquadro che spiega lo stato e
    «Prenota di nuovo per {nome}».
- Sposta: striscia di 14 giorni (frecce per gli altri; i giorni senza orario dell'operatore sono
  disattivati), operatori che offrono il servizio (il titolare tutti, un operatore solo sé stesso)
  e gli orari liberi ogni 15 minuti, divisi in Mattina e Pomeriggio. Sono calcolati nel browser
  dal calendario del giorno scelto (moveModel.freeSlots con checkSlot, che ora ignora
  l'appuntamento spostato): dentro l'orario di lavoro con la pausa, fuori dalle assenze, senza
  sovrapposizioni, non nel passato. Durata e pausa restano quelle prenotate, come fa l'API. Il
  bottone dice dove va («Sposta a ven 28 · 15:30»). Su desktop la griglia mostra il blocco
  «Nuovo orario» e l'appuntamento attuale tratteggiato; da 1280 px, finché il pannello è aperto,
  la pagina del calendario lascia 28rem a destra, così la griglia resta visibile accanto. L'API
  resta l'arbitro: un 409 lascia aperto il passo per scegliere un altro orario.
- Annulla: riepilogo, motivo con tre motivi frequenti a un tocco, avviso che non si può revocare
  (e che il cliente riceverà un'email solo se ha un indirizzo).
- Prenota di nuovo: apre «Nuovo appuntamento» con servizio, operatore e cliente già scelti.
  Per questo CalendarCustomerDto ha un nuovo campo Id (account o voce di rubrica), null per un
  account cancellato o una voce anonimizzata, gli stessi casi che la ricerca clienti esclude.
  CustomerPicker mostra il cliente già scelto anche senza una ricerca.
- Button: varianti dangerSolid, success e warning.

Alternatives:
Calcolare gli orari liberi con un endpoint nuovo (scartato: il calendario del giorno ha già
orari, assenze e appuntamenti, e l'API ricontrolla tutto); campi data e ora come prima con
l'avviso preventivo del nuovo appuntamento (meno immediato); lasciare il dialog centrato anche su
desktop (copre il calendario).

Consequences:
Il numero di visite del cliente previsto nel prototipo non c'è: l'API del calendario non lo
fornisce (resta nella scheda cliente). Nessuna migrazione.

Status:
Approved (Massimo, 25/11/2026)
```

```text
Decision:
DEC-045 — Correzioni responsive su telefono e tablet

Context:
Giro sul responsive chiesto da Massimo il 1/12/2026 (screenshot a 320, 390, 768 e 1280 px dello
stack locale). Problemi trovati: card del cliente nel dettaglio che tagliava email e telefono a
320 px, consenso privacy della registrazione con la casella nativa piccola, colore del brand in
un campo da 14 px (zoom su iOS), «Prossimo» che andava a capo in Clienti, campo «Ordine» poco
chiaro in Staff, percorsi che si sovrapponevano in Piattaforma › Navigazione, vista Settimana del
calendario illeggibile a 768 px e stretta a 1280 px.

Decision:
- Dettaglio appuntamento: card del cliente con i tasti «Chiama» e «Scrivi» affiancati (nome
  accessibile completo) e contatti sotto, che vanno a capo; l'origine sotto il servizio, la pausa
  sotto l'operatore.
- Registrazione: casella da 20 px con il testo scritto una volta sola (link compreso).
- Campi a 16 px dove mancavano (colore del brand), «Posizione nell'elenco» con spiegazione al
  posto di «Ordine», a capo sicuro su percorsi e contatti lunghi.
- Calendario, vista Settimana: elenco per giorno sotto 1024 px (scelta di Massimo), griglia da
  1024 px; la vista Giorno resta griglia da 768 px.

Alternatives:
Griglia della settimana con scorrimento orizzontale sul tablet (scartata: sette colonne strette
restano illeggibili).

Consequences:
Nessun cambiamento all'API.

Status:
Approved (Massimo, 1/12/2026)
```

```text
Decision:
DEC-046 — Tendine con shadcn/ui (Radix Select, Popover e cmdk)

Context:
Le select native avevano un aspetto diverso su ogni sistema, voci piccole e nessun dettaglio
(prezzo, ruolo, fuso). Massimo ha scelto shadcn/ui tra le opzioni proposte (1/12/2026).

Decision:
- components/ui/Select.tsx: Radix Select nello stile di shadcn/ui, scritto a mano (niente CLI):
  voci alte 44 px, seconda riga facoltativa, avatar con le iniziali, spunta sulla scelta,
  animazione pop-in. Il valore non può essere "" (Radix lo usa per «niente scelto»): per «Tutto
  lo staff» c'è il valore sentinella ALL_STAFF = 'all'. Con react-hook-form si usa Controller.
- components/ui/Combobox.tsx: Radix Popover + cmdk per le liste lunghe con ricerca.
  TimeZoneField mostra i fusi europei per città e paese in italiano («Roma (Italia) · UTC+1»,
  lib/timeZones.ts con Intl.DisplayNames); il valore salvato resta l'id IANA.
- Usate in: cambio attività, Orari e assenze, filtro operatore del calendario, Impostazioni (fuso
  e intervallo), nuova attività in Piattaforma, servizio di «Nuovo appuntamento». SelectField
  (select nativa) è stata rimossa.
- Popover a z-[60], sopra i dialog (z-50); useModal ignora l'Escape già gestito da Radix
  (defaultPrevented), così chiude la tendina e non il dialog.
- Test: polyfill jsdom in src/test/setup.ts (pointer capture, scrollIntoView, ResizeObserver) e
  helper chooseOption in src/test/select.ts.

Alternatives:
Componenti scritti da zero (più codice per tastiera, typeahead e screen reader che Radix dà già);
select nativa con freccia personalizzata (nessun dettaglio nelle voci).

Consequences:
Tre dipendenze nuove: @radix-ui/react-select, @radix-ui/react-popover, cmdk.

Status:
Approved (Massimo, 1/12/2026)
```

```text
Decision:
DEC-047 — «Nuovo appuntamento» con giorni e orari liberi

Context:
Nel dialog l'ora era una select di 65 voci dalle 06:00 alle 22:00, con «occupato» e «fuori
orario» nelle etichette, e l'ora proposta poteva essere fuori orario. Il passo «Sposta» (DEC-044)
sceglie già tra gli orari liberi. Prototipo approvato da Massimo («vai procedi», 1/12/2026).

Decision:
- Stessa scelta di «Sposta»: striscia dei giorni e orari liberi in Mattina e Pomeriggio, ora
  componenti condivisi (calendar/SlotPicker.tsx: DayStrip, SlotGrid, choiceChip). Il calcolo
  generico è moveModel.openSlots (durata e pausa del servizio); freeSlots per lo spostamento lo
  usa con l'appuntamento da ignorare.
- Il primo orario libero del giorno è già scelto; l'orario toccato resta finché è libero (cambiando
  giorno, operatore o servizio), altrimenti si passa al primo libero.
- «Altro orario, anche fuori orario»: campo ora a mano; orario occupato rifiutato, fuori orario
  con «Inserisci comunque» (come prima). Un punto vuoto cliccato sulla griglia che non è libero
  apre direttamente questo campo con quell'ora.
- Bottone «Salva alle 10:15» (o «Scegli un orario»), su una riga anche a 320 px.
- Servizio con la tendina nuova: durata, prezzo e «solo …» se lo offre una parte dello staff.

Alternatives:
Tenere la select con le etichette (lunga da scorrere su telefono, e permetteva di scegliere orari
occupati per poi trovare l'errore).

Consequences:
timeOptions e nextSlot rimossi. L'API resta l'arbitro (409, fuori orario senza conferma).

Status:
Approved (Massimo, 1/12/2026)
```

```text
Decision:
DEC-048 — Animazioni di pagine, passi, liste e conferma

Context:
Massimo ha chiesto animazioni «dove possibile» e ha scelto tre gruppi (1/12/2026): conferma della
prenotazione, liste e caricamenti, pagine e passi. Non ha scelto i controlli (FAB che si nasconde
scorrendo, indicatore delle schede).

Decision:
- Solo CSS (@theme di index.css), niente librerie. Con «riduci movimento» l'animazione dura
  0,01 ms e senza ritardi: si vede subito lo stato finale.
- Pagine: dissolvenza di 200 ms all'apertura, solo opacità ([&>*]:animate-page-in nei layout),
  perché una trasformazione renderebbe relative alla pagina le barre fisse (FAB, barra di
  salvataggio, barre della prenotazione).
- Prenotazione online: passo successivo da destra, precedente da sinistra (stato calcolato durante
  il render), solo sul contenuto e non sulla barra fissa; barra di avanzamento che scorre.
- Liste: utility animate-stagger, entrata a cascata di 30 ms per elemento fino al decimo.
- Caricamenti: components/ui/Skeleton.tsx (ListSkeleton, GridSkeleton) con una banda luminosa al
  posto della rotella; QueryState usa ListSkeleton (role status «Caricamento…»).
- Conferma della prenotazione: cerchio con rimbalzo, spunta che si disegna (pathLength 1), testo
  che sale dopo.
- Playwright gira con reducedMotion 'reduce': axe misura il contrasto sullo stato finale.

Alternatives:
Framer Motion (peso in più per effetti che il CSS fa già); View Transitions API (supporto da
abilitare link per link).

Consequences:
La rotella resta solo per il caricamento delle pagine lazy e delle protezioni d'accesso.

Status:
Approved (Massimo, 1/12/2026)
```

```text
Decision:
DEC-049 — Pagina principale per le attività con richiesta di demo

Context:
La homepage era un segnaposto (titolo e una frase). Massimo ha scelto una landing per le
attività con il modulo «Richiedi una demo» e un riquadro per i clienti, e ha approvato il
prototipo «Turnora – Homepage, tendine e animazioni» (1/12/2026).

Decision:
- features/home: titolo con calendario e pagina del cliente disegnati (HeroMock, con i colori
  dell'attività demo applicati da tenantThemeStyle), «Come funziona», sei funzioni, pagina di
  esempio, domande frequenti (senza la domanda sul prezzo finché non c'è), «Richiedi una demo» e
  il riquadro «Hai prenotato in un'attività che usa Turnora?».
- Modulo demo: react-hook-form + zod, invio a Web3Forms da browser (axios semplice, niente cookie)
  con campo trappola botcheck. Chiave in VITE_WEB3FORMS_KEY (build arg, pubblica per natura);
  senza chiave la sezione mostra solo email e telefono. Niente salvataggio nel database.
- Pagina di esempio da VITE_EXAMPLE_TENANT_SLUG (in sviluppo barberia-demo); senza, non compare.
- PublicHeader sulla home: fisso in alto, sezioni della pagina da 768 px, «Richiedi una demo» al
  posto di «Registrati» (i clienti si registrano mentre prenotano).
- Server: HomePageMeta scrive per «/» titolo, canonical e Open Graph (anteprima nei link
  condivisi su WhatsApp ed email); index.html ha la descrizione della landing.
- CSP: https://api.web3forms.com è sempre in connect-src (SecurityHeaders.BuiltInConnectSources).
  Eccezione voluta alla regola «origini extra solo da configurazione»: il modulo fa parte del
  prodotto e non deve rompersi se manca una variabile.
- Informativa privacy: sezione «Richiesta di una demo» e Web3Forms tra i fornitori.

Alternatives:
Endpoint dell'API che manda l'email con Resend (scartato per ora: Massimo usa Web3Forms per i
moduli che inviano email, e la quota giornaliera di Resend è già condivisa, TD-009); lasciare la
home com'era con un link alla registrazione.

Consequences:
Senza la chiave Web3Forms in produzione il modulo non compare (TD-013).

Status:
Approved (Massimo, 1/12/2026)
```

```text
Decision:
DEC-050 — Date picker a comparsa e operatore a tendina

Context:
I campi data aprivano il calendario del browser (blu su Chrome, diverso su ogni telefono),
fuori dallo stile delle tendine di DEC-046. L'operatore si sceglieva con bottoni affiancati
nella prenotazione online, in «Nuovo appuntamento» e in «Sposta»: con tanti operatori
riempivano lo schermo. Massimo ha chiesto entrambe le modifiche e ha approvato il prototipo
«Turnora – Date picker e operatore» (1/12/2026).

Decision:
- components/ui/MonthCalendar.tsx: react-day-picker con i colori delle tendine (giorno scelto
  pieno, oggi con il bordo, passaggio grigio, periodo in primary-soft con gli estremi pieni o
  no). Lo usano il calendario della prenotazione online (grande, con i token dell'attività) e
  DateField; LazyMonthCalendar lo carica solo all'apertura.
- components/ui/DateField.tsx: campo come le tendine (Radix Popover), nome accessibile
  «etichetta + data», «Oggi» sotto il mese. Usato per «Dal» / «Al» delle assenze (periodo
  colorato, «Al» non prima di «Dal», conteggio dei giorni).
- Calendario: la data tra le frecce apre lo stesso mese a comparsa; nella vista Settimana la
  settimana mostrata è colorata e scritta sotto il mese.
- Operatore: Select con «Qualsiasi operatore» in cima (prenotazione online) e, nell'area di
  gestione, il primo orario libero del giorno sotto ogni nome (staffItems con openSlots /
  freeSlots).
- Pagine dell'attività: tendine e calendari si aprono dentro il tema dell'attività
  (PortalContainerContext impostato da TenantLayout), che altrimenti perderebbero colori e font.
- Accessibilità: il dettaglio di una voce fa parte del suo nome (ItemText) e le iniziali sono
  disegnate dal CSS (axe conta come visibile anche il testo aria-hidden); la striscia dei giorni
  su telefono non usa più aria-label. Con una Select aperta axe segnala aria-hidden-focus
  (Radix rende modale la lista): nell'E2E quella sola regola è esclusa mentre è aperta.

Alternatives:
Stile del calendario del browser (non personalizzabile su iOS e Android); bottoni affiancati
con «Mostra altri» (più spazio e un tocco in più); un calendario a comparsa scritto da zero
(react-day-picker c'era già e dà tastiera e lettori di schermo).

Consequences:
I campi ora restano quelli del browser. Nessun cambiamento all'API.

Status:
Approved (Massimo, 1/12/2026)
```

```text
Decision:
DEC-051 — Orario di apertura dell'attività, copiato sui nuovi operatori

Context:
Un operatore nuovo nasceva senza orari: chiuso tutti i giorni finché il titolare non andava in
«Orari e assenze» a scriverli da zero. Massimo ha chiesto che parta con l'orario dell'attività,
per semplificare il lavoro ai clienti di Turnora. Gli orari però esistevano solo per operatore.
Massimo ha scelto un orario di apertura in Impostazioni, con «Usa l'orario di apertura» per gli
operatori già presenti, «Copia su…» nell'editor degli orari (miglioramento 20) e gli orari
sulla pagina pubblica; per le attività esistenti l'orario del primo operatore. Ha approvato il
prototipo «Turnora – Orario di apertura» (1/12/2026).

Decision:
- Tabella OpeningHours (TenantId, DayOfWeek, StartLocal, EndLocal; ITenantOwned), stesse regole
  di WorkingHours (WeeklyIntervals.Normalize: niente fasce vuote o sovrapposte).
- GET /api/admin/opening-hours per tutti i membri (lo staff lo usa per i propri orari),
  PUT solo per i titolari. Settimana intera, come gli orari degli operatori.
- È un modello: CatalogService.CreateStaffAsync copia le fasce sul nuovo operatore nello
  stesso SaveChanges. Cambiarlo non tocca gli operatori che ci sono già. Disponibilità e
  prenotazioni restano calcolate sugli orari dei singoli operatori.
- Migrazione AddOpeningHours: per ogni attività copia gli orari del primo operatore che ne ha
  (attivi prima, poi SortOrder). Attività senza operatori o senza orari: vuoto.
- Impostazioni: pannello «Orario di apertura» con lo stesso editor di «Orari e assenze»
  (WeeklyHoursFields), salvato dalla stessa barra delle altre impostazioni con due richieste
  separate, solo per ciò che è cambiato.
- Staff: «Nuovo operatore» mostra «Parte con l'orario di apertura» con il riepilogo
  («Lun – Sab 09:00–13:00 · 14:30–19:00»), o l'avviso arancione se l'orario manca.
- Orari e assenze: «Usa l'orario di apertura» carica l'orario nell'editor senza salvarlo
  (la barra lo dice: «Caricato l'orario di apertura: salva per darlo a …»); con gli orari già
  uguali compare «Uguale all'orario di apertura».
- Editor degli orari: «Aggiungi» e «Copia» nella riga del giorno. «Copia» apre un Radix Popover
  con i giorni da sostituire (tutti tranne la domenica già spuntati, «Tutti gli altri giorni»
  a tre stati). Su telefono è lo stesso popover, non un pannello dal basso: sta in 320 px e
  scorre se lo schermo è basso.
- Pagina pubblica: PublicTenantDto.OpeningHours e la riga «Aperto oggi · …» / «Chiuso oggi ·
  riapre … alle …» (giorno nel fuso dell'attività) che apre la settimana. Stato in grassetto
  con il colore del testo, non verde o rosso, perché i token success/danger non seguono il tema
  scuro dell'attività.

Alternatives:
Copiare gli orari dal primo operatore senza un concetto nuovo (fragile: può essere un
part-time); una tendina «Copia gli orari da…» nel form del nuovo operatore; applicare ogni
modifica dell'orario di apertura a tutti gli operatori (cancellerebbe gli orari personalizzati).

Consequences:
La pagina pubblica mostra l'orario abituale: ferie e assenze non compaiono lì (le
prenotazioni restano corrette). Dal miglioramento 35 il super-admin può già impostare l'orario
di apertura nel dialog «Nuova attività» della Piattaforma (stesso editor, facoltativo:
`CreateTenantRequest.OpeningHours`, salvato nello stesso SaveChanges dell'attività e validato
con WeeklyIntervals prima di creare qualcosa); lasciato vuoto, l'attività parte chiusa finché
il titolare non lo imposta.

Status:
Approved (Massimo, 1/12/2026)
```

```text
Decision:
DEC-052 — Orario di apertura nei dati strutturati per Google (SEO locale)

Context:
Miglioramento 33. Con l'orario di apertura (DEC-051) Google può mostrare l'attività con gli
orari nei risultati locali, se la pagina pubblica li dichiara con schema.org.

Decision:
- TenantPageMeta, che già scrive title, canonical e Open Graph per /b/{slug}, aggiunge un
  blocco <script type="application/ld+json"> con un LocalBusiness: @id e url (la pagina
  canonica), name, telephone, address (PostalAddress con l'indirizzo intero in streetAddress,
  perché è un solo campo libero), image (il logo, se c'è) e openingHoursSpecification.
- Un OpeningHoursSpecification per ogni fascia distinta, con tutti i giorni che la hanno:
  «Lun–Sab 09:00–13:00 e 14:30–19:00» diventano due voci di sei giorni. I giorni chiusi non
  compaiono. Orari HH:mm nell'ora locale dell'attività, come chiede schema.org.
- Proprietà senza valore (telefono, indirizzo, logo, orari) si omettono.
- JSON scritto con System.Text.Json e JavaScriptEncoder.Create(UnicodeRanges.All): < > & e
  le virgolette diventano \uXXXX (un nome non può chiudere lo script), le lettere accentate
  restano leggibili. Il blocco è un data block: la CSP (script-src 'self') non lo riguarda.
- Solo lato server: Google legge l'HTML servito; la navigazione interna della SPA non lo
  ricrea. Attività sospese o inesistenti (404) non hanno il blocco.

Alternatives:
Un tipo più preciso (HairSalon, BeautySalon…) richiede la categoria dell'attività, che oggi
non c'è; JSON-LD scritto dal frontend (Google lo legge solo dopo il rendering, meno
affidabile); microdata nel markup della pagina.

Consequences:
Nessun cambiamento all'API né al frontend. Chiusure per ferie e festivi (miglioramento 20)
potranno aggiungersi come specialOpeningHoursSpecification. L'indirizzo in un solo campo
limita la qualità dei dati per Google (via, CAP e città separati sarebbero meglio).

Status:
Approved (Massimo, 7/12/2026: miglioramento 33)
```

```text
Decision:
DEC-053 — Orario di apertura applicato agli operatori spuntati

Context:
Con DEC-051 cambiare l'orario di apertura non toccava gli operatori già presenti: per ognuno il
titolare doveva aprire «Orari e assenze», premere «Usa l'orario di apertura» e salvare.
Massimo ha chiesto (miglioramento 34) che, quando cambia l'orario di apertura, si possa
applicarlo anche agli operatori che spunta. Ha scelto di procedere senza prototipo (7/12/2026).

Decision:
- PUT /api/admin/opening-hours accetta SaveOpeningHoursRequest: Intervals più
  ApplyToStaffIds facoltativo (al massimo 200). Gli orari settimanali degli operatori indicati
  vengono sostituiti con una copia della nuova settimana nella stessa transazione
  dell'orario di apertura: o si salva tutto o niente. Assenze e appuntamenti non cambiano.
- Un id che non è un operatore dell'attività (filtro del tenant) risponde 404
  booking.staff_not_found e non salva niente. Id ripetuti contano una volta sola.
- Impostazioni: sotto l'editor, solo mentre l'orario di apertura ha modifiche non salvate,
  il riquadro «Applica anche agli operatori» (fieldset con spiegazione, «Tutti gli operatori»
  a tre stati se gli operatori sono più di uno, operatori non attivi con «Non attivo»).
  Nessuno spuntato di default: gli orari diversi possono essere voluti (un part-time).
- Con qualcuno spuntato la barra dice «L'orario andrà anche a N operatori» e il pulsante
  diventa «Salva e applica»; il toast «Orario applicato a N operatori». Annullare le
  modifiche toglie anche le spunte.
- Frontend: useSaveOpeningHours scrive in cache gli orari degli operatori spuntati e
  invalida il calendario. La lista degli operatori non blocca la pagina: se non arriva, il
  riquadro non compare.

Alternatives:
Spuntare in automatico gli operatori con gli orari uguali al vecchio orario di apertura
(servirebbe un dato in più dall'API, possibile miglioramento); applicare sempre a tutti
(cancellerebbe gli orari personalizzati); un dialog di conferma dopo il salvataggio (un passo
in più, la scelta è già visibile nella barra).

Consequences:
La sostituzione non si può annullare dall'app: chi spunta un operatore per errore deve
riscriverne gli orari in «Orari e assenze».

Status:
Approved (Massimo, 7/12/2026)
```

```text
Decision:
DEC-054 — Chiusure dell'attività per ferie e festivi

Context:
Le assenze erano solo per operatore: per chiudere l'attività ad agosto o a Natale bisognava
inserire un'assenza per ciascuno, e la pagina pubblica non diceva perché non c'erano orari.
Massimo ha chiesto le chiusure di tutta l'attività, mostrate anche sulla pagina pubblica
(«Chiuso per ferie fino al …»), e ha approvato il prototipo «Turnora – Chiusure per ferie e
festivi» (7/12/2026). (DEC-051…053 sono delle PR sull'orario di apertura, aperte in parallelo.)

Decision:
- Entità TenantClosure: giorni locali interi, inizio e fine compresi (DateOnly, nessun istante:
  un cambio di fuso tiene chiusi gli stessi giorni), tipo Vacation / Holiday / Other (Ferie,
  Festività, Altro) ed etichetta pubblica facoltativa (max 60). Al massimo 366 giorni, fine non
  nel passato, nessuna sovrapposizione con un'altra chiusura (409 admin.overlapping_closure);
  chiusure adiacenti consentite.
- /api/admin/closures (GET, POST, DELETE), solo titolare. Come per le assenze, gli appuntamenti
  già presi restano: la risposta dice quanti sono e la UI avvisa di spostarli o annullarli.
- AvailabilityService: nei giorni chiusi nessuno slot (quindi niente prenotazioni online né
  giorni disponibili nel calendario della prenotazione). Dal calendario un inserimento in un
  giorno chiuso risponde 422 admin.business_closed e si conferma con AllowOutsideHours, come
  fuori orario; «Sposta» su un giorno chiuso è rifiutato.
- CalendarDto.Closures: il calendario mostra «Attività chiusa · Ferie» sopra la griglia e
  «chiuso» nella striscia della settimana; gli orari liberi (openSlots) sono vuoti.
- /api/public/tenants/{slug}/closures: oggi nel fuso dell'attività e le chiusure fino
  all'orizzonte di prenotazione, con quelle adiacenti unite (Closures.Merge), così «fino a»
  indica l'ultimo giorno prima della riapertura. Endpoint a sé per non toccare PublicTenantDto.
- Pagina pubblica e passo «Giorno e orario» della prenotazione: ClosureNotice con «Chiuso per
  ferie fino a domenica 23 agosto · Riapriamo lunedì 24 agosto» (oggi chiuso) o «Chiuso per
  ferie dal 10 al 23 agosto» (in arrivo), nei colori dell'attività.
- Gestione: riquadro «Chiusure dell'attività» in Orari e assenze (solo titolare), con
  l'anteprima della frase che vedranno i clienti.

Alternatives:
Un'assenza per ogni operatore (lungo, e la pagina pubblica non lo sa); chiusure con orari
(per mezza giornata bastano le assenze degli operatori); annullare da soli gli appuntamenti
nei giorni chiusi (irreversibile, manda email: deve deciderlo il titolare).

Consequences:
Nuova tabella TenantClosures. I giorni chiusi nei calendari a comparsa e nelle strisce dei
giorni sono arrivati con DEC-056.

Status:
Approved (Massimo, 7/12/2026)
```

```text
Decision:
DEC-056 — Giorni chiusi e pieni segnati nei calendari

Context:
Nei calendari a comparsa (DEC-050) e nelle strisce dei giorni di «Sposta» e «Nuovo
appuntamento» non si vedeva dove c'era posto: la prenotazione disattivava insieme giorni chiusi
e giorni pieni, il calendario dell'area attività non segnava niente. Miglioramento 31; Massimo
ha approvato il prototipo «Turnora – Giorni chiusi e pieni nel calendario» (7/12/2026).
(DEC-055 è riservato alle aperture straordinarie, in lavorazione in parallelo.)

Decision:
- AvailabilityService.ComputeAsync calcola per ogni giorno, oltre agli slot, uno stato:
  Free, Full (si lavora ma nessun orario libero), Closed (chiusura dell'attività, DEC-054),
  Off (nessuno degli operatori considerati lavora quel giorno della settimana), Absent (chi
  lavora è in assenza per tutte le sue fasce). Le regole (fuso, operatori, durata, intervallo,
  preavviso, orizzonte, appuntamento da ignorare) stanno in SlotRules.
- Pubblico: PublicDayDto.Status con Free / Full / Closed (Off e Absent diventano Closed: al
  cliente non serve sapere perché nessuno lavora). Available resta.
- Area attività: GET /api/admin/availability/days (from, to fino a 62 giorni, staffId,
  serviceId, ignoreAppointmentId), TenantMember; il titolare vede tutti, un operatore sé
  stesso. Stesse regole degli orari liberi del browser: passi di 15 minuti, nessun preavviso né
  orizzonte, solo orari non ancora passati. Senza servizio «pieno» vuol dire che non entra
  nemmeno il servizio attivo più corto; con ignoreAppointmentId vale la durata
  dell'appuntamento da spostare, che non occupa il suo giorno. Prima di oggi: Past.
- UI: MonthCalendar accetta marks (chiuso barrato, pieno con un puntino arancio, già assente
  su fascia ambra) e aggiunge la spiegazione al nome accessibile del giorno («martedì 24
  dicembre 2026, chiuso · Natale»); DayMarksLegend sotto il calendario.
  - Calendario, «Vai a una data»: giorni chiusi e pieni del mese mostrato (filtro operatore
    compreso), tutti sceglibili; sotto, cosa ha il giorno mostrato.
  - «Sposta» e «Nuovo appuntamento»: nella striscia «chiuso» (non sceglibile) o «pieno»
    (sceglibile, l'elenco degli orari spiega).
  - Assenze: riposo dell'operatore e chiusure barrati, assenze già prese su fascia ambra;
    «pieno» non conta.
  - Prenotazione online: chiuso barrato e pieno col puntino, entrambi non sceglibili.

Alternatives:
Calcolo nel browser dai dati del calendario (servirebbe caricare un mese di appuntamenti per
ogni striscia); un endpoint per ogni schermata; segnare solo i giorni chiusi.

Consequences:
Una richiesta in più quando si apre un calendario o una striscia (fino a 31 o 14 giorni). Lo
stato è sotto la chiave del calendario: nuovi appuntamenti, chiusure e assenze lo aggiornano.

Status:
Approved (Massimo, 7/12/2026)
```
