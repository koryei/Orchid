/**
 * Semantic MCP server for the AWS Certificate Manager Private Certificate
 * Authority API (2017-08-22).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool table is generated from `SDK_ENDPOINTS` and a compact per-operation
 * field table, so the MCP surface can never drift from the SDK surface.
 */
import { z } from "zod";
import {
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
  operationPath,
  type AccountId,
  type AcmPcaClient,
  type Arn,
  type CertificateAuthorityConfiguration,
  type JsonObject,
} from "./client";
import {
  accountIdSchema,
  actionListSchema,
  apiPassthroughSchema,
  arnSchema,
  auditReportIdSchema,
  caStatusSchema,
  certificateAuthorityConfigurationSchema,
  certificateSerialSchema,
  idempotencyTokenSchema,
  maxResultsSchema,
  nextTokenSchema,
  pemSchema,
  policySchema,
  principalSchema,
  revocationConfigurationSchema,
  revocationReasonSchema,
  s3BucketNameSchema,
  signingAlgorithmSchema,
  tagListSchema,
  validitySchema,
} from "./schemas";
import { sanitizeJson } from "./safety";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AcmPcaClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AcmPcaClient) => Promise<unknown>;
}

const arn = arnSchema;
const optionalArn = arnSchema.optional();
const nextToken = nextTokenSchema.optional();
const maxResults = maxResultsSchema.optional();
const tags = tagListSchema;

/** Field grammar of the tool table: a schema, or one marked optional. */
type Field = z.ZodTypeAny | { readonly schema: z.ZodTypeAny; readonly optional: true };

function field(schema: z.ZodTypeAny): Field {
  return schema;
}

function optional(schema: z.ZodTypeAny): Field {
  return { schema, optional: true };
}

/** One row of the tool table: description plus ordered input fields. */
interface ToolRow {
  readonly description: string;
  readonly fields: ReadonlyArray<readonly [string, Field]>;
}

const enumOf = (...values: [string, ...string[]]): z.ZodTypeAny => z.enum(values);
const integer = z.number().int();

