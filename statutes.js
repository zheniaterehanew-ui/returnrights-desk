// Deterministic consumer warranty, return, withdrawal, and chargeback rules engine.
// Shared by the page workbench (script.js), site-actions.js, and bridge/bridge-actions.js.
// Pure code computes every deadline, burden-of-proof status, penalty, and SHA-256 seal.

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const JURISDICTIONS = {
  EU: {
    code: "EU",
    name: "European Union (EEA)",
    statute: "Directive (EU) 2019/771 (Sale of Goods) & Directive 2011/83/EU (Consumer Rights)",
    sourceUrl: "https://eur-lex.europa.eu/eli/dir/2019/771/oj",
    secondaryUrl: "https://eur-lex.europa.eu/eli/dir/2011/83/oj",
    coolingOffDaysOnline: 14,
    coolingOffUninformedExtraDays: 365,
    coolingOffInStoreDays: 0,
    shortTermRejectDays: 0,
    legalGuaranteeMonths: 24,
    reversedBurdenMonths: 12,
    repairDelayPenaltyPctPerDay: 0,
    defaultCurrency: "EUR",
    summary: "Minimum 2-year legal guarantee against defects, 12-month reversed burden of proof, and 14-day online cooling-off withdrawal.",
    remedyOrder: [
      "Free repair or replacement within a reasonable time and without significant inconvenience (Dir. 2019/771 Art. 13-14).",
      "Price reduction or full contract termination & refund if repair/replacement is impossible, disproportionate, fails, or the defect is serious (Art. 13(4)).",
      "For online/distance purchases: unconditional 14-day withdrawal from delivery (Dir. 2011/83/EU Art. 9; extended by 12 months if seller omitted withdrawal notice, Art. 10)."
    ]
  },
  UK: {
    code: "UK",
    name: "United Kingdom",
    statute: "Consumer Rights Act 2015 & Consumer Contracts Regulations 2013",
    sourceUrl: "https://www.legislation.gov.uk/ukpga/2015/15/contents",
    secondaryUrl: "https://www.legislation.gov.uk/uksi/2013/3134/contents",
    coolingOffDaysOnline: 14,
    coolingOffUninformedExtraDays: 365,
    coolingOffInStoreDays: 0,
    shortTermRejectDays: 30,
    legalGuaranteeMonths: 72,
    reversedBurdenMonths: 6,
    repairDelayPenaltyPctPerDay: 0,
    defaultCurrency: "GBP",
    summary: "30-day short-term right to reject faulty goods for a full refund, 6-month reversed burden of proof, 14-day online cancellation, and up to 6 years statutory limitation (5 years Scotland).",
    remedyOrder: [
      "Short-term right to reject faulty goods within 30 days of delivery for a full refund (CRA 2015 s.20, s.22).",
      "After 30 days: free repair or replacement; during the first 6 months the defect is presumed present at delivery (CRA 2015 s.19(14), s.23).",
      "Final right to reject or price reduction after one failed repair or replacement (CRA 2015 s.24); 14-day distance cancellation (CCR 2013 reg. 30)."
    ]
  },
  US: {
    code: "US",
    name: "United States (Federal Baseline)",
    statute: "Magnuson-Moss Warranty Act (15 U.S.C. § 2301), Reg Z / FCBA (12 CFR § 1026.13), UCC § 2-314 & FTC Mail Order Rule (16 CFR Part 435)",
    sourceUrl: "https://www.ecfr.gov/current/title-12/chapter-X/part-1026/subpart-B/section-1026.13",
    secondaryUrl: "https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title15-chapter50",
    coolingOffDaysOnline: 0,
    coolingOffUninformedExtraDays: 0,
    coolingOffInStoreDays: 0,
    shortTermRejectDays: 0,
    legalGuaranteeMonths: 48,
    reversedBurdenMonths: 0,
    repairDelayPenaltyPctPerDay: 0,
    defaultCurrency: "USD",
    summary: "No federal online cooling-off rule; strong 60-day Reg Z credit-card billing-error dispute, FTC anti-tying ('warranty void if removed' is illegal), and UCC implied warranty of merchantability (up to 4 years unless validly disclaimed).",
    remedyOrder: [
      "Credit-card billing-error dispute within 60 days of the statement showing the charge for goods not delivered or not as agreed (12 CFR § 1026.13).",
      "Express written warranty enforcement without illegal 'warranty void if opened' or third-party repair tie-in conditions (15 U.S.C. § 2302(c)).",
      "Implied warranty of merchantability (UCC § 2-314; cannot be disclaimed while a written warranty applies under 15 U.S.C. § 2308) and FTC 30-day shipping/refund rule (16 CFR Part 435)."
    ]
  },
  UA: {
    code: "UA",
    name: "Ukraine",
    statute: "Law of Ukraine No. 1023-XII 'On Consumer Protection' (Art. 8, 9, 13)",
    sourceUrl: "https://zakon.rada.gov.ua/laws/show/1023-12",
    secondaryUrl: "https://dpss.gov.ua/",
    coolingOffDaysOnline: 14,
    coolingOffUninformedExtraDays: 0,
    coolingOffInStoreDays: 14,
    shortTermRejectDays: 0,
    legalGuaranteeMonths: 24,
    reversedBurdenMonths: 24,
    repairDelayPenaltyPctPerDay: 1,
    defaultCurrency: "UAH",
    summary: "14-day exchange/refund for non-defective goods (excluding statutory list), 14-day statutory warranty repair limit with 1%/day penalty for delay, and refund/replacement for substantial defects.",
    remedyOrder: [
      "Non-defective goods: 14 calendar days (excluding purchase day) to exchange or return if unused and not on Cabinet Resolution No. 172 exclusion list (Art. 9; distance contracts Art. 13).",
      "Defective goods within warranty: free repair within 14 calendar days (or agreed term); 1% of product value penalty per day of delay past 14 days (Art. 8(9)).",
      "Substantial defect (impossible to fix, recurs after repair, or repair exceeds 14 days without consent): consumer choice of full refund or identical replacement (Art. 8(1))."
    ]
  },
  CA: {
    code: "CA",
    name: "Canada (Federal Cardholder + Provincial Baseline)",
    statute: "Provincial Sale of Goods Acts, Quebec Consumer Protection Act (s.37-38) & FCAC Distance/Chargeback Rules",
    sourceUrl: "https://www.canada.ca/en/financial-consumer-agency/services/credit-cards/resolve-unauthorized-transaction.html",
    secondaryUrl: "https://www.legisquebec.gouv.qc.ca/en/document/cs/P-40.1",
    coolingOffDaysOnline: 7,
    coolingOffUninformedExtraDays: 0,
    coolingOffInStoreDays: 0,
    shortTermRejectDays: 0,
    legalGuaranteeMonths: 24,
    reversedBurdenMonths: 0,
    repairDelayPenaltyPctPerDay: 0,
    defaultCurrency: "CAD",
    summary: "Provincial implied warranty of merchantable quality & reasonable durability (statutory legal warranty in Quebec), 7-15 day cancellation where internet contract disclosures are missing or delivery is >30 days late, plus cardholder chargeback protection.",
    remedyOrder: [
      "Assert provincial statutory implied warranty of merchantable quality and fitness for purpose (in Quebec, mandatory legal warranty of reasonable durability under CPA s.37-38 regardless of store warranty).",
      "Cancel an online/distance contract within 7 days of receiving the contract copy if mandatory disclosures were omitted or if goods are not delivered within 30 days of promised date (provincial CPA rules).",
      "Escalate via credit-card issuer chargeback if the merchant refuses refund for non-delivery or goods materially not as described."
    ]
  }
};

