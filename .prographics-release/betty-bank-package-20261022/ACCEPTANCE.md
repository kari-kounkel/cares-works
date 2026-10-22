# Betty bank connection — live accepted, October 22, 2026

Live application https://tools.caresmn.com/prographics. Deployment dpl_73R4Wz5hZtKCNNr25LcwCTZUmna1; rollback dpl_FjduJ44oQjydBx5XqPM33RyYXKs1. Exact source guarded-230e0024-afc0-41b4-8927-4603b6db3020.

Betty now has Admin → Connect a bank / card, separate from controller account/category configuration. Existing MFA gate retained; verified bank credentials are still required. Kari retains access; Dave receives no new access. No role grants, SQL migration or accounting activation. Connection/exchange/sync errors are surfaced rather than ignored. Existing Notebook toolbar and category controls unchanged.

PASS: fresh source build, source/config validation, protected full shared smoke, actual Kari/Betty/Dave preserved workflow tests, Betty bank-page visibility and MFA redirect, no token request before MFA, Dave unchanged, exact same candidate promoted, full live checks passed. Only workspace JSX runtime changed; other source/assets unchanged. Provider connection/exchange/import blocked during acceptance. No real bank connection or financial transaction is claimed as tested. Staff must complete actual bank login/MFA to connect.

Initial candidate held because old acceptance expected 271 journals. Read-only verification found 273 current sealed bookkeeping journals; exact acceptance updated to 273. Automatic review rejected a proposed wildcard check; no workaround used. Exact-count tests passed. This work created no journal entries or bank imports. Prior bank-sync incident remains recorded separately.

All own test sessions revoked. Existing email service v14 and retained zero-dollar email-review invoice remain unchanged. Production bank credentials and physical acceptance remain human steps.
