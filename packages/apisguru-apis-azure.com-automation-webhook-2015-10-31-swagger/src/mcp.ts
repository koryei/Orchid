import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Webhook,
  type WebhookCreateOrUpdateParameters,
  type WebhookListResult,
  type WebhookUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Webhook API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-automation-webhook-2015-10-31-swagger";
const SERVER_VERSION = "0.0.1";

const WEBHOOKS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/webhooks";
const GENERATE_URI_PATH = `${WEBHOOKS_PATH}/generateUri`;
const WEBHOOK_PATH = `${WEBHOOKS_PATH}/{webhookName}`;

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials which uniquely identify Microsoft Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .regex(/^[-\w._]+$/)
    .describe("Name of an Azure Resource group."),
  automationAccountName: z.string().min(1).describe("The name of the automation account."),
  apiVersion: z.string().min(1).optional().describe("Client Api Version, defaults to 2015-10-31."),
};

const runbookSchema = z
  .object({ name: z.string().optional().describe("Gets or sets the name of the runbook.") })
  .strict();

const parametersSchema = z.record(z.string()).optional().describe("Gets or sets the parameters of the job.");

const listSchema = z
  .object({
    ...scopeShape,
    filter: z.string().optional().describe("The filter to apply on the operation."),
  })
  .strict();

const scopeSchema = z.object({ ...scopeShape }).strict();

const refSchema = z.object({ ...scopeShape, webhookName: z.string().min(1).describe("The webhook name.") }).strict();

const createSchema = z
  .object({
    ...scopeShape,
    webhookName: z.string().min(1).describe("The webhook name."),
    body: z
      .object({
        name: z.string().min(1).describe("Gets or sets the name of the webhook."),
        properties: z
          .object({
            expiryTime: z.string().min(1).describe("Gets or sets the expiry time (date-time)."),
            isEnabled: z.boolean().optional().describe("Gets or sets the value of the enabled flag of webhook."),
            parameters: parametersSchema,
            runOn: z.string().optional().describe("Gets or sets the name of the hybrid worker group."),
            runbook: runbookSchema,
            uri: z.string().optional().describe("Gets or sets the uri."),
          })
          .strict(),
      })
      .strict()
      .describe("The parameters supplied to the create or update webhook operation."),
  })
  .strict();

const updateSchema = z
  .object({
    ...scopeShape,
    webhookName: z.string().min(1).describe("The webhook name."),
    body: z
      .object({
        name: z.string().optional().describe("Gets or sets the name of the webhook."),
        properties: z
          .object({
            description: z.string().optional().describe("Gets or sets the description of the webhook."),
            isEnabled: z.boolean().optional().describe("Gets or sets the value of the enabled flag of webhook."),
            parameters: parametersSchema,
            runOn: z.string().optional().describe("Gets or sets the name of the hybrid worker group."),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("The parameters supplied to the update webhook operation."),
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
      name: "webhook_list_by_automation_account",
      description: "Retrieve a list of webhooks from GET /webhooks.",
      method: "GET",
      path: WEBHOOKS_PATH,
      operationId: "Webhook_ListByAutomationAccount",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<WebhookListResult> =>
          client.listWebhooks({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "webhook_generate_uri",
      description: "Generates a Uri for use in creating a webhook from POST /webhooks/generateUri.",
      method: "POST",
      path: GENERATE_URI_PATH,
      operationId: "Webhook_GenerateUri",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<string> =>
          client.generateUri({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "webhook_get",
      description: "Retrieve the webhook identified by webhook name from GET /webhooks/{webhookName}.",
      method: "GET",
      path: WEBHOOK_PATH,
      operationId: "Webhook_Get",
      inputSchema: refSchema,
      handler: (input) =>
        run(refSchema, input, async (parsed): Promise<Webhook> =>
          client.getWebhook({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            webhookName: parsed.webhookName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "webhook_create_or_update",
      description: "Create the webhook identified by webhook name from PUT /webhooks/{webhookName}.",
      method: "PUT",
      path: WEBHOOK_PATH,
      operationId: "Webhook_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Webhook> => {
          const body: WebhookCreateOrUpdateParameters = {
            name: parsed.body.name,
            properties: {
              expiryTime: parsed.body.properties.expiryTime,
              isEnabled: parsed.body.properties.isEnabled,
              parameters: parsed.body.properties.parameters,
              runOn: parsed.body.properties.runOn,
              runbook: parsed.body.properties.runbook,
              uri: parsed.body.properties.uri,
            },
          };
          return client.createOrUpdateWebhook({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            webhookName: parsed.webhookName,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
    {
      name: "webhook_update",
      description: "Update the webhook identified by webhook name from PATCH /webhooks/{webhookName}.",
      method: "PATCH",
      path: WEBHOOK_PATH,
      operationId: "Webhook_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Webhook> => {
          const body: WebhookUpdateParameters = {
            name: parsed.body.name,
            properties:
              parsed.body.properties === undefined
                ? undefined
                : {
                    description: parsed.body.properties.description,
                    isEnabled: parsed.body.properties.isEnabled,
                    parameters: parsed.body.properties.parameters,
                    runOn: parsed.body.properties.runOn,
                  },
          };
          return client.updateWebhook({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            webhookName: parsed.webhookName,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
    {
      name: "webhook_delete",
      description: "Delete the webhook by name from DELETE /webhooks/{webhookName}.",
      method: "DELETE",
      path: WEBHOOK_PATH,
      operationId: "Webhook_Delete",
      inputSchema: refSchema,
      handler: (input) =>
        run(refSchema, input, async (parsed): Promise<string> => {
          await client.deleteWebhook({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            automationAccountName: parsed.automationAccountName,
            webhookName: parsed.webhookName,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
        }),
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
