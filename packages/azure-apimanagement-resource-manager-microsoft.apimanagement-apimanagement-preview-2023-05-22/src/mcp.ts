/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management Backend API (2023-05-01-preview).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementBackendClient}.
 */
import { z } from "zod";
import { ApiManagementBackendClient } from "./client";

/** A single MCP tool exposing one backend management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementBackendClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementBackendClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ApiManagementBackendClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const BACKENDS_PATH = `${SERVICE_PREFIX}/backends`;
const BACKEND_PATH = `${BACKENDS_PATH}/{backendId}`;

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().min(1).max(64).describe("Azure subscription identifier (GUID)");
const resourceGroupName = z.string().min(1).max(90).describe("Azure resource group name");
const serviceName = z.string().min(1).max(50).describe("API Management service instance name");
const backendId = z.string().min(1).max(80).describe("Backend entity identifier");

const serviceScope = { subscriptionId, resourceGroupName, serviceName };
const backendScope = { ...serviceScope, backendId };

const ifMatch = z
  .string()
  .min(1)
  .optional()
  .describe("ETag of the entity; use * to target any current state");

const stringMap = z.record(z.string(), z.array(z.string())).describe("Names mapped to their values");

const credentialsSchema = z
  .object({
    certificate: z.array(z.string()).optional().describe("Client certificate thumbprints"),
    header: stringMap.optional().describe("Headers sent to the backend"),
    query: stringMap.optional().describe("Query parameters sent to the backend"),
    authorization: z
      .object({ scheme: z.string().optional(), parameter: z.string().optional() })
      .strict()
      .optional()
      .describe("Authorization scheme and parameter"),
  })
  .strict();

const tlsSchema = z
  .object({
    validateCertificateChain: z.boolean().optional(),
    validateCertificateName: z.boolean().optional(),
  })
  .strict();

const proxySchema = z
  .object({ url: z.string().url(), username: z.string().optional(), password: z.string().optional() })
  .strict();

const backendFields = {
  title: z.string().max(300).optional().describe("Backend title"),
  description: z.string().max(2000).optional().describe("Backend description"),
  protocol: z.string().min(1).optional().describe("Backend communication protocol, e.g. http"),
  tls: tlsSchema.optional(),
  proxy: proxySchema.optional(),
  credentials: credentialsSchema.optional(),
  properties: z.record(z.string(), z.unknown()).optional().describe("Extra backend properties"),
};

const backendContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({ url: z.string().min(1).describe("Runtime URL of the backend"), ...backendFields })
      .strict(),
  })
  .strict();

const backendUpdateSchema = z
  .object({ url: z.string().min(1).optional(), ...backendFields })
  .strict();

const reconnectSchema = z
  .object({ after: z.string().min(1).optional().describe("ISO 8601 duration, e.g. PT2M") })
  .strict();

// ---- tools ---------------------------------------------------------------

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_backends",
    description: "Lists a collection of backends in the specified API Management service instance.",
    method: "GET",
    path: BACKENDS_PATH,
    inputSchema: z
      .object({
        ...serviceScope,
        $filter: z.string().optional().describe("OData filter over name, title or url"),
        $top: z.number().int().nonnegative().optional().describe("Number of records to return"),
        $skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
      })
      .strict(),
    handler: (input, client) =>
      client.listBackends(input.subscriptionId, input.resourceGroupName, input.serviceName, {
        filter: input.$filter,
        top: input.$top,
        skip: input.$skip,
      }),
  }),
  defineTool({
    name: "get_backend_entity_tag",
    description: "Gets the entity state (Etag) version of the backend specified by its identifier.",
    method: "HEAD",
    path: BACKEND_PATH,
    inputSchema: z.object({ ...backendScope }).strict(),
    handler: (input, client) =>
      client.getBackendEntityTag(input.subscriptionId, input.resourceGroupName, input.serviceName, input.backendId),
  }),
  defineTool({
    name: "get_backend",
    description: "Gets the details of the backend specified by its identifier.",
    method: "GET",
    path: BACKEND_PATH,
    inputSchema: z.object({ ...backendScope }).strict(),
    handler: (input, client) =>
      client.getBackend(input.subscriptionId, input.resourceGroupName, input.serviceName, input.backendId),
  }),
  defineTool({
    name: "create_or_update_backend",
    description: "Creates or updates a backend in the API Management service instance.",
    method: "PUT",
    path: BACKEND_PATH,
    inputSchema: z.object({ ...backendScope, ifMatch, body: backendContractSchema }).strict(),
    handler: (input, client) =>
      client.createOrUpdateBackend(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.backendId,
        input.body,
        { ifMatch: input.ifMatch }
      ),
  }),
  defineTool({
    name: "update_backend",
    description: "Updates an existing backend in the API Management service instance.",
    method: "PATCH",
    path: BACKEND_PATH,
    inputSchema: z.object({ ...backendScope, ifMatch, body: backendUpdateSchema }).strict(),
    handler: (input, client) =>
      client.updateBackend(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.backendId,
        input.body,
        { ifMatch: input.ifMatch }
      ),
  }),
  defineTool({
    name: "delete_backend",
    description: "Deletes the specified backend from the API Management service instance.",
    method: "DELETE",
    path: BACKEND_PATH,
    inputSchema: z.object({ ...backendScope, ifMatch }).strict(),
    handler: (input, client) =>
      client.deleteBackend(input.subscriptionId, input.resourceGroupName, input.serviceName, input.backendId, {
        ifMatch: input.ifMatch,
      }),
  }),
  defineTool({
    name: "reconnect_backend",
    description:
      "Notifies the API Management gateway to create a new connection to the backend after the specified timeout.",
    method: "POST",
    path: `${BACKEND_PATH}/reconnect`,
    inputSchema: z.object({ ...backendScope, body: reconnectSchema.optional() }).strict(),
    handler: (input, client) =>
      client.reconnectBackend(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.backendId,
        input.body ?? {}
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: ApiManagementBackendClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
