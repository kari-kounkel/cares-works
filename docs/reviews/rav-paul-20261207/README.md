# RAV — Paul’s December 7 acceptance feedback

Prepared for Kari’s review. **Not published.**

Working local review: http://127.0.0.1:5397/qa/review.html

## Source and baseline

Original Gmail message `1a2517cf8bd80621`, “Re: Calendar suggestions,” from RAVMOTORS Office / Paul at December 7, 2026, 11:11 AM Central. All seven original PNG attachments retrieved and visually inspected, in message order. Private originals and before/after screenshots remain under `work/rav-paul-feedback-20261207`.

Actual domain `flowsuite.caresmn.com` resolved to `dpl_H82FBt2ZDNfF1PWVRHqTZkvcKNW6`, project `prj_BcnrvAaeAk9eenpAZE4SCV1VVrYU`. Source downloaded through the authenticated deployment API and verified against provider SHA-1 hashes before editing. Current original FlowSuite repository HEAD was `d42d2be108db4bc4a181d9802a774a2aa886a0b2`. Existing tracked modifications were STATUS.md and the December 2 ProGraphics Lite / December 4 MARCO checkpoints; none changed by this work.

## Implemented in isolated source

1. Visible Next label in both disabled and enabled states. Root cause: the first and last child rules applied to the same first-step button, producing white text on white. Explicit RAV-only navigation classes fix this. Next/Submit are blue; Back is secondary.
2. Compact fully filled category-color entries, pending dot, stock identifier, short year/model, separate FP badge. Existing configured category colors preserved; no preference or old-record migration. Wholesale W and no-commission NC remain distinguishable. Unknown historical categories stay neutral rather than inferred.
3. Fixed 240px days, five visible entries, clickable remaining count. Day summary lists every loaded entry, including historical entries, using existing canonical records. No new dataset, filtering or mutation. Scrolling is at month or day-summary level, never within a day cell.
4. Sale popup follows Paul’s seventh reference: year/model identity, stock/date/type, payments with amount/markup/vendor fee, trade information/payoff, Warranty/GAP costs/markup/customer price, customer telephone and notes. Unrecorded values remain absent/dashes. Existing legacy amounts remain explicitly legacy amounts. No arithmetic or accounting write logic changed.
5. Original/current/proposed information remains available; comparison automatically opens for a proposed correction. Existing approval, trade stock intake and correction actions are retained with the same role guards.
6. Popup width/position adapts to desktop/tablet/iPhone; selecting a sale from an overflow summary anchors to its actual day after the summary disappears. Scoped box-sizing prevents tablet overflow. Mobile tables show all financial columns without clipping.

## Affected production paths

- `src/modules/mvi/RavSales.jsx`
- `src/modules/mvi/RavSalesWindows.jsx`
- `src/modules/mvi/rav-sales.css`
- New `src/modules/mvi/RavSalesPresentation.jsx`

These four complete candidate files are in `patch/`. Source remains isolated at `C:/dev/cares-works/work/rav-paul-feedback-20261207/source`; original shared repository runtime files have not been replaced. This is a scoped review patch for the existing application, not a new application or repository.

## Verified

- **38/38 native RAV regressions passed**, no skips. Includes exact Paul PDF byte preservation in an in-memory receiver test, receipt parsing, duplicate prevention/vehicle costs, currency validation, date edits and settings behavior. No PDF imported to RAV.
- Chrome desktop1536/tablet820/iPhone390: zero/one/five/seven/fifteen-sale days, no day scrolling, five-entry limit, complete overflow summary, popup, visible Next, blue Next/white Back, VIN lookup, mixed finance/check payments, trade-in, warranty, FP, Back retention, explicit submission, reload, approval/correction and day lock/reopen passed with persistent browser-local fictional data. No external API requests from these UI tests.
- Actual existing backend: disposable QA organization and authenticated sales/accountant identities. Correct roles returned; sales denied approval, lock, reopen, history edit and settings; both identities denied real RAV tenant; accounting lock/reopen persisted only in QA. **Zero synthetic database sales created.** QA users/membership/day records removed.
- Hash comparison of actual RAV sales, revisions, calendar events, reviewed days, invoices and snapshots remained unchanged during permission checks.
- Fresh main Vite application build passed; **590 unrelated baseline runtime files** preserved by hashes. Existing bundle-size, pdf.js eval and mixed dynamic/static import warnings remain; no dependency changes.
- Manual screenshot inspection confirmed desktop and mobile readability and column visibility. Final results in `evidence/`.

UI fixture persistence is not evidence that a newly submitted real sale was saved to the live backend. Actual submit/approve persistence was intentionally not retested with production sales. Existing write handlers are unchanged. This distinction is explicit in the review.

## Shared infrastructure and release

No database/schema/Edge/API/auth/tenant/router/dependency changes. No original KARI/MARCO/DAC/ProGraphics/FSBooks runtime file changes. No Frazer request or posting. No messages/invitations sent. Existing invoice email work remains stopped under Kari’s kcocares.com direction.

**Review-ready, not production-release accepted.** Kari reviews the working local preview first. A later approved release must recheck the current shared baseline, overlay only the four listed files into isolated source, run the canonical production release workflow and full staged/shared-route/live smoke, preserving any intervening MARCO or other shared changes. Do not deploy the local QA harness, private original PDF, test identities or private evidence. No promotion or domain change was performed here.

## Next action

Kari’s visual acceptance, then a separately authorized guarded production release. No additional product directive or design clarification is needed for these six corrections.
