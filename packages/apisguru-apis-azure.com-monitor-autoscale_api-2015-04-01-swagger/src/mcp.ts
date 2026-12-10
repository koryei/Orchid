import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AutoscaleProfile,
  type AutoscaleSetting,
  type AutoscaleSettingResource,
  type AutoscaleSettingResourceCollection,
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

/** Semantic MCP server exposing every operation of the autoscale API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-autoscale_api-2015-04-01-swagger";
const SERVER_VERSION = "2015-04-01";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const autoscaleSettingName = z.string().min(1).describe("The autoscale setting name");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client api version, defaults to 2015-04-01");

const emailNotificationSchema = z
  .object({
    customEmails: z.array(z.string()).optional(),
    sendToSubscriptionAdministrator: z.boolean().optional(),
    sendToSubscriptionCoAdministrators: z.boolean().optional(),
  })
  .strict();

const webhookNotificationSchema = z
  .object({
    serviceUri: z.string().optional(),
    properties: z.record(z.string()).optional(),
  })
  .strict();

const notificationSchema = z
  .object({
    operation: z.enum(["Scale"]),
    email: emailNotificationSchema.optional(),
    webhooks: z.array(webhookNotificationSchema).optional(),
  })
  .strict();

const metricTriggerSchema = z
  .object({
    metricName: z.string().min(1),
    metricResourceUri: z.string().min(1),
    timeGrain: z.string().min(1),
    statistic: z.enum(["Average", "Min", "Max", "Sum"]),
    timeWindow: z.string().min(1),
    timeAggregation: z.enum(["Average", "Minimum", "Maximum", "Total", "Count", "Last"]),
    operator: z.enum([
      "Equals",
      "NotEquals",
      "GreaterThan",
      "GreaterThanOrEqual",
      "LessThan",
      "LessThanOrEqual",
    ]),
    threshold: z.number(),
  })
  .strict();

const scaleActionSchema = z
  .object({
    direction: z.enum(["None", "Increase", "Decrease"]),
    type: z.enum(["ChangeCount", "PercentChangeCount", "ExactCount"]),
    cooldown: z.string().min(1),
    value: z.string().optional(),
  })
  .strict();

const scaleRuleSchema = z
  .object({ metricTrigger: metricTriggerSchema, scaleAction: scaleActionSchema })
  .strict();

const capacitySchema = z
  .object({ minimum: z.string(), maximum: z.string(), default: z.string() })
  .strict();

const recurrenceSchema = z
  .object({
    frequency: z.enum(["None", "Second", "Minute", "Hour", "Day", "Week", "Month", "Year"]),
    schedule: z
      .object({
        timeZone: z.string().min(1),
        days: z.array(z.string()),
        hours: z.array(z.number().int()),
        minutes: z.array(z.number().int()),
      })
      .strict(),
  })
  .strict();

const fixedDateSchema = z
  .object({ start: z.string().min(1), end: z.string().min(1), timeZone: z.string().optional() })
  .strict();

const profileSchema = z
  .object({
    name: z.string().min(1),
    capacity: capacitySchema,
    rules: z.array(scaleRuleSchema).max(10),
    fixedDate: fixedDateSchema.optional(),
    recurrence: recurrenceSchema.optional(),
  })
  .strict();

const settingPropertiesSchema = z
  .object({
    enabled: z.boolean().optional(),
    name: z.string().optional(),
    notifications: z.array(notificationSchema).optional(),
    profiles: z.array(profileSchema).max(20),
    targetResourceUri: z.string().optional(),
  })
  .strict();

const tagsSchema = z.record(z.string());

const settingResourceSchema = z
  .object({
    location: z.string().min(1),
    tags: tagsSchema.optional(),
    properties: settingPropertiesSchema,
  })
  .strict();

const settingPatchSchema = z
  .object({ tags: tagsSchema.optional(), properties: settingPropertiesSchema.optional() })
  .strict();

const listBySubscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId, resourceGroupName, apiVersion })
  .strict();

const settingPathSchema = z
  .object({ subscriptionId, resourceGroupName, autoscaleSettingName, apiVersion })
  .strict();

const getSettingSchema = settingPathSchema;

const deleteSettingSchema = settingPathSchema;

const updateSettingSchema = settingPathSchema.extend({ body: settingPatchSchema }).strict();

const createOrUpdateSchema = settingPathSchema.extend({ body: settingResourceSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "deleted" }] };
  }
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
      name: "autoscale_settings_list_by_subscription",
      description: "Lists the autoscale settings for a subscription (GET list by subscription).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/autoscalesettings",
      operationId: "AutoscaleSettings_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          (parsed): Promise<AutoscaleSettingResourceCollection> =>
            client.listBySubscription({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "autoscale_settings_list_by_resource_group",
      description: "Lists the autoscale settings for a resource group (GET list by resource group).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings",
      operationId: "AutoscaleSettings_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          (parsed): Promise<AutoscaleSettingResourceCollection> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "autoscale_settings_delete",
      description: "Deletes an autoscale setting (DELETE autoscale setting).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
      operationId: "AutoscaleSettings_Delete",
      inputSchema: deleteSettingSchema,
      handler: (input) =>
        run(deleteSettingSchema, input, async (parsed): Promise<string> => {
          await client.deleteSetting({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            autoscaleSettingName: parsed.autoscaleSettingName,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
        }),
    },
    {
      name: "autoscale_settings_get",
      description: "Gets one autoscale setting (GET autoscale setting).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
      operationId: "AutoscaleSettings_Get",
      inputSchema: getSettingSchema,
      handler: (input) =>
        run(
          getSettingSchema,
          input,
          (parsed): Promise<AutoscaleSettingResource> =>
            client.getSetting({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              autoscaleSettingName: parsed.autoscaleSettingName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "autoscale_settings_update",
      description:
        "Updates an existing autoscale setting resource, use create or update for other fields (PATCH autoscale setting).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
      operationId: "AutoscaleSettings_Update",
      inputSchema: updateSettingSchema,
      handler: (input) =>
        run(
          updateSettingSchema,
          input,
          (parsed): Promise<AutoscaleSettingResource> =>
            client.updateSetting(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                autoscaleSettingName: parsed.autoscaleSettingName,
                apiVersion: parsed.apiVersion,
              },
              {
                tags: parsed.body.tags,
                properties: parsed.body.properties as AutoscaleSetting | undefined,
              }
            )
        ),
    },
    {
      name: "autoscale_settings_create_or_update",
      description: "Creates or updates an autoscale setting (PUT autoscale setting).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/autoscalesettings/{autoscaleSettingName}",
      operationId: "AutoscaleSettings_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          (parsed): Promise<AutoscaleSettingResource> =>
            client.createOrUpdateSetting(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                autoscaleSettingName: parsed.autoscaleSettingName,
                apiVersion: parsed.apiVersion,
              },
              {
                location: parsed.body.location,
                tags: parsed.body.tags,
                properties: parsed.body.properties as AutoscaleSetting,
              }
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

export type { AutoscaleProfile, ClientOptions };
