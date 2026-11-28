// n8n Code node ("Run Once for All Items"): picks the Google Sheets rows that still need a profile
// and groups their domains into batches for Company Website Enrichment.
// The same code is embedded in company-enrichment-sheets.json; rebuild with `node n8n/build-workflow.mjs`.
//
// A row is picked when its `domain` cell is filled and its `enrichedAt` cell is empty.
// Clear `enrichedAt` to enrich a row again.
const MAX_DOMAINS_PER_RUN = 200; // caps the cost of one run (about $0.004 per profile)
const BATCH_SIZE = 25; // one Apify call per batch, well inside the 5-minute sync limit

const seen = new Set();
const domains = [];
for (const item of $input.all()) {
    const row = item.json;
    const domain = String(row.domain ?? row.Domain ?? row.website ?? row.Website ?? '').trim();
    if (!domain || String(row.enrichedAt ?? '').trim()) continue;
    const key = domain.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    domains.push(domain);
    if (domains.length >= MAX_DOMAINS_PER_RUN) break;
}

const batches = [];
for (let i = 0; i < domains.length; i += BATCH_SIZE) {
    batches.push({ json: { domains: domains.slice(i, i + BATCH_SIZE) } });
}
return batches; // no rows to enrich → no items → the workflow stops here
