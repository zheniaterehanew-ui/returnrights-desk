// Interactive ReturnRights Desk workbench and single shared App.page state object.
// Both the page's own controls and site-actions.js call the exact same methods on App.page.
import {
  JURISDICTIONS,
  MERCHANT_EXCUSES,
  PAYMENT_RAILS,
  SAMPLE_PRESETS,
  addDaysIso,
  buildStatutoryNotice,
  computeSha256Hex,
  evaluateConsumerRights,
  evaluateDisputeRails,
  formatHumanDate,
  formatMoney,
  parseIsoDate,
  todayIsoUtc
} from "./statutes.js";

const EVIDENCE_KINDS = ["receipt", "defect_photo", "merchant_reply", "repair_ticket", "shipping_proof", "other"];
const REMEDY_CHOICES = ["full_refund", "free_repair", "replacement", "price_reduction", "chargeback_escalation"];

export class App {
  static JURISDICTIONS = JURISDICTIONS;
  static PAYMENT_RAILS = PAYMENT_RAILS;
  static MERCHANT_EXCUSES = MERCHANT_EXCUSES;
  static EVIDENCE_KINDS = EVIDENCE_KINDS;
  static REMEDY_CHOICES = REMEDY_CHOICES;
  static SAMPLE_PRESETS = SAMPLE_PRESETS;

  static today() {
    const iso = todayIsoUtc();
    return {
      iso,
      label: formatHumanDate(iso)
    };
  }

  static catalogSummary() {
    return {
      jurisdictions: Object.values(JURISDICTIONS).map((j) => ({
        code: j.code,
        name: j.name,
        statute: j.statute,
        sourceUrl: j.sourceUrl,
        coolingOffDaysOnline: j.coolingOffDaysOnline,
        shortTermRejectDays: j.shortTermRejectDays,
        legalGuaranteeMonths: j.legalGuaranteeMonths,
        reversedBurdenMonths: j.reversedBurdenMonths,
        repairDelayPenaltyPctPerDay: j.repairDelayPenaltyPctPerDay,
        defaultCurrency: j.defaultCurrency,
        summary: j.summary
      })),
      paymentRails: Object.values(PAYMENT_RAILS).map((r) => ({
        id: r.id,
        label: r.label,
        networkWindowDays: r.networkWindowDays,
        reversible: r.reversible
      })),
      merchantExcuses: Object.values(MERCHANT_EXCUSES),
      evidenceKinds: [...EVIDENCE_KINDS],
      remedyChoices: [...REMEDY_CHOICES]
    };
  }

  /**
   * Read page-only facts and partner links from a document (the live page or a parsed HTML copy).
   */
  static factsIn(doc) {
    const textOf = (id) => {
      const el = doc.getElementById(id);
      return el ? String(el.textContent || "").trim() : "";
    };
    const linkOf = (id) => {
      const el = doc.getElementById(id);
      if (!el) return null;
      return {
        label: String(el.textContent || "").trim(),
        href: el.href || (typeof el.getAttribute === "function" ? el.getAttribute("href") : "") || ""
      };
    };
    return {
      scopeNote: textOf("fact-scope"),
      privacyNote: textOf("fact-privacy"),
      unsupportedNote: textOf("fact-unsupported"),
      partners: {
        recalled: linkOf("partner-recalled-link"),
        flightrights: linkOf("partner-flightrights-link")
      }
    };
  }

  constructor() {
    this.version = 0;
    this.nextEvidenceNum = 1;
    this.nextDossierNum = 1001;
    this.sealedDossiers = [];
    this.evidence = [];
    this.privateVault = {
      orderReference: "",
      claimantEmail: "",
      privateNotes: ""
    };
    this.draft = this._buildDefaultDraft();
    this.lastEvaluation = evaluateConsumerRights(this.draft);
    this._bindDom();
    this._renderAll();
  }

