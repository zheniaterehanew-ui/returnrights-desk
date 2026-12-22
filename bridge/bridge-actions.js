// Public read-only actions ReturnRights Desk shares with every Open Agentic Website
// through its hidden action bridge frame (bridge/action-bridge.html).
// Returns only public statutory rules, today's clock, page facts, and deterministic calculations.
// Never reads or leaks any visitor's private case draft, evidence, or vault data.
import {
  JURISDICTIONS,
  MERCHANT_EXCUSES,
  PAYMENT_RAILS,
  evaluateConsumerRights,
  evaluateDisputeRails,
  formatHumanDate,
  todayIsoUtc
} from "../statutes.js";
import { trustedHtml } from "../runtime/trusted-types.js";

class BridgeActions {
  // Public statutory information already shown on the public page -> open to every site ("*").
  static CALLERS = ["*"];
  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register(BridgeActions.getDeskStateAction());
    actions.register(BridgeActions.evaluateRightsAction());
    actions.register(BridgeActions.checkDisputeRailsAction());
  }

  static getDeskStateAction() {
    return {
      name: "get_desk_state",
      description: "Read today's date, supported jurisdictions (EU, UK, US, UA, CA), payment rails, merchant pushback rebuttals, and ReturnRights Desk's public page facts and partner links. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false
      },
      execute: BridgeActions.readPublicDeskState
    };
  }

  static evaluateRightsAction() {
    return {
      name: "evaluate_consumer_rights",
      description: "Deterministically calculate statutory return, cooling-off, legal guarantee, reversed burden-of-proof, Ukraine 1%/day repair-delay penalty, and chargeback deadlines for any scenario. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["jurisdiction", "purchaseDate", "isDefective"],
        properties: {
          jurisdiction: {
            type: "string",
            enum: Object.keys(JURISDICTIONS),
            description: "Jurisdiction code: EU, UK, US, UA, or CA."
          },
          channel: {
            type: "string",
            enum: ["online", "in_store"],
            description: "Online or in-store purchase."
          },
          paymentMethod: {
            type: "string",
            enum: Object.keys(PAYMENT_RAILS),
            description: "Payment rail."
          },
          purchaseDate: {
            type: "string",
            format: "date",
            description: "Purchase date as YYYY-MM-DD."
          },
          deliveryDate: {
            type: "string",
            format: "date",
            description: "Optional delivery date as YYYY-MM-DD."
          },
          purchasePrice: {
            type: "number",
            minimum: 0,
            maximum: 10000000,
            description: "Purchase price amount."
          },
          currency: {
            type: "string",
            minLength: 3,
            maxLength: 3,
            description: "3-letter currency code."
          },
          isDefective: {
            type: "boolean",
            description: "True if defective or not as described."
          },
          sellerGaveWithdrawalInfo: {
            type: "boolean",
            description: "Whether seller gave written withdrawal notice."
          },
          repairDaysElapsed: {
            type: "integer",
            minimum: 0,
            maximum: 365,
            description: "Days spent in warranty repair."
          },
          merchantExcuse: {
            type: "string",
            enum: Object.keys(MERCHANT_EXCUSES),
            description: "Optional merchant pushback excuse."
          }
        }
      },
      execute: (args) => evaluateConsumerRights(args)
    };
  }

  static checkDisputeRailsAction() {
    return {
      name: "check_dispute_rails",
      description: "Deterministically check payment-rail chargeback and statutory billing-error windows and remaining days. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["paymentMethod", "purchaseDate"],
        properties: {
          jurisdiction: {
            type: "string",
            enum: Object.keys(JURISDICTIONS),
            description: "Jurisdiction code."
          },
          paymentMethod: {
            type: "string",
            enum: Object.keys(PAYMENT_RAILS),
            description: "Payment rail."
          },
          purchaseDate: {
            type: "string",
            format: "date",
            description: "Purchase date as YYYY-MM-DD."
          },
          deliveryDate: {
            type: "string",
            format: "date",
            description: "Optional delivery date as YYYY-MM-DD."
          },
          purchasePrice: {
            type: "number",
            minimum: 0,
            maximum: 10000000,
            description: "Optional purchase price."
          },
          currency: {
            type: "string",
            minLength: 3,
            maxLength: 3,
            description: "3-letter currency code."
          }
        }
      },
      execute: (args) => evaluateDisputeRails(args)
    };
  }

  static async readPublicDeskState() {
    const iso = todayIsoUtc();
    let pageFacts = null;
    if (typeof DOMParser !== "undefined") {
      try {
        const page = await BridgeActions.readPage(BridgeActions.PAGE);
        const textOf = (id) => String(page.getElementById(id)?.textContent || "").trim();
        const linkOf = (id) => {
          const el = page.getElementById(id);
          return el ? { label: String(el.textContent || "").trim(), href: el.href || "" } : null;
        };
        pageFacts = {
          scopeNote: textOf("fact-scope"),
          privacyNote: textOf("fact-privacy"),
          unsupportedNote: textOf("fact-unsupported"),
          partners: {
            recalled: linkOf("partner-recalled-link"),
            flightrights: linkOf("partner-flightrights-link")
          }
        };
      } catch (_err) {
        pageFacts = null;
      }
    }
    return {
      today: { iso, label: formatHumanDate(iso) },
      catalog: {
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
          summary: j.summary
        })),
        paymentRails: Object.values(PAYMENT_RAILS).map((r) => ({
          id: r.id,
          label: r.label,
          networkWindowDays: r.networkWindowDays,
          reversible: r.reversible
        })),
        merchantExcuses: Object.values(MERCHANT_EXCUSES)
      },
      pageFacts
    };
  }

  static async readPage(url) {
    if (typeof DOMParser === "undefined") {
      throw new Error("Reading the site's page needs a browser.");
    }
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`The site's page answered ${response.status}.`);
    }
    const page = new DOMParser().parseFromString(trustedHtml(await response.text()), "text/html");
    const base = page.createElement("base");
    base.href = url;
    page.head.prepend(base);
    return page;
  }
}

export const registerActions = BridgeActions.registerActions;
