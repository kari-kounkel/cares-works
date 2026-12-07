# KARI source for Communications integration

This branch captures the existing KARI application source for integration. It is **not a deployment** or a replacement for production/client data.

## Source provenance

- Frontend: exact source from the tested December 7 upload-only preview `dpl_BSCHmDHDdRG728FZtKEWab8K75Dx`, which preserves the stable KARI baseline `dpl_Goy2EVZHSiRGA19Rwd7DJYHYTD6C` with its bounded uploader changes.
- Latest working Email workspace, folders, unsubscribe, mail API/core, Ask KARI inbox, calendar and supporting components are under `src/`.
- Communications server handlers: `supabase/functions/kari-mail/`, `kari-calendar/`, `kari-ask-inbox/`, copied from the existing local source. They have **not** been represented as freshly downloaded, byte-identical deployed Edge functions. Verify the live function version before any future release.
- Existing Queue/Week/Vault components and their pending shell patch remain in this repository. That separate preview is **not published**; its main shell is not substituted for the stable frontend here. Actual calendar fetch failure in that preview remains unresolved and must not be called accepted.
- No RAV acceptance patch, unrelated active-checkout changes or new deployment is included in this commit.

## Communications integration entry points

- `src/main.jsx`: existing authenticated shell and navigation.
- `src/EmailWorkspace.jsx`, `MailFolders.jsx`, `MailUnsubscribe.jsx`, `mail-api.mjs`, `mail-core.mjs`, `email.css`: mail UI and contracts.
- `src/AskKariInbox.jsx`, `ask-kari-inbox.css`: existing external inquiry management UI.
- `src/assignment-email.mjs`, `AssignmentEmail.jsx`: existing exact-message review/send workflow.
- `supabase/functions/kari-mail/`: Gmail/Microsoft routing, folders, unsubscribe and server-side approval handling.
- `supabase/functions/kari-calendar/`: existing unified calendar handler.
- `supabase/functions/kari-ask-inbox/`: existing authenticated conversation/reply handler.
- `sql/`: source for existing folder/unsubscribe migrations; **do not apply blindly**. The initial deployed mail schema migration is not reconstructed here. Existing infrastructure is authoritative; no migration was run.

## Privacy and configuration

No `.env` files (including examples), credential values, CLI state, private directory, source documents, uploads, saved emails/drafts, database exports, dependencies or build output are included.

Client-specific proposal/agreement content, recorded payment defaults, personal call context and client email addresses embedded in templates were removed or replaced by clearly marked placeholders. These intentional replacements are listed in `docs/COMMUNICATIONS-SOURCE-MANIFEST.json`. They affect **this integration copy only**; approved client documents and live records are unchanged. Do not use placeholder templates to overwrite saved client documents.

Public CARES sender identities, non-secret project/record identifiers needed by existing authorization/routing, brand assets and explicitly fictional demonstration data remain. Public client-specific reference images/logos are intentionally omitted; optional non-Communications views can have missing reference images. This is a source handoff, not a visual release certification.

Required frontend environment variable names are `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Existing Vite validation deliberately restricts hosted mode to the authorized KARI backend; obtain approved configuration through the existing secure process. No key is supplied in this branch. Server credentials remain in the existing environment/Vault and must never be committed or exposed to the browser.

## Local checks

From `flowsuite-kari`: install locked dependencies with `npm ci`; run `npm test`; build with `npm run build` using approved configuration. The handoff build was checked with a noncredential placeholder key, strictly for compilation. It did not authenticate, read mail, send mail or contact a live backend.

Validation: **42/42 included synthetic unit tests passed**, no skips; fresh Vite build passed. Existing bundle-size warnings remain. Private-fixture integration/database tests were intentionally not copied; no live mail behavior is claimed newly verified by this source handoff.

Both root and KARI Vercel configuration disable Git-triggered deployment on this branch. No dependency upgrade, deploy, alias, live settings change, email or database mutation was performed. Do not deploy this branch without separate review and the required release gates.
