// n8n Code node ("Run Once for All Items"): takes the HubSpot companies returned by the search
// (domain set, phone or LinkedIn page missing) and groups them into batches for Company Website Enrichment.
// The same code is embedded in company-enrichment-hubspot.json; rebuild with `node n8n/build-workflow.mjs`.
//
// Companies the website can't fill (no phone on the site, blocked site) would match the search every week.
// The workflow remembers each domain it tried and skips it for RETRY_AFTER_DAYS, so you don't pay twice.
// (n8n keeps this memory only for active, scheduled executions, not for manual test runs.)
const RETRY_AFTER_DAYS = 30;
const BATCH_SIZE = 25;

const memory = $getWorkflowStaticData('global');
memory.tried = memory.tried ?? {};
const now = Date.now();
const cutoff = now - RETRY_AFTER_DAYS * 86400000;
for (const [domain, at] of Object.entries(memory.tried)) {
    if (Date.parse(at) < cutoff) delete memory.tried[domain];
}

const companies = [];
const seen = new Set();
for (const item of $input.all()) {
    for (const c of item.json.results ?? []) {
        const domain = String(c.properties?.domain ?? '').trim();
        const key = domain.toLowerCase();
        if (!domain || seen.has(key) || memory.tried[key]) continue;
        seen.add(key);
        companies.push({ id: c.id, domain, properties: c.properties });
        memory.tried[key] = new Date(now).toISOString();
    }
}

const batches = [];
for (let i = 0; i < companies.length; i += BATCH_SIZE) {
    const batch = companies.slice(i, i + BATCH_SIZE);
    batches.push({ json: { domains: batch.map((c) => c.domain), companies: batch } });
}
return batches; // nothing new to enrich → no items → the workflow stops here
