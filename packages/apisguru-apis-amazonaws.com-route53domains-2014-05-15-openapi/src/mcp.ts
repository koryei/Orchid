/**
 * Semantic MCP server for Amazon Route 53 Domains (2014-05-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tools are generated from the operation table, so the surface can never
 * drift from the SDK.
 */
import { z } from "zod";
import { OPERATION_IDS, methodName } from "./operations";
import { Route53DomainsClient, targetPath } from "./client";
import type { JsonObject } from "./types";
import { assertJsonWithinLimits } from "./security";

const domainName = z
  .string()
  .min(1)
  .max(255)
  .describe("A domain name such as example.com.");

const operationId = z
  .string()
  .min(1)
  .max(255)
  .describe("Identifier returned by Route 53 for a long-running operation.");

const marker = z
  .string()
  .min(1)
  .max(4096)
  .describe("Opaque pagination token returned by a previous call as NextPageMarker.");

const maxItems = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return in one page.");

const contactDetail = z
  .object({
    FirstName: z.string().max(255).optional().describe("First name of the contact."),
    LastName: z.string().max(255).optional().describe("Last name of the contact."),
    ContactType: z
      .enum(["PERSON", "COMPANY", "ASSOCIATION", "PUBLIC_BODY", "RESELLER"])
      .optional()
      .describe("Whether the contact is a person, company, association or public body."),
    OrganizationName: z.string().max(255).optional().describe("Organization name."),
    AddressLine1: z.string().max(255).optional().describe("First line of the address."),
    AddressLine2: z.string().max(255).optional().describe("Second line of the address."),
    City: z.string().max(255).optional().describe("City of the address."),
    State: z.string().max(255).optional().describe("State or province of the address."),
    CountryCode: z.string().length(2).optional().describe("Two-letter country code."),
    ZipCode: z.string().max(255).optional().describe("Postal code of the address."),
    PhoneNumber: z.string().max(30).optional().describe("Phone number of the contact."),
    Email: z.string().max(254).optional().describe("Email address of the contact."),
    Fax: z.string().max(30).optional().describe("Fax number of the contact."),
  })
  .describe("Contact information for the registrant, administrative or technical contact.");

const nameserver = z
  .object({
    Name: z
      .string()
      .max(255)
      .regex(/^[a-zA-Z0-9_.-]*$/)
      .describe("Fully qualified host name of the name server."),
    GlueIps: z.array(z.string().max(45)).optional().describe("Glue IP addresses."),
  })
  .describe("A name server entry with optional glue IP addresses.");

const tag = z
  .object({
    Key: z.string().min(1).max(128).optional().describe("Tag key."),
    Value: z.string().max(256).optional().describe("Tag value."),
  })
  .describe("A key-value tag.");

const signingAttributes = z
  .object({
    Algorithm: z.number().int().optional().describe("Algorithm used to generate the digest."),
    Flags: z.number().int().optional().describe("Type of key: 257 for a KSK, 256 for a ZSK."),
    PublicKey: z.string().max(32768).optional().describe("Base64-encoded public key."),
  })
  .describe("Key information passed to the registry when creating a DS record.");

const consent = z
  .object({
    MaxPrice: z.number().describe("Maximum amount the customer agreed to accept."),
    Currency: z.string().length(3).describe("Currency for MaxPrice."),
  })
  .describe("Customer consent for an owner change request.");

const durationInYears = z
  .number()
  .int()
  .min(1)
  .max(10)
  .describe("Number of years for the registration, transfer or renewal.");

/** One documented request field of an operation. */
interface Field {
  readonly schema: z.ZodTypeAny;
  readonly required?: boolean;
}

/**
 * Request fields of each operation, exactly as the OpenAPI request schemas
 * declare them. Operations that are absent take no documented fields.
 */
