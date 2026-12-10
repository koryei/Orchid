import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type OperationListResult,
  type ResourceLink,
  type ResourceLinkResult,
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

/** Semantic MCP server exposing every operation of the Azure Resource Links API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-links-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Resources/operations";
const SUBSCRIPTION_LINKS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/links";
const LINK_PATH = "/{linkId}";
const SCOPE_LINKS_PATH = "/{scope}/providers/Microsoft.Resources/links";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2016-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const linkIdSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the resource link, e.g. " +
      "/subscriptions/{subscription-id}/resourceGroups/{resource-group-name}/{provider-namespace}/" +
      "{resource-type}/{resource-name}/Microsoft.Resources/links/{link-name}"
  );

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The fully qualified ID of the scope for getting the resource links, e.g. " +
      "/subscriptions/{subscription-id}/resourceGroups/{resource-group-name}"
  );

const subscriptionFilterSchema = z
  .string()
  .optional()
  .describe("The filter to apply on the list resource links operation. Supported filter is targetId.");

const scopeFilterSchema = z
  .literal("atScope()")
  .optional()
  .describe("Use atScope() to get links only at the specified scope, not below it");

const resourceLinkPropertiesSchema = z
  .object({
    notes: z.string().optional().describe("Notes about the resource link"),
    sourceId: z.string().optional().describe("The fully qualified ID of the source resource in the link"),
    targetId: z.string().min(1).describe("The fully qualified ID of the target resource in the link"),
  })
  .describe("The resource link properties");

const resourceLinkSchema = z
  .object({
    id: z.string().optional().describe("The fully qualified ID of the resource link"),
    name: z.string().optional().describe("The name of the resource link"),
    properties: resourceLinkPropertiesSchema.optional(),
    type: z.unknown().optional().describe("The resource link object"),
  })
  .describe("The resource link");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const listAtSubscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: subscriptionFilterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const linkSchema = z
  .object({
    linkId: linkIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    linkId: linkIdSchema,
    body: resourceLinkSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listAtSourceScopeSchema = z
  .object({
    scope: scopeSchema,
    filter: scopeFilterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "operations_list",
      description: `Lists all of the available Microsoft.Resources REST API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (parsed): Promise<OperationListResult> => client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "resource_links_list_at_subscription",
      description: `Gets all the linked resources for the subscription from GET ${SUBSCRIPTION_LINKS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_LINKS_PATH,
      operationId: "ResourceLinks_ListAtSubscription",
      inputSchema: listAtSubscriptionSchema,
      handler: (input) =>
        run(
          listAtSubscriptionSchema,
          input,
          async (parsed): Promise<ResourceLinkResult> =>
            client.resourceLinksListAtSubscription({
              subscriptionId: parsed.subscriptionId,
              filter: parsed.filter,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "resource_links_get",
      description: `Gets a resource link with the specified ID from GET ${LINK_PATH}.`,
      method: "GET",
      path: LINK_PATH,
      operationId: "ResourceLinks_Get",
      inputSchema: linkSchema,
      handler: (input) =>
        run(
          linkSchema,
          input,
          async (parsed): Promise<ResourceLink> =>
            client.resourceLinksGet({ linkId: parsed.linkId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "resource_links_create_or_update",
      description: `Creates or updates a resource link between the specified resources from PUT ${LINK_PATH}.`,
      method: "PUT",
      path: LINK_PATH,
      operationId: "ResourceLinks_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ResourceLink> =>
            client.resourceLinksCreateOrUpdate({
              linkId: parsed.linkId,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "resource_links_delete",
      description: `Deletes a resource link with the specified ID from DELETE ${LINK_PATH}.`,
      method: "DELETE",
      path: LINK_PATH,
      operationId: "ResourceLinks_Delete",
      inputSchema: linkSchema,
      handler: (input) =>
        run(linkSchema, input, async (parsed): Promise<void> => {
          await client.resourceLinksDelete({ linkId: parsed.linkId, apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "resource_links_list_at_source_scope",
      description: `Gets a list of resource links at and below the specified source scope from GET ${SCOPE_LINKS_PATH}.`,
      method: "GET",
      path: SCOPE_LINKS_PATH,
      operationId: "ResourceLinks_ListAtSourceScope",
      inputSchema: listAtSourceScopeSchema,
      handler: (input) =>
        run(
          listAtSourceScopeSchema,
          input,
          async (parsed): Promise<ResourceLinkResult> =>
            client.resourceLinksListAtSourceScope({
              scope: parsed.scope,
              filter: parsed.filter,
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
