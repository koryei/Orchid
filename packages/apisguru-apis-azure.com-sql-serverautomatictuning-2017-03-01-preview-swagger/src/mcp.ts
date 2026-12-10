import { z } from "zod";
import { ServerAutomaticTuningClient, type ClientOptions } from "./client.js";

const serverModeSchema = z
  .enum(["Custom", "Auto", "Unspecified"])
  .describe("Server-level Automatic Tuning mode.");

const optionModeActualSchema = z.enum(["Off", "On"]).describe("Automatic tuning option actual state.");

const optionModeDesiredSchema = z
  .enum(["Off", "On", "Default"])
  .describe("Automatic tuning option desired state.");

const reasonSchema = z
  .enum(["Default", "Disabled", "AutoConfigured"])
  .describe("Automatic tuning reason.");

const serverOptionsSchema = z
  .object({
    actualState: optionModeActualSchema.optional(),
    desiredState: optionModeDesiredSchema.optional(),
    reasonCode: z
      .number()
      .int()
      .optional()
      .describe("Reason code if desired and actual state are different."),
    reasonDesc: reasonSchema.optional(),
  })
  .strict();

const serverPropertiesSchema = z
  .object({
    actualState: serverModeSchema.optional(),
    desiredState: serverModeSchema.optional(),
    options: z
      .record(serverOptionsSchema)
      .optional()
      .describe("Automatic tuning options definition keyed by advisor name."),
  })
  .strict();

const automaticTuningBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: serverPropertiesSchema
      .optional()
      .describe("Server-level Automatic Tuning properties."),
  })
  .strict();

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverName = z.string().min(1).describe("The name of the server.");

export const ServerAutomaticTuningGetInput = z
  .object({ subscriptionId, resourceGroupName, serverName })
  .strict();

export const ServerAutomaticTuningUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    body: automaticTuningBodySchema.describe("The requested automatic tuning resource state."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const TUNING_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/automaticTuning/current";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ServerAutomaticTuningClient(options);
  return [
    {
      name: "sql_server_automatic_tuning_get",
      description: "Retrieves server automatic tuning options.",
      method: "GET",
      path: TUNING_PATH,
      operationId: "ServerAutomaticTuning_Get",
      inputSchema: ServerAutomaticTuningGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServerAutomaticTuningGetInput.parse(input);
        return client.getAutomaticTuning(parsed);
      },
    },
    {
      name: "sql_server_automatic_tuning_update",
      description: "Update automatic tuning options on server.",
      method: "PATCH",
      path: TUNING_PATH,
      operationId: "ServerAutomaticTuning_Update",
      inputSchema: ServerAutomaticTuningUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServerAutomaticTuningUpdateInput.parse(input);
        return client.updateAutomaticTuning(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
