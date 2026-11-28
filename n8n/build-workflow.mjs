// Builds company-enrichment-sheets.json and company-enrichment-hubspot.json from the Code-node sources,
// so the embedded code and the files stay in sync. Usage: node n8n/build-workflow.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const code = (file) => readFileSync(path.join(dir, file), 'utf8');

// Actor input for each batch. `domains` comes from the "Pick …" Code node; see all fields at
// https://apify.com/cognitive_advisory/company-website-enrichment/input-schema
const actorBody =
    '={{ JSON.stringify({ domains: $json.domains, maxPagesPerDomain: 4, includeHiring: true, includePersonalEmails: false }) }}';

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/REPLACE_WITH_YOUR_SHEET_ID/edit';

const trigger = {
    parameters: { rule: { interval: [{ field: 'weeks', triggerAtDay: [1], triggerAtHour: 7 }] } },
    name: 'Every Monday at 7:00',
    type: 'n8n-nodes-base.scheduleTrigger',
    typeVersion: 1.2,
};

const enrich = {
    parameters: {
        method: 'POST',
        url: 'https://api.apify.com/v2/acts/cognitive_advisory~company-website-enrichment/run-sync-get-dataset-items?timeout=280',
        authentication: 'genericCredentialType',
        genericAuthType: 'httpHeaderAuth',
        sendBody: true,
        specifyBody: 'json',
        jsonBody: actorBody,
        options: { timeout: 300000 },
    },
    name: 'Enrich companies on Apify',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.2,
};

function build({ file, name, note, chain }) {
    const id = (n) => `c3e1a2b4-5d60-4f71-9a82-${file.includes('hubspot') ? 'b' : 'a'}${String(n).padStart(11, '0')}`;
    const nodes = [
        { parameters: { content: note, height: 640, width: 460 }, id: id(1), name: 'About this workflow', type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position: [-520, -160] },
        ...chain.map((n, i) => ({ ...n, id: id(i + 2), position: [i * 220, 0] })),
    ];
    const connections = {};
    for (let i = 0; i < chain.length - 1; i++) {
        connections[chain[i].name] = { main: [[{ node: chain[i + 1].name, type: 'main', index: 0 }]] };
    }
    const workflow = { name, nodes, connections, settings: { executionOrder: 'v1' }, pinData: {}, meta: { templateCredsSetupCompleted: false } };
    writeFileSync(path.join(dir, file), `${JSON.stringify(workflow, null, 2)}\n`);
    console.log(`wrote ${file}`);
}

const apifySteps =
    '1. Create a free Apify account and copy your API token (Console → Settings → API & Integrations).\n2. In **Enrich companies on Apify**, create a *Header Auth* credential: name `Authorization`, value `Bearer YOUR_APIFY_TOKEN`.\n';
const cost =
    '\n\nCost: about $0.004 per company profile and $0.0005 per website that could not be read (Apify pay per event). 100 companies ≈ $0.40.';

build({
    file: 'company-enrichment-sheets.json',
    name: 'Enrich a list of company domains in Google Sheets (VAT ID, contacts, socials, tech stack)',
    note:
        '## Company domains → profiles in Google Sheets\nEvery Monday this workflow reads your sheet, sends each **new domain** to **Company Website Enrichment** on Apify and writes the profile back to the same row: legal name, VAT / company IDs, role emails, phones, LinkedIn and other socials, e-commerce platform, CMS, tech stack, careers page and open jobs.\n\n### Setup (5 minutes)\n' +
        apifySteps +
        '3. Make a sheet with a tab **Companies** and a header row. Only `domain` is required (acme.com, https://www.acme.com or jane@acme.com all work); the other columns are created on the first run.\n4. In **Read company list** and **Write profiles**, choose your Google Sheets credential and paste the sheet URL.\n5. Run it once with **Test workflow**, then activate it.\n\nRows with a filled `enrichedAt` are skipped. Clear it to enrich a row again. Up to 200 new domains per run.' +
        cost,
    chain: [
        trigger,
        {
            parameters: {
                documentId: { __rl: true, value: SHEET_URL, mode: 'url' },
                sheetName: { __rl: true, value: 'Companies', mode: 'name' },
                options: {},
            },
            name: 'Read company list',
            type: 'n8n-nodes-base.googleSheets',
            typeVersion: 4.5,
        },
        { parameters: { mode: 'runOnceForAllItems', jsCode: code('pick-domains-sheets.js') }, name: 'Pick domains to enrich', type: 'n8n-nodes-base.code', typeVersion: 2 },
        enrich,
        { parameters: { mode: 'runOnceForAllItems', jsCode: code('to-sheet-rows.js') }, name: 'Build sheet rows', type: 'n8n-nodes-base.code', typeVersion: 2 },
        {
            parameters: {
                operation: 'appendOrUpdate',
                documentId: { __rl: true, value: SHEET_URL, mode: 'url' },
                sheetName: { __rl: true, value: 'Companies', mode: 'name' },
                columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: ['domain'], schema: [] },
                options: {},
            },
            name: 'Write profiles',
            type: 'n8n-nodes-base.googleSheets',
            typeVersion: 4.5,
        },
    ],
});

