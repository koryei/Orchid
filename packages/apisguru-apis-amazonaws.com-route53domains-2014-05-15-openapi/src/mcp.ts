/**
 * Semantic MCP server for Amazon Route 53 Domains (2014-05-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  Route53DomainsClient,
  SERVICE_TARGET_PREFIX,
  type AcceptDomainTransferFromAnotherAwsAccountRequest,
  type AssociateDelegationSignerToDomainRequest,
  type CancelDomainTransferToAnotherAwsAccountRequest,
  type CheckDomainAvailabilityRequest,
  type CheckDomainTransferabilityRequest,
  type DisassociateDelegationSignerFromDomainRequest,
  type DomainNameRequest,
  type GetDomainSuggestionsRequest,
  type GetOperationDetailRequest,
  type JsonObject,
  type ListDomainsRequest,
  type ListOperationsRequest,
  type ListPricesRequest,
  type PushDomainRequest,
  type RegisterDomainRequest,
  type RenewDomainRequest,
  type ResendOperationAuthorizationRequest,
  type TagsToDeleteRequest,
  type TagsToUpdateRequest,
  type TransferDomainRequest,
  type TransferDomainToAnotherAwsAccountRequest,
  type UpdateDomainContactPrivacyRequest,
  type UpdateDomainContactRequest,
  type UpdateDomainNameserversRequest,
  type ViewBillingRequest,
} from "./client";

const domainNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("A domain name such as example.com.");

const operationIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Identifier returned by Route 53 for a long-running operation.");

const markerSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Opaque pagination token returned by a previous call as NextPageMarker.");

const maxItemsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return in one page.");

const pricesMaxItemsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of price entries to return in one page.");

const timestampSchema = z
  .string()
  .describe("Timestamp in Unix time format and Coordinated Universal Time (UTC), ISO-8601.")

const accountIdSchema = z
  .string()
  .regex(/^\d{12}$/)
  .describe("Twelve digit AWS account ID, for example 111122223333.");

const authCodeSchema = z
  .string()
  .max(1024)
  .describe("Authorization code for the domain, obtained from the current registrar.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).optional().describe("Tag key."),
    Value: z.string().max(256).optional().describe("Tag value."),
  })
  .describe("A key-value tag.");

const tagListSchema = z
  .array(tagSchema)
  .describe("A list of key-value tags.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .describe("A list of tag keys.");

const extraParamSchema = z
  .object({
    Name: z
      .enum([
        "DUNS_NUMBER",
        "BRAND_NUMBER",
        "BIRTH_DEPARTMENT",
        "BIRTH_DATE_IN_YYYY_MM_DD",
        "BIRTH_COUNTRY",
        "BIRTH_CITY",
        "DOCUMENT_NUMBER",
        "AU_ID_NUMBER",
        "AU_ID_TYPE",
        "CA_LEGAL_TYPE",
        "CA_BUSINESS_ENTITY_TYPE",
        "CA_LEGAL_REPRESENTATIVE",
        "CA_LEGAL_REPRESENTATIVE_CAPACITY",
        "ES_IDENTIFICATION",
        "ES_IDENTIFICATION_TYPE",
        "ES_LEGAL_FORM",
        "FI_BUSINESS_NUMBER",
        "FI_ID_NUMBER",
        "FI_NATIONALITY",
        "FI_ORGANIZATION_TYPE",
        "IT_NATIONALITY",
        "IT_PIN",
        "IT_REGISTRANT_ENTITY_TYPE",
        "RU_PASSPORT_DATA",
        "SE_ID_NUMBER",
        "SG_ID_NUMBER",
        "VAT_NUMBER",
        "UK_CONTACT_TYPE",
        "UK_COMPANY_NUMBER",
        "EU_COUNTRY_OF_CITIZENSHIP",
        "AU_PRIORITY_TOKEN",
      ])
      .describe("Name of the extra parameter required by the top-level domain."),
    Value: z.string().max(2048).describe("Value of the extra parameter."),
  })
  .describe("A name-value pair required by certain top-level domains.");

const contactDetailSchema = z
  .object({
    FirstName: z.string().max(255).optional().describe("First name of the contact."),
    LastName: z.string().max(255).optional().describe("Last name of the contact."),
    ContactType: z
      .enum(["PERSON", "COMPANY", "ASSOCIATION", "PUBLIC_BODY", "RESELLER"])
      .optional()
      .describe("Whether the contact is a person, company, association or public body."),
    OrganizationName: z
      .string()
      .max(255)
      .optional()
      .describe("Organization name; required when ContactType is not PERSON."),
    AddressLine1: z.string().max(255).optional().describe("First line of the address."),
    AddressLine2: z.string().max(255).optional().describe("Second line of the address."),
    City: z.string().max(255).optional().describe("City of the address."),
    State: z.string().max(255).optional().describe("State or province of the address."),
    CountryCode: z
      .string()
      .length(2)
      .describe("Two-letter country code of the address."),
    ZipCode: z.string().max(255).optional().describe("Postal code of the address."),
    PhoneNumber: z
      .string()
      .max(30)
      .optional()
      .describe("Phone number in the form +[country dialing code].[number]."),
    Email: z.string().max(254).optional().describe("Email address of the contact."),
    Fax: z.string().max(30).optional().describe("Fax number of the contact."),
    ExtraParams: z.array(extraParamSchema).optional().describe("TLD-specific extra parameters."),
  })
  .describe("Contact information for the registrant, administrative or technical contact.");

const nameserverSchema = z
  .object({
    Name: z
      .string()
      .max(255)
      .regex(/^[a-zA-Z0-9_.-]*$/)
      .describe("Fully qualified host name of the name server."),
    GlueIps: z
      .array(z.string().max(45))
      .optional()
      .describe("Glue IP addresses, required when the name server is a subdomain of the domain."),
  })
  .describe("A name server entry with optional glue IP addresses.");

const nameserverListSchema = z.array(nameserverSchema).describe("A list of name servers.");

const durationInYearsSchema = z
  .number()
  .int()
  .min(1)
  .max(10)
  .describe("Number of years for the registration, transfer or renewal.");

const dnssecSigningAttributesSchema = z
  .object({
    Algorithm: z.number().int().optional().describe("Algorithm used to generate the digest."),
    Flags: z
      .number()
      .int()
      .optional()
      .describe("Type of key: 257 for a KSK, 256 for a ZSK."),
    PublicKey: z.string().max(32768).optional().describe("Base64-encoded public key of the pair."),
  })
  .describe("Key information passed to the registry when creating a DS record.");

const consentSchema = z
  .object({
    MaxPrice: z.number().describe("Maximum amount the customer agreed to accept."),
    Currency: z.string().length(3).describe("Currency for MaxPrice."),
  })
  .describe("Customer consent for an owner change request.");

const filterConditionSchema = z
  .object({
    Name: z.enum(["DomainName", "Expiry"]).describe("Field used for filtering."),
    Operator: z
      .enum(["LE", "GE", "BEGINS_WITH"])
      .describe("Comparison operator: LE, GE or BEGINS_WITH."),
    Values: z
      .array(z.string())
      .min(1)
      .max(1)
      .describe("One value to compare against."),
  })
  .describe("A filter applied to ListDomains.");

const sortConditionSchema = z
  .object({
    Name: z.enum(["DomainName", "Expiry"]).describe("Field used for sorting."),
    SortOrder: z.enum(["ASC", "DESC"]).describe("Sort order, ascending or descending."),
  })
  .describe("Sorting instructions for ListDomains.");

const operationStatusSchema = z
  .enum(["SUBMITTED", "IN_PROGRESS", "ERROR", "SUCCESSFUL", "FAILED"])
  .describe("Status of a long-running operation.");

const operationTypeSchema = z
  .enum([
    "REGISTER_DOMAIN",
    "DELETE_DOMAIN",
    "TRANSFER_IN_DOMAIN",
    "UPDATE_DOMAIN_CONTACT",
    "UPDATE_NAMESERVER",
    "CHANGE_PRIVACY_PROTECTION",
    "DOMAIN_LOCK",
    "ENABLE_AUTORENEW",
    "DISABLE_AUTORENEW",
    "ADD_DNSSEC",
    "REMOVE_DNSSEC",
    "EXPIRE_DOMAIN",
    "TRANSFER_OUT_DOMAIN",
    "CHANGE_DOMAIN_OWNER",
    "RENEW_DOMAIN",
    "PUSH_DOMAIN",
    "INTERNAL_TRANSFER_OUT_DOMAIN",
    "INTERNAL_TRANSFER_IN_DOMAIN",
  ])
  .describe("Type of a domain operation.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: Route53DomainsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: Route53DomainsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: Route53DomainsClient) => Promise<unknown>;
}

let sharedClient: Route53DomainsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Route53DomainsClient {
  if (sharedClient === null) {
    sharedClient = new Route53DomainsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: Route53DomainsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AcceptDomainTransferFromAnotherAwsAccount",
    description:
      "Accepts the transfer of a domain from another AWS account into the current account.",
    method: "POST",
    path: targetPath("AcceptDomainTransferFromAnotherAwsAccount"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      Password: z
        .string()
        .min(1)
        .describe("Password returned by TransferDomainToAnotherAwsAccount."),
    }),
    handler: (input, client) =>
      client.acceptDomainTransferFromAnotherAwsAccount(
        input as AcceptDomainTransferFromAnotherAwsAccountRequest
      ),
  }),
  defineTool({
    name: "AssociateDelegationSignerToDomain",
    description:
      "Creates a delegation signer (DS) record in the registry zone for the domain name.",
    method: "POST",
    path: targetPath("AssociateDelegationSignerToDomain"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      SigningAttributes: dnssecSigningAttributesSchema,
    }),
    handler: (input, client) =>
      client.associateDelegationSignerToDomain(input as AssociateDelegationSignerToDomainRequest),
  }),
  defineTool({
    name: "CancelDomainTransferToAnotherAwsAccount",
    description:
      "Cancels a pending transfer of a domain from the current account to another AWS account.",
    method: "POST",
    path: targetPath("CancelDomainTransferToAnotherAwsAccount"),
    inputSchema: z.object({ DomainName: domainNameSchema }),
    handler: (input, client) =>
      client.cancelDomainTransferToAnotherAwsAccount(
        input as CancelDomainTransferToAnotherAwsAccountRequest
      ),
  }),
  defineTool({
    name: "CheckDomainAvailability",
    description: "Checks the availability of one domain name.",
    method: "POST",
    path: targetPath("CheckDomainAvailability"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      IdnLangCode: z.string().max(3).optional().describe("Reserved for future use."),
    }),
    handler: (input, client) =>
      client.checkDomainAvailability(input as CheckDomainAvailabilityRequest),
  }),
  defineTool({
    name: "CheckDomainTransferability",
    description: "Checks whether a domain name can be transferred to Route 53.",
    method: "POST",
    path: targetPath("CheckDomainTransferability"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      AuthCode: authCodeSchema.optional(),
    }),
    handler: (input, client) =>
      client.checkDomainTransferability(input as CheckDomainTransferabilityRequest),
  }),
  defineTool({
    name: "DeleteDomain",
    description: "Deletes the specified domain registration. This action is permanent.",
    method: "POST",
    path: targetPath("DeleteDomain"),
    inputSchema: z.object({ DomainName: domainNameSchema }),
    handler: (input, client) => client.deleteDomain(input as DomainNameRequest),
  }),
  defineTool({
    name: "DeleteTagsForDomain",
    description: "Deletes the specified tags for a domain.",
    method: "POST",
    path: targetPath("DeleteTagsForDomain"),
    inputSchema: z.object({ DomainName: domainNameSchema, TagsToDelete: tagKeyListSchema }),
    handler: (input, client) => client.deleteTagsForDomain(input as TagsToDeleteRequest),
  }),
  defineTool({
    name: "DisableDomainAutoRenew",
    description: "Disables automatic renewal of the domain registration for the specified domain.",
    method: "POST",
    path: targetPath("DisableDomainAutoRenew"),
    inputSchema: z.object({ DomainName: domainNameSchema }),
    handler: (input, client) => client.disableDomainAutoRenew(input as DomainNameRequest),
  }),
  defineTool({
    name: "DisableDomainTransferLock",
    description:
      "Removes the transfer lock (clientTransferProhibited) from the domain to allow transfers.",
    method: "POST",
    path: targetPath("DisableDomainTransferLock"),
    inputSchema: z.object({ DomainName: domainNameSchema }),
    handler: (input, client) => client.disableDomainTransferLock(input as DomainNameRequest),
  }),
  defineTool({
    name: "DisassociateDelegationSignerFromDomain",
    description: "Deletes a delegation signer (DS) record in the registry zone for the domain.",
    method: "POST",
    path: targetPath("DisassociateDelegationSignerFromDomain"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      Id: z.string().min(1).describe("Internal identification number of the DS record."),
    }),
    handler: (input, client) =>
      client.disassociateDelegationSignerFromDomain(
        input as DisassociateDelegationSignerFromDomainRequest
      ),
  }),
  defineTool({
    name: "EnableDomainAutoRenew",
    description: "Configures Route 53 to automatically renew the specified domain before expiry.",
    method: "POST",
    path: targetPath("EnableDomainAutoRenew"),
    inputSchema: z.object({ DomainName: domainNameSchema }),
    handler: (input, client) => client.enableDomainAutoRenew(input as DomainNameRequest),
  }),
  defineTool({
    name: "EnableDomainTransferLock",
    description: "Sets the transfer lock (clientTransferProhibited) on the domain to prevent transfers.",
    method: "POST",
    path: targetPath("EnableDomainTransferLock"),
    inputSchema: z.object({ DomainName: domainNameSchema }),
    handler: (input, client) => client.enableDomainTransferLock(input as DomainNameRequest),
  }),
  defineTool({
    name: "GetContactReachabilityStatus",
    description:
      "Returns whether the registrant contact has responded to the domain verification email.",
    method: "POST",
    path: targetPath("GetContactReachabilityStatus"),
    inputSchema: z.object({
      domainName: domainNameSchema.optional(),
    }),
    handler: (input, client) => client.getContactReachabilityStatus(input),
  }),
  defineTool({
    name: "GetDomainDetail",
    description:
      "Returns detailed information, including contact information, about the specified domain.",
    method: "POST",
    path: targetPath("GetDomainDetail"),
    inputSchema: z.object({ DomainName: domainNameSchema }),
    handler: (input, client) => client.getDomainDetail(input as DomainNameRequest),
  }),
  defineTool({
    name: "GetDomainSuggestions",
    description: "Returns a list of suggested domain names based on a supplied domain name.",
    method: "POST",
    path: targetPath("GetDomainSuggestions"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      SuggestionCount: z
        .number()
        .int()
        .min(1)
        .max(50)
        .describe("Number of suggested domain names to return, between 1 and 50."),
      OnlyAvailable: z
        .boolean()
        .describe("When true, only domain names available for registration are returned."),
    }),
    handler: (input, client) =>
      client.getDomainSuggestions(input as GetDomainSuggestionsRequest),
  }),
  defineTool({
    name: "GetOperationDetail",
    description: "Returns the current status of an operation that is not yet complete.",
    method: "POST",
    path: targetPath("GetOperationDetail"),
    inputSchema: z.object({ OperationId: operationIdSchema }),
    handler: (input, client) => client.getOperationDetail(input as GetOperationDetailRequest),
  }),
  defineTool({
    name: "ListDomains",
    description:
      "Returns all domain names registered with Route 53 for the current account, with optional filters.",
    method: "POST",
    path: targetPath("ListDomains"),
    inputSchema: z.object({
      FilterConditions: z.array(filterConditionSchema).optional(),
      SortCondition: sortConditionSchema.optional(),
      Marker: markerSchema.optional(),
      MaxItems: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listDomains(input as ListDomainsRequest),
  }),
  defineTool({
    name: "ListOperations",
    description:
      "Returns information about all operations that returned an operation ID for the account.",
    method: "POST",
    path: targetPath("ListOperations"),
    inputSchema: z.object({
      SubmittedSince: timestampSchema.optional(),
      Marker: markerSchema.optional(),
      MaxItems: maxItemsSchema.optional(),
      Status: z.array(operationStatusSchema).max(5).optional(),
      Type: z.array(operationTypeSchema).max(18).optional(),
      SortBy: z.enum(["SubmittedDate"]).optional(),
      SortOrder: z.enum(["ASC", "DESC"]).optional(),
    }),
    handler: (input, client) => client.listOperations(input as ListOperationsRequest),
  }),
  defineTool({
    name: "ListPrices",
    description: "Lists registration, transfer, owner change, renewal and restoration prices.",
    method: "POST",
    path: targetPath("ListPrices"),
    inputSchema: z.object({
      Tld: z
        .string()
        .min(2)
        .max(255)
        .optional()
        .describe("Top-level domain to price, for example .net. Omit for all TLDs."),
      Marker: markerSchema.optional(),
      MaxItems: pricesMaxItemsSchema.optional(),
    }),
    handler: (input, client) => client.listPrices(input as ListPricesRequest),
  }),
  defineTool({
    name: "ListTagsForDomain",
    description: "Returns all tags associated with the specified domain.",
    method: "POST",
    path: targetPath("ListTagsForDomain"),
    inputSchema: z.object({ DomainName: domainNameSchema }),
    handler: (input, client) => client.listTagsForDomain(input as DomainNameRequest),
  }),
  defineTool({
    name: "PushDomain",
    description: "Moves a domain from Route 53 to another registrar, for example by changing UK IPS tags.",
    method: "POST",
    path: targetPath("PushDomain"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      Target: z.string().min(1).max(255).describe("New IPS tag for the domain."),
    }),
    handler: (input, client) => client.pushDomain(input as PushDomainRequest),
  }),
  defineTool({
    name: "RegisterDomain",
    description: "Registers a domain name with Route 53.",
    method: "POST",
    path: targetPath("RegisterDomain"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      IdnLangCode: z.string().max(3).optional(),
      DurationInYears: durationInYearsSchema,
      AutoRenew: z.boolean().optional(),
      AdminContact: contactDetailSchema,
      RegistrantContact: contactDetailSchema,
      TechContact: contactDetailSchema,
      PrivacyProtectAdminContact: z.boolean().optional(),
      PrivacyProtectRegistrantContact: z.boolean().optional(),
      PrivacyProtectTechContact: z.boolean().optional(),
    }),
    handler: (input, client) => client.registerDomain(input as RegisterDomainRequest),
  }),
  defineTool({
    name: "RejectDomainTransferFromAnotherAwsAccount",
    description: "Rejects the transfer of a domain from another AWS account into this account.",
    method: "POST",
    path: targetPath("RejectDomainTransferFromAnotherAwsAccount"),
    inputSchema: z.object({ DomainName: domainNameSchema }),
    handler: (input, client) =>
      client.rejectDomainTransferFromAnotherAwsAccount(input as DomainNameRequest),
  }),
  defineTool({
    name: "RenewDomain",
    description: "Renews a domain for the specified number of years.",
    method: "POST",
    path: targetPath("RenewDomain"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      DurationInYears: durationInYearsSchema.optional(),
      CurrentExpiryYear: z
        .number()
        .int()
        .describe("Current expiry year, which must match the domain's expiration date."),
    }),
    handler: (input, client) => client.renewDomain(input as RenewDomainRequest),
  }),
  defineTool({
    name: "ResendContactReachabilityEmail",
    description: "Resends the registrant contact verification email.",
    method: "POST",
    path: targetPath("ResendContactReachabilityEmail"),
    inputSchema: z.object({ domainName: domainNameSchema.optional() }),
    handler: (input, client) => client.resendContactReachabilityEmail(input),
  }),
  defineTool({
    name: "ResendOperationAuthorization",
    description: "Resends the form of authorization email for an operation.",
    method: "POST",
    path: targetPath("ResendOperationAuthorization"),
    inputSchema: z.object({ OperationId: operationIdSchema }),
    handler: (input, client) =>
      client.resendOperationAuthorization(input as ResendOperationAuthorizationRequest),
  }),
  defineTool({
    name: "RetrieveDomainAuthCode",
    description: "Returns the authorization code for the domain, needed to transfer away.",
    method: "POST",
    path: targetPath("RetrieveDomainAuthCode"),
    inputSchema: z.object({ DomainName: domainNameSchema }),
    handler: (input, client) => client.retrieveDomainAuthCode(input as DomainNameRequest),
  }),
  defineTool({
    name: "TransferDomain",
    description: "Transfers a domain from another registrar to Route 53.",
    method: "POST",
    path: targetPath("TransferDomain"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      IdnLangCode: z.string().max(3).optional(),
      DurationInYears: durationInYearsSchema,
      Nameservers: nameserverListSchema.optional(),
      AuthCode: authCodeSchema.optional(),
      AutoRenew: z.boolean().optional(),
      AdminContact: contactDetailSchema,
      RegistrantContact: contactDetailSchema,
      TechContact: contactDetailSchema,
      PrivacyProtectAdminContact: z.boolean().optional(),
      PrivacyProtectRegistrantContact: z.boolean().optional(),
      PrivacyProtectTechContact: z.boolean().optional(),
    }),
    handler: (input, client) => client.transferDomain(input as TransferDomainRequest),
  }),
  defineTool({
    name: "TransferDomainToAnotherAwsAccount",
    description: "Transfers a domain from the current AWS account to another AWS account.",
    method: "POST",
    path: targetPath("TransferDomainToAnotherAwsAccount"),
    inputSchema: z.object({ DomainName: domainNameSchema, AccountId: accountIdSchema }),
    handler: (input, client) =>
      client.transferDomainToAnotherAwsAccount(input as TransferDomainToAnotherAwsAccountRequest),
  }),
  defineTool({
    name: "UpdateDomainContact",
    description: "Updates the contact information for a particular domain.",
    method: "POST",
    path: targetPath("UpdateDomainContact"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      AdminContact: contactDetailSchema.optional(),
      RegistrantContact: contactDetailSchema.optional(),
      TechContact: contactDetailSchema.optional(),
      Consent: consentSchema.optional(),
    }),
    handler: (input, client) => client.updateDomainContact(input as UpdateDomainContactRequest),
  }),
  defineTool({
    name: "UpdateDomainContactPrivacy",
    description: "Updates the privacy setting of the specified domain contacts.",
    method: "POST",
    path: targetPath("UpdateDomainContactPrivacy"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      AdminPrivacy: z.boolean().optional(),
      RegistrantPrivacy: z.boolean().optional(),
      TechPrivacy: z.boolean().optional(),
    }),
    handler: (input, client) =>
      client.updateDomainContactPrivacy(input as UpdateDomainContactPrivacyRequest),
  }),
  defineTool({
    name: "UpdateDomainNameservers",
    description: "Replaces the current set of name servers for the domain.",
    method: "POST",
    path: targetPath("UpdateDomainNameservers"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      FIAuthKey: z.string().max(255).optional().describe("Authorization key for .fi domains."),
      Nameservers: nameserverListSchema,
    }),
    handler: (input, client) =>
      client.updateDomainNameservers(input as UpdateDomainNameserversRequest),
  }),
  defineTool({
    name: "UpdateTagsForDomain",
    description: "Adds or updates tags for a specified domain.",
    method: "POST",
    path: targetPath("UpdateTagsForDomain"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      TagsToUpdate: tagListSchema.optional(),
    }),
    handler: (input, client) => client.updateTagsForDomain(input as TagsToUpdateRequest),
  }),
  defineTool({
    name: "ViewBilling",
    description: "Returns domain-related billing records for the current account for a period.",
    method: "POST",
    path: targetPath("ViewBilling"),
    inputSchema: z.object({
      Start: timestampSchema.optional(),
      End: timestampSchema.optional(),
      Marker: markerSchema.optional(),
      MaxItems: maxItemsSchema.optional(),
    }),
    handler: (input, client) => client.viewBilling(input as ViewBillingRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: Route53DomainsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
import { assertJsonWithinLimits } from "./security";

/**
 * `callTool` with payload bounds enforced before the Zod schema runs, so a
 * deeply nested or oversized hostile payload is refused in bounded time.
 */
export async function callToolSafely(
  name: string,
  input: JsonObject,
  client?: Route53DomainsClient
): Promise<unknown> {
  assertJsonWithinLimits(input);
  return callTool(name, input, client);
}
