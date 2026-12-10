import { z } from "zod";
import {
  ApiError,
  SoftwareUpdateConfigurationClient,
  type SoftwareUpdateConfiguration,
  type SoftwareUpdateConfigurationListResult,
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

/** Semantic MCP server exposing every operation of the Software Update Configuration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-softwareupdateconfiguration-2017-05-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/softwareUpdateConfigurations";
const ITEM_PATH = `${COLLECTION_PATH}/{softwareUpdateConfigurationName}`;

const resourceGroupSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of an Azure Resource group.");

const baseSchema = {
  subscriptionId: z
    .string()
    .min(1)
    .describe(
      "Gets subscription credentials which uniquely identify Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
    ),
  resourceGroupName: resourceGroupSchema,
  automationAccountName: z.string().min(1).describe("The name of the automation account."),
};

const clientRequestIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Identifies this specific client request.");

const schedulePropertiesSchema = z
  .object({
    advancedSchedule: z
      .object({
        monthDays: z.array(z.number().int()).optional(),
        monthlyOccurrences: z
          .array(
            z.object({
              day: z
                .enum(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"])
                .optional(),
              occurrence: z.number().int().min(1).max(5).optional(),
            })
          )
          .optional(),
        weekDays: z.array(z.string()).optional(),
      })
      .optional(),
    creationTime: z.string().optional(),
    description: z.string().optional(),
    expiryTime: z.string().nullable().optional(),
    expiryTimeOffsetMinutes: z.number().optional(),
    frequency: z.enum(["OneTime", "Day", "Hour", "Week", "Month", "Minute"]).optional(),
    interval: z.number().int().optional(),
    isEnabled: z.boolean().optional(),
    lastModifiedTime: z.string().optional(),
    nextRun: z.string().nullable().optional(),
    nextRunOffsetMinutes: z.number().optional(),
    startTime: z.string().optional(),
    startTimeOffsetMinutes: z.number().optional(),
    timeZone: z.string().optional(),
  })
  .strict()
  .describe("Definition of schedule parameters.");

const taskPropertiesSchema = z
  .object({
    parameters: z.record(z.string()).optional(),
    source: z.string().optional(),
  })
  .strict()
  .describe("Task properties of the software update configuration.");

const updateConfigurationSchema = z
  .object({
    azureVirtualMachines: z.array(z.string()).optional(),
    duration: z.string().optional(),
    linux: z
      .object({
        excludedPackageNameMasks: z.array(z.string()).optional(),
        includedPackageClassifications: z.enum(["Unclassified", "Critical", "Security", "Other"]).optional(),
        includedPackageNameMasks: z.array(z.string()).optional(),
        rebootSetting: z.string().optional(),
      })
      .strict()
      .optional(),
    nonAzureComputerNames: z.array(z.string()).optional(),
    operatingSystem: z.enum(["Windows", "Linux"]),
    targets: z
      .object({
        azureQueries: z
          .array(
            z.object({
              locations: z.array(z.string()).optional(),
              scope: z.array(z.string()).optional(),
              tagSettings: z
                .object({
                  filterOperator: z.enum(["All", "Any"]).optional(),
                  tags: z.record(z.array(z.string())).optional(),
                })
                .strict()
                .optional(),
            })
          )
          .optional(),
        nonAzureQueries: z
          .array(z.object({ functionAlias: z.string().optional(), workspaceId: z.string().optional() }))
          .optional(),
      })
      .strict()
      .optional(),
    windows: z
      .object({
        excludedKbNumbers: z.array(z.string()).optional(),
        includedKbNumbers: z.array(z.string()).optional(),
        includedUpdateClassifications: z.string().optional(),
        rebootSetting: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Update specific properties of the software update configuration.");

const softwareUpdateConfigurationSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        createdBy: z.string().optional(),
        creationTime: z.string().optional(),
        error: z.object({ code: z.string().optional(), message: z.string().optional() }).strict().optional(),
        lastModifiedBy: z.string().optional(),
        lastModifiedTime: z.string().optional(),
        provisioningState: z.string().optional(),
        scheduleInfo: schedulePropertiesSchema,
        tasks: z
          .object({ postTask: taskPropertiesSchema.optional(), preTask: taskPropertiesSchema.optional() })
          .strict()
          .optional(),
        updateConfiguration: updateConfigurationSchema,
      })
      .strict(),
  })
  .strict()
  .describe("Software update configuration properties.");

const listSchema = z
  .object({
    ...baseSchema,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe(
        "The filter to apply on the operation, for example properties/updateConfiguration/azureVirtualMachines/any(m: m eq '/subscriptions/<id>/resourceGroups/<rg>/providers/Microsoft.Compute/virtualMachines/<vm>')."
      ),
    clientRequestId: clientRequestIdSchema,
  })
  .strict();

const namedSchema = z
  .object({
    ...baseSchema,
    softwareUpdateConfigurationName: z
      .string()
      .min(1)
      .describe("The name of the software update configuration to be created."),
    clientRequestId: clientRequestIdSchema,
  })
  .strict();

const createSchema = z
  .object({
    ...baseSchema,
    softwareUpdateConfigurationName: z
      .string()
      .min(1)
      .describe("The name of the software update configuration to be created."),
    clientRequestId: clientRequestIdSchema,
    body: softwareUpdateConfigurationSchema,
  })
  .strict();

const listResultSchema: z.ZodType<SoftwareUpdateConfigurationListResult> = z
  .object({
    value: z
      .array(
        z.object({
          id: z.string().optional(),
          name: z.string().optional(),
          properties: z.object({
            creationTime: z.string().optional(),
            frequency: z.enum(["OneTime", "Day", "Hour", "Week", "Month", "Minute"]).optional(),
            lastModifiedTime: z.string().optional(),
            nextRun: z.string().nullable().optional(),
            provisioningState: z.string().optional(),
            startTime: z.string().optional(),
            updateConfiguration: z
              .object({ azureVirtualMachines: z.array(z.string()).optional(), duration: z.string().optional() })
              .optional(),
          }),
        })
      )
      .optional()
      .describe("outer object returned when listing all software update configurations"),
  })
  .describe("result of listing all software update configuration");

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
export function createMcpTools(client: SoftwareUpdateConfigurationClient): readonly McpTool[] {
  return [
    {
      name: "software_update_configurations_list",
      description:
        "Get all software update configurations for an Azure Automation account, optionally filtered by an OData expression (for example to target a specific Azure virtual machine).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "SoftwareUpdateConfigurations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<SoftwareUpdateConfigurationListResult> =>
          client.listSoftwareUpdateConfigurations(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              filter: parsed.filter,
            },
            { clientRequestId: parsed.clientRequestId }
          )
        ),
    },
    {
      name: "software_update_configurations_get_by_name",
      description: "Get a single software update configuration by name from an Azure Automation account.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "SoftwareUpdateConfigurations_GetByName",
      inputSchema: namedSchema,
      handler: (input) =>
        run(namedSchema, input, async (parsed): Promise<SoftwareUpdateConfiguration> =>
          client.getSoftwareUpdateConfigurationByName(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              softwareUpdateConfigurationName: parsed.softwareUpdateConfigurationName,
            },
            { clientRequestId: parsed.clientRequestId }
          )
        ),
    },
    {
      name: "software_update_configurations_create",
      description:
        "Create (or replace) a software update configuration with the name given in the URI, including its schedule and update configuration.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "SoftwareUpdateConfigurations_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<SoftwareUpdateConfiguration> =>
          client.createSoftwareUpdateConfiguration(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              softwareUpdateConfigurationName: parsed.softwareUpdateConfigurationName,
              body: parsed.body,
            },
            { clientRequestId: parsed.clientRequestId }
          )
        ),
    },
    {
      name: "software_update_configurations_delete",
      description: "Delete a specific software update configuration from an Azure Automation account.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "SoftwareUpdateConfigurations_Delete",
      inputSchema: namedSchema,
      handler: (input) =>
        run(namedSchema, input, async (parsed) =>
          client.deleteSoftwareUpdateConfiguration(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              automationAccountName: parsed.automationAccountName,
              softwareUpdateConfigurationName: parsed.softwareUpdateConfigurationName,
            },
            { clientRequestId: parsed.clientRequestId }
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SoftwareUpdateConfigurationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SoftwareUpdateConfigurationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SoftwareUpdateConfigurationClient());

/** Response schema exported for consumers that validate MCP payloads. */
export const SOFTWARE_UPDATE_CONFIGURATION_LIST_SCHEMA = listResultSchema;

/** Request schema for create/update payloads. */
export const SOFTWARE_UPDATE_CONFIGURATION_SCHEMA = softwareUpdateConfigurationSchema;