const TOOL_ROWS: Record<string, ToolRow> = {
  CreateCertificateAuthority: {
    description: "Creates a root or subordinate private certificate authority (CA).",
    fields: [
      ["CertificateAuthorityConfiguration", field(certificateAuthorityConfigurationSchema)],
      ["CertificateAuthorityType", field(enumOf("ROOT", "SUBORDINATE"))],
      ["RevocationConfiguration", optional(revocationConfigurationSchema)],
      ["IdempotencyToken", optional(idempotencyTokenSchema)],
      [
        "KeyStorageSecurityStandard",
        optional(enumOf("FIPS_140_2_LEVEL_2_OR_HIGHER", "FIPS_140_2_LEVEL_3_OR_HIGHER")),
      ],
      ["Tags", optional(tags)],
      ["UsageMode", optional(enumOf("GENERAL_PURPOSE", "SHORT_LIVED_CERTIFICATE"))],
    ],
  },
  CreateCertificateAuthorityAuditReport: {
    description: "Creates an audit report that lists every use of the CA private key.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["S3BucketName", field(s3BucketNameSchema)],
      ["AuditReportResponseFormat", field(enumOf("JSON", "CSV"))],
    ],
  },
  CreatePermission: {
    description: "Grants one or more permissions on a private CA to a service principal.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["Principal", field(principalSchema)],
      ["SourceAccount", optional(accountIdSchema)],
      ["Actions", field(actionListSchema)],
    ],
  },
  DeleteCertificateAuthority: {
    description: "Deletes a private CA after it has been disabled.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["PermanentDeletionTimeInDays", optional(integer.min(7).max(30))],
    ],
  },
  DeletePermission: {
    description: "Revokes permissions on a private CA granted to the ACM service principal.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["Principal", field(principalSchema)],
      ["SourceAccount", optional(accountIdSchema)],
    ],
  },
  DeletePolicy: {
    description: "Deletes the resource-based policy attached to a private CA.",
    fields: [["ResourceArn", field(arn)]],
  },
  DescribeCertificateAuthority: {
    description: "Lists information about your private CA or one shared with you.",
    fields: [["CertificateAuthorityArn", field(arn)]],
  },
  DescribeCertificateAuthorityAuditReport: {
    description: "Lists information about a specific audit report.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["AuditReportId", field(auditReportIdSchema)],
    ],
  },
  GetCertificate: {
    description: "Retrieves a certificate issued by your private CA.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["CertificateArn", field(arn)],
    ],
  },
  GetCertificateAuthorityCertificate: {
    description: "Retrieves the certificate and certificate chain of your private CA.",
    fields: [["CertificateAuthorityArn", field(arn)]],
  },
  GetCertificateAuthorityCsr: {
    description: "Retrieves the certificate signing request (CSR) for your private CA.",
    fields: [["CertificateAuthorityArn", field(arn)]],
  },
  GetPolicy: {
    description: "Retrieves the resource-based policy attached to a private CA.",
    fields: [["ResourceArn", field(arn)]],
  },
  ImportCertificateAuthorityCertificate: {
    description: "Imports a signed private CA certificate into ACM Private CA.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["Certificate", field(pemSchema)],
      ["CertificateChain", optional(z.string().max(2097152))],
    ],
  },
  IssueCertificate: {
    description: "Uses your private CA to issue a certificate and returns its ARN.",
    fields: [
      ["ApiPassthrough", optional(apiPassthroughSchema)],
      ["CertificateAuthorityArn", field(arn)],
      ["Csr", field(pemSchema)],
      ["SigningAlgorithm", field(signingAlgorithmSchema)],
      ["TemplateArn", optionalArn],
      ["Validity", field(validitySchema)],
      ["ValidityNotBefore", optional(validitySchema)],
      ["IdempotencyToken", optional(idempotencyTokenSchema)],
    ],
  },
  ListCertificateAuthorities: {
    description: "Lists the private certificate authorities that you created.",
    fields: [
      ["NextToken", nextToken],
      ["MaxResults", maxResults],
      ["ResourceOwner", optional(enumOf("SELF", "OTHER_ACCOUNTS"))],
    ],
  },
  ListPermissions: {
    description: "Lists all permissions on a private CA granted to the ACM service principal.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["NextToken", nextToken],
      ["MaxResults", maxResults],
    ],
  },
  ListTags: {
    description: "Lists the tags associated with your private CA.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["NextToken", nextToken],
      ["MaxResults", maxResults],
    ],
  },
  PutPolicy: {
    description: "Attaches a resource-based policy to a private CA.",
    fields: [
      ["ResourceArn", field(arn)],
      ["Policy", field(policySchema)],
    ],
  },
  RestoreCertificateAuthority: {
    description: "Restores a certificate authority that is in the DELETED state.",
    fields: [["CertificateAuthorityArn", field(arn)]],
  },
  RevokeCertificate: {
    description: "Revokes a certificate that was issued by ACM Private CA.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["CertificateSerial", field(certificateSerialSchema)],
      ["RevocationReason", field(revocationReasonSchema)],
    ],
  },
  TagCertificateAuthority: {
    description: "Adds one or more tags to your private CA.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["Tags", field(tags)],
    ],
  },
  UntagCertificateAuthority: {
    description: "Removes one or more tags from your private CA.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["Tags", field(tags)],
    ],
  },
  UpdateCertificateAuthority: {
    description: "Updates the status or revocation configuration of a private CA.",
    fields: [
      ["CertificateAuthorityArn", field(arn)],
      ["RevocationConfiguration", optional(revocationConfigurationSchema)],
      ["Status", optional(caStatusSchema)],
    ],
  },
};

let sharedClient: AcmPcaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AcmPcaClient {
  if (sharedClient === null) {
    sharedClient = createClient();
  }
  return sharedClient;
}

/** Builds the strict Zod object schema for one row of the tool table. */
function inputSchemaFor(row: ToolRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [name, spec] of row.fields) {
    shape[name] = spec instanceof z.ZodType ? spec : spec.schema.optional();
  }
  return z.object(shape);
}

/**
 * Strips prototype-mutating keys and bounds the payload before validation, so
 * a schema never inspects an attacker-controlled deep or oversized document.
 */
function prepareInput(input: unknown): unknown {
  try {
    return sanitizeJson(input);
  } catch {
    return {};
  }
}

function defineTool(operationId: string, path: string): McpTool {
  const row = TOOL_ROWS[operationId];
  if (row === undefined) {
    throw new Error(`Missing tool row for ${operationId}`);
  }
  const inputSchema = inputSchemaFor(row);
  return {
    name: operationId,
    description: row.description,
    method: "POST",
    path,
    inputSchema,
    handler: (input: unknown, client?: AcmPcaClient): Promise<unknown> => {
      const parsed = inputSchema.parse(prepareInput(input)) as JsonObject;
      return (client ?? getSharedClient()).request(operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) =>
  defineTool(endpoint.operationId, endpoint.path)
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AcmPcaClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error("Unknown MCP tool");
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

/** Canonical request path for an AWS JSON 1.1 operation. */
export function operationRoute(operationId: string): string {
  return operationPath(operationId);
}

/** Service target prefix of this API, re-exported for consumers. */
export const TARGET_PREFIX = SERVICE_TARGET_PREFIX;

/** Re-exported for consumers that build typed request payloads. */
export type { AccountId, Arn, CertificateAuthorityConfiguration };
