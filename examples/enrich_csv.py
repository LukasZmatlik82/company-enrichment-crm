"""Enrich a CSV of company domains in Python (standard library only).

Reads domains.csv (a column named "domain"), sends them to Company Website Enrichment on Apify in
batches of 25, and writes companies.csv with legal name, VAT ID, contacts, socials, tech stack and hiring.

APIFY_TOKEN=... python enrich_csv.py [domains.csv] [companies.csv]
"""
import csv
import json
import os
import sys
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")  # legal names and addresses contain accents

URL = "https://api.apify.com/v2/acts/cognitive_advisory~company-website-enrichment/run-sync-get-dataset-items?timeout=280"
BATCH_SIZE = 25

src = sys.argv[1] if len(sys.argv) > 1 else "domains.csv"
dst = sys.argv[2] if len(sys.argv) > 2 else "companies.csv"
with open(src, newline="", encoding="utf-8-sig") as f:
    domains = list(dict.fromkeys(r["domain"].strip() for r in csv.DictReader(f) if r.get("domain", "").strip()))


def enrich(batch):
    run_input = {"domains": batch, "maxPagesPerDomain": 4, "includeHiring": True}
    req = urllib.request.Request(
        URL,
        data=json.dumps(run_input).encode(),
        headers={"Authorization": f"Bearer {os.environ['APIFY_TOKEN']}", "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=300) as resp:
        return json.load(resp)


def row(p):
    ids = p.get("registrationIds") or []
    vat = next((r["value"] for r in ids if r["type"] == "vat"), "")
    social = p.get("socialProfiles") or {}
    hiring = p.get("hiring") or {}
    return {
        "domain": p["input"],
        "status": p["status"],
        "statusDetail": p.get("statusDetail") or "",
        "name": p.get("name") or "",
        "legalName": p.get("legalName") or "",
        "vatId": vat,
        "companyIds": ", ".join(f"{r['type']} {r['value']}" for r in ids if r["type"] != "vat"),
        "address": p.get("address") or "",
        "emails": ", ".join(e["email"] for e in p.get("emails") or [] if e.get("onCompanyDomain", True)),
        "phones": ", ".join(x["phone"] for x in p.get("phones") or []),
        "linkedin": social.get("linkedin", ""),
        "ecommercePlatform": p.get("ecommercePlatform") or "",
        "technologies": ", ".join(t["name"] for t in p.get("technologies") or []),
        "openJobs": hiring.get("openJobs") if hiring.get("openJobs") is not None else "",
    }


rows = []
for i in range(0, len(domains), BATCH_SIZE):
    batch = domains[i : i + BATCH_SIZE]
    print(f"Enriching {i + 1}-{i + len(batch)} of {len(domains)}…")
    rows += [row(p) for p in enrich(batch) if p.get("input")]

with open(dst, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()) if rows else ["domain"])
    writer.writeheader()
    writer.writerows(rows)

for r in rows:
    print(f"{r['status']:<13} {r['domain']:<30} {r['legalName'] or r['statusDetail']}")
print(f"{sum(r['status'] == 'ok' for r in rows)} of {len(rows)} profiles, saved to {dst}")
