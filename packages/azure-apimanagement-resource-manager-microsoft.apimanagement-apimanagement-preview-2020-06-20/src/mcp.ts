import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type CertificateContract,
  type CertificateCreateOrUpdateParameters,
  type ClientOptions,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the Azure API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-20";
const SERVER_VERSION = "2020-06-01-preview";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9-]+$/)
  .describe("Azure subscription id (GUID)");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[A-Za-z0-9._()-]+$/)
  .describe("Azure resource group name");
const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("API Management service instance name");
const certificateIdSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("Certificate identifier");
const apiVersionSchema = z.string().min(1).optional().describe("api-version override (default 2020-06-01-preview)");

const certificateTarget = {
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  certificateId: certificateIdSchema,
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const keyVaultSchema = z
  .object({
    secretIdentifier: z.string().min(1).max(2048).optional(),
    identityClientId: z.string().min(1).optional(),
  })
  .strict();

const listSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    subscriptionId: subscriptionIdSchema,
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().max(1000).optional().describe("Page size ($top)"),
    skip: z.number().int().nonnegative().optional().describe("Offset ($skip)"),
    isKeyVaultRefreshFailed: z.boolean().optional().describe("Only certificates that failed Key Vault refresh"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const targetSchema = z.object(certificateTarget).strict();

const createOrUpdateSchema = z
  .object({
    ...certificateTarget,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
    properties: z
      .object({
        data: z.string().min(1).max(4096).optional().describe("Base64 certificate payload"),
        password: z.string().max(512).optional().describe("Certificate password"),
        keyVault: keyVaultSchema.optional(),
      })
      .strict(),
  })
  .strict();

const deleteSchema = z
  .object({
    ...certificateTarget,
    ifMatch: z.string().min(1).describe("ETag of the entity to delete (required If-Match)"),
  })
  .strict();

const refreshSchema = z.object(certificateTarget).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(`Invalid input: ${parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")}`)
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "certificate_list_by_service",
      description:
        "Lists a collection of all certificates in the specified API Management service instance (GET .../certificates), with OData filtering and paging.",
      method: "GET",
      path: SDK_ENDPOINTS[0]!.path,
      operationId: SDK_ENDPOINTS[0]!.operationId,
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
          client.certificateListByService({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            isKeyVaultRefreshFailed: parsed.isKeyVaultRefreshFailed,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificate_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the certificate specified by its identifier (HEAD .../certificates/{certificateId}).",
      method: "HEAD",
      path: SDK_ENDPOINTS[1]!.path,
      operationId: SDK_ENDPOINTS[1]!.operationId,
      inputSchema: targetSchema,
      handler: (input) =>
        run(targetSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.certificateGetEntityTag({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificate_get",
      description:
        "Gets the details of the certificate specified by its identifier (GET .../certificates/{certificateId}).",
      method: "GET",
      path: SDK_ENDPOINTS[2]!.path,
      operationId: SDK_ENDPOINTS[2]!.operationId,
      inputSchema: targetSchema,
      handler: (input) =>
        run(targetSchema, input, async (parsed): Promise<CertificateContract> =>
          client.certificateGet({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "certificate_create_or_update",
      description:
        "Creates or updates the certificate used for backend authentication (PUT .../certificates/{certificateId}).",
      method: "PUT",
      path: SDK_ENDPOINTS[3]!.path,
      operationId: SDK_ENDPOINTS[3]!.operationId,
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<CertificateContract> => {
          const body: CertificateCreateOrUpdateParameters = {
            properties: {
              data: parsed.properties.data,
              password: parsed.properties.password,
              keyVault: parsed.properties.keyVault,
            },
          };
          return client.certificateCreateOrUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            body,
            ifMatch: parsed.ifMatch,
          });
        }),
    },
    {
      name: "certificate_delete",
      description:
        "Deletes the specific certificate (DELETE .../certificates/{certificateId}); requires the current If-Match ETag.",
      method: "DELETE",
      path: SDK_ENDPOINTS[4]!.path,
      operationId: SDK_ENDPOINTS[4]!.operationId,
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.certificateDelete({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
          });
          return "deleted";
        }),
    },
    {
      name: "certificate_refresh_secret",
      description:
        "Refreshes the certificate secret from Key Vault (POST .../certificates/{certificateId}/refreshSecret).",
      method: "POST",
      path: SDK_ENDPOINTS[5]!.path,
      operationId: SDK_ENDPOINTS[5]!.operationId,
      inputSchema: refreshSchema,
      handler: (input) =>
        run(refreshSchema, input, async (parsed): Promise<CertificateContract> =>
          client.certificateRefreshSecret({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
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

export type { ClientOptions };
