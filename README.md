# EduBridge Academy — Admissions AI hackathon

An original responsive website for a fictional coaching academy. Student names, photos, rank examples, courses and fee amounts are synthetic; **do not use them as real institute claims or to misrepresent your business during Meta onboarding**.

## Run locally

Install Node.js with npm. In this folder:

```bash
npm install
npm run dev
```

For a production build: `npm run build`. The Vite dev server shows the frontend; the Vercel serverless enquiry API is available when deployed or using `vercel dev`.

## Vercel deployment

1. Push this folder to a new GitHub repository (never commit secrets).
2. Import that repository in Vercel. Select the Vite framework preset and deploy.
3. The form deliberately refuses to report a successful live enquiry until the server-side n8n webhook is configured.
4. When ready, configure `N8N_ENQUIRY_WEBHOOK_URL` and optionally `N8N_ENQUIRY_WEBHOOK_SECRET` in Vercel environment variables, then redeploy. Use HTTPS and authenticate the n8n webhook.
5. Add a real, accurate privacy notice and contact method before taking real enquiries. Add rate limiting/bot protection and a consent withdrawal process.

## What the website does

- Responsive landing page, JEE/NEET/Foundation program cards, filterable fictional student results, FAQs and privacy notice.
- Course buttons preselect the target program in the admissions form.
- Validated enquiry data can be relayed to n8n with a server-held secret, without exposing Kipps credentials to the browser.

## Next milestones

Website → n8n webhook → Kipps Contacts (create/update, custom fields, tags) → approved WhatsApp welcome template → WhatsApp AI Agent → qualification, demo booking, escalation and follow-ups. None of the external services are connected yet. Only test with synthetic details until real consent, privacy and security controls are in place.