export const PAYMENT_RAILS = {
  credit_card: {
    id: "credit_card",
    label: "Credit Card (Visa / Mastercard / Amex)",
    networkWindowDays: 120,
    statutoryUsDays: 60,
    reversible: true,
    note: "Card networks generally allow chargebacks up to 120 days from transaction or expected delivery date; US Reg Z (12 CFR § 1026.13) adds a 60-day statutory billing-error right from statement date; UK Section 75 covers £100–£30,000 credit purchases."
  },
  debit_card: {
    id: "debit_card",
    label: "Debit Card (Visa / Mastercard)",
    networkWindowDays: 120,
    statutoryUsDays: 0,
    reversible: true,
    note: "Card-scheme chargeback typically runs 120 days from delivery or transaction date, but lacks US Reg Z / UK Section 75 joint-creditor statutory protection."
  },
  paypal: {
    id: "paypal",
    label: "PayPal Buyer Protection",
    networkWindowDays: 180,
    statutoryUsDays: 0,
    reversible: true,
    note: "PayPal Buyer Protection allows opening a 'Significantly Not as Described' or 'Item Not Received' dispute within 180 calendar days of payment."
  },
  bank_transfer: {
    id: "bank_transfer",
    label: "Bank Transfer / SEPA / Wire",
    networkWindowDays: 0,
    statutoryUsDays: 0,
    reversible: false,
    note: "Push bank transfers have no card-scheme chargeback. Enforce statutory rights directly against the merchant, national consumer authority, or small-claims / ADR body."
  },
  crypto_cash: {
    id: "crypto_cash",
    label: "Crypto / Cash / Voucher",
    networkWindowDays: 0,
    statutoryUsDays: 0,
    reversible: false,
    note: "Irreversible settlement rail with no card chargeback. Statutory warranty & refund duties still bind the merchant under local consumer law, enforced via written notice and consumer agency/court."
  }
};

