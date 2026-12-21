# EduBridge Academy — backend-first update

This update works with the existing EduBridge_Academy repository, not n8n or Workflow Campaigns. All academy details are fictional. It adds an authenticated counsellor workspace, server-side Gemini extraction, deterministic scoring, CRM date confirmation, consent-aware follow-up drafts, and public catalog/candidate-date API functions. It does not send WhatsApp messages, claim real demo availability, or use the unverified conversation API automatically.

## Install into the existing repository

Extract the archive into `C:\Users\ssthl\Downloads\EduBridge_Academy` (merge folders, replace `api/enquiries.js` and `.env.example`). Do not create another nested EduBridge folder. Run `git status` and check changed files. Nothing in `src` or your Git history is replaced. Don't add `main.java` or real `.env` files.

## Vercel settings

Keep your existing working `KIPPS_API_KEY`. Add the following production environment variables as secrets where applicable:

- `GEMINI_API_KEY`: your original Google AI Studio key (not the Kipps Developer API key). This sends the reviewed, fictional transcript to Google Gemini. Use only consenting test contacts and fictional information; don't send actual children's data.
- `GEMINI_MODEL`: exact Gemini REST model ID supported by your account, e.g. `gemini-2.5-flash` only if listed and available. Do not use Kipps' display label or prefix `models/`. Verify with your Google AI Studio account if uncertain.
- `ADMIN_SECRET`: generate using `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Keep it private. Never reuse the previously disclosed webhook secret. The public dashboard page does not contain this secret; you enter it to authenticate API requests.

Push the update: `git add api lib public/counsellor.html public/counsellor.css public/counsellor.js tests BACKEND_SETUP.md .env.example` then `git commit -m "Backend-first admissions workspace"` then `git push origin main`. Check Vercel latest deployment is Ready. If environment variables were changed after deployment, redeploy.

## Demonstrate

1. Visit `/counsellor.html` on your Vercel site. Enter `ADMIN_SECRET` and Load contacts. Select a contact you control or have permission to test.
2. In Kipps Inbox, copy the student's own messages (not assistant replies, hidden data, or real children's data). Paste them in the workspace and confirm that they belong to the selected contact.
3. Preview score or Qualify & save. The latter invokes Gemini and writes selected fields to Kipps, preserving existing advanced stages and never granting opt-in. It recalculates from the submitted messages + known profile; use the complete relevant transcript to avoid losing evidence from earlier messages. Verify the result in Contacts. AI extraction may still misread a message, so review results.
4. Choose a future demo date only after actually verifying the proposed demo with the counsellor; tick confirmation and record. This persists `demo_date` and `admission_stage` in Kipps, not an external calendar; there is no slot capacity or calendar conflict protection. Do not advertise guaranteed availability.
5. Prepare a follow-up draft for opted-in or eligible contacts; nothing sends automatically. Record opt-out disables consent. Use approved template rules and await Meta delivery resolution before actual sending.

## Optional WhatsApp function calls (read-only)

Configure two Kipps API functions: `get_courses` GET `https://edubridge-academy.vercel.app/api/courses` and `get_demo_dates` GET `https://edubridge-academy.vercel.app/api/demo-slots`. No attributes or private keys required. Explain the data is illustrative and candidate demo dates are not verified availability. The AI must never claim a booking without counsellor confirmation. Do not configure admin endpoints as agent functions: the admin secret authorizes trusted staff actions, not a chatbot or public visitor.

## Remaining work / limitations

- Website submission API already updates CRM. Live creation remains to be verified; this update fixes the stale summary for initial-stage existing enquiries. Public website enquiries lack phone ownership verification, durable abuse protection, and transactional deduplication; retain demo mode and don't collect real student data.
- Fully automatic WhatsApp qualification needs a verified conversation API schema and authenticated event source that binds recipient identity to transcript. `POST /api/admin` action `conversation-probe` is staff-authenticated and tests the documented conversation retrieval route without returning contents. Its required query parameters and real payload remain unverified. No autonomous trigger is claimed. The manual, authenticated transcript flow is the supported demo while integration is being verified.
- Scheduled sending requires a durable scheduler, verified WhatsApp templates and provider delivery. The demo only drafts follow-ups; it does not silently send messages. No persistent calendar or payment processing is included.
- Mock tests: `node --test tests/admissions.test.mjs` (Node 22+). Tests do not prove live provider credentials or connectivity.