const FIELDS: Record<string, Record<string, Field>> = {
  AcceptDomainTransferFromAnotherAwsAccount: {
    DomainName: { schema: domainName, required: true },
    Password: { schema: z.string().min(1).describe("Password returned by the transfer request."), required: true },
  },
  AssociateDelegationSignerToDomain: {
    DomainName: { schema: domainName, required: true },
    SigningAttributes: { schema: signingAttributes, required: true },
  },
  CancelDomainTransferToAnotherAwsAccount: { DomainName: { schema: domainName, required: true } },
  CheckDomainAvailability: {
    DomainName: { schema: domainName, required: true },
    IdnLangCode: { schema: z.string().max(3).optional().describe("Reserved for future use.") },
  },
  CheckDomainTransferability: {
    DomainName: { schema: domainName, required: true },
    AuthCode: { schema: z.string().max(1024).optional().describe("Authorization code.") },
  },
  DeleteDomain: { DomainName: { schema: domainName, required: true } },
  DeleteTagsForDomain: {
    DomainName: { schema: domainName, required: true },
    TagsToDelete: {
      schema: z.array(z.string().min(1).max(128)).describe("A list of tag keys to delete."),
      required: true,
    },
  },
  DisableDomainAutoRenew: { DomainName: { schema: domainName, required: true } },
  DisableDomainTransferLock: { DomainName: { schema: domainName, required: true } },
  DisassociateDelegationSignerFromDomain: {
    DomainName: { schema: domainName, required: true },
    Id: { schema: z.string().min(1).describe("Identification number of the DS record."), required: true },
  },
  EnableDomainAutoRenew: { DomainName: { schema: domainName, required: true } },
  EnableDomainTransferLock: { DomainName: { schema: domainName, required: true } },
  GetContactReachabilityStatus: {
    domainName: { schema: domainName.optional() },
  },
  GetDomainDetail: { DomainName: { schema: domainName, required: true } },
  GetDomainSuggestions: {
    DomainName: { schema: domainName, required: true },
    SuggestionCount: {
      schema: z.number().int().min(1).max(50).describe("Number of suggestions, between 1 and 50."),
      required: true,
    },
    OnlyAvailable: {
      schema: z.boolean().describe("When true, only available domain names are returned."),
      required: true,
    },
  },
  GetOperationDetail: { OperationId: { schema: operationId, required: true } },
  ListDomains: {
    FilterConditions: {
      schema: z
        .array(
          z.object({
            Name: z.enum(["DomainName", "Expiry"]).describe("Field used for filtering."),
            Operator: z.enum(["LE", "GE", "BEGINS_WITH"]).describe("Comparison operator."),
            Values: z.array(z.string()).min(1).max(1).describe("One value to compare against."),
          })
        )
        .optional(),
    },
    SortCondition: {
      schema: z
        .object({
          Name: z.enum(["DomainName", "Expiry"]).describe("Field used for sorting."),
          SortOrder: z.enum(["ASC", "DESC"]).describe("Sort order."),
        })
        .optional(),
    },
    Marker: { schema: marker.optional() },
    MaxItems: { schema: maxItems.optional() },
  },
  ListOperations: {
    SubmittedSince: { schema: z.string().optional().describe("ISO-8601 submission timestamp.") },
    Marker: { schema: marker.optional() },
    MaxItems: { schema: maxItems.optional() },
    Status: {
      schema: z
        .array(z.enum(["SUBMITTED", "IN_PROGRESS", "ERROR", "SUCCESSFUL", "FAILED"]))
        .max(5)
        .optional(),
    },
    Type: {
      schema: z
        .array(
          z.enum([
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
        )
        .max(18)
        .optional(),
    },
    SortBy: { schema: z.enum(["SubmittedDate"]).optional() },
    SortOrder: { schema: z.enum(["ASC", "DESC"]).optional() },
  },
  ListPrices: {
    Tld: { schema: z.string().min(2).max(255).optional().describe("Top-level domain, for example .net.") },
    Marker: { schema: marker.optional() },
    MaxItems: {
      schema: z.number().int().min(1).max(1000).optional().describe("Maximum prices per page."),
    },
  },
  ListTagsForDomain: { DomainName: { schema: domainName, required: true } },
  PushDomain: {
    DomainName: { schema: domainName, required: true },
    Target: { schema: z.string().min(1).max(255).describe("New IPS tag for the domain."), required: true },
  },
  RegisterDomain: {
    DomainName: { schema: domainName, required: true },
    IdnLangCode: { schema: z.string().max(3).optional() },
    DurationInYears: { schema: durationInYears, required: true },
    AutoRenew: { schema: z.boolean().optional() },
    AdminContact: { schema: contactDetail, required: true },
    RegistrantContact: { schema: contactDetail, required: true },
    TechContact: { schema: contactDetail, required: true },
    PrivacyProtectAdminContact: { schema: z.boolean().optional() },
    PrivacyProtectRegistrantContact: { schema: z.boolean().optional() },
    PrivacyProtectTechContact: { schema: z.boolean().optional() },
  },
  RejectDomainTransferFromAnotherAwsAccount: { DomainName: { schema: domainName, required: true } },
  RenewDomain: {
    DomainName: { schema: domainName, required: true },
    DurationInYears: { schema: durationInYears.optional() },
    CurrentExpiryYear: {
      schema: z.number().int().describe("Current expiry year of the domain."),
      required: true,
    },
  },
  ResendContactReachabilityEmail: { domainName: { schema: domainName.optional() } },
  ResendOperationAuthorization: { OperationId: { schema: operationId, required: true } },
  RetrieveDomainAuthCode: { DomainName: { schema: domainName, required: true } },
  TransferDomain: {
    DomainName: { schema: domainName, required: true },
    IdnLangCode: { schema: z.string().max(3).optional() },
    DurationInYears: { schema: durationInYears, required: true },
    Nameservers: { schema: z.array(nameserver).optional() },
    AuthCode: { schema: z.string().max(1024).optional() },
    AutoRenew: { schema: z.boolean().optional() },
    AdminContact: { schema: contactDetail, required: true },
    RegistrantContact: { schema: contactDetail, required: true },
    TechContact: { schema: contactDetail, required: true },
    PrivacyProtectAdminContact: { schema: z.boolean().optional() },
    PrivacyProtectRegistrantContact: { schema: z.boolean().optional() },
    PrivacyProtectTechContact: { schema: z.boolean().optional() },
  },
  TransferDomainToAnotherAwsAccount: {
    DomainName: { schema: domainName, required: true },
    AccountId: {
      schema: z
        .string()
        .regex(/^\d{12}$/)
        .describe("Twelve digit AWS account ID, for example 111122223333."),
      required: true,
    },
  },
  UpdateDomainContact: {
    DomainName: { schema: domainName, required: true },
    AdminContact: { schema: contactDetail.optional() },
    RegistrantContact: { schema: contactDetail.optional() },
    TechContact: { schema: contactDetail.optional() },
    Consent: { schema: consent.optional() },
  },
  UpdateDomainContactPrivacy: {
    DomainName: { schema: domainName, required: true },
    AdminPrivacy: { schema: z.boolean().optional() },
    RegistrantPrivacy: { schema: z.boolean().optional() },
    TechPrivacy: { schema: z.boolean().optional() },
  },
  UpdateDomainNameservers: {
    DomainName: { schema: domainName, required: true },
    FIAuthKey: { schema: z.string().max(255).optional().describe("Authorization key for .fi domains.") },
    Nameservers: { schema: z.array(nameserver), required: true },
  },
  UpdateTagsForDomain: {
    DomainName: { schema: domainName, required: true },
    TagsToUpdate: { schema: z.array(tag).optional() },
  },
  ViewBilling: {
    Start: { schema: z.string().optional().describe("Beginning of the billing period.") },
    End: { schema: z.string().optional().describe("End of the billing period.") },
    Marker: { schema: marker.optional() },
    MaxItems: { schema: maxItems.optional() },
  },
};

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

let sharedClient: Route53DomainsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): Route53DomainsClient {
  if (sharedClient === null) {
    sharedClient = new Route53DomainsClient();
  }
  return sharedClient;
}

function buildSchema(operationId: string): z.ZodTypeAny {
  const fields = FIELDS[operationId] ?? {};
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [name, field] of Object.entries(fields)) {
    shape[name] = field.required === true ? field.schema : field.schema.optional();
  }
  return z.object(shape);
}

function buildTool(operationId: string): McpTool {
  const inputSchema = buildSchema(operationId);
  return {
    name: operationId,
    description: `${operationId}: Route 53 Domains operation ${operationId} (POST ${targetPath(operationId)}).`,
    method: "POST",
    path: targetPath(operationId),
    inputSchema,
    handler: (input: unknown, client?: Route53DomainsClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const method = methodName(operationId);
      const active = client ?? getSharedClient();
      const invoke = (active as unknown as Record<string, unknown>)[method];
      if (typeof invoke !== "function") {
        throw new Error(`SDK client has no method for ${operationId}`);
      }
      return (invoke as (body: JsonObject) => Promise<unknown>).call(active, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATION_IDS.map(buildTool);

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
