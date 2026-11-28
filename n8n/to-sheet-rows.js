// n8n Code node ("Run Once for All Items"): turns Company Website Enrichment profiles into flat
// Google Sheets rows. `domain` is the value from your sheet (the Actor returns it as `input`),
// so "Append or update row" finds the right row.
// The same code is embedded in company-enrichment-sheets.json; rebuild with `node n8n/build-workflow.mjs`.
const join = (list) => list.filter(Boolean).join(', ');

return $input
    .all()
    .map((i) => i.json)
    .filter((p) => p.input)
    .map((p) => {
        const ids = p.registrationIds ?? [];
        const vat = ids.find((r) => r.type === 'vat');
        const emails = (p.emails ?? []).filter((e) => e.onCompanyDomain !== false).map((e) => e.email);
        const social = p.socialProfiles ?? {};
        return {
            json: {
                domain: p.input,
                enrichmentStatus: p.status,
                statusDetail: p.statusDetail ?? '',
                companyName: p.name ?? '',
                legalName: p.legalName ?? '',
                vatId: vat?.value ?? '',
                companyIds: join(ids.filter((r) => r.type !== 'vat').map((r) => `${r.type} ${r.value}`)),
                idSourceUrl: (vat ?? ids[0])?.sourceUrl ?? '',
                address: p.address ?? '',
                emails: join(emails),
                phones: join((p.phones ?? []).map((x) => x.phone)),
                linkedin: social.linkedin ?? '',
                x: social.x ?? '',
                facebook: social.facebook ?? '',
                instagram: social.instagram ?? '',
                ecommercePlatform: p.ecommercePlatform ?? '',
                cms: p.cms ?? '',
                technologies: join((p.technologies ?? []).map((t) => t.name)),
                careersUrl: p.hiring?.careersUrl ?? '',
                atsProvider: p.hiring?.atsProvider ?? '',
                openJobs: p.hiring?.openJobs ?? '',
                languages: join(p.languages ?? []),
                websiteUrl: p.websiteUrl ?? '',
                description: p.description ?? '',
                enrichedAt: p.observedAt ?? new Date().toISOString(),
            },
        };
    });
