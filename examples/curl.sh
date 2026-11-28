#!/usr/bin/env bash
# Company profiles (legal name, VAT ID, contacts, socials, tech stack, open jobs) for three domains, as JSON.
# Needs APIFY_TOKEN (Apify Console → Settings → API & Integrations).
curl -s -X POST \
  "https://api.apify.com/v2/acts/cognitive_advisory~company-website-enrichment/run-sync-get-dataset-items?timeout=280" \
  -H "Authorization: Bearer $APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "domains": ["apify.com", "smartsupp.com", "jane@rohlik.cz"],
    "maxPagesPerDomain": 4,
    "includeHiring": true
  }'
