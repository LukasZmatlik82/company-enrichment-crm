# Company enrichment for your CRM: domains → profiles in Google Sheets or HubSpot

Turn a list of **company domains** into **company profiles** and write them where your team works: a Google Sheet or HubSpot. Every Monday, new domains get their **legal name, VAT / company registration numbers, role emails, phones, LinkedIn and other social profiles, e-commerce platform, CMS, tech stack, careers page and number of open jobs**.

This repository has ready-to-use examples for [Company Website Enrichment](https://apify.com/cognitive_advisory/company-website-enrichment), an Apify Actor that reads a few public pages of each company's own website (homepage, imprint / legal notice, contact, about, careers) and returns clean JSON:

- `legalName` and `registrationIds` (VAT ID, IČO, Handelsregister HRB, Companies House, KvK, SIREN…), each with the `sourceUrl` of the page it came from
- `emails` (role addresses like info@ and sales@ only, by default), `phones`, `address`, `contactPageUrl`
- `socialProfiles`: LinkedIn, X, Facebook, Instagram, YouTube, TikTok, GitHub, Xing
- `ecommercePlatform`, `cms`, `technologies` (analytics, marketing automation, chat, payments, CDN…)
- `hiring`: careers page, job board (Greenhouse, Lever, Ashby, Workday, Personio…) and `openJobs`
- `status` and `statusDetail` for every domain: `ok`, `blocked`, `unreachable`, `invalid_input`

## Examples

| File | What it does |
| --- | --- |
| [`n8n/company-enrichment-sheets.json`](n8n/company-enrichment-sheets.json) | **n8n workflow:** every Monday at 7:00, read the `Companies` tab of a Google Sheet, enrich the rows that have a `domain` but no `enrichedAt`, and write the profile back to the same row (24 columns). |
| [`n8n/company-enrichment-hubspot.json`](n8n/company-enrichment-hubspot.json) | **n8n workflow:** every Monday at 7:00, find HubSpot companies with a domain but no phone or LinkedIn page and fill in the **empty** fields (phone, address, description, LinkedIn, Facebook, X handle). Nothing your team typed in is overwritten. |
| [`examples/enrich_csv.py`](examples/enrich_csv.py) | Python (standard library only): `domains.csv` → `companies.csv`. |
| [`examples/curl.sh`](examples/curl.sh) | One `curl` call that returns profiles as JSON. |

## Set up the Google Sheets workflow (5 minutes)

1. Create a free [Apify account](https://console.apify.com/sign-up) and copy your API token (**Settings → API & Integrations**).
2. Make a Google Sheet with a tab named **Companies** and a header row with a `domain` column. Fill it with domains, website URLs or business email addresses (`acme.com`, `https://www.acme.com/en`, `jane@acme.com` all work).
3. In n8n, **Import from file** and choose `n8n/company-enrichment-sheets.json`.
4. Open **Enrich companies on Apify** and create a **Header Auth** credential: name `Authorization`, value `Bearer YOUR_APIFY_TOKEN`.
5. In **Read company list** and **Write profiles**, choose your Google Sheets credential and paste your sheet URL.
6. Run it once with **Test workflow**, then activate it.

The first run adds these columns next to `domain`: `enrichmentStatus`, `statusDetail`, `companyName`, `legalName`, `vatId`, `companyIds`, `idSourceUrl`, `address`, `emails`, `phones`, `linkedin`, `x`, `facebook`, `instagram`, `ecommercePlatform`, `cms`, `technologies`, `careersUrl`, `atsProvider`, `openJobs`, `languages`, `websiteUrl`, `description`, `enrichedAt`.

Rows with a filled `enrichedAt` are skipped, so each domain is paid for once. Clear the cell to enrich a row again. The workflow takes up to 200 new domains per run (change `MAX_DOMAINS_PER_RUN` in **Pick domains to enrich**) and sends them to Apify in batches of 25.

## Set up the HubSpot workflow (5 minutes)

1. Apify token as above, in **Enrich companies on Apify**.
2. In HubSpot, create a private app (**Settings → Integrations → Private Apps**) with the scopes `crm.objects.companies.read` and `crm.objects.companies.write`.
3. In n8n, import `n8n/company-enrichment-hubspot.json`. In **Find companies with missing data** and **Update companies in HubSpot**, create a **HubSpot App Token** credential with the private app's token.
4. Optional: to store the VAT ID, company IDs, tech stack or open jobs too, create custom company properties in HubSpot and put their internal names in `CUSTOM` at the top of **Build HubSpot updates**.
5. Run it once with **Test workflow**, then activate it.

Each run takes up to 100 companies (newest first) whose `domain` is set and whose `phone` or `linkedin_company_page` is empty. Some websites have no phone number or block automated visitors, so those companies would match every week. The workflow remembers every domain it tried and skips it for 30 days (`RETRY_AFTER_DAYS` in **Pick companies to enrich**). n8n keeps that memory for active, scheduled executions, not for manual test runs.

## What to expect

A test on 2026-11-26 with 10 inputs ([platform run](https://console.apify.com/actors/runs/TyfLRbAn6I6yQq6DK)): 7 profiles, 1 site blocked (HTTP 429), 1 unreachable domain and 1 invalid input. Of the 7 profiles, all had a legal name and social profiles, 4 had a VAT ID or registration number from the imprint, 4 had role emails, and 1 listed its open jobs (Ashby, 14 jobs).

Big consumer brands are often behind bot protection and come back `blocked`. B2B companies, SaaS, agencies, e-shops and European firms with an imprint page work best.

## Cost

Apify charges per company profile (about $0.004, cheaper on paid Apify plans) and $0.0005 per domain that was checked but could not be read. Invalid inputs are free. 100 companies cost about $0.40, inside Apify's free monthly credit.

## Privacy

By default the Actor returns only role addresses (info@, sales@…) and leaves out addresses of individual people (`includePersonalEmails: false`). It reads only public pages and respects `robots.txt`. Registration numbers come from the company's own website: confirm them in the official registry (VIES, national registers) before you invoice.

## Rebuild the workflow files

The Code nodes live in `n8n/pick-domains-sheets.js`, `n8n/to-sheet-rows.js`, `n8n/pick-companies-hubspot.js` and `n8n/to-hubspot-updates.js`. After editing them, run `node n8n/build-workflow.mjs` to regenerate both JSON files.

## License

MIT