  _buildDefaultDraft() {
    const today = todayIsoUtc();
    return {
      jurisdiction: "EU",
      channel: "online",
      paymentMethod: "credit_card",
      productName: "AeroBook Pro 14 Laptop",
      productCategory: "electronics",
      merchantName: "NordicTech Online GmbH",
      purchasePrice: 1299,
      currency: "EUR",
      purchaseDate: addDaysIso(today, -245),
      deliveryDate: addDaysIso(today, -240),
      isDefective: true,
      defectSummary: "USB-C charging ports died completely after 8 months of normal desk use.",
      sellerGaveWithdrawalInfo: true,
      repairDaysElapsed: 0,
      merchantExcuse: "contact_manufacturer"
    };
  }

  /**
   * Public JSON state returned to the AI agent via website_get_desk_state.
   * Never exposes privateVault (orderReference, claimantEmail, privateNotes).
   */
  getState() {
    const evaluation = evaluateConsumerRights(this.draft);
    this.lastEvaluation = evaluation;
    const latest = this.sealedDossiers.length
      ? this.sealedDossiers[this.sealedDossiers.length - 1]
      : null;
    return {
      today: App.today(),
      version: this.version,
      catalog: App.catalogSummary(),
      draft: { ...this.draft },
      evaluation: evaluation.ok ? evaluation : { ok: false, reason: evaluation.reason },
      evidence: this.evidence.map((item) => ({ ...item })),
      latestSealedDossier: latest
        ? {
            dossierId: latest.dossierId,
            sealedAt: latest.sealedAt,
            jurisdiction: latest.jurisdiction,
            merchantName: latest.merchantName,
            productName: latest.productName,
            requestedRemedy: latest.requestedRemedy,
            sha256: latest.sha256,
            evidenceCount: latest.evidenceCount
          }
        : null,
      pageFacts: App.factsIn(document)
    };
  }

  /**
   * Stateless read-only statutory rights calculation (does not change page state).
   */
  evaluateRights(args) {
    return evaluateConsumerRights(args);
  }

  /**
   * Stateless read-only payment dispute rail check (does not change page state).
   */
  checkDisputeRails(args) {
    return evaluateDisputeRails(args);
  }

