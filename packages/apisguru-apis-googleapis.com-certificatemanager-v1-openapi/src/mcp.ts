import { z } from "zod";
import {
  ApiError,
  CertificateManagerClient,
  type Certificate,
  type CertificateIssuanceConfig,
  type CertificateMap,
  type CertificateMapEntry,
  type DnsAuthorization,
  type Empty,
  type GlobalParams,
  type ListParams,
  type Operation,
  type TrustConfig,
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

/** Semantic MCP server exposing every operation of the Certificate Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-certificatemanager-v1-openapi";
const SERVER_VERSION = "0.0.1";

const globalFields = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for server-side applications."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol for media."),
};

const listFields = {
  filter: z.string().optional().describe("Filter expression for the results."),
  orderBy: z.string().optional().describe("Field names used to order results, with optional ' desc' suffix."),
  pageSize: z.number().int().min(0).optional().describe("Maximum number of results to return."),
  pageToken: z.string().optional().describe("Continuation token from a previous response."),
};

const GLOBAL_KEYS = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "uploadType",
  "upload_protocol",
] as const;

const LIST_KEYS = ["filter", "orderBy", "pageSize", "pageToken"] as const;

const trustAnchorSchema = z
  .object({ pemCertificate: z.string().optional().describe("PEM root certificate of the PKI.") })
  .strict();

const intermediateCaSchema = z
  .object({ pemCertificate: z.string().optional().describe("PEM intermediate certificate.") })
  .strict();

const trustStoreSchema = z
  .object({
    trustAnchors: z.array(trustAnchorSchema).optional().describe("Trust anchors used during validation."),
    intermediateCas: z.array(intermediateCaSchema).optional().describe("Intermediate CAs for path building."),
  })
  .strict();

const trustConfigSchema = z
  .object({
    name: z.string().optional().describe("A user-defined name of the trust config."),
    description: z.string().optional().describe("Text description of the TrustConfig."),
    etag: z.string().optional().describe("Server-computed checksum for optimistic concurrency."),
    labels: z.record(z.string()).optional().describe("Labels associated with a TrustConfig."),
    trustStores: z.array(trustStoreSchema).optional().describe("Trust stores to validate against."),
    createTime: z.string().optional().describe("Output only. Creation timestamp."),
    updateTime: z.string().optional().describe("Output only. Update timestamp."),
  })
  .strict();

const certificateMapSchema = z
  .object({
    name: z.string().optional().describe("A user-defined name of the Certificate Map."),
    description: z.string().optional().describe("Text description of the certificate map."),
    labels: z.record(z.string()).optional().describe("Labels associated with a Certificate Map."),
  })
  .strict();

const certificateMapEntrySchema = z
  .object({
    name: z.string().optional().describe("A user-defined name of the Certificate Map Entry."),
    description: z.string().optional().describe("Text description of the certificate map entry."),
    hostname: z.string().optional().describe("Hostname or wildcard hostname expression."),
    certificates: z.array(z.string()).optional().describe("Certificate resource names serving this entry."),
    labels: z.record(z.string()).optional().describe("Labels associated with a Certificate Map Entry."),
    matcher: z.enum(["MATCHER_UNSPECIFIED", "PRIMARY"]).optional().describe("A predefined matcher."),
  })
  .strict();

const managedCertificateSchema = z
  .object({
    domains: z.array(z.string()).optional().describe("Domains for which a managed certificate is generated."),
    dnsAuthorizations: z.array(z.string()).optional().describe("Authorizations used for domain authorization."),
    issuanceConfig: z.string().optional().describe("CertificateIssuanceConfig resource name."),
  })
  .strict();

const selfManagedCertificateSchema = z
  .object({
    pemCertificate: z.string().optional().describe("PEM-encoded certificate chain."),
    pemPrivateKey: z.string().optional().describe("PEM-encoded private key of the leaf certificate."),
  })
  .strict();

const certificateSchema = z
  .object({
    name: z.string().optional().describe("A user-defined name of the certificate."),
    description: z.string().optional().describe("Text description of a certificate."),
    scope: z.enum(["DEFAULT", "EDGE_CACHE", "ALL_REGIONS"]).optional().describe("Immutable. Scope of the certificate."),
    labels: z.record(z.string()).optional().describe("Labels associated with a Certificate."),
    managed: managedCertificateSchema.optional().describe("Managed certificate configuration and state."),
    selfManaged: selfManagedCertificateSchema.optional().describe("Self-managed certificate data."),
  })
  .strict();

const certificateAuthorityServiceConfigSchema = z
  .object({ caPool: z.string().optional().describe("CA pool resource used to issue a certificate.") })
  .strict();

const certificateIssuanceConfigSchema = z
  .object({
    name: z.string().optional().describe("A user-defined name of the certificate issuance config."),
    description: z.string().optional().describe("Text description of the issuance config."),
    labels: z.record(z.string()).optional().describe("Labels associated with a CertificateIssuanceConfig."),
    lifetime: z.string().optional().describe("Workload certificate lifetime (google-duration)."),
    rotationWindowPercentage: z.number().int().min(1).max(99).optional().describe("Renewal window percentage."),
    keyAlgorithm: z
      .enum(["KEY_ALGORITHM_UNSPECIFIED", "RSA_2048", "ECDSA_P256"])
      .optional()
      .describe("Key algorithm for the private key."),
    certificateAuthorityConfig: z
      .object({ certificateAuthorityServiceConfig: certificateAuthorityServiceConfigSchema.optional() })
      .strict()
      .optional()
      .describe("The CA that issues the workload certificate."),
  })
  .strict();

const dnsAuthorizationSchema = z
  .object({
    name: z.string().optional().describe("A user-defined name of the dns authorization."),
    description: z.string().optional().describe("Text description of the DnsAuthorization."),
    domain: z.string().optional().describe("Immutable. Domain being authorized."),
    type: z
      .enum(["TYPE_UNSPECIFIED", "FIXED_RECORD", "PER_PROJECT_RECORD"])
      .optional()
      .describe("Immutable. Type of DnsAuthorization."),
    labels: z.record(z.string()).optional().describe("Labels associated with a DnsAuthorization."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

const resourceName = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/my-project/locations/global/trustConfigs/my-config.");

function pick(source: object, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const value = (source as Record<string, unknown>)[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function globalQuery(parsed: object): GlobalParams {
  return pick(parsed, GLOBAL_KEYS) as GlobalParams;
}

function listQuery(parsed: object): ListParams {
  return pick(parsed, [...LIST_KEYS, ...GLOBAL_KEYS]) as ListParams;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CertificateManagerClient): readonly McpTool[] {
  const deleteTrustConfigSchema = z
    .object({
      name: resourceName,
      etag: z.string().optional().describe("Current etag of the TrustConfig."),
      ...globalFields,
    })
    .strict();
  const getTrustConfigSchema = z.object({ name: resourceName, ...globalFields }).strict();
  const patchTrustConfigSchema = z
    .object({
      name: resourceName,
      updateMask: z.string().optional().describe("Field mask applied to the TrustConfig."),
      trustConfig: trustConfigSchema,
      ...globalFields,
    })
    .strict();
  const listLocationsSchema = z
    .object({
      name: resourceName,
      filter: z.string().optional().describe("Filter to narrow down results."),
      pageSize: z.number().int().optional().describe("Maximum number of results to return."),
      pageToken: z.string().optional().describe("Continuation token from a previous response."),
      ...globalFields,
    })
    .strict();
  const listOperationsSchema = z.object({ name: resourceName, ...listFields, ...globalFields }).strict();
  const cancelOperationSchema = z
    .object({ name: resourceName, body: z.record(z.unknown()).optional(), ...globalFields })
    .strict();
  const listIssuanceSchema = z.object({ parent: resourceName, ...listFields, ...globalFields }).strict();
  const createIssuanceSchema = z
    .object({
      parent: resourceName,
      certificateIssuanceConfigId: z.string().optional().describe("User-provided name of the certificate config."),
      certificateIssuanceConfig: certificateIssuanceConfigSchema,
      ...globalFields,
    })
    .strict();
  const listMapEntriesSchema = z.object({ parent: resourceName, ...listFields, ...globalFields }).strict();
  const createMapEntrySchema = z
    .object({
      parent: resourceName,
      certificateMapEntryId: z.string().optional().describe("User-provided name of the certificate map entry."),
      certificateMapEntry: certificateMapEntrySchema,
      ...globalFields,
    })
    .strict();
  const listMapsSchema = z.object({ parent: resourceName, ...listFields, ...globalFields }).strict();
  const createMapSchema = z
    .object({
      parent: resourceName,
      certificateMapId: z.string().optional().describe("User-provided name of the certificate map."),
      certificateMap: certificateMapSchema,
      ...globalFields,
    })
    .strict();
  const listCertificatesSchema = z.object({ parent: resourceName, ...listFields, ...globalFields }).strict();
  const createCertificateSchema = z
    .object({
      parent: resourceName,
      certificateId: z.string().optional().describe("User-provided name of the certificate."),
      certificate: certificateSchema,
      ...globalFields,
    })
    .strict();
  const listDnsSchema = z.object({ parent: resourceName, ...listFields, ...globalFields }).strict();
  const createDnsSchema = z
    .object({
      parent: resourceName,
      dnsAuthorizationId: z.string().optional().describe("User-provided name of the dns authorization."),
      dnsAuthorization: dnsAuthorizationSchema,
      ...globalFields,
    })
    .strict();
  const listTrustSchema = z.object({ parent: resourceName, ...listFields, ...globalFields }).strict();
  const createTrustSchema = z
    .object({
      parent: resourceName,
      trustConfigId: z.string().optional().describe("User-provided name of the TrustConfig."),
      trustConfig: trustConfigSchema,
      ...globalFields,
    })
    .strict();

  return [
    {
      name: "trust_configs_delete",
      description: "Deletes a single TrustConfig (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "certificatemanager.projects.locations.trustConfigs.delete",
      inputSchema: deleteTrustConfigSchema,
      handler: (input) =>
        run(
          deleteTrustConfigSchema,
          input,
          async (parsed): Promise<Operation> =>
            client.deleteTrustConfig(parsed.name, { etag: parsed.etag, ...globalQuery(parsed) }, {})
        ),
    },
    {
      name: "trust_configs_get",
      description: "Gets details of a single TrustConfig (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "certificatemanager.projects.locations.trustConfigs.get",
      inputSchema: getTrustConfigSchema,
      handler: (input) =>
        run(getTrustConfigSchema, input, async (parsed): Promise<TrustConfig> =>
          client.getTrustConfig(parsed.name, globalQuery(parsed))
        ),
    },
    {
      name: "trust_configs_patch",
      description: "Updates a TrustConfig (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "certificatemanager.projects.locations.trustConfigs.patch",
      inputSchema: patchTrustConfigSchema,
      handler: (input) =>
        run(patchTrustConfigSchema, input, async (parsed): Promise<Operation> =>
          client.patchTrustConfig(parsed.name, parsed.trustConfig as TrustConfig, {
            updateMask: parsed.updateMask,
            ...globalQuery(parsed),
          })
        ),
    },
    {
      name: "locations_list",
      description: "Lists information about the supported locations for this service (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "certificatemanager.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) =>
          client.listLocations(parsed.name, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...globalQuery(parsed),
          })
        ),
    },
    {
      name: "operations_list",
      description: "Lists operations that match the specified filter (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "certificatemanager.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) => client.listOperations(parsed.name, listQuery(parsed))),
    },
    {
      name: "operations_cancel",
      description: "Starts asynchronous cancellation on a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "certificatemanager.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed): Promise<Empty> =>
          client.cancelOperation(parsed.name, parsed.body ?? {}, globalQuery(parsed))
        ),
    },
    {
      name: "certificate_issuance_configs_list",
      description:
        "Lists CertificateIssuanceConfigs in a given project and location (GET /v1/{parent}/certificateIssuanceConfigs).",
      method: "GET",
      path: "/v1/{parent}/certificateIssuanceConfigs",
      operationId: "certificatemanager.projects.locations.certificateIssuanceConfigs.list",
      inputSchema: listIssuanceSchema,
      handler: (input) =>
        run(listIssuanceSchema, input, async (parsed) =>
          client.listCertificateIssuanceConfigs(parsed.parent, listQuery(parsed))
        ),
    },
    {
      name: "certificate_issuance_configs_create",
      description: "Creates a new CertificateIssuanceConfig (POST /v1/{parent}/certificateIssuanceConfigs).",
      method: "POST",
      path: "/v1/{parent}/certificateIssuanceConfigs",
      operationId: "certificatemanager.projects.locations.certificateIssuanceConfigs.create",
      inputSchema: createIssuanceSchema,
      handler: (input) =>
        run(createIssuanceSchema, input, async (parsed): Promise<Operation> =>
          client.createCertificateIssuanceConfig(
            parsed.parent,
            parsed.certificateIssuanceConfig as CertificateIssuanceConfig,
            { certificateIssuanceConfigId: parsed.certificateIssuanceConfigId, ...globalQuery(parsed) }
          )
        ),
    },
    {
      name: "certificate_map_entries_list",
      description:
        "Lists CertificateMapEntries in a given project and location (GET /v1/{parent}/certificateMapEntries).",
      method: "GET",
      path: "/v1/{parent}/certificateMapEntries",
      operationId: "certificatemanager.projects.locations.certificateMaps.certificateMapEntries.list",
      inputSchema: listMapEntriesSchema,
      handler: (input) =>
        run(listMapEntriesSchema, input, async (parsed) =>
          client.listCertificateMapEntries(parsed.parent, listQuery(parsed))
        ),
    },
    {
      name: "certificate_map_entries_create",
      description: "Creates a new CertificateMapEntry (POST /v1/{parent}/certificateMapEntries).",
      method: "POST",
      path: "/v1/{parent}/certificateMapEntries",
      operationId: "certificatemanager.projects.locations.certificateMaps.certificateMapEntries.create",
      inputSchema: createMapEntrySchema,
      handler: (input) =>
        run(createMapEntrySchema, input, async (parsed): Promise<Operation> =>
          client.createCertificateMapEntry(parsed.parent, parsed.certificateMapEntry as CertificateMapEntry, {
            certificateMapEntryId: parsed.certificateMapEntryId,
            ...globalQuery(parsed),
          })
        ),
    },
    {
      name: "certificate_maps_list",
      description: "Lists CertificateMaps in a given project and location (GET /v1/{parent}/certificateMaps).",
      method: "GET",
      path: "/v1/{parent}/certificateMaps",
      operationId: "certificatemanager.projects.locations.certificateMaps.list",
      inputSchema: listMapsSchema,
      handler: (input) =>
        run(listMapsSchema, input, async (parsed) => client.listCertificateMaps(parsed.parent, listQuery(parsed))),
    },
    {
      name: "certificate_maps_create",
      description: "Creates a new CertificateMap (POST /v1/{parent}/certificateMaps).",
      method: "POST",
      path: "/v1/{parent}/certificateMaps",
      operationId: "certificatemanager.projects.locations.certificateMaps.create",
      inputSchema: createMapSchema,
      handler: (input) =>
        run(createMapSchema, input, async (parsed): Promise<Operation> =>
          client.createCertificateMap(parsed.parent, parsed.certificateMap as CertificateMap, {
            certificateMapId: parsed.certificateMapId,
            ...globalQuery(parsed),
          })
        ),
    },
    {
      name: "certificates_list",
      description: "Lists Certificates in a given project and location (GET /v1/{parent}/certificates).",
      method: "GET",
      path: "/v1/{parent}/certificates",
      operationId: "certificatemanager.projects.locations.certificates.list",
      inputSchema: listCertificatesSchema,
      handler: (input) =>
        run(listCertificatesSchema, input, async (parsed) => client.listCertificates(parsed.parent, listQuery(parsed))),
    },
    {
      name: "certificates_create",
      description: "Creates a new Certificate (POST /v1/{parent}/certificates).",
      method: "POST",
      path: "/v1/{parent}/certificates",
      operationId: "certificatemanager.projects.locations.certificates.create",
      inputSchema: createCertificateSchema,
      handler: (input) =>
        run(createCertificateSchema, input, async (parsed): Promise<Operation> =>
          client.createCertificate(parsed.parent, parsed.certificate as Certificate, {
            certificateId: parsed.certificateId,
            ...globalQuery(parsed),
          })
        ),
    },
    {
      name: "dns_authorizations_list",
      description: "Lists DnsAuthorizations in a given project and location (GET /v1/{parent}/dnsAuthorizations).",
      method: "GET",
      path: "/v1/{parent}/dnsAuthorizations",
      operationId: "certificatemanager.projects.locations.dnsAuthorizations.list",
      inputSchema: listDnsSchema,
      handler: (input) =>
        run(listDnsSchema, input, async (parsed) => client.listDnsAuthorizations(parsed.parent, listQuery(parsed))),
    },
    {
      name: "dns_authorizations_create",
      description: "Creates a new DnsAuthorization (POST /v1/{parent}/dnsAuthorizations).",
      method: "POST",
      path: "/v1/{parent}/dnsAuthorizations",
      operationId: "certificatemanager.projects.locations.dnsAuthorizations.create",
      inputSchema: createDnsSchema,
      handler: (input) =>
        run(createDnsSchema, input, async (parsed): Promise<Operation> =>
          client.createDnsAuthorization(parsed.parent, parsed.dnsAuthorization as DnsAuthorization, {
            dnsAuthorizationId: parsed.dnsAuthorizationId,
            ...globalQuery(parsed),
          })
        ),
    },
    {
      name: "trust_configs_list",
      description: "Lists TrustConfigs in a given project and location (GET /v1/{parent}/trustConfigs).",
      method: "GET",
      path: "/v1/{parent}/trustConfigs",
      operationId: "certificatemanager.projects.locations.trustConfigs.list",
      inputSchema: listTrustSchema,
      handler: (input) =>
        run(listTrustSchema, input, async (parsed) => client.listTrustConfigs(parsed.parent, listQuery(parsed))),
    },
    {
      name: "trust_configs_create",
      description: "Creates a new TrustConfig (POST /v1/{parent}/trustConfigs).",
      method: "POST",
      path: "/v1/{parent}/trustConfigs",
      operationId: "certificatemanager.projects.locations.trustConfigs.create",
      inputSchema: createTrustSchema,
      handler: (input) =>
        run(createTrustSchema, input, async (parsed): Promise<Operation> =>
          client.createTrustConfig(parsed.parent, parsed.trustConfig as TrustConfig, {
            trustConfigId: parsed.trustConfigId,
            ...globalQuery(parsed),
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CertificateManagerClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CertificateManagerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CertificateManagerClient());
