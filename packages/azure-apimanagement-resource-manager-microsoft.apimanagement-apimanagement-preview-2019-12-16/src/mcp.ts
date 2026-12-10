import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateContract,
  type CertificateCollection,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure API Management Certificate API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-16";
const SERVER_VERSION = "2019-12-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const CERTIFICATE_PATH = `${SERVICE_PATH}/certificates`;
const CERTIFICATE_ITEM_PATH = `${CERTIFICATE_PATH}/{certificateId}`;

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .optional()
    .describe("Azure subscription id; falls back to the client default when omitted"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const listSchema = z
  .object({
    ...scopeShape,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. \"name eq 'myCert'\" or \"subject eq 'CN=api'\" "),
    top: z.number().int().positive().max(500).optional().describe("Maximum number of items to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of items to skip"),
  })
  .strict();

const itemSchema = z
  .object({
    ...scopeShape,
    certificateId: z.string().min(1).describe("Certificate identifier"),
  })
  .strict();

const createSchema = z
  .object({
    ...scopeShape,
    certificateId: z.string().min(1).describe("Certificate identifier"),
    data: z
      .string()
      .min(1)
      .describe("Base64-encoded certificate payload (pfx, base64-encoded bytes)"),
    password: z.string().optional().describe("Password protecting the certificate file"),
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity; send If-Match to update an existing certificate"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "certificate_list_by_service",
      description:
        "Lists a collection of all certificates in the specified API Management service instance (GET /certificates).",
      method: "GET",
      path: CERTIFICATE_PATH,
      operationId: "Certificate_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<CertificateCollection> =>
          client.listCertificates({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "certificate_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the certificate specified by its identifier (HEAD /certificates/{certificateId}).",
      method: "HEAD",
      path: CERTIFICATE_ITEM_PATH,
      operationId: "Certificate_GetEntityTag",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<{ etag: string | null }> =>
          client.getCertificateEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
          })
        ),
    },
    {
      name: "certificate_get",
      description:
        "Gets the details of the certificate specified by its identifier (GET /certificates/{certificateId}).",
      method: "GET",
      path: CERTIFICATE_ITEM_PATH,
      operationId: "Certificate_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<CertificateContract> =>
          client.getCertificate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
          })
        ),
    },
    {
      name: "certificate_create_or_update",
      description:
        "Creates or updates the certificate used for backend authentication (PUT /certificates/{certificateId}).",
      method: "PUT",
      path: CERTIFICATE_ITEM_PATH,
      operationId: "Certificate_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<CertificateContract> =>
          client.createOrUpdateCertificate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
            ifMatch: parsed.ifMatch,
            body: { data: parsed.data, password: parsed.password },
          })
        ),
    },
    {
      name: "certificate_delete",
      description: "Deletes the specified certificate (DELETE /certificates/{certificateId}).",
      method: "DELETE",
      path: CERTIFICATE_ITEM_PATH,
      operationId: "Certificate_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteCertificate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            certificateId: parsed.certificateId,
          });
          return { deleted: true };
        }),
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