  /**
   * Update the interactive case workbench draft (undoable write).
   * Validates the full merged draft before mutating anything.
   */
  setCaseDraft(patch) {
    if (!patch || typeof patch !== "object") {
      return { ok: false, reason: "Provide at least one case field to update.", field: "draft" };
    }
    const merged = { ...this.draft };
    if (patch.jurisdiction !== undefined) {
      const code = String(patch.jurisdiction).toUpperCase();
      if (!JURISDICTIONS[code]) {
        return { ok: false, reason: `Unsupported jurisdiction "${patch.jurisdiction}".`, field: "jurisdiction" };
      }
      merged.jurisdiction = code;
      if (patch.currency === undefined && patch.jurisdiction !== this.draft.jurisdiction) {
        merged.currency = JURISDICTIONS[code].defaultCurrency;
      }
    }
    if (patch.channel !== undefined) {
      if (patch.channel !== "online" && patch.channel !== "in_store") {
        return { ok: false, reason: 'Channel must be "online" or "in_store".', field: "channel" };
      }
      merged.channel = patch.channel;
    }
    if (patch.paymentMethod !== undefined) {
      if (!PAYMENT_RAILS[patch.paymentMethod]) {
        return { ok: false, reason: `Unsupported payment method "${patch.paymentMethod}".`, field: "paymentMethod" };
      }
      merged.paymentMethod = patch.paymentMethod;
    }
    if (patch.productName !== undefined) {
      const val = String(patch.productName).trim();
      if (!val || val.length > 120) {
        return { ok: false, reason: "Product name must be 1 to 120 characters.", field: "productName" };
      }
      merged.productName = val;
    }
    if (patch.productCategory !== undefined) {
      merged.productCategory = String(patch.productCategory).trim().slice(0, 60) || "general";
    }
    if (patch.merchantName !== undefined) {
      const val = String(patch.merchantName).trim();
      if (!val || val.length > 120) {
        return { ok: false, reason: "Merchant name must be 1 to 120 characters.", field: "merchantName" };
      }
      merged.merchantName = val;
    }
    if (patch.purchasePrice !== undefined) {
      const num = Number(patch.purchasePrice);
      if (!Number.isFinite(num) || num < 0 || num > 10000000) {
        return { ok: false, reason: "Purchase price must be between 0 and 10,000,000.", field: "purchasePrice" };
      }
      merged.purchasePrice = Number(num.toFixed(2));
    }
    if (patch.currency !== undefined) {
      const cur = String(patch.currency).trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(cur)) {
        return { ok: false, reason: "Currency must be a 3-letter ISO code (e.g., EUR, GBP, USD, UAH, CAD).", field: "currency" };
      }
      merged.currency = cur;
    }
    if (patch.purchaseDate !== undefined) {
      const d = String(patch.purchaseDate).trim();
      if (!parseIsoDate(d)) {
        return { ok: false, reason: "Purchase date must be a valid YYYY-MM-DD date.", field: "purchaseDate" };
      }
      merged.purchaseDate = d;
    }
    if (patch.deliveryDate !== undefined) {
      const d = String(patch.deliveryDate).trim();
      if (!parseIsoDate(d)) {
        return { ok: false, reason: "Delivery date must be a valid YYYY-MM-DD date.", field: "deliveryDate" };
      }
      merged.deliveryDate = d;
    }
    if (patch.isDefective !== undefined) {
      merged.isDefective = Boolean(patch.isDefective);
    }
    if (patch.defectSummary !== undefined) {
      merged.defectSummary = String(patch.defectSummary).trim().slice(0, 400);
    }
    if (patch.sellerGaveWithdrawalInfo !== undefined) {
      merged.sellerGaveWithdrawalInfo = Boolean(patch.sellerGaveWithdrawalInfo);
    }
    if (patch.repairDaysElapsed !== undefined) {
      const days = Number(patch.repairDaysElapsed);
      if (!Number.isInteger(days) || days < 0 || days > 365) {
        return { ok: false, reason: "Repair days elapsed must be an integer between 0 and 365.", field: "repairDaysElapsed" };
      }
      merged.repairDaysElapsed = days;
    }
    if (patch.merchantExcuse !== undefined) {
      if (!MERCHANT_EXCUSES[patch.merchantExcuse]) {
        return { ok: false, reason: `Unknown merchant excuse "${patch.merchantExcuse}".`, field: "merchantExcuse" };
      }
      merged.merchantExcuse = patch.merchantExcuse;
    }

    const check = evaluateConsumerRights(merged);
    if (!check.ok) {
      return check;
    }

