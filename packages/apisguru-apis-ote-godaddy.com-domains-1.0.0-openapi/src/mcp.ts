import { z } from "zod";
import { GoDaddyDomainsClient, type ClientConfig } from "./client.js";
import { guarded } from "./guard.js";
import { createSecureClient } from "./secure.js";

const domain = z.string().min(1).describe("Fully-qualified domain name, e.g. 'example.com'.");
const consent = z.record(z.unknown()).describe("Consent document for the legal agreements.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: GoDaddyDomainsClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<unknown>;
}

function defineTool<TInput>(definition: ToolDefinition<TInput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema as z.ZodType<unknown, z.ZodTypeDef, unknown>,
    handler: async (input, context) => guarded(definition.inputSchema, input, (parsed) => definition.handler(parsed, context)),
  };
}

const emptySchema = z.object({}).strict();

const addressSchema = z
  .object({
    address1: z.string().min(1),
    address2: z.string().optional(),
    city: z.string().min(1),
    country: z.string().length(2).describe("Two-letter ISO country code."),
    postalCode: z.string().min(1),
    state: z.string().min(1),
  })
  .strict();

const contactSchema = z
  .object({
    addressMailing: addressSchema,
    email: z.string().max(320).email(),
    fax: z.string().max(64).optional(),
    jobTitle: z.string().max(128).optional(),
    nameFirst: z.string().min(1).max(128),
    nameLast: z.string().min(1).max(128),
    nameMiddle: z.string().max(128).optional(),
    organization: z.string().max(256).optional(),
    phone: z.string().min(1).max(32),
  })
  .strict();

const dnsRecordSchema = z
  .object({
    type: z.enum(["A", "AAAA", "CNAME", "MX", "NS", "SOA", "SRV", "TXT"]).optional(),
    name: z.string().min(1).max(253).describe("Record name."),
    data: z.string().max(4096).describe("Record value."),
    ttl: z.number().int().positive().optional().describe("Time to live in seconds."),
    priority: z.number().int().nonnegative().optional().describe("Priority (MX and SRV only)."),
    port: z.number().int().min(1).max(65535).optional().describe("Service port (SRV only)."),
    protocol: z.string().max(32).optional().describe("Service protocol (SRV only)."),
    service: z.string().max(32).optional().describe("Service type (SRV only)."),
    weight: z.number().int().nonnegative().optional().describe("Record weight (SRV only)."),
  })
  .strict();

const dnsRecordUpdateSchema = dnsRecordSchema.omit({ type: true });

const recordTypeEnum = z.enum(["A", "AAAA", "CNAME", "MX", "NS", "SOA", "SRV", "TXT"]);

const notificationTypeEnum = z.enum([
  "AUTH_CODE_PURCHASE",
  "AUTH_CODE_REGENERATE",
  "AUTO_RENEWAL",
  "BACKORDER",
  "BACKORDER_PURCHASE",
  "BACKORDER_DELETE",
  "BACKORDER_UPDATE",
  "CONTACT_CREATE",
  "CONTACT_DELETE",
  "CONTACT_UPDATE",
  "DNS_VERIFICATION",
  "DNSSEC_CREATE",
  "DNSSEC_DELETE",
  "DOMAIN_DELETE",
  "DOMAIN_UPDATE",
  "DOMAIN_UPDATE_CONTACTS",
  "DOMAIN_UPDATE_NAME_SERVERS",
  "EXPIRY",
  "HOST_CREATE",
  "HOST_DELETE",
  "ICANN_VERIFICATION",
  "MIGRATE",
  "MIGRATE_IN",
  "PREMIUM",
  "PRIVACY_PURCHASE",
  "PRIVACY_DELETE",
  "REDEEM",
  "REGISTER",
  "RENEW",
  "RENEW_UNDO",
  "TRADE",
  "TRADE_CANCEL",
  "TRADE_PURCHASE",
  "TRADE_PURCHASE_AUTH_TEXT_MESSAGE",
  "TRADE_RESEND_AUTH_EMAIL",
  "TRANSFER",
  "TRANSFER_IN",
  "TRANSFER_IN_ACCEPT",
  "TRANSFER_IN_CANCEL",
  "TRANSFER_IN_RESTART",
  "TRANSFER_IN_RETRY",
  "TRANSFER_OUT",
  "TRANSFER_OUT_ACCEPT",
  "TRANSFER_OUT_REJECT",
  "TRANSFER_OUT_REQUESTED",
  "TRANSIT",
]);

