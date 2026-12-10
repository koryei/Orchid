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

/** Semantic MCP server exposing every operation of the Quota provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-35";
const SERVER_VERSION = "0.0.1";

const QUOTA_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/quotas/{quotaCounterKey}";
const QUOTA_PERIOD_PATH = `${QUOTA_PATH}/periods/{quotaPeriodKey}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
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
  .describe(
    "Quota counter key identifier (result of the counter-key attribute expression of the quota-by-key policy)"
  );

const quotaPeriodKeySchema = z.string().min(1).describe("Quota period key identifier");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-04-01-preview)");

const quotaValueSchema = z
  .object({
    callsCount: z.number().int().optional().describe("Number of times Counter was called"),
    kbTransferred: z.number().optional().describe("Data Transferred in KiloBytes"),
  })
  .describe("Quota counter value details");

const quotaUpdateBodySchema = z
  .object({
    properties: quotaValueSchema.optional(),
  })
  .describe("The value of the quota counter to be applied");

const listByCounterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    quotaCounterKey: quotaCounterKeySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateCounterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    quotaCounterKey: quotaCounterKeySchema,
    apiVersion: apiVersionSchema,
    body: quotaUpdateBodySchema,
  })
  .strict();

const getPeriodSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    quotaCounterKey: quotaCounterKeySchema,
    quotaPeriodKey: quotaPeriodKeySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updatePeriodSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    quotaCounterKey: quotaCounterKeySchema,
    quotaPeriodKey: quotaPeriodKeySchema,
    apiVersion: apiVersionSchema,
    body: quotaUpdateBodySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

type CounterScope = z.infer<typeof listByCounterSchema>;
type PeriodScope = z.infer<typeof getPeriodSchema>;

function toCounterScope(parsed: CounterScope) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    quotaCounterKey: parsed.quotaCounterKey,
  };
}

function toPeriodScope(parsed: PeriodScope) {
  return { ...toCounterScope(parsed), quotaPeriodKey: parsed.quotaPeriodKey };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "quota_by_counter_keys_list_by_service",
      description:
        "Lists a collection of current quota counter periods associated with the counter-key configured in the policy on the specified service instance (GET .../quotas/{quotaCounterKey}).",
      method: "GET",
      path: QUOTA_PATH,
      operationId: "QuotaByCounterKeys_ListByService",
      inputSchema: listByCounterSchema,
      handler: (input) =>
        run(
          listByCounterSchema,
          input,
          async (parsed): Promise<QuotaCounterCollection> =>
            client.quotaByCounterKeysListByService(toCounterScope(parsed), {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "quota_by_counter_keys_update",
      description:
        "Updates all the quota counter values specified with the existing quota counter key to a value in the specified service instance, used to reset quota counters (PATCH .../quotas/{quotaCounterKey}).",
      method: "PATCH",
      path: QUOTA_PATH,
      operationId: "QuotaByCounterKeys_Update",
      inputSchema: updateCounterSchema,
      handler: (input) =>
        run(
          updateCounterSchema,
          input,
          async (parsed): Promise<QuotaCounterCollection> =>
            client.quotaByCounterKeysUpdate(
              { ...toCounterScope(parsed), body: parsed.body },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "quota_by_period_keys_get",
      description:
        "Gets the value of the quota counter associated with the counter-key in the policy for the specific period in service instance (GET .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}).",
      method: "GET",
      path: QUOTA_PERIOD_PATH,
      operationId: "QuotaByPeriodKeys_Get",
      inputSchema: getPeriodSchema,
      handler: (input) =>
        run(
          getPeriodSchema,
          input,
          async (parsed): Promise<QuotaCounterContract> =>
            client.quotaByPeriodKeysGet(toPeriodScope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "quota_by_period_keys_update",
      description:
        "Updates an existing quota counter value in the specified service instance for a single quota period (PATCH .../quotas/{quotaCounterKey}/periods/{quotaPeriodKey}).",
      method: "PATCH",
      path: QUOTA_PERIOD_PATH,
      operationId: "QuotaByPeriodKeys_Update",
      inputSchema: updatePeriodSchema,
      handler: (input) =>
        run(
          updatePeriodSchema,
          input,
          async (parsed): Promise<QuotaCounterContract> =>
            client.quotaByPeriodKeysUpdate(
              { ...toPeriodScope(parsed), body: parsed.body },
              { apiVersion: parsed.apiVersion }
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
