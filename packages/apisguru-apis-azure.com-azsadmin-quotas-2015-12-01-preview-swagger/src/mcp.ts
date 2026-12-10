import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Quota,
  type QuotaList,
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

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolInfo {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Quotas API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolInfo[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-quotas-2015-12-01-preview-swagger";
const SERVER_VERSION = "2015.12.1";

const COLLECTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/quotas";
const ITEM_PATH = `${COLLECTION_PATH}/{quotaName}`;

const apiVersionField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version, e.g. 2015-12-01-preview");

const subscriptionIdField = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Azure subscription");

const locationField = z.string().min(1).describe("Location of the resource, e.g. local");

const quotaNameField = z.string().min(1).describe("Name of the quota");

const quotaPropertiesSchema = z
  .object({
    availabilitySetCount: z.number().int().min(0).optional().describe("Maximum number of availability sets allowed"),
    coresLimit: z.number().int().min(0).optional().describe("Maximum number of cores allowed"),
    virtualMachineCount: z.number().int().min(0).optional().describe("Maximum number of virtual machines allowed"),
    vmScaleSetCount: z.number().int().min(0).optional().describe("Maximum number of scale sets allowed"),
  })
  .strict();

const quotaSchema = z
  .object({
    id: z.string().optional().describe("ID of the resource"),
    location: z.string().optional().describe("Location of the resource"),
    name: z.string().optional().describe("Name of the resource"),
    type: z.string().optional().describe("Type of Resource"),
    properties: quotaPropertiesSchema.optional().describe("Properties for a Quota"),
  })
  .strict();

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    location: locationField,
    apiVersion: apiVersionField,
  })
  .strict();

const quotasListSchema = scopeSchema;

const quotaNameSchema = scopeSchema.extend({
  quotaName: quotaNameField,
});

const quotasCreateOrUpdateSchema = quotaNameSchema.extend({
  body: quotaSchema.describe("New quota to create"),
});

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
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "quotas_list",
      description: `Lists all existing quotas for a subscription and location (${COLLECTION_PATH}).`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "Quotas_List",
      inputSchema: quotasListSchema,
      handler: (input) =>
        run(
          quotasListSchema,
          input,
          async (parsed): Promise<QuotaList> =>
            client.quotasList({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "quotas_get",
      description: `Returns the requested quota (${ITEM_PATH}).`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "Quotas_Get",
      inputSchema: quotaNameSchema,
      handler: (input) =>
        run(
          quotaNameSchema,
          input,
          async (parsed): Promise<Quota> =>
            client.quotasGet({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              quotaName: parsed.quotaName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "quotas_delete",
      description: `Deletes the specified quota (${ITEM_PATH}).`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "Quotas_Delete",
      inputSchema: quotaNameSchema,
      handler: (input) =>
        run(quotaNameSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.quotasDelete({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            quotaName: parsed.quotaName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true };
        }),
    },
    {
      name: "quotas_create_or_update",
      description: `Creates or updates a quota (${ITEM_PATH}).`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "Quotas_CreateOrUpdate",
      inputSchema: quotasCreateOrUpdateSchema,
      handler: (input) =>
        run(
          quotasCreateOrUpdateSchema,
          input,
          async (parsed): Promise<Quota> =>
            client.quotasCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              quotaName: parsed.quotaName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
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
