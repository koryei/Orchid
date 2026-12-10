import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type QuotaCounterCollection,
  type QuotaCounterContract,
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

/** Semantic MCP server exposing every operation of the quotas service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimquotas-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const QUOTAS_BASE = `${SERVICE_BASE}/quotas/{quotaCounterKey}`;

const QUOTA_PERIOD_BASE = `${QUOTAS_BASE}/{quotaPeriodKey}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const quotaCounterKeySchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Quota counter key identifier");

const quotaPeriodKeySchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("Quota period key identifier");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-10)");

const quotaValueSchema = z
  .object({
    callsCount: z.number().int().optional().describe("Number of times Counter was called"),
    kbTransferred: z.number().optional().describe("Data Transferred in KiloBytes"),
  })
  .strict()
  .describe("Quota counter value details");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  quotaCounterKey: quotaCounterKeySchema,
  apiVersion: apiVersionSchema,
};

const periodFields = {
  ...serviceFields,
  quotaPeriodKey: quotaPeriodKeySchema,
};

const listSchema = z.object(serviceFields).strict();

const counterUpdateSchema = z
  .object({
    ...serviceFields,
    callsCount: z.number().int().optional().describe("Number of times Counter was called"),
    kbTransferred: z.number().optional().describe("Data Transferred in KiloBytes"),
  })
  .strict();

const periodGetSchema = z.object(periodFields).strict();

const periodUpdateSchema = z
  .object({
    ...periodFields,
    callsCount: z.number().int().optional().describe("Number of times Counter was called"),
    kbTransferred: z.number().optional().describe("Data Transferred in KiloBytes"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "" : JSON.stringify(data);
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
      name: "quota_by_counter_keys_list_by_service",
      description:
        "Lists a collection of current quota counter periods associated with the counter-key configured in the policy on the specified service instance from GET .../quotas/{quotaCounterKey}. The API does not support paging yet.",
      method: "GET",
      path: QUOTAS_BASE,
      operationId: "QuotaByCounterKeys_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<QuotaCounterCollection> =>
          client.quotaByCounterKeysListByService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "quota_by_counter_keys_update",
      description:
        "Updates all the quota counter values specified with the existing quota counter key to a value in the specified service instance via PATCH .../quotas/{quotaCounterKey}. Use this to reset quota counter values.",
      method: "PATCH",
      path: QUOTAS_BASE,
      operationId: "QuotaByCounterKeys_Update",
      inputSchema: counterUpdateSchema,
      handler: (input) =>
        run(counterUpdateSchema, input, async (parsed): Promise<void> =>
          client.quotaByCounterKeysUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              body: buildQuotaValue(parsed),
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "quota_by_period_keys_get",
      description:
        "Gets the value of the quota counter associated with the counter-key in the policy for the specific period in the service instance from GET .../quotas/{quotaCounterKey}/{quotaPeriodKey}.",
      method: "GET",
      path: QUOTA_PERIOD_BASE,
      operationId: "QuotaByPeriodKeys_Get",
      inputSchema: periodGetSchema,
      handler: (input) =>
        run(periodGetSchema, input, async (parsed): Promise<QuotaCounterContract> =>
          client.quotaByPeriodKeysGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              quotaPeriodKey: parsed.quotaPeriodKey,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "quota_by_period_keys_update",
      description:
        "Updates an existing quota counter value in the specified service instance via PATCH .../quotas/{quotaCounterKey}/{quotaPeriodKey}.",
      method: "PATCH",
      path: QUOTA_PERIOD_BASE,
      operationId: "QuotaByPeriodKeys_Update",
      inputSchema: periodUpdateSchema,
      handler: (input) =>
        run(periodUpdateSchema, input, async (parsed): Promise<void> =>
          client.quotaByPeriodKeysUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              quotaCounterKey: parsed.quotaCounterKey,
              quotaPeriodKey: parsed.quotaPeriodKey,
              body: buildQuotaValue(parsed),
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
  ];
}

function buildQuotaValue(parsed: {
  callsCount?: number;
  kbTransferred?: number;
}): { callsCount?: number; kbTransferred?: number } {
  const value = quotaValueSchema.parse({
    callsCount: parsed.callsCount,
    kbTransferred: parsed.kbTransferred,
  });
  return value;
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
