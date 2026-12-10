import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateContract,
  type CertificateCreateOrUpdateParameters,
  type CertificateListQuery,
  type ClientOptions,
  type ServiceScope,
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

/** Semantic MCP server exposing every operation of the certificate API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-23";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_PATH = `${SERVICE_PATH}/{certificateId}`;

const scopeShape = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to client)"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const certificateIdField = z
  .string()
  .min(1)
  .describe("Certificate identifier (ARM resource name or /certificates/<name>)");

const scopeSchema = z.object(scopeShape).strict();

const listSchema = z
  .object({
    ...scopeShape,
    $filter: z.string().min(1).optional().describe("OData filter on name, subject, thumbprint, expirationDate"),
    $top: z.number().int().positive().optional().describe("Maximum number of entries to return"),
    $skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
    isKeyVaultRefreshFailed: z
      .boolean()
      .optional()
      .describe("When true only certificates whose Key Vault refresh failed are returned"),
  })
  .strict();

const certificateSchema = z.object({ ...scopeShape, certificateId: certificateIdField }).strict();

const keyVaultSchema = z
  .object({
    secretIdentifier: z.string().min(1).optional().describe("Key Vault secret identifier of the certificate"),
    identityClientId: z.string().min(1).optional().describe("Managed identity client id used to read the secret"),
  })
  .strict();

const createSchema = z
  .object({
    ...scopeShape,
    certificateId: certificateIdField,
    data: z.string().min(1).describe("Base64 encoded certificate data"),
    password: z.string().min(1).optional().describe("Password protecting the certificate"),
    keyVault: keyVaultSchema.optional().describe("Key Vault reference instead of inline data"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...scopeShape,
    certificateId: certificateIdField,
    ifMatch: z.string().min(1).describe("ETag of the entity to delete"),
  })
  .strict();

const refreshSchema = certificateSchema;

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

function toScope(input: {
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}): ServiceScope {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "certificate_list_by_service",
      description:
        "Lists a collection of all certificates in the specified API Management service instance (GET .../certificates).",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "Certificate_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) => {
          const query: CertificateListQuery = {
            $filter: parsed.$filter,
            $top: parsed.$top,
            $skip: parsed.$skip,
            isKeyVaultRefreshFailed: parsed.isKeyVaultRefreshFailed,
          };
          return client.listCertificates(toScope(parsed), query);
        }),
    },
    {
      name: "certificate_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the certificate specified by its identifier (HEAD .../certificates/{certificateId}).",
      method: "HEAD",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_GetEntityTag",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(certificateSchema, input, async (parsed): Promise<{ etag: string }> => ({
          etag: await client.getCertificateEntityTag(toScope(parsed), parsed.certificateId),
        })),
    },
    {
      name: "certificate_get",
      description:
        "Gets the details of the certificate specified by its identifier (GET .../certificates/{certificateId}).",
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Get",
      inputSchema: certificateSchema,
      handler: (input) =>
        run(certificateSchema, input, async (parsed): Promise<CertificateContract> =>
          client.getCertificate(toScope(parsed), parsed.certificateId)
        ),
    },
    {
      name: "certificate_create_or_update",
      description:
        "Creates or updates the certificate used for authentication with the backend (PUT .../certificates/{certificateId}).",
      method: "PUT",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<CertificateContract> => {
          const parameters: CertificateCreateOrUpdateParameters = {
            properties: {
              data: parsed.data,
              password: parsed.password,
              keyVault: parsed.keyVault,
            },
          };
          return client.createOrUpdateCertificate(
            toScope(parsed),
            parsed.certificateId,
            parameters,
            parsed.ifMatch
          );
        }),
    },
    {
      name: "certificate_delete",
      description:
        "Deletes the specified certificate (DELETE .../certificates/{certificateId}).",
      method: "DELETE",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteCertificate(toScope(parsed), parsed.certificateId, parsed.ifMatch);
          return { deleted: true };
        }),
    },
    {
      name: "certificate_refresh_secret",
      description:
        "Refreshes the certificate from Key Vault (POST .../certificates/{certificateId}/refreshSecret).",
      method: "POST",
      path: `${CERTIFICATE_PATH}/refreshSecret`,
      operationId: "Certificate_RefreshSecret",
      inputSchema: refreshSchema,
      handler: (input) =>
        run(refreshSchema, input, async (parsed): Promise<CertificateContract> =>
          client.refreshCertificateSecret(toScope(parsed), parsed.certificateId)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Helper re-exported so tools can validate scope-only payloads. */
export const MCP_SCOPE_SCHEMA = scopeSchema;

export type { ClientOptions, ServiceScope };