const MAX_TLDS = 100;

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "godaddy_listDomains",
    description: "Retrieve a list of Domains for the specified Shopper.",
    method: "GET",
    path: "/v1/domains",
    operationId: "list",
    inputSchema: z
      .object({
        statuses: z.array(z.string().max(64)).max(MAX_TLDS).optional().describe("Only include results with these status values."),
        statusGroups: z
          .array(z.enum(["INACTIVE", "PRE_REGISTRATION", "REDEMPTION", "RENEWABLE", "VERIFICATION_ICANN", "VISIBLE"]))
          .max(16)
          .optional()
          .describe("Only include results with a status in these groups."),
        limit: z.number().int().min(1).max(1000).optional().describe("Maximum number of domains to return."),
        marker: z.string().max(253).optional().describe("Marker Domain to use as the offset in results."),
        includes: z
          .array(z.enum(["authCode", "contacts", "nameServers"]))
          .max(8)
          .optional()
          .describe("Optional details to include."),
        modifiedDate: z.string().max(64).optional().describe("Only include results modified since this ISO date."),
      })
      .strict(),
    handler: (input, { client }) => client.listDomains(input),
  }),
  defineTool({
    name: "godaddy_getAgreement",
    description: "Retrieve the legal agreement(s) required to purchase the specified TLD and add-ons.",
    method: "GET",
    path: "/v1/domains/agreements",
    operationId: "getAgreement",
    inputSchema: z
      .object({
        tlds: z.array(z.string().min(1).max(63)).min(1).max(MAX_TLDS).describe("TLDs whose legal agreements are to be retrieved."),
        privacy: z.boolean().describe("Whether or not privacy has been requested."),
        forTransfer: z.boolean().optional().describe("Whether or not domain transfer has been requested."),
        marketId: z.string().max(32).optional().describe("Market identifier used to translate agreements."),
      })
      .strict(),
    handler: (input, { client }) => client.getAgreements(input),
  }),
  defineTool({
    name: "godaddy_available",
    description: "Determine whether or not the specified domain is available for purchase.",
    method: "GET",
    path: "/v1/domains/available",
    operationId: "available",
    inputSchema: z
      .object({
        domain: domain.max(253).describe("Domain name whose availability is to be checked."),
        checkType: z.enum(["FAST", "FULL", "fast", "full"]).optional().describe("Optimize for time or accuracy."),
        forTransfer: z.boolean().optional().describe("Include domains available for transfer."),
      })
      .strict(),
    handler: (input, { client }) => client.checkAvailability(input),
  }),
  defineTool({
    name: "godaddy_availableBulk",
    description: "Determine whether or not the specified domains are available for purchase.",
    method: "POST",
    path: "/v1/domains/available",
    operationId: "availableBulk",
    inputSchema: z
      .object({
        domains: z.array(z.string().min(1).max(253)).min(1).max(500).describe("Domain names to check."),
        checkType: z.enum(["FAST", "FULL", "fast", "full"]).optional(),
      })
      .strict(),
    handler: (input, { client }) => client.checkAvailabilityBulk(input.domains, input.checkType),
  }),
  defineTool({
    name: "godaddy_ContactsValidate",
    description: "Validate contacts against the Domain Contact Validation Schema for specified domains.",
    method: "POST",
    path: "/v1/domains/contacts/validate",
    operationId: "ContactsValidate",
    inputSchema: z
      .object({
        domains: z.array(z.string().min(1).max(253)).min(1).max(500).describe("Domain names (or tlds) to validate against."),
        contactAdmin: contactSchema.optional(),
        contactBilling: contactSchema.optional(),
        contactRegistrant: contactSchema.optional(),
        contactTech: contactSchema.optional(),
        contactPresence: contactSchema.optional(),
        entityType: z
          .enum([
            "ABORIGINAL",
            "ASSOCIATION",
            "CITIZEN",
            "CORPORATION",
            "EDUCATIONAL",
            "GOVERNMENT",
            "HOSPITAL",
            "INDIAN_BAND",
            "LEGAL_REPRESENTATIVE",
            "LIBRARY_ARCHIVE_MUSEUM",
            "MARK_REGISTERED",
            "MARK_TRADE",
            "PARTNERSHIP",
            "POLITICAL_PARTY",
            "RESIDENT_PERMANENT",
            "TRUST",
            "UNION",
          ])
          .optional()
          .describe("Canadian Presence Requirement (CA)."),
        marketId: z.string().max(32).optional().describe("Market in which the request is being made."),
        privateLabelId: z.number().int().optional().describe("PrivateLabelId to operate as."),
      })
      .strict(),
    handler: (input, { client }) =>
      client.validateContacts(
        {
          domains: input.domains,
          contactAdmin: input.contactAdmin,
          contactBilling: input.contactBilling,
          contactRegistrant: input.contactRegistrant,
          contactTech: input.contactTech,
          contactPresence: input.contactPresence,
          entityType: input.entityType,
        },
        { marketId: input.marketId, privateLabelId: input.privateLabelId }
      ),
  }),
  defineTool({
    name: "godaddy_purchase",
    description: "Purchase and register the specified Domain.",
    method: "POST",
    path: "/v1/domains/purchase",
    operationId: "purchase",
    inputSchema: z
      .object({
        domain,
        consent,
        contactAdmin: contactSchema.optional(),
        contactBilling: contactSchema.optional(),
        contactRegistrant: contactSchema.optional(),
        contactTech: contactSchema.optional(),
        nameServers: z.array(z.string().max(253)).max(13).optional(),
        period: z.number().int().min(1).max(10).optional(),
        privacy: z.boolean().optional(),
        renewAuto: z.boolean().optional(),
        shopperId: z.string().max(64).optional(),
      })
      .strict(),
    handler: (input, { client }) => {
      const { shopperId: shopper, ...payload } = input;
      return client.purchaseDomain(payload, shopper);
    },
  }),
  defineTool({
    name: "godaddy_schema",
    description: "Retrieve the schema to be submitted when registering a Domain for the specified TLD.",
    method: "GET",
    path: "/v1/domains/purchase/schema/{tld}",
    operationId: "schema",
    inputSchema: z
      .object({ tld: z.string().min(1).max(63).describe("Top-Level Domain whose schema should be retrieved.") })
      .strict(),
    handler: (input, { client }) => client.getPurchaseSchema(input.tld),
  }),
  defineTool({
    name: "godaddy_validate",
    description: "Validate the request body using the Domain Purchase Schema for the specified TLD.",
    method: "POST",
    path: "/v1/domains/purchase/validate",
    operationId: "validate",
    inputSchema: z.object({ domain, consent, period: z.number().int().min(1).max(10).optional() }).strict(),
    handler: (input, { client }) => client.validatePurchase(input),
  }),
  defineTool({
    name: "godaddy_suggest",
    description: "Suggest alternate Domain names based on a seed Domain, keywords, or purchase history.",
    method: "GET",
    path: "/v1/domains/suggest",
    operationId: "suggest",
    inputSchema: z
      .object({
        query: z.string().max(256).optional().describe("Domain name or set of keywords."),
        country: z.string().length(2).optional().describe("Two-letter ISO country code hint."),
        city: z.string().max(128).optional().describe("City name hint."),
        sources: z
          .array(z.enum(["CC_TLD", "EXTENSION", "KEYWORD_SPIN", "PREMIUM", "cctld", "extension", "keywordspin", "premium"]))
          .max(8)
          .optional()
          .describe("Sources to be queried."),
        tlds: z.array(z.string().max(63)).max(MAX_TLDS).optional().describe("Top-level domains to include."),
        lengthMax: z.number().int().min(1).max(63).optional().describe("Maximum length of second-level domain."),
        lengthMin: z.number().int().min(1).max(63).optional().describe("Minimum length of second-level domain."),
        limit: z.number().int().min(1).max(100).optional().describe("Maximum number of suggestions to return."),
        waitMs: z.number().int().nonnegative().max(10_000).optional().describe("Maximum time to wait for responses."),
        shopperId: z.string().max(64).optional(),
      })
      .strict(),
    handler: (input, { client }) => client.suggestDomains(input),
  }),
  defineTool({
    name: "godaddy_tlds",
    description: "Retrieve a list of TLDs supported and enabled for sale.",
    method: "GET",
    path: "/v1/domains/tlds",
    operationId: "tlds",
    inputSchema: emptySchema,
    handler: (_input, { client }) => client.listTlds(),
  }),
  defineTool({
    name: "godaddy_cancel",
    description: "Cancel a purchased domain.",
    method: "DELETE",
    path: "/v1/domains/{domain}",
    operationId: "cancel",
    inputSchema: z.object({ domain }).strict(),
    handler: (input, { client }) => client.cancelDomain(input.domain),
  }),
  defineTool({
    name: "godaddy_get",
    description: "Retrieve details for the specified Domain.",
    method: "GET",
    path: "/v1/domains/{domain}",
    operationId: "get",
    inputSchema: z.object({ domain, shopperId: z.string().max(64).optional() }).strict(),
    handler: (input, { client }) => client.getDomain(input.domain, input.shopperId),
  }),
  defineTool({
    name: "godaddy_update",
    description: "Update details for the specified Domain.",
    method: "PATCH",
    path: "/v1/domains/{domain}",
    operationId: "update",
    inputSchema: z
      .object({
        domain,
        shopperId: z.string().max(64).optional(),
        consent: z.record(z.unknown()).optional(),
        exposeWhois: z.boolean().optional(),
        locked: z.boolean().optional(),
        nameServers: z.array(z.string().max(253)).max(13).optional(),
        renewAuto: z.boolean().optional(),
        subaccountId: z.string().max(64).optional(),
      })
      .strict(),
    handler: (input, { client }) => {
      const { domain: name, shopperId: shopper, ...payload } = input;
      return client.updateDomain(name, payload, shopper);
    },
  }),
  defineTool({
    name: "godaddy_updateContacts",
    description: "Update the contacts for the specified Domain.",
    method: "PATCH",
    path: "/v1/domains/{domain}/contacts",
    operationId: "updateContacts",
    inputSchema: z
      .object({
        domain,
        shopperId: z.string().max(64).optional(),
        contactRegistrant: contactSchema,
        contactAdmin: contactSchema.optional(),
        contactBilling: contactSchema.optional(),
        contactTech: contactSchema.optional(),
      })
      .strict(),
    handler: (input, { client }) => {
      const { domain: name, shopperId: shopper, ...payload } = input;
      return client.updateContacts(name, payload, shopper);
    },
  }),
  defineTool({
    name: "godaddy_cancelPrivacy",
    description: "Submit a privacy cancellation request for the given domain.",
    method: "DELETE",
    path: "/v1/domains/{domain}/privacy",
    operationId: "cancelPrivacy",
    inputSchema: z.object({ domain, shopperId: z.string().max(64).optional() }).strict(),
    handler: (input, { client }) => client.cancelPrivacy(input.domain, input.shopperId),
  }),
  defineTool({
    name: "godaddy_purchasePrivacy",
    description: "Purchase privacy for a specified domain.",
    method: "POST",
    path: "/v1/domains/{domain}/privacy/purchase",
    operationId: "purchasePrivacy",
    inputSchema: z.object({ domain, consent, shopperId: z.string().max(64).optional() }).strict(),
    handler: (input, { client }) => client.purchasePrivacy(input.domain, { consent: input.consent }, input.shopperId),
  }),
  defineTool({
    name: "godaddy_recordAdd",
    description: "Add the specified DNS Records to the specified Domain.",
    method: "PATCH",
    path: "/v1/domains/{domain}/records",
    operationId: "recordAdd",
    inputSchema: z
      .object({
        domain,
        records: z.array(dnsRecordSchema).min(1).max(500),
        shopperId: z.string().max(64).optional(),
      })
      .strict(),
    handler: (input, { client }) => client.addRecords(input.domain, input.records, input.shopperId),
  }),
  defineTool({
    name: "godaddy_recordReplace",
    description: "Replace all DNS Records for the specified Domain.",
    method: "PUT",
    path: "/v1/domains/{domain}/records",
    operationId: "recordReplace",
    inputSchema: z
      .object({
        domain,
        records: z.array(dnsRecordSchema).max(500),
        shopperId: z.string().max(64).optional(),
      })
      .strict(),
    handler: (input, { client }) => client.replaceRecords(input.domain, input.records, input.shopperId),
  }),
  defineTool({
    name: "godaddy_recordReplaceType",
    description: "Replace all DNS Records for the specified Domain with the specified Type.",
    method: "PUT",
    path: "/v1/domains/{domain}/records/{type}",
    operationId: "recordReplaceType",
    inputSchema: z
      .object({
        domain,
        type: recordTypeEnum,
        records: z.array(dnsRecordUpdateSchema).max(500),
        shopperId: z.string().max(64).optional(),
      })
      .strict(),
    handler: (input, { client }) => client.replaceRecordsByType(input.domain, input.type, input.records, input.shopperId),
  }),
  defineTool({
    name: "godaddy_recordDeleteTypeName",
    description: "Delete all DNS Records for the specified Domain with the specified Type and Name.",
    method: "DELETE",
    path: "/v1/domains/{domain}/records/{type}/{name}",
    operationId: "recordDeleteTypeName",
    inputSchema: z
      .object({
        domain,
        type: z.enum(["A", "AAAA", "CNAME", "MX", "SRV", "TXT"]),
        name: z.string().min(1).max(253).describe("DNS Record Name."),
        shopperId: z.string().max(64).optional(),
      })
      .strict(),
    handler: (input, { client }) => client.deleteRecordsByTypeName(input.domain, input.type, input.name, input.shopperId),
  }),
  defineTool({
    name: "godaddy_recordGet",
    description: "Retrieve DNS Records for the specified Domain, optionally with the specified Type and/or Name.",
    method: "GET",
    path: "/v1/domains/{domain}/records/{type}/{name}",
    operationId: "recordGet",
    inputSchema: z
      .object({
        domain,
        type: recordTypeEnum,
        name: z.string().min(1).max(253).describe("DNS Record Name."),
        offset: z.number().int().nonnegative().optional().describe("Number of results to skip."),
        limit: z.number().int().positive().max(1000).optional().describe("Maximum number of items to return."),
        shopperId: z.string().max(64).optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.getRecordsByTypeName(input.domain, input.type, input.name, {
        offset: input.offset,
        limit: input.limit,
        shopperId: input.shopperId,
      }),
  }),
  defineTool({
    name: "godaddy_recordReplaceTypeName",
    description: "Replace all DNS Records for the specified Domain with the specified Type and Name.",
    method: "PUT",
    path: "/v1/domains/{domain}/records/{type}/{name}",
    operationId: "recordReplaceTypeName",
    inputSchema: z
      .object({
        domain,
        type: recordTypeEnum,
        name: z.string().min(1).max(253),
        records: z.array(dnsRecordUpdateSchema).max(500),
        shopperId: z.string().max(64).optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.replaceRecordsByTypeName(input.domain, input.type, input.name, input.records, input.shopperId),
  }),
  defineTool({
    name: "godaddy_renew",
    description: "Renew the specified Domain.",
    method: "POST",
    path: "/v1/domains/{domain}/renew",
    operationId: "renew",
    inputSchema: z
      .object({ domain, period: z.number().int().min(1).max(10).optional(), shopperId: z.string().max(64).optional() })
      .strict(),
    handler: (input, { client }) =>
      client.renewDomain(input.domain, input.period === undefined ? undefined : { period: input.period }, input.shopperId),
  }),
  defineTool({
    name: "godaddy_transferIn",
    description: "Purchase and start or restart transfer process.",
    method: "POST",
    path: "/v1/domains/{domain}/transfer",
    operationId: "transferIn",
    inputSchema: z
      .object({
        domain,
        authCode: z.string().min(1).max(256).describe("Authorization code from registrar for transferring a domain."),
        consent,
        period: z.number().int().min(1).max(10).optional(),
        privacy: z.boolean().optional(),
        renewAuto: z.boolean().optional(),
        shopperId: z.string().max(64).optional(),
      })
      .strict(),
    handler: (input, { client }) => {
      const { domain: name, shopperId: shopper, ...payload } = input;
      return client.transferIn(name, payload, shopper);
    },
  }),
  defineTool({
    name: "godaddy_verifyEmail",
    description: "Re-send Contact E-mail Verification for specified Domain.",
    method: "POST",
    path: "/v1/domains/{domain}/verifyRegistrantEmail",
    operationId: "verifyEmail",
    inputSchema: z.object({ domain, shopperId: z.string().max(64).optional() }).strict(),
    handler: (input, { client }) => client.verifyRegistrantEmail(input.domain, input.shopperId),
  }),
  defineTool({
    name: "godaddy_domainsForwardsDelete",
    description: "Submit a forwarding cancellation request for the given fqdn.",
    method: "DELETE",
    path: "/v2/customers/{customerId}/domains/forwards/{fqdn}",
    operationId: "domainsForwardsDelete",
    inputSchema: z.object({ customerId: z.string().min(1).max(64), fqdn: domain.max(253) }).strict(),
    handler: (input, { client }) => client.deleteForwarding(input.customerId, input.fqdn),
  }),
  defineTool({
    name: "godaddy_domainsForwardsGet",
    description: "Retrieve the forwarding information for the given fqdn.",
    method: "GET",
    path: "/v2/customers/{customerId}/domains/forwards/{fqdn}",
    operationId: "domainsForwardsGet",
    inputSchema: z
      .object({ customerId: z.string().min(1).max(64), fqdn: domain.max(253), includeSubs: z.boolean().optional() })
      .strict(),
    handler: (input, { client }) => client.getForwarding(input.customerId, input.fqdn, input.includeSubs),
  }),
  defineTool({
    name: "godaddy_domainsForwardsPost",
    description: "Create a new forwarding configuration for the given FQDN.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/forwards/{fqdn}",
    operationId: "domainsForwardsPost",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        fqdn: domain.max(253),
        type: z.enum(["MASKED", "REDIRECT_PERMANENT", "REDIRECT_TEMPORARY"]).describe("The type of forwarding to implement."),
        url: z.string().max(2048).url().describe("Destination url for forwarded traffic."),
        mask: z.record(z.unknown()).optional().describe("Masking metadata (MASKED type only)."),
      })
      .strict(),
    handler: (input, { client }) =>
      client.createForwarding(input.customerId, input.fqdn, { type: input.type, url: input.url, mask: input.mask }),
  }),
  defineTool({
    name: "godaddy_domainsForwardsPut",
    description: "Modify the forwarding information for the given fqdn.",
    method: "PUT",
    path: "/v2/customers/{customerId}/domains/forwards/{fqdn}",
    operationId: "domainsForwardsPut",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        fqdn: domain.max(253),
        type: z.enum(["MASKED", "REDIRECT_PERMANENT", "REDIRECT_TEMPORARY"]).describe("The type of forwarding to implement."),
        url: z.string().max(2048).url().describe("Destination url for forwarded traffic."),
        mask: z.record(z.unknown()).optional().describe("Masking metadata (MASKED type only)."),
      })
      .strict(),
    handler: (input, { client }) =>
      client.putForwarding(input.customerId, input.fqdn, { type: input.type, url: input.url, mask: input.mask }),
  }),
  defineTool({
    name: "godaddy_getNextNotification",
    description: "Retrieve the next domain notification.",
    method: "GET",
    path: "/v2/customers/{customerId}/domains/notifications",
    operationId: "getNextNotification",
    inputSchema: z.object({ customerId: z.string().min(1).max(64), requestId: z.string().max(128).optional() }).strict(),
    handler: (input, { client }) => client.getNextNotification(input.customerId, input.requestId),
  }),
  defineTool({
    name: "godaddy_getOptedInNotificationTypes",
    description: "Retrieve a list of notification types that are opted in.",
    method: "GET",
    path: "/v2/customers/{customerId}/domains/notifications/optIn",
    operationId: "getOptedInNotificationTypes",
    inputSchema: z.object({ customerId: z.string().min(1).max(64), requestId: z.string().max(128).optional() }).strict(),
    handler: (input, { client }) => client.getOptedInNotificationTypes(input.customerId, input.requestId),
  }),
  defineTool({
    name: "godaddy_optInNotificationTypes",
    description: "Opt in to receive notifications for the submitted notification types.",
    method: "PUT",
    path: "/v2/customers/{customerId}/domains/notifications/optIn",
    operationId: "optInNotifications",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        types: z.array(notificationTypeEnum).min(1).max(64),
        requestId: z.string().max(128).optional(),
      })
      .strict(),
    handler: (input, { client }) => client.optInNotificationTypes(input.customerId, input.types, input.requestId),
  }),
  defineTool({
    name: "godaddy_getNotificationSchema",
    description: "Retrieve the schema for the notification data for the specified notification type.",
    method: "GET",
    path: "/v2/customers/{customerId}/domains/notifications/schemas/{type}",
    operationId: "getNotificationSchema",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        type: z.enum([
          "AUTO_RENEWAL",
          "BACKORDER",
          "BACKORDER_PURCHASE",
          "EXPIRY",
          "PREMIUM",
          "PRIVACY_PURCHASE",
          "REDEEM",
          "REGISTER",
          "RENEW",
          "TRADE",
          "TRANSFER",
        ]),
        requestId: z.string().max(128).optional(),
      })
      .strict(),
    handler: (input, { client }) => client.getNotificationSchema(input.customerId, input.type, input.requestId),
  }),
  defineTool({
    name: "godaddy_acknowledgeNotification",
    description: "Acknowledge a domain notification.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/notifications/{notificationId}/acknowledge",
    operationId: "acknowledgeNotification",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        notificationId: z.string().min(1).max(128),
        requestId: z.string().max(128).optional(),
      })
      .strict(),
    handler: (input, { client }) => client.acknowledgeNotification(input.customerId, input.notificationId, input.requestId),
  }),
  defineTool({
    name: "godaddy_register",
    description: "Purchase and register the specified Domain.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/register",
    operationId: "register",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        domain,
        consent,
        contacts: z.record(z.unknown()).optional(),
        metadata: z.record(z.unknown()).optional(),
        nameServers: z.array(z.string().max(253)).max(2).optional(),
        period: z.number().int().min(1).max(10).optional(),
        privacy: z.boolean().optional(),
        renewAuto: z.boolean().optional(),
        requestId: z.string().max(128).optional(),
      })
      .strict(),
    handler: (input, { client }) => {
      const { customerId: customer, requestId: rid, ...payload } = input;
      return client.registerDomain(customer, payload, rid);
    },
  }),
  defineTool({
    name: "godaddy_registerSchema",
    description: "Retrieve the schema to be submitted when registering a Domain for the specified TLD.",
    method: "GET",
    path: "/v2/customers/{customerId}/domains/register/schema/{tld}",
    operationId: "registerSchema",
    inputSchema: z.object({ customerId: z.string().min(1).max(64), tld: z.string().min(1).max(63) }).strict(),
    handler: (input, { client }) => client.getRegisterSchema(input.customerId, input.tld),
  }),
  defineTool({
    name: "godaddy_registerValidate",
    description: "Validate the request body using the Domain Registration Schema for the specified TLD.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/register/validate",
    operationId: "registerValidate",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        domain,
        consent,
        contacts: z.record(z.unknown()).optional(),
        period: z.number().int().min(1).max(10).optional(),
        privacy: z.boolean().optional(),
        renewAuto: z.boolean().optional(),
      })
      .strict(),
    handler: (input, { client }) => {
      const { customerId: customer, ...payload } = input;
      return client.validateRegistration(customer, payload);
    },
  }),
  defineTool({
    name: "godaddy_getV2",
    description: "Retrieve details for the specified Domain.",
    method: "GET",
    path: "/v2/customers/{customerId}/domains/{domain}",
    operationId: "getV2",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        domain,
        includes: z.array(z.enum(["actions", "contacts", "dnssecRecords", "registryStatusCodes"])).max(8).optional(),
      })
      .strict(),
    handler: (input, { client }) => client.getDomainV2(input.customerId, input.domain, input.includes),
  }),
  defineTool({
    name: "godaddy_listActions",
    description: "Retrieves a list of the most recent actions for the specified domain.",
    method: "GET",
    path: "/v2/customers/{customerId}/domains/{domain}/actions",
    operationId: "listActions",
    inputSchema: z.object({ customerId: z.string().min(1).max(64), domain }).strict(),
    handler: (input, { client }) => client.listActions(input.customerId, input.domain),
  }),
  defineTool({
    name: "godaddy_cancelAction",
    description: "Cancel the most recent user action for the specified domain.",
    method: "DELETE",
    path: "/v2/customers/{customerId}/domains/{domain}/actions/{type}",
    operationId: "cancelAction",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        domain,
        type: z.string().min(1).max(64).describe("The type of action to cancel."),
      })
      .strict(),
    handler: (input, { client }) => client.cancelAction(input.customerId, input.domain, input.type),
  }),
  defineTool({
    name: "godaddy_getAction",
    description: "Retrieves the most recent action for the specified domain.",
    method: "GET",
    path: "/v2/customers/{customerId}/domains/{domain}/actions/{type}",
    operationId: "getAction",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        domain,
        type: z.string().min(1).max(64).describe("The type of action to retrieve."),
      })
      .strict(),
    handler: (input, { client }) => client.getAction(input.customerId, input.domain, input.type),
  }),
  defineTool({
    name: "godaddy_redeem",
    description: "Purchase a restore for the given domain to bring it out of redemption.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/{domain}/redeem",
    operationId: "redeem",
    inputSchema: z
      .object({ customerId: z.string().min(1).max(64), domain, consent: z.record(z.unknown()).optional() })
      .strict(),
    handler: (input, { client }) =>
      client.redeemDomain(input.customerId, input.domain, input.consent === undefined ? undefined : { consent: input.consent }),
  }),
  defineTool({
    name: "godaddy_renewV2",
    description: "Renew the specified Domain.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/{domain}/renew",
    operationId: "renewV2",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        domain,
        consent,
        expires: z.string().min(1).max(64),
        period: z.number().int().min(1).max(10).optional(),
      })
      .strict(),
    handler: (input, { client }) =>
      client.renewDomainV2(input.customerId, input.domain, {
        consent: input.consent,
        expires: input.expires,
        period: input.period,
      }),
  }),
  defineTool({
    name: "godaddy_transferInV2",
    description: "Purchase and start or restart transfer process.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/{domain}/transfer",
    operationId: "transferInV2",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        domain,
        authCode: z.string().min(1).max(256),
        consent,
        contacts: z.record(z.unknown()).optional(),
        identityDocumentId: z.string().max(128).optional(),
        metadata: z.record(z.unknown()).optional(),
        period: z.number().int().min(1).max(10).optional(),
        privacy: z.boolean().optional(),
        renewAuto: z.boolean().optional(),
      })
      .strict(),
    handler: (input, { client }) => {
      const { customerId: customer, domain: name, ...payload } = input;
      return client.transferInV2(customer, name, payload);
    },
  }),
  defineTool({
    name: "godaddy_transferInAccept",
    description: "Accepts the transfer in.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/{domain}/transferInAccept",
    operationId: "transferInAccept",
    inputSchema: z.object({ customerId: z.string().min(1).max(64), domain, authCode: z.string().min(1).max(256) }).strict(),
    handler: (input, { client }) => client.acceptTransferIn(input.customerId, input.domain, { authCode: input.authCode }),
  }),
  defineTool({
    name: "godaddy_transferInCancel",
    description: "Cancels the transfer in.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/{domain}/transferInCancel",
    operationId: "transferInCancel",
    inputSchema: z.object({ customerId: z.string().min(1).max(64), domain }).strict(),
    handler: (input, { client }) => client.cancelTransferIn(input.customerId, input.domain),
  }),
  defineTool({
    name: "godaddy_transferInRestart",
    description: "Restarts transfer in request from the beginning.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/{domain}/transferInRestart",
    operationId: "transferInRestart",
    inputSchema: z.object({ customerId: z.string().min(1).max(64), domain }).strict(),
    handler: (input, { client }) => client.restartTransferIn(input.customerId, input.domain),
  }),
  defineTool({
    name: "godaddy_transferInRetry",
    description: "Retries the current transfer in request with supplied Authorization code.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/{domain}/transferInRetry",
    operationId: "transferInRetry",
    inputSchema: z.object({ customerId: z.string().min(1).max(64), domain, authCode: z.string().min(1).max(256) }).strict(),
    handler: (input, { client }) => client.retryTransferIn(input.customerId, input.domain, { authCode: input.authCode }),
  }),
  defineTool({
    name: "godaddy_transferOut",
    description: "Initiate transfer out to another registrar for a .uk domain.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/{domain}/transferOut",
    operationId: "transferOut",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        domain,
        registrar: z.string().min(1).max(64).describe("Registrar tag to push transfer to."),
      })
      .strict(),
    handler: (input, { client }) => client.transferOut(input.customerId, input.domain, input.registrar),
  }),
  defineTool({
    name: "godaddy_transferOutAccept",
    description: "Accept transfer out.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/{domain}/transferOutAccept",
    operationId: "transferOutAccept",
    inputSchema: z.object({ customerId: z.string().min(1).max(64), domain }).strict(),
    handler: (input, { client }) => client.acceptTransferOut(input.customerId, input.domain),
  }),
  defineTool({
    name: "godaddy_transferOutReject",
    description: "Reject transfer out.",
    method: "POST",
    path: "/v2/customers/{customerId}/domains/{domain}/transferOutReject",
    operationId: "transferOutReject",
    inputSchema: z
      .object({
        customerId: z.string().min(1).max(64),
        domain,
        reason: z
          .enum([
            "EVIDENCE_OF_FRAUD",
            "URDP_ACTION",
            "COURT_ORDER",
            "DISPUTE_OVER_IDENTITY",
            "NO_PAYMENT_FOR_PREVIOUS_REGISTRATION_PERIOD",
            "WRITTEN_OBJECTION",
            "TRANSFERRED_WITHIN_SIXTY_DAYS",
          ])
          .optional()
          .describe("Transfer out reject reason."),
      })
      .strict(),
    handler: (input, { client }) => client.rejectTransferOut(input.customerId, input.domain, input.reason),
  }),
  defineTool({
    name: "godaddy_listMaintenances",
    description: "Retrieve a list of upcoming system Maintenances.",
    method: "GET",
    path: "/v2/domains/maintenances",
    operationId: "listMaintenances",
    inputSchema: z
      .object({
        status: z.enum(["ACTIVE", "CANCELLED"]).optional().describe("Only include results with this status."),
        modifiedAtAfter: z.string().max(64).optional().describe("Only include results modified after this date."),
        startsAtAfter: z.string().max(64).optional().describe("Only include results starting after this date."),
        limit: z.number().int().min(1).max(100).optional().describe("Maximum number of results to return."),
      })
      .strict(),
    handler: (input, { client }) => client.listMaintenances(input),
  }),
  defineTool({
    name: "godaddy_getMaintenance",
    description: "Retrieve the details for an upcoming system Maintenance.",
    method: "GET",
    path: "/v2/domains/maintenances/{maintenanceId}",
    operationId: "getMaintenance",
    inputSchema: z
      .object({ maintenanceId: z.string().min(1).max(128).describe("The identifier for the system maintenance.") })
      .strict(),
    handler: (input, { client }) => client.getMaintenance(input.maintenanceId),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: createSecureClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown> }> {
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }));
}