export const MERCHANT_EXCUSES = {
  none: {
    id: "none",
    label: "No merchant pushback yet",
    rebuttal: "Send a concise written statutory notice referencing the exact dates, defect or withdrawal right, and your chosen legal remedy so the timeline is documented."
  },
  store_14_day_expired: {
    id: "store_14_day_expired",
    label: "\"Our 14-day / 30-day store return policy has expired\"",
    rebuttal: "A store's voluntary return policy CANNOT shorten or override statutory legal guarantees for defective goods. Under EU Directive 2019/771 (2 years), UK CRA 2015 (30-day reject + up to 6 years), Ukraine Law 1023-XII Art. 8, and UCC § 2-314 / Quebec CPA, defective-goods rights run far beyond voluntary return windows."
  },
  contact_manufacturer: {
    id: "contact_manufacturer",
    label: "\"Contact the manufacturer, not the retailer\"",
    rebuttal: "Your sales contract is with the SELLER (retailer), not the manufacturer. Under EU Directive 2019/771 Art. 10, UK CRA 2015 s.19, and Ukraine Law 1023-XII Art. 8(3), the seller is directly liable to provide the free statutory remedy and cannot deflect you to the manufacturer."
  },
  no_original_box: {
    id: "no_original_box",
    label: "\"No original box / packaging, so no refund or warranty\"",
    rebuttal: "For defective goods, statutory warranty remedies do NOT require original retail packaging. Even for EU/UK 14-day distance withdrawal, opening packaging to inspect the item as you would in a shop does not void your right to cancel (Dir. 2011/83/EU Art. 14(2))."
  },
  warranty_void_sticker: {
    id: "warranty_void_sticker",
    label: "\"Warranty void because seal was broken / third-party repair\"",
    rebuttal: "In the US, 'warranty void if removed' stickers and third-party repair bans violate the Magnuson-Moss anti-tying rule (15 U.S.C. § 2302(c)). In the EU/UK/UA, the seller must prove that your action actually caused the specific defect—especially during the reversed burden-of-proof period."
  },
  store_credit_only: {
    id: "store_credit_only",
    label: "\"We only issue store credit or vouchers\"",
    rebuttal: "When you are legally entitled to a refund (EU/UK 14-day withdrawal, UK 30-day short-term reject, EU failed repair termination, or UA substantial defect), the merchant must refund to your original payment method unless you expressly agree to store credit (Dir. 2011/83/EU Art. 13(1); UK CRA 2015 s.20(15))."
  },
  restocking_fee_defect: {
    id: "restocking_fee_defect",
    label: "\"We charge a restocking / diagnostic / shipping fee\"",
    rebuttal: "Statutory remedies for non-conforming/defective goods MUST be free of charge, including necessary postage, labor, and materials (EU Dir. 2019/771 Art. 14(1); UK CRA 2015 s.23(2); UA Law 1023-XII Art. 8(5) for items >=5 kg or large appliances)."
  }
};

