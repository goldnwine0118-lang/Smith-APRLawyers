# Smith 3.0 — database release gate

Static review of supabase/schema.sql (blob e5d3f41c551ff20326bb9699321bb2b131b1e99a). Live database xlpaekjbxlabzuajolvo returned permission denied; no live schema or data verified.

## Findings
- High: handle_new_user grants owner to first signup; replace with explicit trusted bootstrap after verifying existing owner.
- High: staff-wide policies for matters, files, outputs, drafts and knowledge do not enforce per-matter assignment; define access model and test cross-user isolation before changing policies.
- High: security definer helpers have no explicit search_path in this source; inspect live grants, ownership and callers before hardening.
- High: messages permits conversation owner to write either role; server-generated assistant messages need separate authorization.
- Medium: jobs permits staff-wide reads; review payload confidentiality.
- High: netlify/lib/lib.mjs tierFor uses hostname substring matching; false official attribution possible.
- Existing AI provider uses paid-capable API keys; phase-one policy is not wired to runtime.

## Live checks (not executed)
1. Verify exact project reference and current role.
2. Run select 1; inspect schema metadata and policies, no client rows.
3. Verify temporary table insert/read within a rolled-back transaction; does not establish permanent-schema migration privileges.
4. Run security and performance advisors, inspect storage policies and grants.
5. Test migrations in isolated environment; validate owner/staff/client and cross-matter access.
6. Confirm backups and rollback, then release only after review.

No changes to production authorized by this document alone.
