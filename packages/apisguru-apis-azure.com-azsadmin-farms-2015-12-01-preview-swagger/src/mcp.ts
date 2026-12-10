import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Farm,
  type FarmCreationProperties,
  type FarmList,
  type MetricDefinitionList,
  type MetricList,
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

/** Semantic MCP server exposing every operation of the farms API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-farms-2015-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const FARMS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms";
const FARM_PATH = `${FARMS_PATH}/{farmId}`;

const subscriptionIdSchema = z.string().min(1).describe("Subscription Id.");
const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");
const farmIdSchema = z.string().min(1).describe("Farm Id.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("REST Api Version query parameter, e.g. 2015-12-01-preview");

const collectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    farmId: farmIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const localizableStringSchema = z
  .object({ value: z.string().optional(), localizedValue: z.string().optional() })
  .strict()
  .describe("Localizable string.");

const farmSettingsSchema = z
  .object({
    bandwidthThrottleIsEnabled: z.boolean().optional(),
    corsAllowedOriginsList: z.string().optional(),
    dataCenterUriHostSuffixes: z.string().optional(),
    defaultEgressThresholdInGbps: z.number().optional(),
    defaultIngressThresholdInGbps: z.number().optional(),
    defaultIntranetEgressThresholdInGbps: z.number().optional(),
    defaultIntranetIngressThresholdInGbps: z.number().optional(),
    defaultRequestThresholdInTps: z.number().optional(),
    defaultThrottleProbabilityDecayIntervalInSeconds: z.number().int().optional(),
    defaultTotalEgressThresholdInGbps: z.number().optional(),
    defaultTotalIngressThresholdInGbps: z.number().optional(),
    feedbackRefreshIntervalInSeconds: z.number().int().optional(),
    gracePeriodForFullThrottlingInRefreshIntervals: z.number().int().optional(),
    gracePeriodMaxThrottleProbability: z.number().optional(),
    hostStyleHttpPort: z.number().int().optional(),
    hostStyleHttpsPort: z.number().int().optional(),
    minimumEgressThresholdInGbps: z.number().optional(),
    minimumIngressThresholdInGbps: z.number().optional(),
    minimumIntranetEgressThresholdInGbps: z.number().optional(),
    minimumIntranetIngressThresholdInGbps: z.number().optional(),
    minimumRequestThresholdInTps: z.number().optional(),
    minimumTotalEgressThresholdInGbps: z.number().optional(),
    minimumTotalIngressThresholdInGbps: z.number().optional(),
    numberOfAccountsToSync: z.number().int().optional(),
    overallEgressThresholdInGbps: z.number().optional(),
    overallIngressThresholdInGbps: z.number().optional(),
    overallIntranetEgressThresholdInGbps: z.number().optional(),
    overallIntranetIngressThresholdInGbps: z.number().optional(),
    overallRequestThresholdInTps: z.number().optional(),
    overallTotalEgressThresholdInGbps: z.number().optional(),
    overallTotalIngressThresholdInGbps: z.number().optional(),
    retentionPeriodForDeletedStorageAccountsInDays: z.number().int().optional(),
    settingsPollingIntervalInSecond: z.number().int().optional(),
    toleranceFactorForEgress: z.number().optional(),
    toleranceFactorForIngress: z.number().optional(),
    toleranceFactorForIntranetEgress: z.number().optional(),
    toleranceFactorForIntranetIngress: z.number().optional(),
    toleranceFactorForTotalEgress: z.number().optional(),
    toleranceFactorForTotalIngress: z.number().optional(),
    toleranceFactorForTps: z.number().optional(),
    usageCollectionIntervalInSeconds: z.number().int().optional(),
  })
  .strict()
  .describe("Storage farm settings.");

const farmPropertiesSchema = z
  .object({
    farmId: z.string().optional(),
    settings: farmSettingsSchema.optional(),
    settingsStore: z.string().optional(),
    version: z.string().optional(),
  })
  .strict()
  .describe("The properties of storage farm.");

const resourceBaseShape = {
  id: z.string().optional(),
  location: z.string().optional(),
  name: z.string().optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
};

const farmSchema = z
  .object({ ...resourceBaseShape, properties: farmPropertiesSchema.optional() })
  .strict()
  .describe("Storage farm.");

const farmCreationSchema = z
  .object({
    ...resourceBaseShape,
    properties: z
      .object({ settingAccessString: z.string().optional() })
      .strict()
      .optional()
      .describe("Setting access string."),
  })
  .strict()
  .describe("Storage farm properties.");

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    farmId: farmIdSchema,
    apiVersion: apiVersionSchema,
    body: farmSchema.describe("Farm to update."),
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    farmId: farmIdSchema,
    apiVersion: apiVersionSchema,
    body: farmCreationSchema.describe("Parameters used to create a farm."),
  })
  .strict();

const operationStateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    farmId: farmIdSchema,
    operationId: z.string().min(1).describe("Operation Id."),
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
      name: "farms_list",
      description: `Returns a list of all storage farms. GET ${FARMS_PATH}`,
      method: "GET",
      path: FARMS_PATH,
      operationId: "Farms_List",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, (parsed): Promise<FarmList> =>
          client.farmsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "farms_get",
      description: `Returns the Storage properties and settings for a specified storage farm. GET ${FARM_PATH}`,
      method: "GET",
      path: FARM_PATH,
      operationId: "Farms_Get",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed): Promise<Farm> =>
          client.farmsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "farms_update",
      description: `Update an existing storage farm. PATCH ${FARM_PATH}`,
      method: "PATCH",
      path: FARM_PATH,
      operationId: "Farms_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed): Promise<Farm> =>
          client.farmsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "farms_create",
      description: `Create a new storage farm. PUT ${FARM_PATH}`,
      method: "PUT",
      path: FARM_PATH,
      operationId: "Farms_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed): Promise<Farm> =>
          client.farmsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
            body: parsed.body as FarmCreationProperties,
          })
        ),
    },
    {
      name: "farms_list_metric_definitions",
      description: `Returns a list of metric definitions for a storage farm. GET ${FARM_PATH}/metricdefinitions`,
      method: "GET",
      path: `${FARM_PATH}/metricdefinitions`,
      operationId: "Farms_ListMetricDefinitions",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed): Promise<MetricDefinitionList> =>
          client.farmsListMetricDefinitions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "farms_list_metrics",
      description: `Returns a list of storage farm metrics. GET ${FARM_PATH}/metrics`,
      method: "GET",
      path: `${FARM_PATH}/metrics`,
      operationId: "Farms_ListMetrics",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed): Promise<MetricList> =>
          client.farmsListMetrics({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "farms_start_garbage_collection",
      description: `Start garbage collection on deleted storage objects. POST ${FARM_PATH}/ondemandgc`,
      method: "POST",
      path: `${FARM_PATH}/ondemandgc`,
      operationId: "Farms_StartGarbageCollection",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed): Promise<unknown> =>
          client.farmsStartGarbageCollection({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "farms_get_garbage_collection_state",
      description: `Returns the state of the garbage collection job. GET ${FARM_PATH}/operationresults/{operationId}`,
      method: "GET",
      path: `${FARM_PATH}/operationresults/{operationId}`,
      operationId: "Farms_GetGarbageCollectionState",
      inputSchema: operationStateSchema,
      handler: (input) =>
        run(operationStateSchema, input, (parsed): Promise<string> =>
          client.farmsGetGarbageCollectionState({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            operationId: parsed.operationId,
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

export { localizableStringSchema };
export type { ClientOptions };
