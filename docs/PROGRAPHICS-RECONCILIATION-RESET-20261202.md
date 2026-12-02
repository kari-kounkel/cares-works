# Current ProGraphics reconciliation state — December 2

Live accepted deployment `dpl_2XkcnsLp2njeJVTvRbPbt5q5T8Mb`, https://tools.caresmn.com/prographics. Accepted source `.prographics-release/guarded-fd2fa089-192f-428d-ab72-bef2878daf46`; never deploy the dirty repository root.

## Latest authority and production data changes

Kari superseded the proposed October amendments: explicitly undo both newly saved October reconciliations, return CorTrust to September30, remove old unreconciled leftovers, simplify the interface, and let her reconcile herself. The proposed eight-item amendment was NEVER applied.

Tested `undo-two.sql` in the isolated clone, then applied it as one guarded transaction. Reopened31 original rows by restoring only reconciliation flags. Removed only two generated, unposted suspense adjustments456.37/2831.33 and the two October reconciliation headers. Complete originals were retained in internal recovery history. Categories, payments, source amounts/dates, documents, native journals and GL lines stayed unchanged. CorTrust last saved statement is September30, ending1248785 cents. No430.45 entry was created.

Owner-directed cutoff cleanup removed283 entries from working lists using existing reversible visibility events: old unreconciled pre-September30 records and three verified old/replacement CorTrust copies. Actual source rows, journal postings, categories and all cleared records stayed intact. Do not reintroduce these dismissed records automatically. Later user restores override dismissal. The two user-restored US Bank1344 records, WSDisplay405.00 and B2Sign29.23, were subsequently reconciled by the user in reconciliationfff1891c-7c95-4493-9fc3-aeda1a8dce4a; preserve that reconciliation. Their older copies remain dismissed; one has an existing GL link and must never be physically deleted or reposted merely to clean up a screen.

Kari supplied an exact October12 CorTrust list, then added the omitted297.85 check. Saved a statement-specific working set of14 existing source IDs in the existing book audit, exposed through a role-checked read-only RPC. This is a working checklist, NOT a reconciliation or accounting posting. One27.41 incoming Home Depot record and13 outgoing items:52.99,7.99,93.40,11.32,28.46,5.20,124.18,44.98,353.36,132,187,415.83,297.85. Existing categories retained. The original27.41 deposit and original posted297.85 check are reused; no duplicate financial entries. Start12487.85 plus27.41 minus1754.56 equals10760.70. Kari performs the actual reconciliation herself. If she changes this exact statement list later, revise the confirmed working set deliberately; never silently broaden it or post its excluded copies.

## Published interface

All bank/card accounts use the same source checklist rules; category presence no longer blocks checking. Explicit provider removals, dismissals and matches are honored. Distinct active transaction IDs are not suppressed by an amount-only or exact-date guess. The user-confirmed October12 set displays exactly14 rows once each.

Removed the overlapping-import, already-imported, dismissed-copy and already-reconciled technical blocks from the reconciliation dialog. Preserved Register/history access and the existing financial/accounting controls elsewhere. Restored the familiar Bank reconciliations account cards as the default Statements & reconciliations page, with Attach PDF beside past statement dates. Additional original-statement archive stays collapsed and controller-only. Existing Notebook toolbar unchanged.

After a successful save, an optional Review outstanding transactions dialog offers Keep outstanding / Close or Delete selected duplicates. Nothing is preselected. New role-checked `prographics_remove_unreconciled` removes chosen unposted leftovers from working lists using existing visibility storage; actual source rows remain recoverable. It atomically rejects cleared/reconciled, posted, payment-linked or matched records. It verifies removal by rereading existing visibility. No extra journal/mapping decisions are required. Migration files20261202212945 and20261202213651 are applied. No new tables, database, bank sync, bank connection/cursor changes or historical invoice posting.

## Verification and release

15 relevant tests passed. Additional isolated tests passed for undo/retry, cutoff cleanup, actual Betty-role duplicate removal, source preservation, cleared-item atomic rejection and tenant isolation. New statement-set reader tested under Betty's actual role.

Fresh guarded builds and staged browser checks passed. Staged/live Chrome under actual Betty permissions verified the exact14 IDs, zero difference with the supplied statement ending amount, saved categories, absence of technical panels, restored account/document page and AttachPDF, and opening every available bank/card account. Post-save cleanup and delete were tested using intercepted synthetic save/removal responses; no real financial test transaction or reconciliation was sent. Real database cleanup behavior was separately verified in the isolated clone. Shared CARES/Minuteman routes passed.

Initial live gate saw a stale login module MIME response immediately after promotion. Asset verification returned200 JavaScript, and a complete fresh live role/browser/shared-route recheck passed with the same deployed source/configuration receipt. Report now production-accepted, preserving initial failure evidence. No second publication or rollback was used for that recheck. Temporary agent-only sessions were revoked.

## Remaining work and corrections to earlier claims

Kari is proceeding October12, October30, November, then every credit-card statement. Account opening/checklist verification is NOT certification that each card statement is reconciled. Do not announce that financial work complete.

Only newly stored original PDF located is Enhanced_Statements_November_2026.pdf, document360b23d6-e110-4a74-8dc5-6dec3d8c28f5. Its actual dates are November2–30, not October30. All stored objects were checked; no newly saved October30 PDF was found. The November original was downloaded read-only into the private release folder and remains unchanged on the server. Verify the actual October original/upload before claiming its records/balance certified.

The agent inferred an October closing-balance explanation from November's preceding balance; Kari explicitly rejected that balance analysis. That explanation was retracted. Do not set an October30 ending balance or alter any transaction based on that inference. No October30 working set or financial correction was applied from it. Prior430.45 remainder analysis is superseded by the undo; it is not a transaction and was never posted by the agent.

Earlier unrelated invoice8751 void/category-clear/posting-context work is still separate prepared work; not shipped here. Nothing in this release voided an invoice or changed check/PO/invoice/PDF/email workflows.