const hubspotProps = ['domain', 'name', 'phone', 'address', 'description', 'linkedin_company_page', 'facebook_company_page', 'twitterhandle'];
const hasDomainAnd = (prop) => ({
    filters: [
        { propertyName: 'domain', operator: 'HAS_PROPERTY' },
        { propertyName: prop, operator: 'NOT_HAS_PROPERTY' },
    ],
});
const hubspotAuth = { authentication: 'predefinedCredentialType', nodeCredentialType: 'hubspotAppToken' };

build({
    file: 'company-enrichment-hubspot.json',
    name: 'Fill in missing HubSpot company data from each company website (phone, address, LinkedIn)',
    note:
        '## Fill in missing HubSpot company data\nEvery Monday this workflow finds HubSpot companies that have a **domain** but no **phone** or **LinkedIn page**, reads each company website with **Company Website Enrichment** on Apify, and fills in the **empty** fields: phone, address, description, LinkedIn, Facebook and X handle. Values your team entered are never overwritten.\n\n### Setup (5 minutes)\n' +
        apifySteps +
        '3. In HubSpot, create a private app (Settings → Integrations → Private Apps) with the scopes `crm.objects.companies.read` and `crm.objects.companies.write`. In **Find companies with missing data** and **Update companies in HubSpot**, create a *HubSpot App Token* credential with its token.\n4. Optional: to also store the VAT ID, company IDs, tech stack or open jobs, create custom company properties and put their names at the top of **Build HubSpot updates**.\n5. Run it once with **Test workflow**, then activate it.\n\nUp to 100 companies per run, newest first. Each domain is tried once every 30 days, so websites without a phone number don\'t cost you every week.' +
        cost,
    chain: [
        trigger,
        {
            parameters: {
                method: 'POST',
                url: 'https://api.hubapi.com/crm/v3/objects/companies/search',
                ...hubspotAuth,
                sendBody: true,
                specifyBody: 'json',
                jsonBody: JSON.stringify(
                    {
                        filterGroups: [hasDomainAnd('phone'), hasDomainAnd('linkedin_company_page')],
                        properties: hubspotProps,
                        sorts: [{ propertyName: 'createdate', direction: 'DESCENDING' }],
                        limit: 100,
                    },
                    null,
                    2,
                ),
                options: {},
            },
            name: 'Find companies with missing data',
            type: 'n8n-nodes-base.httpRequest',
            typeVersion: 4.2,
        },
        { parameters: { mode: 'runOnceForAllItems', jsCode: code('pick-companies-hubspot.js') }, name: 'Pick companies to enrich', type: 'n8n-nodes-base.code', typeVersion: 2 },
        enrich,
        { parameters: { mode: 'runOnceForAllItems', jsCode: code('to-hubspot-updates.js') }, name: 'Build HubSpot updates', type: 'n8n-nodes-base.code', typeVersion: 2 },
        {
            parameters: {
                method: 'POST',
                url: 'https://api.hubapi.com/crm/v3/objects/companies/batch/update',
                ...hubspotAuth,
                sendBody: true,
                specifyBody: 'json',
                jsonBody: '={{ JSON.stringify({ inputs: $json.inputs }) }}',
                options: {},
            },
            name: 'Update companies in HubSpot',
            type: 'n8n-nodes-base.httpRequest',
            typeVersion: 4.2,
        },
    ],
});
