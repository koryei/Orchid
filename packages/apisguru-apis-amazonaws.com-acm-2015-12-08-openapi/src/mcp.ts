/**
 * Semantic MCP server for AWS Certificate Manager (2015-12-08).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AcmClient,
  SERVICE_TARGET_PREFIX,
  type AddTagsToCertificateRequest,
  type DeleteCertificateRequest,
  type DescribeCertificateRequest,
  type ExportCertificateRequest,
  type GetCertificateRequest,
  type ImportCertificateRequest,
  type JsonObject,
  type ListCertificatesRequest,
  type ListTagsForCertificateRequest,
  type PutAccountConfigurationRequest,
  type RemoveTagsFromCertificateRequest,
  type RenewCertificateRequest,
  type RequestCertificateRequest,
  type ResendValidationEmailRequest,
  type UpdateCertificateOptionsRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:[\w+=/,.@-]+:acm:[\w+=/,.@-]*:[0-9]+:[\w+=,.@-]+(\/[\w+=,.@-]+)*$/)
  .describe(
    "Amazon Resource Name of an ACM certificate, e.g. arn:aws:acm:us-east-1:123456789012:certificate/12345678-1234-1234-1234-123456789012."
  );

const domainNameSchema = z
  .string()
  .min(1)
  .max(253)
  .regex(/^(\*\.)?(((?!-)[A-Za-z0-9-]{0,62}[A-Za-z0-9])\.)+((?!-)[A-Za-z0-9-]{1,62}[A-Za-z0-9])$/)
  .describe("Fully qualified domain name, e.g. www.example.com or *.example.com.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Tag key.");

const tagValueSchema = z
  .string()
  .max(256)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Tag value.");

const tagSchema = z.object({ Key: tagKeySchema, Value: tagValueSchema.optional() }).describe("A key-value tag.");

const tagListSchema = z
  .array(tagSchema)
  .min(1)
  .max(50)
  .describe("One or more tags applied to a certificate.");

const certificateBodySchema = z
  .string()
  .min(1)
  .max(32768)
  .describe("PEM-encoded certificate body.");

const certificateChainSchema = z
  .string()
  .min(1)
  .max(2097152)
  .describe("PEM-encoded certificate chain.");

const privateKeySchema = z
  .string()
  .min(1)
  .max(524288)
  .describe("PEM-encoded private key matching the certificate public key.");

const passphraseSchema = z
  .string()
  .min(4)
  .max(128)
  .describe("Passphrase that encrypts the exported private key.");

const certificateStatusSchema = z
  .enum([
    "PENDING_VALIDATION",
    "ISSUED",
    "INACTIVE",
    "EXPIRED",
    "VALIDATION_TIMED_OUT",
    "REVOKED",
    "FAILED",
  ])
  .describe("Certificate lifecycle status.");

const keyAlgorithmSchema = z
  .enum(["RSA_1024", "RSA_2048", "RSA_3072", "RSA_4096", "EC_prime256v1", "EC_secp384r1", "EC_secp521r1"])
  .describe("Algorithm of the certificate key pair; RSA_2048 is the default.");

const validationMethodSchema = z
  .enum(["EMAIL", "DNS"])
  .describe("Domain validation method; DNS is recommended.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(10000)
  .describe("Opaque pagination token returned by a previous call.");

const maxItemsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return in one page.");

const idempotencyTokenSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\w+$/)
  .describe("Customer-chosen token that distinguishes between repeated calls.");

const certificateOptionsSchema = z
  .object({
    CertificateTransparencyLoggingPreference: z
      .enum(["ENABLED", "DISABLED"])
      .optional()
      .describe("Opt in to or out of certificate transparency logging."),
  })
  .describe("Options for a certificate.");

const expiryEventsSchema = z
  .object({
    DaysBeforeExpiry: z
      .number()
      .int()
      .min(1)
      .optional()
      .describe("Days before expiry when ACM starts emitting EventBridge events."),
  })
  .describe("Expiration events configuration of an account.");

const domainValidationOptionSchema = z
  .object({ DomainName: domainNameSchema, ValidationDomain: domainNameSchema })
  .describe("Domain name and the validation domain used to send validation email.");

const filtersSchema = z
  .object({
    extendedKeyUsage: z
      .array(
        z.enum([
          "TLS_WEB_SERVER_AUTHENTICATION",
          "TLS_WEB_CLIENT_AUTHENTICATION",
          "CODE_SIGNING",
          "EMAIL_PROTECTION",
          "TIME_STAMPING",
          "OCSP_SIGNING",
          "IPSEC_END_SYSTEM",
          "IPSEC_TUNNEL",
          "IPSEC_USER",
          "ANY",
          "NONE",
          "CUSTOM",
        ])
      )
      .optional()
      .describe("Extended key usage extension values to filter by."),
    keyUsage: z
      .array(
        z.enum([
          "DIGITAL_SIGNATURE",
          "NON_REPUDIATION",
          "KEY_ENCIPHERMENT",
          "DATA_ENCIPHERMENT",
          "KEY_AGREEMENT",
          "CERTIFICATE_SIGNING",
          "CRL_SIGNING",
          "ENCIPHER_ONLY",
          "DECIPHER_ONLY",
          "ANY",
          "CUSTOM",
        ])
      )
      .optional()
      .describe("Key usage extension values to filter by."),
    keyTypes: z.array(keyAlgorithmSchema).optional().describe("Key algorithms to filter by."),
  })
  .describe("Filters applied to ListCertificates.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AcmClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AcmClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AcmClient) => Promise<unknown>;
}

let sharedClient: AcmClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AcmClient {
  if (sharedClient === null) {
    sharedClient = new AcmClient();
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
    handler: (input: unknown, client?: AcmClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

const emptyInputSchema = z.object({}).describe("This operation takes no input parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddTagsToCertificate",
    description: "Adds one or more tags to an ACM certificate.",
    method: "POST",
    path: targetPath("AddTagsToCertificate"),
    inputSchema: z.object({ CertificateArn: arnSchema, Tags: tagListSchema }),
    handler: (input, client) => client.addTagsToCertificate(input as AddTagsToCertificateRequest),
  }),
  defineTool({
    name: "DeleteCertificate",
    description: "Deletes a certificate and its associated private key.",
    method: "POST",
    path: targetPath("DeleteCertificate"),
    inputSchema: z.object({ CertificateArn: arnSchema }),
    handler: (input, client) => client.deleteCertificate(input as DeleteCertificateRequest),
  }),
  defineTool({
    name: "DescribeCertificate",
    description: "Returns detailed metadata about the specified ACM certificate.",
    method: "POST",
    path: targetPath("DescribeCertificate"),
    inputSchema: z.object({ CertificateArn: arnSchema }),
    handler: (input, client) => client.describeCertificate(input as DescribeCertificateRequest),
  }),
  defineTool({
    name: "ExportCertificate",
    description:
      "Exports a private certificate issued by a private CA, including its chain and encrypted private key.",
    method: "POST",
    path: targetPath("ExportCertificate"),
    inputSchema: z.object({ CertificateArn: arnSchema, Passphrase: passphraseSchema }),
    handler: (input, client) => client.exportCertificate(input as ExportCertificateRequest),
  }),
  defineTool({
    name: "GetAccountConfiguration",
    description: "Returns the account configuration options associated with an AWS account.",
    method: "POST",
    path: targetPath("GetAccountConfiguration"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.getAccountConfiguration(),
  }),
  defineTool({
    name: "GetCertificate",
    description: "Retrieves an Amazon-issued certificate and its certificate chain.",
    method: "POST",
    path: targetPath("GetCertificate"),
    inputSchema: z.object({ CertificateArn: arnSchema }),
    handler: (input, client) => client.getCertificate(input as GetCertificateRequest),
  }),
  defineTool({
    name: "ImportCertificate",
    description: "Imports a certificate, its private key and optional chain into ACM.",
    method: "POST",
    path: targetPath("ImportCertificate"),
    inputSchema: z.object({
      CertificateArn: arnSchema.optional().describe("Existing imported certificate to replace."),
      Certificate: certificateBodySchema,
      PrivateKey: privateKeySchema,
      CertificateChain: certificateChainSchema.optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.importCertificate(input as ImportCertificateRequest),
  }),
  defineTool({
    name: "ListCertificates",
    description: "Retrieves a list of certificate ARNs and domain names, optionally filtered.",
    method: "POST",
    path: targetPath("ListCertificates"),
    inputSchema: z.object({
      CertificateStatuses: z.array(certificateStatusSchema).optional(),
      Includes: filtersSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxItems: maxItemsSchema.optional(),
      SortBy: z.enum(["CREATED_AT"]).optional(),
      SortOrder: z.enum(["ASCENDING", "DESCENDING"]).optional(),
    }),
    handler: (input, client) => client.listCertificates(input as ListCertificatesRequest),
  }),
  defineTool({
    name: "ListTagsForCertificate",
    description: "Lists the tags that have been applied to an ACM certificate.",
    method: "POST",
    path: targetPath("ListTagsForCertificate"),
    inputSchema: z.object({ CertificateArn: arnSchema }),
    handler: (input, client) =>
      client.listTagsForCertificate(input as ListTagsForCertificateRequest),
  }),
  defineTool({
    name: "PutAccountConfiguration",
    description: "Adds or modifies account-level configurations in ACM.",
    method: "POST",
    path: targetPath("PutAccountConfiguration"),
    inputSchema: z.object({
      ExpiryEvents: expiryEventsSchema.optional(),
      IdempotencyToken: idempotencyTokenSchema,
    }),
    handler: (input, client) =>
      client.putAccountConfiguration(input as PutAccountConfigurationRequest),
  }),
  defineTool({
    name: "RemoveTagsFromCertificate",
    description: "Removes one or more tags from an ACM certificate.",
    method: "POST",
    path: targetPath("RemoveTagsFromCertificate"),
    inputSchema: z.object({ CertificateArn: arnSchema, Tags: tagListSchema }),
    handler: (input, client) =>
      client.removeTagsFromCertificate(input as RemoveTagsFromCertificateRequest),
  }),
  defineTool({
    name: "RenewCertificate",
    description: "Renews an eligible ACM certificate, currently only exported private ones.",
    method: "POST",
    path: targetPath("RenewCertificate"),
    inputSchema: z.object({ CertificateArn: arnSchema }),
    handler: (input, client) => client.renewCertificate(input as RenewCertificateRequest),
  }),
  defineTool({
    name: "RequestCertificate",
    description: "Requests an ACM certificate for a fully qualified domain name.",
    method: "POST",
    path: targetPath("RequestCertificate"),
    inputSchema: z.object({
      DomainName: domainNameSchema,
      ValidationMethod: validationMethodSchema.optional(),
      SubjectAlternativeNames: z
        .array(domainNameSchema)
        .min(1)
        .max(100)
        .optional()
        .describe("Additional FQDNs for the subject alternative name extension."),
      IdempotencyToken: idempotencyTokenSchema.optional(),
      DomainValidationOptions: z.array(domainValidationOptionSchema).min(1).max(100).optional(),
      Options: certificateOptionsSchema.optional(),
      CertificateAuthorityArn: arnSchema.optional().describe("Private CA that issues the certificate."),
      Tags: tagListSchema.optional(),
      KeyAlgorithm: keyAlgorithmSchema.optional(),
    }),
    handler: (input, client) => client.requestCertificate(input as RequestCertificateRequest),
  }),
  defineTool({
    name: "ResendValidationEmail",
    description: "Resends the email that requests domain ownership validation.",
    method: "POST",
    path: targetPath("ResendValidationEmail"),
    inputSchema: z.object({
      CertificateArn: arnSchema,
      Domain: domainNameSchema.describe("Domain name that needs to be validated."),
      ValidationDomain: domainNameSchema.describe(
        "Base validation domain used as the suffix of the validation email addresses."
      ),
    }),
    handler: (input, client) =>
      client.resendValidationEmail(input as ResendValidationEmailRequest),
  }),
  defineTool({
    name: "UpdateCertificateOptions",
    description: "Updates the options of a certificate, such as transparency logging.",
    method: "POST",
    path: targetPath("UpdateCertificateOptions"),
    inputSchema: z.object({ CertificateArn: arnSchema, Options: certificateOptionsSchema }),
    handler: (input, client) =>
      client.updateCertificateOptions(input as UpdateCertificateOptionsRequest),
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
  client?: AcmClient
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