export const SAMPLE_PRESETS = {
  eu_laptop: {
    id: "eu_laptop",
    label: "EU Faulty Laptop (Month 8)",
    jurisdiction: "EU",
    channel: "online",
    paymentMethod: "credit_card",
    productName: "AeroBook Pro 14 Laptop",
    productCategory: "electronics",
    merchantName: "NordicTech Online GmbH",
    purchasePrice: 1299,
    currency: "EUR",
    daysAgoPurchase: 245,
    daysAgoDelivery: 240,
    isDefective: true,
    defectSummary: "USB-C charging ports died completely after 8 months of normal desk use.",
    sellerGaveWithdrawalInfo: true,
    repairDaysElapsed: 0,
    merchantExcuse: "contact_manufacturer"
  },
  uk_stroller: {
    id: "uk_stroller",
    label: "UK Faulty Stroller (Day 18)",
    jurisdiction: "UK",
    channel: "online",
    paymentMethod: "credit_card",
    productName: "CityFold Baby Stroller",
    productCategory: "baby_kids",
    merchantName: "Harbour Baby Retail Ltd",
    purchasePrice: 420,
    currency: "GBP",
    daysAgoPurchase: 21,
    daysAgoDelivery: 18,
    isDefective: true,
    defectSummary: "Front wheel lock snaps open unexpectedly during folding and rolling.",
    sellerGaveWithdrawalInfo: true,
    repairDaysElapsed: 0,
    merchantExcuse: "store_credit_only"
  },
  ua_repair_delay: {
    id: "ua_repair_delay",
    label: "Ukraine Delayed Warranty Repair (Day 22)",
    jurisdiction: "UA",
    channel: "in_store",
    paymentMethod: "debit_card",
    productName: "EspressoMaster Barista Machine",
    productCategory: "appliance",
    merchantName: "KyivHome Tech LLC",
    purchasePrice: 18500,
    currency: "UAH",
    daysAgoPurchase: 110,
    daysAgoDelivery: 110,
    isDefective: true,
    defectSummary: "Boiler pressure valve failed; service center held the unit for 22 days without written consent to extend repair.",
    sellerGaveWithdrawalInfo: true,
    repairDaysElapsed: 22,
    merchantExcuse: "store_14_day_expired"
  }
};

// Optional test clock override so deterministic unit tests pass on any calendar day.
let pinnedTodayIso = null;

export function setPinnedTodayForTests(isoDate) {
  pinnedTodayIso = isoDate || null;
}

export function todayIsoUtc() {
  if (pinnedTodayIso) {
    return pinnedTodayIso;
  }
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(iso) {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) {
    return null;
  }
  const [y, m, d] = iso.trim().split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function formatIsoDate(dt) {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatHumanDate(iso) {
  const dt = parseIsoDate(iso);
  if (!dt) {
    return String(iso || "");
  }
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  });
}

export function addDaysIso(iso, days) {
  const dt = parseIsoDate(iso);
  if (!dt) return null;
  return formatIsoDate(new Date(dt.getTime() + days * MS_PER_DAY));
}

