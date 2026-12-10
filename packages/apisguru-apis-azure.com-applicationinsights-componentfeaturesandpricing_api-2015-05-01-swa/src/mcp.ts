import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationInsightsComponentAvailableFeatures,
  type ApplicationInsightsComponentBillingFeatures,
  type ApplicationInsightsComponentFeatureCapabilities,
  type ApplicationInsightsComponentQuotaStatus,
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

/** Semantic MCP server exposing every operation of the component features API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-applicationinsights-componentfeaturesandpricing_api-2015-05-01-swa";
const SERVER_VERSION = "0.0.1";

const COMPONENT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}";
const BILLING_FEATURES_PATH = `${COMPONENT_PATH}/currentbillingfeatures`;
const FEATURE_CAPABILITIES_PATH = `${COMPONENT_PATH}/featurecapabilities`;
const AVAILABLE_BILLING_FEATURES_PATH = `${COMPONENT_PATH}/getavailablebillingfeatures`;
const QUOTA_STATUS_PATH = `${COMPONENT_PATH}/quotastatus`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2015-05-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "must match ^[-\\w\\._\\(\\)]+$")
  .describe("The name of the resource group. The name is case insensitive");

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Application Insights component resource");

const componentParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const dataVolumeCapSchema = z
  .object({
    Cap: z.number().optional().describe("Daily data volume cap in GB"),
    MaxHistoryCap: z
      .number()
      .optional()
      .describe("Maximum daily data volume cap that the user can set for this component"),
    ResetTime: z.number().int().optional().describe("Daily data volume cap UTC reset hour"),
    StopSendNotificationWhenHitCap: z
      .boolean()
      .optional()
      .describe("Do not send a notification email when the daily data volume cap is met"),
    StopSendNotificationWhenHitThreshold: z.boolean().optional().describe("Reserved, not used for now"),
    WarningThreshold: z.number().int().optional().describe("Reserved, not used for now"),
  })
  .strict();

const billingFeaturesSchema = z
  .object({
    CurrentBillingFeatures: z
      .array(z.string())
      .optional()
      .describe(
        "Current enabled pricing plan. When the component is in the Enterprise plan, this will list both 'Basic' and 'Application Insights Enterprise'"
      ),
    DataVolumeCap: dataVolumeCapSchema.optional(),
  })
  .strict();

const updateBillingFeaturesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
    body: billingFeaturesSchema.describe(
      "Properties that need to be specified to update billing features for an Application Insights component"
    ),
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
      name: "component_current_billing_features_get",
      description:
        "Returns current billing features for an Application Insights component from GET " +
        `${BILLING_FEATURES_PATH}.`,
      method: "GET",
      path: BILLING_FEATURES_PATH,
      operationId: "ComponentCurrentBillingFeatures_Get",
      inputSchema: componentParamsSchema,
      handler: (input) =>
        run(
          componentParamsSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentBillingFeatures> =>
            client.componentCurrentBillingFeaturesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "component_current_billing_features_update",
      description:
        "Updates current billing features for an Application Insights component from PUT " +
        `${BILLING_FEATURES_PATH}.`,
      method: "PUT",
      path: BILLING_FEATURES_PATH,
      operationId: "ComponentCurrentBillingFeatures_Update",
      inputSchema: updateBillingFeaturesSchema,
      handler: (input) =>
        run(
          updateBillingFeaturesSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentBillingFeatures> =>
            client.componentCurrentBillingFeaturesUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "component_feature_capabilities_get",
      description:
        "Returns feature capabilities of the Application Insights component from GET " +
        `${FEATURE_CAPABILITIES_PATH}.`,
      method: "GET",
      path: FEATURE_CAPABILITIES_PATH,
      operationId: "ComponentFeatureCapabilities_Get",
      inputSchema: componentParamsSchema,
      handler: (input) =>
        run(
          componentParamsSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentFeatureCapabilities> =>
            client.componentFeatureCapabilitiesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "component_available_features_get",
      description:
        "Returns all available features of the Application Insights component from GET " +
        `${AVAILABLE_BILLING_FEATURES_PATH}.`,
      method: "GET",
      path: AVAILABLE_BILLING_FEATURES_PATH,
      operationId: "ComponentAvailableFeatures_Get",
      inputSchema: componentParamsSchema,
      handler: (input) =>
        run(
          componentParamsSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentAvailableFeatures> =>
            client.componentAvailableFeaturesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "component_quota_status_get",
      description:
        "Returns daily data volume cap (quota) status for an Application Insights component from GET " +
        `${QUOTA_STATUS_PATH}.`,
      method: "GET",
      path: QUOTA_STATUS_PATH,
      operationId: "ComponentQuotaStatus_Get",
      inputSchema: componentParamsSchema,
      handler: (input) =>
        run(
          componentParamsSchema,
          input,
          async (parsed): Promise<ApplicationInsightsComponentQuotaStatus> =>
            client.componentQuotaStatusGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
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
