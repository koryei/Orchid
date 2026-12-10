import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the quota API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-36";
const SERVER_VERSION = "0.0.1";

const QUOTA_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTA_PATH}/periods/{quotaPeriodKey}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group of the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
  quotaCounterKey: z.string().min(1).describe("Quota counter key configured in the quota policy"),
};

const counterValueShape = {
  callsCount: z.number().min(0).optional().describe("Number of calls recorded by the counter"),
  kbTransferred: z.number().min(0).optional().describe("Kilobytes transferred by the counter"),
};

const serviceScopeSchema = z.object(scopeShape).strict();

const periodScopeSchema = z
  .object({ ...scopeShape, quotaPeriodKey: z.string().min(1).describe("Quota period key") })
  .strict();

const counterUpdateSchema = z
  .object({ ...scopeShape, value: z.object(counterValueShape).strict().describe("New counter values") })
  .strict();

const periodUpdateSchema = z
  .object({
    ...scopeShape,
    quotaPeriodKey: z.string().min(1).describe("Quota period key"),
    value: z.object(counterValueShape).strict().describe("New counter values"),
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

function scopeOf(parsed: z.infer<typeof serviceScopeSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  quotaCounterKey: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    quotaCounterKey: parsed.quotaCounterKey,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "quota_by_counter_keys_list_by_service",
      description:
        "List the quota counter periods for a counter key of an API Management service instance (GET quota by counter keys).",
      method: "GET",
      path: QUOTA_PATH,
      operationId: "QuotaByCounterKeys_ListByService",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed) => client.listQuotaByCounterKeys(scopeOf(parsed))),
    },
    {
      name: "quota_by_counter_keys_update",
      description:
        "Reset every quota counter period of a counter key to new values (PATCH quota by counter keys).",
      method: "PATCH",
      path: QUOTA_PATH,
      operationId: "QuotaByCounterKeys_Update",
      inputSchema: counterUpdateSchema,
      handler: (input) =>
        run(counterUpdateSchema, input, async (parsed) =>
          client.updateQuotaByCounterKeys(scopeOf(parsed), parsed.value)
        ),
    },
    {
      name: "quota_by_period_keys_get",
      description: "Read the quota counter value for one period of a counter key (GET quota by period keys).",
      method: "GET",
      path: QUOTA_PERIOD_PATH,
      operationId: "QuotaByPeriodKeys_Get",
      inputSchema: periodScopeSchema,
      handler: (input) =>
        run(periodScopeSchema, input, async (parsed) =>
          client.getQuotaByPeriodKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            quotaCounterKey: parsed.quotaCounterKey,
            quotaPeriodKey: parsed.quotaPeriodKey,
          })
        ),
    },
    {
      name: "quota_by_period_keys_update",
      description: "Update the quota counter value for one period of a counter key (PATCH quota by period keys).",
      method: "PATCH",
      path: QUOTA_PERIOD_PATH,
      operationId: "QuotaByPeriodKeys_Update",
      inputSchema: periodUpdateSchema,
      handler: (input) =>
        run(periodUpdateSchema, input, async (parsed) =>
          client.updateQuotaByPeriodKeys(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              quotaPeriodKey: parsed.quotaPeriodKey,
            },
            parsed.value
          )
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