export function addMonthsIso(iso, months) {
  const dt = parseIsoDate(iso);
  if (!dt) return null;
  const targetYear = dt.getUTCFullYear();
  const targetMonth = dt.getUTCMonth() + months;
  const day = dt.getUTCDate();
  const candidate = new Date(Date.UTC(targetYear, targetMonth, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(candidate.getUTCFullYear(), candidate.getUTCMonth() + 1, 0)
  ).getUTCDate();
  candidate.setUTCDate(Math.min(day, lastDayOfTargetMonth));
  return formatIsoDate(candidate);
}

export function diffDaysIso(fromIso, toIso) {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

export function formatMoney(amount, currency) {
  const num = Number(amount);
  const code = String(currency || "EUR").toUpperCase();
  if (!Number.isFinite(num) || num < 0) {
    return `0.00 ${code}`;
  }
  const symbols = { EUR: "€", GBP: "£", USD: "$", UAH: "₴", CAD: "CA$" };
  const sym = symbols[code];
  const fixed = num.toFixed(2);
  return sym ? `${sym}${fixed} (${code})` : `${fixed} ${code}`;
}

/**
 * Deterministic payment-rail dispute / chargeback calculator.
 */
export function evaluateDisputeRails({
  jurisdiction = "EU",
  paymentMethod = "credit_card",
  purchaseDate,
  deliveryDate,
  purchasePrice = 0,
  currency = "EUR",
  asOfDate
}) {
  const rail = PAYMENT_RAILS[paymentMethod];
  if (!rail) {
    return { ok: false, reason: `Unsupported payment method "${paymentMethod}". Choose one of: ${Object.keys(PAYMENT_RAILS).join(", ")}.`, field: "paymentMethod" };
  }
  const today = asOfDate ? asOfDate.trim() : todayIsoUtc();
  if (!parseIsoDate(today)) {
    return { ok: false, reason: "Invalid reference date; use YYYY-MM-DD.", field: "asOfDate" };
  }
  const anchorIso = (deliveryDate && parseIsoDate(deliveryDate)) ? deliveryDate.trim() : (purchaseDate || "").trim();
  if (!parseIsoDate(anchorIso)) {
    return { ok: false, reason: "Provide a valid purchaseDate or deliveryDate in YYYY-MM-DD format.", field: "purchaseDate" };
  }
  const daysSinceAnchor = diffDaysIso(anchorIso, today);
  if (daysSinceAnchor < 0) {
    return { ok: false, reason: `Reference anchor date (${anchorIso}) cannot be after ${today}.`, field: "deliveryDate" };
  }

  const networkDeadline = rail.networkWindowDays > 0 ? addDaysIso(anchorIso, rail.networkWindowDays) : null;
  const networkDaysRemaining = networkDeadline ? diffDaysIso(today, networkDeadline) : 0;
  const networkOpen = Boolean(networkDeadline && networkDaysRemaining >= 0);

  const usRegZDeadline = (jurisdiction === "US" && paymentMethod === "credit_card")
    ? addDaysIso(anchorIso, rail.statutoryUsDays)
    : null;
  const usRegZDaysRemaining = usRegZDeadline ? diffDaysIso(today, usRegZDeadline) : null;

  const ukSection75Eligible = (
    jurisdiction === "UK" &&
    paymentMethod === "credit_card" &&
    Number(purchasePrice) > 100 &&
    Number(purchasePrice) <= 30000
  );

  return {
    ok: true,
    asOfDate: today,
    asOfLabel: formatHumanDate(today),
    anchorDate: anchorIso,
    paymentMethod: rail.id,
    paymentLabel: rail.label,
    reversible: rail.reversible,
    networkWindowDays: rail.networkWindowDays,
    networkDeadline,
    networkDeadlineLabel: networkDeadline ? formatHumanDate(networkDeadline) : "Not applicable",
    networkDaysRemaining: networkDeadline ? networkDaysRemaining : 0,
    networkOpen,
    usRegZStatutoryDeadline: usRegZDeadline,
    usRegZDaysRemaining,
    ukSection75Eligible,
    formattedPrice: formatMoney(purchasePrice, currency),
    guidance: rail.note
  };
}

/**
 * Deterministic multi-jurisdiction statutory consumer rights evaluation.
 */
export function evaluateConsumerRights(input) {
  const jurCode = String(input?.jurisdiction || "EU").toUpperCase();
  const jur = JURISDICTIONS[jurCode];
  if (!jur) {
    return {
      ok: false,
      reason: `Unsupported jurisdiction "${jurCode}". Supported jurisdictions: ${Object.keys(JURISDICTIONS).join(", ")}.`,
      field: "jurisdiction"
    };
  }

  const channel = input?.channel === "in_store" ? "in_store" : "online";
  const paymentMethod = input?.paymentMethod || "credit_card";
  if (!PAYMENT_RAILS[paymentMethod]) {
    return {
      ok: false,
      reason: `Unsupported payment method "${paymentMethod}".`,
      field: "paymentMethod"
    };
  }

  const today = input?.asOfDate ? String(input.asOfDate).trim() : todayIsoUtc();
  if (!parseIsoDate(today)) {
    return { ok: false, reason: "Invalid asOfDate; use YYYY-MM-DD.", field: "asOfDate" };
  }

  const purchaseDate = String(input?.purchaseDate || "").trim();
  const deliveryDate = String(input?.deliveryDate || purchaseDate).trim();
  if (!parseIsoDate(purchaseDate)) {
    return { ok: false, reason: "Enter a valid purchase date (YYYY-MM-DD).", field: "purchaseDate" };
  }
  if (!parseIsoDate(deliveryDate)) {
    return { ok: false, reason: "Enter a valid delivery date (YYYY-MM-DD).", field: "deliveryDate" };
  }
  if (diffDaysIso(purchaseDate, deliveryDate) < 0) {
    return { ok: false, reason: "Delivery date cannot be earlier than the purchase date.", field: "deliveryDate" };
  }
  if (diffDaysIso(deliveryDate, today) < 0) {
    return { ok: false, reason: `Delivery date (${deliveryDate}) cannot be in the future after today (${today}).`, field: "deliveryDate" };
  }

  const purchasePrice = Number(input?.purchasePrice ?? 0);
  if (!Number.isFinite(purchasePrice) || purchasePrice < 0 || purchasePrice > 10000000) {
    return { ok: false, reason: "Purchase price must be a non-negative number.", field: "purchasePrice" };
  }
  const currency = String(input?.currency || jur.defaultCurrency).toUpperCase().slice(0, 6);
  const isDefective = Boolean(input?.isDefective);
  const sellerGaveWithdrawalInfo = input?.sellerGaveWithdrawalInfo !== false;
  const repairDaysElapsed = Math.max(0, Math.min(365, Math.floor(Number(input?.repairDaysElapsed || 0))));
  const excuseId = MERCHANT_EXCUSES[input?.merchantExcuse] ? input.merchantExcuse : "none";

  const daysSinceDelivery = diffDaysIso(deliveryDate, today);

  // 1. Cooling-off / withdrawal right (non-defective or no-reason return)
  let baseCoolingDays = channel === "online" ? jur.coolingOffDaysOnline : jur.coolingOffInStoreDays;
  let coolingExtended = false;
  if (channel === "online" && baseCoolingDays > 0 && !sellerGaveWithdrawalInfo && jur.coolingOffUninformedExtraDays > 0) {
    baseCoolingDays += jur.coolingOffUninformedExtraDays;
    coolingExtended = true;
  }
  const coolingDeadline = baseCoolingDays > 0 ? addDaysIso(deliveryDate, baseCoolingDays) : null;
  const coolingDaysRemaining = coolingDeadline ? diffDaysIso(today, coolingDeadline) : -1;
  const coolingActive = Boolean(coolingDeadline && coolingDaysRemaining >= 0);

  // 2. Short-term right to reject (UK CRA 2015: 30 days)
  const shortTermDeadline = jur.shortTermRejectDays > 0 ? addDaysIso(deliveryDate, jur.shortTermRejectDays) : null;
  const shortTermDaysRemaining = shortTermDeadline ? diffDaysIso(today, shortTermDeadline) : -1;
  const shortTermRejectActive = Boolean(isDefective && shortTermDeadline && shortTermDaysRemaining >= 0);

  // 3. Statutory legal guarantee & reversed burden of proof
  const guaranteeDeadline = addMonthsIso(deliveryDate, jur.legalGuaranteeMonths);
  const guaranteeDaysRemaining = diffDaysIso(today, guaranteeDeadline);
  const guaranteeActive = guaranteeDaysRemaining >= 0;

  const burdenDeadline = jur.reversedBurdenMonths > 0 ? addMonthsIso(deliveryDate, jur.reversedBurdenMonths) : null;
  const burdenDaysRemaining = burdenDeadline ? diffDaysIso(today, burdenDeadline) : -1;
  const reversedBurdenActive = Boolean(isDefective && burdenDeadline && burdenDaysRemaining >= 0);

  // 4. Ukraine Art. 8(9) 1%/day repair delay statutory penalty
  let repairPenaltyDaysOverdue = 0;
  let repairPenaltyAmount = 0;
  if (jurCode === "UA" && isDefective && repairDaysElapsed > 14) {
    repairPenaltyDaysOverdue = repairDaysElapsed - 14;
    repairPenaltyAmount = Number(((purchasePrice * 0.01) * repairPenaltyDaysOverdue).toFixed(2));
  }

  // 5. Payment dispute rails
  const disputeRails = evaluateDisputeRails({
    jurisdiction: jurCode,
    paymentMethod,
    purchaseDate,
    deliveryDate,
    purchasePrice,
    currency,
    asOfDate: today
  });

  // 6. Primary recommended statutory remedy (code decides, model explains)
  let primaryRemedy = "";
  let urgencyLevel = "standard";
  if (shortTermRejectActive) {
    primaryRemedy = `Invoke UK Short-Term Right to Reject (CRA 2015 s.20/s.22) for a FULL REFUND before ${shortTermDeadline} (${shortTermDaysRemaining} days left).`;
    urgencyLevel = shortTermDaysRemaining <= 7 ? "urgent" : "strong";
  } else if (coolingActive && !isDefective) {
    primaryRemedy = `Exercise ${jurCode} ${baseCoolingDays}-day ${coolingExtended ? "extended " : ""}cooling-off withdrawal right for a FULL REFUND before ${coolingDeadline} (${coolingDaysRemaining} days left).`;
    urgencyLevel = coolingDaysRemaining <= 3 ? "urgent" : "strong";
  } else if (isDefective && jurCode === "UA" && repairPenaltyDaysOverdue > 0) {
    primaryRemedy = `Repair exceeded Ukraine's 14-day statutory limit by ${repairPenaltyDaysOverdue} days: demand refund/replacement (Art. 8(1)) PLUS statutory 1%/day penalty of ${formatMoney(repairPenaltyAmount, currency)} (Art. 8(9)).`;
    urgencyLevel = "strong";
  } else if (isDefective && guaranteeActive) {
    primaryRemedy = reversedBurdenActive
      ? `Demand FREE statutory repair or replacement under ${jur.statute} (seller bears burden of proof until ${burdenDeadline}, ${burdenDaysRemaining} days left; full guarantee runs until ${guaranteeDeadline}).`
      : `Assert statutory legal guarantee / implied warranty under ${jur.statute} (window runs until ${guaranteeDeadline}, ${guaranteeDaysRemaining} days left).`;
    if (coolingActive) {
      primaryRemedy += ` You ALSO still have an unconditional ${baseCoolingDays}-day withdrawal window until ${coolingDeadline} (${coolingDaysRemaining} days left).`;
    }
    urgencyLevel = "strong";
  } else if (!isDefective && !coolingActive) {
    primaryRemedy = `No statutory no-reason cooling-off window remains as of ${today}. Non-defective returns depend on the merchant's voluntary return policy.`;
    urgencyLevel = "advisory";
  } else {
    primaryRemedy = `Statutory legal guarantee period (${jur.legalGuaranteeMonths} months) expired on ${guaranteeDeadline}. Check any longer manufacturer warranty or active safety recall (safety recalls bypass warranty expiry).`;
    urgencyLevel = "expired";
  }

  return {
    ok: true,
    asOfDate: today,
    asOfLabel: formatHumanDate(today),
    jurisdiction: jur.code,
    jurisdictionName: jur.name,
    statute: jur.statute,
    sourceUrl: jur.sourceUrl,
    secondaryUrl: jur.secondaryUrl,
    channel,
    purchaseDate,
    purchaseDateLabel: formatHumanDate(purchaseDate),
    deliveryDate,
    deliveryDateLabel: formatHumanDate(deliveryDate),
    daysSinceDelivery,
    purchasePrice,
    currency,
    formattedPrice: formatMoney(purchasePrice, currency),
    isDefective,
    coolingOff: {
      applicable: baseCoolingDays > 0,
      active: coolingActive,
      extendedForMissingNotice: coolingExtended,
      windowDays: baseCoolingDays,
      deadline: coolingDeadline,
      deadlineLabel: coolingDeadline ? formatHumanDate(coolingDeadline) : "Not applicable",
      daysRemaining: coolingActive ? coolingDaysRemaining : 0
    },
    shortTermReject: {
      applicable: jur.shortTermRejectDays > 0,
      active: shortTermRejectActive,
      windowDays: jur.shortTermRejectDays,
      deadline: shortTermDeadline,
      deadlineLabel: shortTermDeadline ? formatHumanDate(shortTermDeadline) : "Not applicable",
      daysRemaining: shortTermRejectActive ? shortTermDaysRemaining : 0
    },
    legalGuarantee: {
      active: guaranteeActive,
      months: jur.legalGuaranteeMonths,
      deadline: guaranteeDeadline,
      deadlineLabel: formatHumanDate(guaranteeDeadline),
      daysRemaining: guaranteeActive ? guaranteeDaysRemaining : 0
    },
    burdenOfProof: {
      sellerBearsBurden: reversedBurdenActive,
      reversedMonths: jur.reversedBurdenMonths,
      deadline: burdenDeadline,
      deadlineLabel: burdenDeadline ? formatHumanDate(burdenDeadline) : "Not applicable (consumer shows defect)",
      daysRemaining: reversedBurdenActive ? burdenDaysRemaining : 0
    },
    repairDelayPenalty: {
      applicable: jurCode === "UA" && isDefective,
      repairDaysElapsed,
      daysOverdue: repairPenaltyDaysOverdue,
      penaltyAmount: repairPenaltyAmount,
      formattedPenalty: formatMoney(repairPenaltyAmount, currency)
    },
    disputeRails,
    merchantExcuse: MERCHANT_EXCUSES[excuseId],
    primaryRemedy,
    urgencyLevel,
    remedySteps: jur.remedyOrder,
    disclaimer: "Deterministic statutory information for self-advocacy—not formal legal representation."
  };
}

/**
 * Generates a formal written statutory notice for the merchant from verified code output.
 */
export function buildStatutoryNotice(draft, evaluation, evidenceList, claimantName) {
  const safeName = String(claimantName || "Consumer").trim();
  const product = String(draft.productName || "Purchased Item").trim();
  const merchant = String(draft.merchantName || "Merchant").trim();
  const evidenceLines = (evidenceList && evidenceList.length > 0)
    ? evidenceList.map((e, i) => `${i + 1}. [${e.kind}] ${e.summary}${e.date ? ` (${e.date})` : ""}`).join("\n")
    : "1. Proof of purchase / order confirmation (attached separately by consumer).";

  const penaltyLine = evaluation.repairDelayPenalty.daysOverdue > 0
    ? `\nStatutory Repair Delay Penalty (Ukraine Law 1023-XII Art. 8(9)): ${evaluation.repairDelayPenalty.daysOverdue} overdue days × 1% = ${evaluation.repairDelayPenalty.formattedPenalty}.`
    : "";

  const pushbackLine = draft.merchantExcuse && draft.merchantExcuse !== "none"
    ? `\nResponse to Prior Refusal (${evaluation.merchantExcuse.label}): ${evaluation.merchantExcuse.rebuttal}`
    : "";

  return [
    `FORMAL STATUTORY CONSUMER NOTICE (${evaluation.jurisdiction})`,
    `Date: ${evaluation.asOfLabel} (${evaluation.asOfDate})`,
    `To: ${merchant}`,
    `From: ${safeName}`,
    `Subject: Statutory Remedy Demand — ${product} (${evaluation.formattedPrice})`,
    ``,
    `1. TRANSACTION DETAILS`,
    `- Item: ${product}`,
    `- Purchase Date: ${evaluation.purchaseDateLabel} (${evaluation.purchaseDate})`,
    `- Delivery Date: ${evaluation.deliveryDateLabel} (${evaluation.deliveryDate})`,
    `- Channel / Payment Rail: ${evaluation.channel === "online" ? "Online / Distance Sale" : "In-Store"} via ${evaluation.disputeRails.paymentLabel}`,
    `- Amount Paid: ${evaluation.formattedPrice}`,
    ``,
    `2. ISSUE SUMMARY`,
    `${draft.defectSummary ? draft.defectSummary.trim() : (draft.isDefective ? "Product exhibits a lack of conformity / defect." : "Exercising statutory withdrawal / return right.")}`,
    ``,
    `3. APPLICABLE STATUTORY BASIS & VERIFIED DEADLINES`,
    `- Governing Law: ${evaluation.statute}`,
    `- Official Reference: ${evaluation.sourceUrl}`,
    `- Primary Statutory Entitlement: ${evaluation.primaryRemedy}`,
    `- Burden of Proof: ${evaluation.burdenOfProof.sellerBearsBurden ? `Reversed — seller bears burden of proof until ${evaluation.burdenOfProof.deadlineLabel}.` : "Standard statutory proof."}`,
    `- Legal Guarantee Window: Active through ${evaluation.legalGuarantee.deadlineLabel}.${penaltyLine}${pushbackLine}`,
    ``,
    `4. SUPPORTING EVIDENCE ON FILE`,
    evidenceLines,
    ``,
    `5. REQUESTED ACTION`,
    `Please confirm in writing within 7 calendar days how you will fulfill the requested statutory remedy at zero cost to me. If unresolved, I reserve the right to escalate via ${evaluation.disputeRails.reversible ? `my payment provider's dispute/chargeback process (window through ${evaluation.disputeRails.networkDeadlineLabel}) and ` : ""}the competent national consumer enforcement authority.`,
    ``,
    `Sincerely,`,
    `${safeName}`
  ].join("\n");
}

/**
 * Computes a real SHA-256 hex digest using Web Crypto (browser) or Node crypto fallback.
 */
export async function computeSha256Hex(canonicalText) {
  const bytes = new TextEncoder().encode(canonicalText);
  if (globalThis.crypto && globalThis.crypto.subtle && typeof globalThis.crypto.subtle.digest === "function") {
    const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Pure JS SHA-256 fallback if running in an environment without Web Crypto subtle.
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  const w = new Uint32Array(64);
  const rotr = (n, x) => (x >>> n) | (x << (32 - n));
  for (let i = 0; i < paddedLen; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4, false);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
      const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return H.map((x) => x.toString(16).padStart(8, "0")).join("");
}
