import { z } from "zod";
import {
  ApiError,
  CertificatesClient,
  type Certificate,
  type CertificateAction,
  type CertificateBundle,
  type CertificateCallback,
  type CertificateCreate,
  type CertificateDetailV2,
  type CertificateEmailHistory,
  type CertificateIdentifier,
  type CertificateReissue,
  type CertificateRenew,
  type CertificateRevoke,
  type CertificateSiteSeal,
  type CertificateSummariesV2,
  type ClientOptions,
  type DomainVerificationDetail,
  type DomainVerificationSummary,
  type ExternalAccountBinding,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Summary of one registered tool. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Certificates API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Hard ceilings that keep hostile MCP inputs from exhausting memory or CPU. */
const MAX_INPUT_BYTES = 1_048_576;
const MAX_INPUT_DEPTH = 12;
const MAX_IDENTIFIER_LENGTH = 256;
const MAX_BODY_TEXT_LENGTH = 262_144;
const MAX_LIST_LENGTH = 100;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Linear-time guards: no nested quantifiers, so no catastrophic backtracking. */
const CONTROL_FREE = /^[^\0\r\n]*$/;
const SAFE_IDENTIFIER = /^(?![\s\S]*(?:\.\.|%2e|%2f|%5c|\\|[\0\r\n]))[\s\S]*$/i;

/** Walk an untrusted input tree, rejecting pollution keys and pathological nesting. */
function inspectInput(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input exceeds the maximum nesting depth of 12");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      inspectInput(item, depth + 1);
    }
    return;
  }
  if (typeof value === "object" && value !== null) {
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Prototype pollution blocked: ${key}`);
      }
      inspectInput((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

/** Reject oversized payloads before any schema work happens. */
function assertInputSize(input: unknown): void {
  let text: string;
  try {
    text = JSON.stringify(input ?? null) ?? "";
  } catch {
    throw new Error("Input is not serializable");
  }
  if (text.length > MAX_INPUT_BYTES) {
    throw new Error("Input exceeds the 1 MiB limit");
  }
}

/** Remove credentials from anything that may reach a caller or a log. */
function redactText(text: string): string {
  return text
    .replace(/sso-key\s+\S+/gi, "sso-key [REDACTED]")
    .replace(/\b(bearer|basic)\s+\S+/gi, "$1 [REDACTED]");
}

/** A bounded identifier that cannot carry traversal, separators or control characters. */
function identifierSchema(label: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER_LENGTH)
    .regex(SAFE_IDENTIFIER, "Unsafe characters in identifier")
    .describe(label);
}

/** A bounded free-text value that cannot smuggle header separators. */
function safeTextSchema(max: number): z.ZodString {
  return z.string().max(max).regex(CONTROL_FREE, "Control characters are not allowed");
}

/** Reusable identifier schema for `{certificateId}` path segments. */
const certificateIdSchema = identifierSchema("Certificate id to look up");

/** Reusable identifier schema for `{customerId}` path segments (UUIDv4). */
const customerIdSchema = identifierSchema("An identifier for a customer (UUIDv4)");

/** Reusable identifier schema for `{domain}` path segments. */
const domainSchema = identifierSchema("A valid domain name in the certificate request");

/** Locale header accepted by the v1 write operations. */
const marketIdSchema = safeTextSchema(64)
  .min(1)
  .optional()
  .describe("Locale for communications such as emails and error messages (X-Market-Id header)");

/** Contact details of the requestor. */
const contactSchema = z
  .object({
    nameFirst: safeTextSchema(128).min(1).describe("First name of requestor contact"),
    nameLast: safeTextSchema(128).min(1).describe("Last name of requestor contact"),
    email: safeTextSchema(320).min(3).describe("Email address of requestor contact"),
    phone: safeTextSchema(64).min(1).describe("Phone number for requestor contact"),
    jobTitle: safeTextSchema(128).optional().describe("Job title of requestor contact (EVSSL only)"),
    nameMiddle: safeTextSchema(64).optional().describe("Middle initial of requestor contact"),
    suffix: safeTextSchema(32).optional().describe("Suffix of requestor contact"),
  })
  .strict();

/** Postal address of the organization. */
const addressSchema = z
  .object({
    address1: safeTextSchema(256).min(1).describe("Address line 1"),
    country: safeTextSchema(2).length(2).describe("Two character country code"),
    address2: safeTextSchema(256).optional().describe("Address line 2"),
    city: safeTextSchema(128).optional().describe("City/Locality"),
    postalCode: safeTextSchema(32).optional().describe("Postal code"),
    state: safeTextSchema(128).optional().describe("State/Province/Territory"),
  })
  .strict();

/** Organization details supplied with an order. */
const organizationCreateSchema = z
  .object({
    name: safeTextSchema(256).min(1).describe("Name of the organization that owns the common name"),
    phone: safeTextSchema(64).min(1).describe("Phone number for the organization"),
    address: addressSchema.optional(),
    assumedName: safeTextSchema(256).optional().describe("DBA name (EVSSL only)"),
    registrationAgent: safeTextSchema(256).optional().describe("Registration agent (EVSSL only)"),
    registrationNumber: safeTextSchema(64).optional().describe("Registration number (EVSSL only)"),
  })
  .strict();

const productTypeSchema = z.enum([
  "DV_SSL",
  "DV_WILDCARD_SSL",
  "EV_SSL",
  "OV_CS",
  "OV_DS",
  "OV_SSL",
  "OV_WILDCARD_SSL",
  "UCC_DV_SSL",
  "UCC_EV_SSL",
  "UCC_OV_SSL",
]);

const rootTypeSchema = z.enum(["GODADDY_SHA_1", "GODADDY_SHA_2", "STARFIELD_SHA_1", "STARFIELD_SHA_2"]);

const slotSizeSchema = z.enum(["FIVE", "TEN", "FIFTEEN", "TWENTY", "THIRTY", "FOURTY", "FIFTY", "ONE_HUNDRED"]);

/** Body schema for `POST /v1/certificates` and `/v1/certificates/validate`. */
const certificateCreateSchema = z
  .object({
    csr: safeTextSchema(MAX_BODY_TEXT_LENGTH).min(1).describe("Certificate Signing Request"),
    productType: productTypeSchema.describe("Type of product requesting a certificate"),
    period: z.number().int().positive().max(10).describe("Number of years for certificate validity"),
    contact: contactSchema,
    callbackUrl: safeTextSchema(2_048).optional().describe("Callback url used for stateful actions"),
    commonName: safeTextSchema(253).optional().describe("Name to be secured; overrides the CSR CN"),
    intelVPro: z.boolean().optional().describe("Only used for OV"),
    organization: organizationCreateSchema.optional(),
    rootType: rootTypeSchema.optional(),
    slotSize: slotSizeSchema.optional(),
    subjectAlternativeNames: z
      .array(safeTextSchema(253))
      .max(MAX_LIST_LENGTH)
      .optional()
      .describe("SANs to include"),
  })
  .strict();

/** Body schema for `POST /v1/certificates/{certificateId}/reissue`. */
const certificateReissueSchema = z
  .object({
    callbackUrl: safeTextSchema(2_048).optional(),
    commonName: safeTextSchema(253).optional(),
    csr: safeTextSchema(MAX_BODY_TEXT_LENGTH).optional(),
    delayExistingRevoke: z.number().int().min(0).max(168).optional(),
    forceDomainRevetting: z.array(safeTextSchema(253)).max(MAX_LIST_LENGTH).optional(),
    rootType: rootTypeSchema.optional(),
    subjectAlternativeNames: z.array(safeTextSchema(253)).max(MAX_LIST_LENGTH).optional(),
  })
  .strict();

/** Body schema for `POST /v1/certificates/{certificateId}/renew`. */
const certificateRenewSchema = z
  .object({
    callbackUrl: safeTextSchema(2_048).optional(),
    commonName: safeTextSchema(253).optional(),
    csr: safeTextSchema(MAX_BODY_TEXT_LENGTH).optional(),
    period: z.number().int().min(0).max(10).optional(),
    rootType: rootTypeSchema.optional(),
    subjectAlternativeNames: z.array(safeTextSchema(253)).max(MAX_LIST_LENGTH).optional(),
  })
  .strict();

/** Body schema for `POST /v1/certificates/{certificateId}/revoke`. */
const certificateRevokeSchema = z
  .object({
    reason: z
      .enum(["AFFILIATION_CHANGED", "CESSATION_OF_OPERATION", "KEY_COMPROMISE", "PRIVILEGE_WITHDRAWN", "SUPERSEDED"])
      .describe("Reason for revocation"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redactText(text ?? "null") }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactText(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertInputSize(input);
    inspectInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Bodyless input schema for operations without parameters. */
const emptySchema = z.object({}).strict();

/** Input schema for `{certificateId}` operations. */
const certificateIdInput = z.object({ certificateId: certificateIdSchema }).strict();

/** Input schema for `{customerId}` operations. */
const customerIdInput = z.object({ customerId: customerIdSchema }).strict();

/** Input schema for `{customerId}` + `{certificateId}` operations. */
const customerCertificateInput = z
  .object({ customerId: customerIdSchema, certificateId: certificateIdSchema })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CertificatesClient): readonly McpTool[] {
  return [
    {
      name: "certificate_create",
      description:
        "Create a pending order for certificate (POST /v1/certificates). Returns the certificate identifier.",
      method: "POST",
      path: "/v1/certificates",
      operationId: "certificate_create",
      inputSchema: z.object({ body: certificateCreateSchema, marketId: marketIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ body: certificateCreateSchema, marketId: marketIdSchema }).strict(),
          input,
          async (parsed): Promise<CertificateIdentifier> =>
            client.certificateCreate(parsed.body as CertificateCreate, { marketId: parsed.marketId })
        ),
    },
    {
      name: "certificate_validate",
      description: "Validate a pending order for certificate (POST /v1/certificates/validate).",
      method: "POST",
      path: "/v1/certificates/validate",
      operationId: "certificate_validate",
      inputSchema: z.object({ body: certificateCreateSchema, marketId: marketIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ body: certificateCreateSchema, marketId: marketIdSchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.certificateValidate(parsed.body as CertificateCreate, { marketId: parsed.marketId })
        ),
    },
    {
      name: "certificate_get",
      description: "Retrieve certificate details (GET /v1/certificates/{certificateId}).",
      method: "GET",
      path: "/v1/certificates/{certificateId}",
      operationId: "certificate_get",
      inputSchema: certificateIdInput,
      handler: (input) =>
        run(certificateIdInput, input, async (parsed): Promise<Certificate> =>
          client.certificateGet(parsed.certificateId)
        ),
    },
    {
      name: "certificate_action_retrieve",
      description: "Retrieve all stateful certificate actions (GET /v1/certificates/{certificateId}/actions).",
      method: "GET",
      path: "/v1/certificates/{certificateId}/actions",
      operationId: "certificate_action_retrieve",
      inputSchema: certificateIdInput,
      handler: (input) =>
        run(certificateIdInput, input, async (parsed): Promise<CertificateAction[]> =>
          client.certificateActionRetrieve(parsed.certificateId)
        ),
    },
    {
      name: "certificate_callback_delete",
      description: "Unregister the system callback (DELETE /v1/certificates/{certificateId}/callback).",
      method: "DELETE",
      path: "/v1/certificates/{certificateId}/callback",
      operationId: "certificate_callback_delete",
      inputSchema: certificateIdInput,
      handler: (input) =>
        run(certificateIdInput, input, async (parsed): Promise<void> =>
          client.certificateCallbackDelete(parsed.certificateId)
        ),
    },
    {
      name: "certificate_callback_get",
      description: "Retrieve the registered callback url (GET /v1/certificates/{certificateId}/callback).",
      method: "GET",
      path: "/v1/certificates/{certificateId}/callback",
      operationId: "certificate_callback_get",
      inputSchema: certificateIdInput,
      handler: (input) =>
        run(certificateIdInput, input, async (parsed): Promise<CertificateCallback> =>
          client.certificateCallbackGet(parsed.certificateId)
        ),
    },
    {
      name: "certificate_callback_replace",
      description: "Register or replace the certificate action callback url (PUT /v1/certificates/{certificateId}/callback).",
      method: "PUT",
      path: "/v1/certificates/{certificateId}/callback",
      operationId: "certificate_callback_replace",
      inputSchema: z
        .object({ certificateId: certificateIdSchema, callbackUrl: safeTextSchema(2_048).min(1) })
        .strict(),
      handler: (input) =>
        run(
          z.object({ certificateId: certificateIdSchema, callbackUrl: safeTextSchema(2_048).min(1) }).strict(),
          input,
          async (parsed): Promise<void> => client.certificateCallbackReplace(parsed.certificateId, parsed.callbackUrl)
        ),
    },
    {
      name: "certificate_cancel",
      description: "Cancel a pending certificate order (POST /v1/certificates/{certificateId}/cancel).",
      method: "POST",
      path: "/v1/certificates/{certificateId}/cancel",
      operationId: "certificate_cancel",
      inputSchema: certificateIdInput,
      handler: (input) =>
        run(certificateIdInput, input, async (parsed): Promise<void> =>
          client.certificateCancel(parsed.certificateId)
        ),
    },
    {
      name: "certificate_download",
      description: "Download the issued certificate bundle (GET /v1/certificates/{certificateId}/download).",
      method: "GET",
      path: "/v1/certificates/{certificateId}/download",
      operationId: "certificate_download",
      inputSchema: certificateIdInput,
      handler: (input) =>
        run(certificateIdInput, input, async (parsed): Promise<CertificateBundle> =>
          client.certificateDownload(parsed.certificateId)
        ),
    },
    {
      name: "certificate_email_history",
      description: "Retrieve the email history of a certificate (GET /v1/certificates/{certificateId}/email/history).",
      method: "GET",
      path: "/v1/certificates/{certificateId}/email/history",
      operationId: "certificate_email_history",
      inputSchema: certificateIdInput,
      handler: (input) =>
        run(certificateIdInput, input, async (parsed): Promise<CertificateEmailHistory> =>
          client.certificateEmailHistory(parsed.certificateId)
        ),
    },
    {
      name: "certificate_alternate_email_address",
      description:
        "Add an alternate email address and resend existing emails (POST /v1/certificates/{certificateId}/email/resend/{emailAddress}).",
      method: "POST",
      path: "/v1/certificates/{certificateId}/email/resend/{emailAddress}",
      operationId: "certificate_alternate_email_address",
      inputSchema: z
        .object({
          certificateId: certificateIdSchema,
          emailAddress: safeTextSchema(320).min(3).describe("Email address"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              certificateId: certificateIdSchema,
              emailAddress: safeTextSchema(320).min(3).describe("Email address"),
            })
            .strict(),
          input,
          async (parsed): Promise<CertificateEmailHistory> =>
            client.certificateAlternateEmailAddress(parsed.certificateId, parsed.emailAddress)
        ),
    },
    {
      name: "certificate_resend_email",
      description: "Resend an email by email id (POST /v1/certificates/{certificateId}/email/{emailId}/resend).",
      method: "POST",
      path: "/v1/certificates/{certificateId}/email/{emailId}/resend",
      operationId: "certificate_resend_email",
      inputSchema: z.object({ certificateId: certificateIdSchema, emailId: identifierSchema("Email id") }).strict(),
      handler: (input) =>
        run(
          z.object({ certificateId: certificateIdSchema, emailId: identifierSchema("Email id") }).strict(),
          input,
          async (parsed): Promise<void> => client.certificateResendEmail(parsed.certificateId, parsed.emailId)
        ),
    },
    {
      name: "certificate_resend_email_address",
      description:
        "Resend an email to a specific address (POST /v1/certificates/{certificateId}/email/{emailId}/resend/{emailAddress}).",
      method: "POST",
      path: "/v1/certificates/{certificateId}/email/{emailId}/resend/{emailAddress}",
      operationId: "certificate_resend_email_address",
      inputSchema: z
        .object({
          certificateId: certificateIdSchema,
          emailId: identifierSchema("Email id"),
          emailAddress: safeTextSchema(320).min(3).describe("Email address"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              certificateId: certificateIdSchema,
              emailId: identifierSchema("Email id"),
              emailAddress: safeTextSchema(320).min(3).describe("Email address"),
            })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.certificateResendEmailAddress(parsed.certificateId, parsed.emailId, parsed.emailAddress)
        ),
    },
    {
      name: "certificate_reissue",
      description: "Reissue an active certificate (POST /v1/certificates/{certificateId}/reissue).",
      method: "POST",
      path: "/v1/certificates/{certificateId}/reissue",
      operationId: "certificate_reissue",
      inputSchema: z.object({ certificateId: certificateIdSchema, body: certificateReissueSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ certificateId: certificateIdSchema, body: certificateReissueSchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.certificateReissue(parsed.certificateId, parsed.body as CertificateReissue)
        ),
    },
    {
      name: "certificate_renew",
      description: "Renew an active certificate (POST /v1/certificates/{certificateId}/renew).",
      method: "POST",
      path: "/v1/certificates/{certificateId}/renew",
      operationId: "certificate_renew",
      inputSchema: z.object({ certificateId: certificateIdSchema, body: certificateRenewSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ certificateId: certificateIdSchema, body: certificateRenewSchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.certificateRenew(parsed.certificateId, parsed.body as CertificateRenew)
        ),
    },
    {
      name: "certificate_revoke",
      description: "Revoke an active certificate (POST /v1/certificates/{certificateId}/revoke).",
      method: "POST",
      path: "/v1/certificates/{certificateId}/revoke",
      operationId: "certificate_revoke",
      inputSchema: z.object({ certificateId: certificateIdSchema, body: certificateRevokeSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ certificateId: certificateIdSchema, body: certificateRevokeSchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.certificateRevoke(parsed.certificateId, parsed.body as CertificateRevoke)
        ),
    },
    {
      name: "certificate_siteseal_get",
      description: "Get the site seal for an issued certificate (GET /v1/certificates/{certificateId}/siteSeal).",
      method: "GET",
      path: "/v1/certificates/{certificateId}/siteSeal",
      operationId: "certificate_siteseal_get",
      inputSchema: z
        .object({
          certificateId: certificateIdSchema,
          theme: z.enum(["DARK", "LIGHT"]).optional().describe("Visual theme of the seal"),
          locale: safeTextSchema(35).optional().describe("Locale for seal text and verification page"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              certificateId: certificateIdSchema,
              theme: z.enum(["DARK", "LIGHT"]).optional().describe("Visual theme of the seal"),
              locale: safeTextSchema(35).optional().describe("Locale for seal text and verification page"),
            })
            .strict(),
          input,
          async (parsed): Promise<CertificateSiteSeal> =>
            client.certificateSitesealGet(parsed.certificateId, { theme: parsed.theme, locale: parsed.locale })
        ),
    },
    {
      name: "certificate_verifydomaincontrol",
      description:
        "Check domain control for a certificate order (POST /v1/certificates/{certificateId}/verifyDomainControl).",
      method: "POST",
      path: "/v1/certificates/{certificateId}/verifyDomainControl",
      operationId: "certificate_verifydomaincontrol",
      inputSchema: certificateIdInput,
      handler: (input) =>
        run(certificateIdInput, input, async (parsed): Promise<void> =>
          client.certificateVerifydomaincontrol(parsed.certificateId)
        ),
    },
    {
      name: "certificate_get_entitlement",
      description: "Search for certificate details by entitlement (GET /v2/certificates).",
      method: "GET",
      path: "/v2/certificates",
      operationId: "certificate_get_entitlement",
      inputSchema: z
        .object({
          entitlementId: identifierSchema("Entitlement id to look up"),
          latest: z.boolean().optional().describe("Fetch only the most recent certificate"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              entitlementId: identifierSchema("Entitlement id to look up"),
              latest: z.boolean().optional().describe("Fetch only the most recent certificate"),
            })
            .strict(),
          input,
          async (parsed): Promise<Certificate[]> =>
            client.certificateGetEntitlement(parsed.entitlementId, parsed.latest)
        ),
    },
    {
      name: "certificate_download_entitlement",
      description: "Download a certificate by entitlement (GET /v2/certificates/download).",
      method: "GET",
      path: "/v2/certificates/download",
      operationId: "certificate_download_entitlement",
      inputSchema: z.object({ entitlementId: identifierSchema("Entitlement id to download") }).strict(),
      handler: (input) =>
        run(
          z.object({ entitlementId: identifierSchema("Entitlement id to download") }).strict(),
          input,
          async (parsed): Promise<CertificateBundle> =>
            client.certificateDownloadEntitlement(parsed.entitlementId)
        ),
    },
    {
      name: "getCustomerCertificatesByCustomerId",
      description: "Retrieve a customer's certificates (GET /v2/customers/{customerId}/certificates).",
      method: "GET",
      path: "/v2/customers/{customerId}/certificates",
      operationId: "getCustomerCertificatesByCustomerId",
      inputSchema: z
        .object({
          customerId: customerIdSchema,
          offset: z.number().int().min(0).max(1_000_000).optional().describe("Number of results to skip"),
          limit: z.number().int().min(0).max(500).optional().describe("Maximum number of items to return"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              customerId: customerIdSchema,
              offset: z.number().int().min(0).max(1_000_000).optional().describe("Number of results to skip"),
              limit: z.number().int().min(0).max(500).optional().describe("Maximum number of items to return"),
            })
            .strict(),
          input,
          async (parsed): Promise<CertificateSummariesV2> =>
            client.getCustomerCertificatesByCustomerId(parsed.customerId, {
              offset: parsed.offset,
              limit: parsed.limit,
            })
        ),
    },
    {
      name: "getAcmeExternalAccountBinding",
      description:
        "Retrieve ACME external account binding credentials (GET /v2/customers/{customerId}/certificates/acme/externalAccountBinding).",
      method: "GET",
      path: "/v2/customers/{customerId}/certificates/acme/externalAccountBinding",
      operationId: "getAcmeExternalAccountBinding",
      inputSchema: customerIdInput,
      handler: (input) =>
        run(customerIdInput, input, async (parsed): Promise<ExternalAccountBinding> =>
          client.getAcmeExternalAccountBinding(parsed.customerId)
        ),
    },
    {
      name: "getCertificateDetailByCertIdentifier",
      description:
        "Retrieve individual certificate details (GET /v2/customers/{customerId}/certificates/{certificateId}).",
      method: "GET",
      path: "/v2/customers/{customerId}/certificates/{certificateId}",
      operationId: "getCertificateDetailByCertIdentifier",
      inputSchema: customerCertificateInput,
      handler: (input) =>
        run(customerCertificateInput, input, async (parsed): Promise<CertificateDetailV2> =>
          client.getCertificateDetailByCertIdentifier(parsed.customerId, parsed.certificateId)
        ),
    },
    {
      name: "getDomainInformationByCertificateId",
      description:
        "Retrieve domain verification status (GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications).",
      method: "GET",
      path: "/v2/customers/{customerId}/certificates/{certificateId}/domainVerifications",
      operationId: "getDomainInformationByCertificateId",
      inputSchema: customerCertificateInput,
      handler: (input) =>
        run(customerCertificateInput, input, async (parsed): Promise<DomainVerificationSummary[]> =>
          client.getDomainInformationByCertificateId(parsed.customerId, parsed.certificateId)
        ),
    },
    {
      name: "getDomainDetailsByDomain",
      description:
        "Retrieve detailed information for a supplied domain (GET /v2/customers/{customerId}/certificates/{certificateId}/domainVerifications/{domain}).",
      method: "GET",
      path: "/v2/customers/{customerId}/certificates/{certificateId}/domainVerifications/{domain}",
      operationId: "getDomainDetailsByDomain",
      inputSchema: z
        .object({
          customerId: customerIdSchema,
          certificateId: certificateIdSchema,
          domain: domainSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              customerId: customerIdSchema,
              certificateId: certificateIdSchema,
              domain: domainSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<DomainVerificationDetail> =>
            client.getDomainDetailsByDomain(parsed.customerId, parsed.certificateId, parsed.domain)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CertificatesClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: (): McpToolDescriptor[] =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactText(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CertificatesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CertificatesClient());

export { emptySchema };

export type { ClientOptions };
