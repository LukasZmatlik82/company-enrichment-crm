// n8n Code node ("Run Once for All Items"): maps Company Website Enrichment profiles back to the
// HubSpot companies they came from and builds one batch update. Only empty HubSpot fields are filled:
// nothing your team typed in is overwritten.
// The same code is embedded in company-enrichment-hubspot.json; rebuild with `node n8n/build-workflow.mjs`.
//
// Optional: create custom company properties in HubSpot (Settings → Properties → Company, single-line text)
// and put their internal names here. Empty = not written.
const CUSTOM = {
    vatId: '', // e.g. 'vat_number'
    companyIds: '', // e.g. 'company_registration_ids'
    technologies: '', // e.g. 'tech_stack'
    openJobs: '', // e.g. 'open_jobs' (number property)
};

const companies = $('Pick companies to enrich')
    .all()
    .flatMap((i) => i.json.companies ?? []);
const byDomain = new Map(companies.map((c) => [c.domain.toLowerCase(), c]));
const isEmpty = (v) => v === null || v === undefined || String(v).trim() === '';
const handle = (url) => (url ? (String(url).match(/(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,15})/) ?? [])[1] : undefined);

const inputs = [];
for (const { json: p } of $input.all()) {
    const company = byDomain.get(String(p.input ?? '').toLowerCase());
    if (!company || p.status !== 'ok') continue;
    const current = company.properties ?? {};
    const ids = p.registrationIds ?? [];
    const found = {
        phone: p.phones?.[0]?.phone,
        address: p.address,
        description: p.description,
        linkedin_company_page: p.socialProfiles?.linkedin,
        facebook_company_page: p.socialProfiles?.facebook,
        twitterhandle: handle(p.socialProfiles?.x),
    };
    if (CUSTOM.vatId) found[CUSTOM.vatId] = ids.find((r) => r.type === 'vat')?.value;
    if (CUSTOM.companyIds) found[CUSTOM.companyIds] = ids.filter((r) => r.type !== 'vat').map((r) => `${r.type} ${r.value}`).join(', ');
    if (CUSTOM.technologies) found[CUSTOM.technologies] = (p.technologies ?? []).map((t) => t.name).join(', ');
    if (CUSTOM.openJobs) found[CUSTOM.openJobs] = p.hiring?.openJobs;

    const properties = {};
    for (const [name, value] of Object.entries(found)) {
        if (!isEmpty(value) && isEmpty(current[name])) properties[name] = String(value);
    }
    if (Object.keys(properties).length) inputs.push({ id: company.id, properties });
}

return inputs.length ? [{ json: { inputs, count: inputs.length } }] : [];
