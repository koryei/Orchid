import { z } from "zod";
import {
  AlertClient,
  ApiError,
  type Alert,
  type AlertList,
  type AlertModel,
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

/** Semantic MCP server exposing every operation of the Alert API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-alert-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const locationSchema = z.string().min(1).describe("Name of the region.");
const alertNameSchema = z.string().min(1).describe("Name of the alert.");
const filterSchema = z.string().optional().describe("OData filter parameter.");

const stringDictionarySchema = z.record(z.string()).describe("Dictionary of string key-value pairs.");

const alertModelSchema: z.ZodType<AlertModel> = z
  .object({
    alertId: z.string().optional().describe("The ID of the alert."),
    alertProperties: stringDictionarySchema.optional().describe("Properties of the alert."),
    closedByUserAlias: z.string().optional().describe("User alias who closed the alert."),
    closedTimestamp: z.string().optional().describe("Timestamp when the alert was closed."),
    createdTimestamp: z.string().optional().describe("Timestamp when the alert was created."),
    description: z.array(stringDictionarySchema).optional().describe("Description of the alert."),
    faultId: z.string().optional().describe("The fault ID of the alert."),
    faultTypeId: z.string().optional().describe("The fault type ID of the alert."),
    hasValidRemediationAction: z.boolean().optional().describe("Indicates if the alert can be remediated."),
    impactedResourceDisplayName: z.string().optional().describe("Display name for the impacted item."),
    impactedResourceId: z.string().optional().describe("Resource ID for the impacted item."),
    lastUpdatedTimestamp: z.string().optional().describe("Timestamp when the alert was last updated."),
    remediation: z
      .array(stringDictionarySchema)
      .optional()
      .describe("Admin friendly remediation instructions for the alert."),
    resourceProviderRegistrationId: z
      .string()
      .optional()
      .describe("Registration ID of the service the alert belongs to."),
    resourceRegistrationId: z.string().optional().describe("Registration ID of the resource associated with the alert."),
    severity: z.string().optional().describe("Severity of the alert."),
    state: z.string().optional().describe("State of the alert."),
    title: z.string().optional().describe("Title of the alert."),
  })
  .strict();

const alertSchema: z.ZodType<Alert> = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id for the resource."),
    location: z.string().optional().describe("The Azure Region where the resource lives."),
    name: z.string().optional().describe("The name of the resource."),
    properties: alertModelSchema.optional().describe("Contains alert data."),
    tags: stringDictionarySchema.optional().describe("Resource tags."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const regionScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  location: locationSchema,
};

const listAlertsSchema = z.object({ ...regionScopeShape, filter: filterSchema }).strict();

const alertRefSchema = z.object({ ...regionScopeShape, alertName: alertNameSchema }).strict();

const closeAlertSchema = z
  .object({
    ...regionScopeShape,
    alertName: alertNameSchema,
    user: z.string().min(1).describe("The username used to perform the operation."),
    body: alertSchema.describe("Updated alert parameter."),
  })
  .strict();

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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AlertClient): readonly McpTool[] {
  return [
    {
      name: "alerts_list",
      description: "Returns the list of all alerts in a given region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/alerts",
      operationId: "Alerts_List",
      inputSchema: listAlertsSchema,
      handler: (input) =>
        run(listAlertsSchema, input, async (parsed): Promise<AlertList> => client.listAlerts(parsed)),
    },
    {
      name: "alerts_get",
      description: "Returns the requested alert.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/alerts/{alertName}",
      operationId: "Alerts_Get",
      inputSchema: alertRefSchema,
      handler: (input) => run(alertRefSchema, input, async (parsed): Promise<Alert> => client.getAlert(parsed)),
    },
    {
      name: "alerts_close",
      description: "Closes the given alert.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/alerts/{alertName}",
      operationId: "Alerts_Close",
      inputSchema: closeAlertSchema,
      handler: (input) =>
        run(
          closeAlertSchema,
          input,
          async (parsed): Promise<Alert> =>
            client.closeAlert(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                location: parsed.location,
                alertName: parsed.alertName,
              },
              parsed.body,
              parsed.user
            )
        ),
    },
    {
      name: "alerts_repair",
      description: "Repairs an alert.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/alerts/{alertName}/repair",
      operationId: "Alerts_Repair",
      inputSchema: alertRefSchema,
      handler: (input) =>
        run(alertRefSchema, input, async (parsed): Promise<null> => {
          await client.repairAlert(parsed);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AlertClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AlertClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AlertClient());
