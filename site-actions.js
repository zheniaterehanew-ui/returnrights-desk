// Registers ReturnRights Desk's page-local operations with the Open Agentic Web runtime.
// Imports script.js by the exact same URL as index.html so both share App.page.
import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getDeskStateAction());
    actions.register(SiteActions.evaluateRightsAction());
    actions.register(SiteActions.checkDisputeRailsAction());
    actions.register(SiteActions.setCaseDraftAction());
    actions.register(SiteActions.addEvidenceAction());
    actions.register(SiteActions.setEvidenceListAction());
    actions.register(SiteActions.sealClaimDossierAction());
  }

  static getDeskStateAction() {
    return {
      name: "get_desk_state",
      description: "Read today's date, supported jurisdictions, payment rails, merchant pushback rebuttals, the current workbench case draft, evidence list, version counter, latest sealed dossier summary, and page facts with partner links. Call it before answering about page state or before sealing a dossier, and again in each turn that needs it.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false
      },
      execute: () => App.page.getState()
    };
  }

  static evaluateRightsAction() {
    return {
      name: "evaluate_consumer_rights",
      description: "Compute statutory cooling-off, reject, legal guarantee, burden-of-proof, UA 1%/day penalty, chargeback window, and citations without changing the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["jurisdiction", "purchaseDate", "isDefective"],
        properties: {
          jurisdiction: { type: "string", enum: Object.keys(App.JURISDICTIONS), description: "Jurisdiction code." },
          channel: { type: "string", enum: ["online", "in_store"], description: "Purchase channel." },
          paymentMethod: { type: "string", enum: Object.keys(App.PAYMENT_RAILS), description: "Payment rail." },
          purchaseDate: { type: "string", format: "date", description: "YYYY-MM-DD." },
          deliveryDate: { type: "string", format: "date", description: "YYYY-MM-DD." },
          purchasePrice: { type: "number", minimum: 0, maximum: 10000000, description: "Price." },
          currency: { type: "string", minLength: 3, maxLength: 3, description: "ISO currency." },
          isDefective: { type: "boolean", description: "Defective flag." },
          sellerGaveWithdrawalInfo: { type: "boolean", description: "Withdrawal notice given." },
          repairDaysElapsed: { type: "integer", minimum: 0, maximum: 365, description: "Repair days." },
          merchantExcuse: { type: "string", enum: Object.keys(App.MERCHANT_EXCUSES), description: "Excuse id." }
        }
      },
      execute: (args) => App.page.evaluateRights(args)
    };
  }

  static checkDisputeRailsAction() {
    return {
      name: "check_dispute_rails",
      description: "Check payment-rail chargeback or statutory billing-error deadlines without changing the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["paymentMethod", "purchaseDate"],
        properties: {
          jurisdiction: { type: "string", enum: Object.keys(App.JURISDICTIONS), description: "Jurisdiction." },
          paymentMethod: { type: "string", enum: Object.keys(App.PAYMENT_RAILS), description: "Payment rail." },
          purchaseDate: { type: "string", format: "date", description: "YYYY-MM-DD." },
          deliveryDate: { type: "string", format: "date", description: "YYYY-MM-DD." },
          purchasePrice: { type: "number", minimum: 0, maximum: 10000000, description: "Price." },
          currency: { type: "string", minLength: 3, maxLength: 3, description: "ISO currency." }
        }
      },
      execute: (args) => App.page.checkDisputeRails(args)
    };
  }

  static setCaseDraftAction() {
    return {
      name: "set_case_draft",
      description: "Call it only when the visitor asks to fill or update their case on the workbench. Updates the visible case fields and recalculates statutory deadlines, returning the new version, or ok false with a reason. Does not seal a dossier.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          jurisdiction: {
            type: "string",
            enum: Object.keys(App.JURISDICTIONS),
            description: "EU, UK, US, UA, or CA."
          },
          channel: {
            type: "string",
            enum: ["online", "in_store"],
            description: "online or in_store."
          },
          paymentMethod: {
            type: "string",
            enum: Object.keys(App.PAYMENT_RAILS),
            description: "Payment rail."
          },
          productName: {
            type: "string",
            minLength: 1,
            maxLength: 120,
            description: "Product name."
          },
          merchantName: {
            type: "string",
            minLength: 1,
            maxLength: 120,
            description: "Merchant name."
          },
          purchasePrice: {
            type: "number",
            minimum: 0,
            maximum: 10000000,
            description: "Price paid."
          },
          currency: {
            type: "string",
            minLength: 3,
            maxLength: 3,
            description: "3-letter ISO currency."
          },
          purchaseDate: {
            type: "string",
            format: "date",
            description: "YYYY-MM-DD."
          },
          deliveryDate: {
            type: "string",
            format: "date",
            description: "YYYY-MM-DD."
          },
          isDefective: {
            type: "boolean",
            description: "True if defective."
          },
          defectSummary: {
            type: "string",
            maxLength: 400,
            description: "Defect summary."
          },
          sellerGaveWithdrawalInfo: {
            type: "boolean",
            description: "Withdrawal notice given."
          },
          repairDaysElapsed: {
            type: "integer",
            minimum: 0,
            maximum: 365,
            description: "Repair days elapsed."
          },
          merchantExcuse: {
            type: "string",
            enum: Object.keys(App.MERCHANT_EXCUSES),
            description: "Merchant excuse id."
          }
        }
      },
      execute: (args) => App.page.setCaseDraft(args)
    };
  }

  static addEvidenceAction() {
    return {
      name: "add_evidence_item",
      description: "Call it only when the visitor asks to log supporting evidence on their case. Appends one evidence entry to the visible checklist and returns the new version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "summary"],
        properties: {
          kind: {
            type: "string",
            enum: App.EVIDENCE_KINDS,
            description: "Evidence category."
          },
          summary: {
            type: "string",
            minLength: 1,
            maxLength: 200,
            description: "Short factual summary of the evidence item."
          },
          date: {
            type: "string",
            format: "date",
            description: "Optional evidence date as YYYY-MM-DD."
          }
        }
      },
      execute: (args) => App.page.addEvidenceItem(args)
    };
  }

  static setEvidenceListAction() {
    return {
      name: "set_evidence_list",
      description: "Call it only when the visitor asks to edit or clear their evidence checklist. Replaces the visible checklist with the provided items (empty array clears it) and returns the new version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["items"],
        properties: {
          items: {
            type: "array",
            maxItems: 20,
            description: "Full list of evidence entries to keep; empty array clears the checklist.",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["kind", "summary"],
              properties: {
                kind: {
                  type: "string",
                  enum: App.EVIDENCE_KINDS,
                  description: "Evidence category."
                },
                summary: {
                  type: "string",
                  minLength: 1,
                  maxLength: 200,
                  description: "Short factual summary."
                },
                date: {
                  type: "string",
                  format: "date",
                  description: "Optional YYYY-MM-DD date."
                }
              }
            }
          }
        }
      },
      execute: (args) => App.page.setEvidenceList(args.items)
    };
  }

  static sealClaimDossierAction() {
    return {
      name: "seal_claim_dossier",
      description: "Seal a tamper-evident SHA-256 statutory claim dossier and formal merchant notice for the current workbench case. First ask for the consumer's name and preferred remedy if not already given. In the turn you call it, first call website_get_desk_state and wait for its result: this needs the current expectedVersion, and earlier turn results are not kept. The browser asks the visitor to confirm before sealing. Refuses a stale expectedVersion. Records the sealed dossier ID and SHA-256 digest in private sly_data too.",
      effect: "irreversible",
      slyData: {
        reads: [],
        writes: ["sealed_dossier_id", "dossier_sha256"]
      },
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["claimantName", "requestedRemedy", "expectedVersion"],
        properties: {
          claimantName: {
            type: "string",
            minLength: 1,
            maxLength: 80,
            description: "Consumer name for the formal notice header."
          },
          requestedRemedy: {
            type: "string",
            enum: App.REMEDY_CHOICES,
            description: "Remedy demanded in the formal notice."
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "Latest case version in this turn from website_get_desk_state or a write after it."
          }
        }
      },
      execute: (args) => App.page.sealClaimDossier(args)
    };
  }
}

export const registerActions = SiteActions.registerActions;