    this.draft = merged;
    this.lastEvaluation = check;
    this.version += 1;
    this._clearErrors();
    this._renderAll();
    return {
      ok: true,
      version: this.version,
      draft: { ...this.draft },
      evaluation: check
    };
  }

  /**
   * Add a supporting evidence item to the current case checklist (undoable write).
   */
  addEvidenceItem(item) {
    if (!item || typeof item !== "object") {
      return { ok: false, reason: "Provide kind and summary for the evidence item.", field: "summary" };
    }
    const kind = String(item.kind || "other").trim();
    if (!EVIDENCE_KINDS.includes(kind)) {
      return { ok: false, reason: `Evidence kind must be one of: ${EVIDENCE_KINDS.join(", ")}.`, field: "kind" };
    }
    const summary = String(item.summary || "").trim();
    if (!summary || summary.length > 200) {
      return { ok: false, reason: "Evidence summary must be 1 to 200 characters.", field: "summary" };
    }
    let date = "";
    if (item.date !== undefined && String(item.date).trim() !== "") {
      date = String(item.date).trim();
      if (!parseIsoDate(date)) {
        return { ok: false, reason: "Evidence date must be a valid YYYY-MM-DD date.", field: "date" };
      }
    }
    if (this.evidence.length >= 20) {
      return { ok: false, reason: "Maximum of 20 evidence items reached for one dossier.", field: "evidence" };
    }
    const record = {
      id: `EV-${this.nextEvidenceNum++}`,
      kind,
      summary,
      date: date || todayIsoUtc()
    };
    this.evidence.push(record);
    this.version += 1;
    this._clearErrors();
    this._renderAll();
    return {
      ok: true,
      version: this.version,
      added: { ...record },
      evidenceCount: this.evidence.length
    };
  }

  /**
   * Replace the evidence checklist with a validated list (empty array clears it; undoable write).
   */
  setEvidenceList(items) {
    if (!Array.isArray(items) || items.length > 20) {
      return { ok: false, reason: "Provide an array of 0 to 20 evidence items.", field: "items" };
    }
    const next = [];
    for (const raw of items) {
      if (!raw || typeof raw !== "object") {
        return { ok: false, reason: "Each evidence entry must be an object with kind and summary.", field: "items" };
      }
      const kind = String(raw.kind || "other").trim();
      if (!EVIDENCE_KINDS.includes(kind)) {
        return { ok: false, reason: `Evidence kind must be one of: ${EVIDENCE_KINDS.join(", ")}.`, field: "kind" };
      }
      const summary = String(raw.summary || "").trim();
      if (!summary || summary.length > 200) {
        return { ok: false, reason: "Each evidence summary must be 1 to 200 characters.", field: "summary" };
      }
      let date = "";
      if (raw.date !== undefined && String(raw.date).trim() !== "") {
        date = String(raw.date).trim();
        if (!parseIsoDate(date)) {
          return { ok: false, reason: "Evidence date must be a valid YYYY-MM-DD date.", field: "date" };
        }
      }
      next.push({
        id: `EV-${this.nextEvidenceNum++}`,
        kind,
        summary,
        date: date || todayIsoUtc()
      });
    }
    this.evidence = next;
    this.version += 1;
    this._clearErrors();
    this._renderAll();
    return {
      ok: true,
      version: this.version,
      evidence: this.evidence.map((e) => ({ ...e })),
      evidenceCount: this.evidence.length
    };
  }

  /**
   * Remove an evidence item by ID (used by the page's inline Remove button).
   */
  removeEvidenceItem(id) {
    const targetId = String(id || "").trim();
    const idx = this.evidence.findIndex((e) => e.id === targetId);
    if (idx === -1) {
      return { ok: false, reason: `No evidence item found with id "${targetId}".`, field: "id" };
    }
    const [removed] = this.evidence.splice(idx, 1);
    this.version += 1;
    this._clearErrors();
    this._renderAll();
    return {
      ok: true,
      version: this.version,
      removed: { ...removed },
      evidenceCount: this.evidence.length
    };
  }

  /**
   * Load one of the built-in realistic presets for 1-click zero-key exploration.
   */
  loadPreset(presetId) {
    const preset = SAMPLE_PRESETS[presetId];
    if (!preset) {
      return { ok: false, reason: `Unknown preset "${presetId}".`, field: "presetId" };
    }
    const today = todayIsoUtc();
    return this.setCaseDraft({
      jurisdiction: preset.jurisdiction,
      channel: preset.channel,
      paymentMethod: preset.paymentMethod,
      productName: preset.productName,
      productCategory: preset.productCategory,
      merchantName: preset.merchantName,
      purchasePrice: preset.purchasePrice,
      currency: preset.currency,
      purchaseDate: addDaysIso(today, -preset.daysAgoPurchase),
      deliveryDate: addDaysIso(today, -preset.daysAgoDelivery),
      isDefective: preset.isDefective,
      defectSummary: preset.defectSummary,
      sellerGaveWithdrawalInfo: preset.sellerGaveWithdrawalInfo,
      repairDaysElapsed: preset.repairDaysElapsed,
      merchantExcuse: preset.merchantExcuse
    });
  }

  /**
   * Read-only pre-check shared by site.js confirmation dialog AND sealClaimDossier().
   * Refuses stale expectedVersion, blank claimantName, invalid remedy, or invalid case draft.
   */
  checkSealDossier(args) {
    if (!args || typeof args !== "object") {
      return { ok: false, reason: "Provide claimantName, requestedRemedy, and expectedVersion.", field: "claimantName" };
    }
    const claimantName = String(args.claimantName || "").trim();
    if (!claimantName || claimantName.length > 80) {
      return { ok: false, reason: "Enter the consumer's name (1 to 80 characters) for the formal statutory notice.", field: "claimantName" };
    }
    const requestedRemedy = String(args.requestedRemedy || "").trim();
    if (!REMEDY_CHOICES.includes(requestedRemedy)) {
      return {
        ok: false,
        reason: `Requested remedy must be one of: ${REMEDY_CHOICES.join(", ")}.`,
        field: "requestedRemedy"
      };
    }
    if (args.expectedVersion !== this.version) {
      return {
        ok: false,
        reason: `Case version changed (expected ${args.expectedVersion}, current is ${this.version}). Read the current desk state before sealing.`,
        field: "expectedVersion"
      };
    }
    if (!this.draft.productName || !this.draft.merchantName) {
      return { ok: false, reason: "Both product name and merchant name are required before sealing a claim dossier.", field: "productName" };
    }
    const evaluation = evaluateConsumerRights(this.draft);
    if (!evaluation.ok) {
      return evaluation;
    }
    return {
      ok: true,
      claimantName,
      requestedRemedy,
      version: this.version,
      draft: { ...this.draft },
      evaluation,
      evidence: this.evidence.map((e) => ({ ...e }))
    };
  }

  /**
   * Irreversible action: generates formal statutory notice & seals tamper-evident SHA-256 dossier.
   * Writes private dossier identifiers to sly_data so the visitor gets them directly in a private note.
   */
  async sealClaimDossier(args) {
    const check = this.checkSealDossier(args);
    if (!check.ok) {
      return check;
    }
    const dossierId = `RRD-${check.evaluation.jurisdiction}-${this.nextDossierNum++}`;
    const sealedAt = new Date().toISOString();
    const noticeText = buildStatutoryNotice(
      check.draft,
      check.evaluation,
      check.evidence,
      check.claimantName
    );

    const canonicalPayload = JSON.stringify({
      dossierId,
      sealedAt,
      jurisdiction: check.evaluation.jurisdiction,
      statute: check.evaluation.statute,
      productName: check.draft.productName,
      merchantName: check.draft.merchantName,
      purchaseDate: check.draft.purchaseDate,
      deliveryDate: check.draft.deliveryDate,
      purchasePrice: check.draft.purchasePrice,
      currency: check.draft.currency,
      requestedRemedy: check.requestedRemedy,
      primaryRemedy: check.evaluation.primaryRemedy,
      evidence: check.evidence,
      noticeText
    });

    const sha256 = await computeSha256Hex(canonicalPayload);
    const sealedRecord = {
      dossierId,
      sealedAt,
      claimantName: check.claimantName,
      jurisdiction: check.evaluation.jurisdiction,
      merchantName: check.draft.merchantName,
      productName: check.draft.productName,
      formattedPrice: formatMoney(check.draft.purchasePrice, check.draft.currency),
      requestedRemedy: check.requestedRemedy,
      primaryRemedy: check.evaluation.primaryRemedy,
      evidenceCount: check.evidence.length,
      sha256,
      noticeText,
      canonicalPayload
    };

    this.sealedDossiers.push(sealedRecord);
    this.version += 1;
    this._clearErrors();
    this._renderAll();

    return {
      ok: true,
      version: this.version,
      dossierId,
      sealedAt,
      jurisdiction: sealedRecord.jurisdiction,
      merchantName: sealedRecord.merchantName,
      productName: sealedRecord.productName,
      formattedPrice: sealedRecord.formattedPrice,
      requestedRemedy: sealedRecord.requestedRemedy,
      primaryRemedy: sealedRecord.primaryRemedy,
      evidenceCount: sealedRecord.evidenceCount,
      sha256,
      sly_data: {
        sealed_dossier_id: dossierId,
        dossier_sha256: sha256
      }
    };
  }

  /**
   * Re-verifies the latest sealed dossier's canonical payload against its stored SHA-256 digest.
   */
  async verifyLatestDossier() {
    if (!this.sealedDossiers.length) {
      return { ok: false, reason: "No sealed dossier to verify yet." };
    }
    const latest = this.sealedDossiers[this.sealedDossiers.length - 1];
    const recomputed = await computeSha256Hex(latest.canonicalPayload);
    return {
      ok: recomputed === latest.sha256,
      dossierId: latest.dossierId,
      storedSha256: latest.sha256,
      recomputedSha256: recomputed
    };
  }

  _clearErrors() {
    const errBox = document.getElementById("workbench-error");
    if (errBox) {
      errBox.textContent = "";
    }
    const sealErr = document.getElementById("seal-error");
    if (sealErr) {
      sealErr.textContent = "";
    }
  }

  _bindDom() {
    const byId = (id) => document.getElementById(id);

    // Preset buttons
    for (const presetId of Object.keys(SAMPLE_PRESETS)) {
      const btn = byId(`preset-${presetId}`);
      if (btn && typeof btn.addEventListener === "function") {
        btn.addEventListener("click", () => {
          this.loadPreset(presetId);
        });
      }
    }

    // Main case form
    const caseForm = byId("case-form");
    if (caseForm && typeof caseForm.addEventListener === "function") {
      caseForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const res = this.setCaseDraft({
          jurisdiction: byId("field-jurisdiction")?.value,
          channel: byId("field-channel")?.value,
          paymentMethod: byId("field-payment")?.value,
          productName: byId("field-product")?.value,
          merchantName: byId("field-merchant")?.value,
          purchasePrice: Number(byId("field-price")?.value || 0),
          currency: byId("field-currency")?.value,
          purchaseDate: byId("field-purchase-date")?.value,
          deliveryDate: byId("field-delivery-date")?.value,
          isDefective: Boolean(byId("field-defective")?.checked),
          sellerGaveWithdrawalInfo: Boolean(byId("field-withdrawal-info")?.checked),
          repairDaysElapsed: Number(byId("field-repair-days")?.value || 0),
          defectSummary: byId("field-defect-summary")?.value,
          merchantExcuse: byId("field-excuse")?.value
        });
        const errBox = byId("workbench-error");
        if (!res.ok && errBox) {
          errBox.textContent = res.reason;
        }
      });
    }

    // Local-only private vault fields (never read by AI tools)
    const syncPrivateVault = () => {
      this.privateVault.orderReference = String(byId("vault-order-ref")?.value || "").trim();
      this.privateVault.claimantEmail = String(byId("vault-email")?.value || "").trim();
      this.privateVault.privateNotes = String(byId("vault-notes")?.value || "").trim();
    };
    for (const id of ["vault-order-ref", "vault-email", "vault-notes"]) {
      const el = byId(id);
      if (el && typeof el.addEventListener === "function") {
        el.addEventListener("input", syncPrivateVault);
      }
    }

    // Evidence add form
    const evForm = byId("evidence-form");
    if (evForm && typeof evForm.addEventListener === "function") {
      evForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const res = this.addEvidenceItem({
          kind: byId("ev-kind")?.value,
          summary: byId("ev-summary")?.value,
          date: byId("ev-date")?.value
        });
        const errBox = byId("workbench-error");
        if (!res.ok) {
          if (errBox) errBox.textContent = res.reason;
          return;
        }
        const summaryInput = byId("ev-summary");
        if (summaryInput) summaryInput.value = "";
      });
    }

    // Seal dossier form (calls the exact same irreversible operation as the assistant)
    const sealForm = byId("seal-form");
    if (sealForm && typeof sealForm.addEventListener === "function") {
      sealForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const res = await this.sealClaimDossier({
          claimantName: byId("seal-claimant-name")?.value,
          requestedRemedy: byId("seal-remedy")?.value,
          expectedVersion: this.version
        });
        const errBox = byId("seal-error");
        if (!res.ok && errBox) {
          errBox.textContent = res.reason;
        }
      });
    }

    // Verify SHA-256 button
    const verifyBtn = byId("verify-seal-btn");
    if (verifyBtn && typeof verifyBtn.addEventListener === "function") {
      verifyBtn.addEventListener("click", async () => {
        const res = await this.verifyLatestDossier();
        const badge = byId("verify-seal-result");
        if (badge) {
          badge.textContent = res.ok
            ? `Verified intact: SHA-256 matches ${res.storedSha256.slice(0, 16)}…`
            : `Verification failed: ${res.reason || "digest mismatch"}`;
        }
      });
    }

    // Export sealed dossier JSON button
    const exportBtn = byId("export-seal-btn");
    if (exportBtn && typeof exportBtn.addEventListener === "function") {
      exportBtn.addEventListener("click", () => {
        if (!this.sealedDossiers.length || typeof Blob === "undefined" || typeof URL === "undefined") {
          return;
        }
        const latest = this.sealedDossiers[this.sealedDossiers.length - 1];
        const blob = new Blob([JSON.stringify(latest, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${latest.dossierId}.json`;
        document.body.append(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      });
    }
  }

  _renderAll() {
    const byId = (id) => document.getElementById(id);
    const ev = this.lastEvaluation;

    // Sync form controls
    const setVal = (id, value) => {
      const el = byId(id);
      if (el) el.value = String(value ?? "");
    };
    setVal("field-jurisdiction", this.draft.jurisdiction);
    setVal("field-channel", this.draft.channel);
    setVal("field-payment", this.draft.paymentMethod);
    setVal("field-product", this.draft.productName);
    setVal("field-merchant", this.draft.merchantName);
    setVal("field-price", this.draft.purchasePrice);
    setVal("field-currency", this.draft.currency);
    setVal("field-purchase-date", this.draft.purchaseDate);
    setVal("field-delivery-date", this.draft.deliveryDate);
    setVal("field-repair-days", this.draft.repairDaysElapsed);
    setVal("field-defect-summary", this.draft.defectSummary);
    setVal("field-excuse", this.draft.merchantExcuse);

    const defEl = byId("field-defective");
    if (defEl) defEl.checked = Boolean(this.draft.isDefective);
    const infoEl = byId("field-withdrawal-info");
    if (infoEl) infoEl.checked = Boolean(this.draft.sellerGaveWithdrawalInfo);

    const verEl = byId("case-version");
    if (verEl) verEl.textContent = `v${this.version}`;

    if (ev && ev.ok) {
      const setText = (id, text) => {
        const el = byId(id);
        if (el) el.textContent = String(text ?? "");
      };
      setText("verdict-primary", ev.primaryRemedy);
      setText("verdict-statute", `${ev.jurisdictionName} — ${ev.statute}`);
      const sourceLink = byId("verdict-source-link");
      if (sourceLink) {
        sourceLink.href = ev.sourceUrl;
        sourceLink.textContent = ev.sourceUrl;
      }

      setText(
        "metric-cooling",
        ev.coolingOff.active
          ? `OPEN (${ev.coolingOff.daysRemaining}d left · until ${ev.coolingOff.deadline})`
          : (ev.coolingOff.applicable ? `Expired (${ev.coolingOff.deadline})` : "Not statutory")
      );
      setText(
        "metric-guarantee",
        ev.legalGuarantee.active
          ? `ACTIVE (${ev.legalGuarantee.daysRemaining}d left · until ${ev.legalGuarantee.deadline})`
          : `Expired (${ev.legalGuarantee.deadline})`
      );
      setText(
        "metric-burden",
        ev.burdenOfProof.sellerBearsBurden
          ? `SELLER PROVES (${ev.burdenOfProof.daysRemaining}d left · until ${ev.burdenOfProof.deadline})`
          : (ev.burdenOfProof.reversedMonths > 0 ? "Consumer shows defect" : "Standard proof")
      );
      setText(
        "metric-chargeback",
        ev.disputeRails.reversible
          ? (ev.disputeRails.networkOpen
              ? `OPEN (${ev.disputeRails.networkDaysRemaining}d left · until ${ev.disputeRails.networkDeadline})`
              : `Window closed (${ev.disputeRails.networkDeadline})`)
          : "Irreversible rail (no chargeback)"
      );
      setText("rebuttal-heading", ev.merchantExcuse.label);
      setText("rebuttal-text", ev.merchantExcuse.rebuttal);

      const penaltyBox = byId("penalty-banner");
      if (penaltyBox) {
        penaltyBox.textContent = ev.repairDelayPenalty.daysOverdue > 0
          ? `Ukraine Art. 8(9) Penalty Triggered: ${ev.repairDelayPenalty.daysOverdue} overdue repair days × 1% = ${ev.repairDelayPenalty.formattedPenalty}`
          : "";
      }

      // Live draft notice preview
      const previewEl = byId("notice-preview");
      if (previewEl) {
        const previewName = String(byId("seal-claimant-name")?.value || "Consumer").trim() || "Consumer";
        previewEl.textContent = buildStatutoryNotice(this.draft, ev, this.evidence, previewName);
      }
    }

    // Evidence list render
    const evList = byId("evidence-list");
    if (evList) {
      evList.innerHTML = "";
      if (!this.evidence.length) {
        const empty = document.createElement("li");
        empty.className = "muted";
        empty.textContent = "No evidence logged yet. Add a receipt, defect photo note, or merchant reply.";
        evList.append(empty);
      } else {
        for (const item of this.evidence) {
          const li = document.createElement("li");
          li.className = "evidence-row";
          const label = document.createElement("span");
          label.textContent = `${item.id} · [${item.kind}] ${item.summary} (${item.date})`;
          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "btn-inline";
          removeBtn.textContent = "Remove";
          if (typeof removeBtn.addEventListener === "function") {
            removeBtn.addEventListener("click", () => this.removeEvidenceItem(item.id));
          }
          li.append(label, removeBtn);
          evList.append(li);
        }
      }
    }

    const evCount = byId("evidence-count");
    if (evCount) evCount.textContent = String(this.evidence.length);

    // Latest sealed dossier render
    const sealOut = byId("sealed-dossier-output");
    if (sealOut) {
      if (!this.sealedDossiers.length) {
        sealOut.textContent = "No claim dossier sealed yet. Review your case and seal a SHA-256 dossier below or via the assistant.";
      } else {
        const latest = this.sealedDossiers[this.sealedDossiers.length - 1];
        sealOut.textContent = [
          `Dossier ID: ${latest.dossierId}`,
          `Sealed At: ${latest.sealedAt}`,
          `Claimant: ${latest.claimantName}`,
          `Case: ${latest.productName} (${latest.formattedPrice}) vs ${latest.merchantName} [${latest.jurisdiction}]`,
          `Requested Remedy: ${latest.requestedRemedy}`,
          `Evidence Items: ${latest.evidenceCount}`,
          `SHA-256 Seal: ${latest.sha256}`
        ].join("\n");
      }
    }
  }
}

// Single shared page instance used by both the page controls and site-actions.js.
App.page = new App();
