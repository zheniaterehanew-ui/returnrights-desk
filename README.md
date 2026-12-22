# ReturnRights Desk — Open Agentic Consumer Warranty & Refund Workbench

**Live Site:** `https://zheniaterehanew-ui.github.io/returnrights-desk/`  
**Network URL:** `https://zheniaterehanew-ui.github.io/returnrights-desk/returnrights_desk`  
**Spec:** Worldwide Agentic Web MVP (Static HTTPS Bundle, 3-Agent Neuro SAN Network, BYOK + Zero-Key Deterministic Workbench)

---

## What It Does

Merchants routinely deflect consumers with *"our 14-day store return policy expired"* or *"contact the manufacturer"*—even when statutory law grants far stronger remedies.

**ReturnRights Desk** runs **100% in the visitor's browser**:

1. **Zero-Key Deterministic Statutory Workbench:** Instantly calculates exact deadlines, countdown days, reversed burden-of-proof windows, repair-delay penalties, payment-rail chargeback windows, and official legal citations across **5 jurisdictions**:
   - **EU (EEA):** Directive (EU) 2019/771 (24-month legal guarantee, 12-month reversed burden of proof) & Directive 2011/83/EU (14-day online cooling-off, extended by 12 months if seller omitted notice).
   - **UK:** Consumer Rights Act 2015 (30-day short-term right to reject for full refund, 6-month reversed burden of proof, up to 6 years limitation) & Consumer Contracts Regulations 2013.
   - **US (Federal Baseline):** Magnuson-Moss Warranty Act (`15 U.S.C. § 2301`, anti-tying ban on "warranty void if removed" stickers), Reg Z / FCBA (`12 CFR § 1026.13`, 60-day credit-card billing-error dispute), UCC § 2-314 implied warranty.
   - **Ukraine:** Law No. 1023-XII "On Consumer Protection" (Art. 8 & 9: 14-day return/exchange, 14-day statutory warranty repair limit, **1% of product value per day penalty** for overdue repairs).
   - **Canada:** Provincial Sale of Goods Acts, Quebec Consumer Protection Act legal warranty of durability (s.37–38), and FCAC cardholder dispute rules.
2. **Code Decides, Model Explains (3-Agent Neuro SAN Network):**
   - `rights_concierge` (front agent): answers questions via deterministic tools, updates the workbench when asked, and delegates specialized tasks.
   - `statute_analyst` (read-only specialist): runs multi-rail statutory & chargeback comparisons and merchant-excuse rebuttals.
   - `dossier_clerk` (isolated irreversible-actions specialist): exclusively owns `website_seal_claim_dossier` with optimistic concurrency (`expectedVersion`), explicit human confirmation dialog, Web Crypto **SHA-256** tamper-evident seal, and explicit `sly_data` allowlist (`sealed_dossier_id`, `dossier_sha256`).
3. **Local-Only Private Vault:** Order IDs, email addresses, and personal case notes stay strictly in the browser DOM/memory and are never exposed to any AI tool or peer bridge.
4. **Federated Open Agentic Web Peers (Callable & Calling):**
   - **Calls live peers** (only after an explicit Consent Card showing host + <140-char request, zero PII):
     - **Recalled?** (`https://chen931222.github.io/recalled/recall_check`) for U.S. CPSC & Health Canada baby/kids safety recall notices.
     - **FlightRights Desk** (`https://flightrights-desk.bedir-ai.workers.dev/flightrights_desk`) for EU261 / UK261 / US DOT air passenger rights when a visitor asks about delayed or cancelled flights.
   - **Callable by any Open Agentic Website:** `bridge/bridge-actions.js` exposes 3 stateless public read-only actions (`get_desk_state`, `evaluate_consumer_rights`, `check_dispute_rails`) with `callerOrigins: ["*"]` via `./bridge/action-bridge.html`.

---

## Privacy & Data Flow

- The deterministic workbench (presets, statutory calculator, evidence checklist, notice preview, SHA-256 seal, and JSON export) runs **100% locally in your browser with zero AI key**.
- When you use the embedded **Ask ReturnRights Desk** AI assistant, your chat messages and the public case state read by its `website_*` tools are sent directly from your browser to the LLM provider you configure in **⚙ AI model settings**.
- If you test locally with your own API key on `localhost` or `127.0.0.1`, remember to click **Delete setup** under **Advanced settings (optional)** and close the browser tab afterwards.

---

## Linked Sites

- **Recalled?:** `https://chen931222.github.io/recalled/recall_check`
- **FlightRights Desk:** `https://flightrights-desk.bedir-ai.workers.dev/flightrights_desk`
- Every cross-origin call displays a Consent Card with the partner's label, host, and first 140 characters of the request before any file is fetched. Clicking **Always allow** skips the card for that host until the page is reloaded.
- Requests never include names, emails, phone numbers, or order/booking codes (the visitor reviews the request text on the Consent Card before allowing).
- Each partner network runs in this browser on the visitor's configured AI provider/key with only the read-only actions that partner's bridge shares, and costs more tokens than the card's request-only estimate.

---

## Running & Verifying Locally

```shell
# 1. Build and validate the agent network + discovery files
node ../agentic-web-spec/skills/agentify-website/scripts/build_network.mjs returnrights_desk.hocon --manifest agent-manifest.json --check

# 2. Run the automated Node unit + runtime integration tests
node --test "tests/*.test.mjs"

# 3. Serve locally with CORS headers
node ../agentic-web-spec/skills/agentify-website/scripts/serve_site.mjs . --port 8080

# 4. Run the official Open Agentic Web Challenge Stage 1 conformance checker
node ../agentic-web-spec/conformance/check_site.mjs http://127.0.0.1:8080/ --local-site --scripted-only
```

---

## Files

- `index.html`, `styles.css`, `script.js`, `statutes.js` — Interactive deterministic workbench & statutory rules engine
- `site.js`, `chat-follow.js` — Browser runtime mount & custom irreversible confirmation dialog
- `site-actions.js` — 7 page-local `website_*` actions (3 reads, 3 writes, 1 irreversible with `sly_data`)
- `returnrights_desk.hocon` — Source of truth for the 3-agent Neuro SAN network
- `returnrights_desk.network.json`, `agent-manifest.json`, `links.json`, `agent-mcp.json`, `.well-known/` — Compiled network & discovery bundle
- `bridge/action-bridge.html`, `bridge/agent-manifest.json`, `bridge/bridge-actions.js` — Cross-origin public read-only action bridge (`callerOrigins: ["*"]`)
- `runtime/` — Official Open Agentic Web browser runtime (copied unchanged)
- `tests/` — Automated Node tests using the real runtime and scripted model
