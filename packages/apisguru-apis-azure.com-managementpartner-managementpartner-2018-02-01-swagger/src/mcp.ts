import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationList,
  type PartnerBody,
  type PartnerResponse,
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

/** Semantic MCP server exposing every operation of the ManagementPartner RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-managementpartner-managementpartner-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ManagementPartner/operations";
const PARTNERS_PATH = "/providers/Microsoft.ManagementPartner/partners";
const PARTNER_PATH = "/providers/Microsoft.ManagementPartner/partners/{partnerId}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-02-01");

const partnerIdSchema = z
  .string()
  .min(1)
  .describe("Id of the Partner");

const partnerPropertiesSchema = z
  .object({
    createdTime: z.string().optional().describe("DateTime when the partner was created."),
    objectId: z.string().optional().describe("The object id."),
    partnerId: z.string().optional().describe("The partner id."),
    partnerName: z.string().optional().describe("The partner name."),
    state: z.enum(["Active", "Deleted"]).optional().describe("The management partner state."),
    tenantId: z.string().optional().describe("The tenant id."),
    updatedTime: z.string().optional().describe("DateTime when the partner was updated."),
    version: z.string().optional().describe("The version."),
  })
  .strict();

const partnerBodySchema = z
  .object({
    etag: z.number().optional().describe("Type of the partner."),
    properties: partnerPropertiesSchema.optional().describe("The management partner properties."),
  })
  .strict();

const listSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const partnerIdSchemaObject = z
  .object({
    partnerId: partnerIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const partnerWriteSchema = z
  .object({
    partnerId: partnerIdSchema,
    apiVersion: apiVersionSchema,
    body: partnerBodySchema.optional().describe("Optional partner resource payload."),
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
      name: "operation_list",
      description: `Lists all the operations available on the ManagementPartner RP from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operation_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OperationList> =>
          client.operationList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "partners_get",
      description:
        `Gets the management partner for the caller's objectId and tenantId from GET ${PARTNERS_PATH}.`,
      method: "GET",
      path: PARTNERS_PATH,
      operationId: "Partners_Get",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PartnerResponse> =>
          client.partnersGet({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "partner_get",
      description: `Gets a specific partner by partnerId, objectId and tenantId from GET ${PARTNER_PATH}.`,
      method: "GET",
      path: PARTNER_PATH,
      operationId: "Partner_Get",
      inputSchema: partnerIdSchemaObject,
      handler: (input) =>
        run(partnerIdSchemaObject, input, async (parsed): Promise<PartnerResponse> =>
          client.partnerGet({ partnerId: parsed.partnerId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "partner_create",
      description: `Creates a management partner for the objectId and tenantId from PUT ${PARTNER_PATH}.`,
      method: "PUT",
      path: PARTNER_PATH,
      operationId: "Partner_Create",
      inputSchema: partnerWriteSchema,
      handler: (input) =>
        run(partnerWriteSchema, input, async (parsed): Promise<PartnerResponse> =>
          client.partnerCreate({
            partnerId: parsed.partnerId,
            apiVersion: parsed.apiVersion,
            body: parsed.body as PartnerBody | undefined,
          })
        ),
    },
    {
      name: "partner_update",
      description: `Updates the management partner for the objectId and tenantId from PATCH ${PARTNER_PATH}.`,
      method: "PATCH",
      path: PARTNER_PATH,
      operationId: "Partner_Update",
      inputSchema: partnerWriteSchema,
      handler: (input) =>
        run(partnerWriteSchema, input, async (parsed): Promise<PartnerResponse> =>
          client.partnerUpdate({
            partnerId: parsed.partnerId,
            apiVersion: parsed.apiVersion,
            body: parsed.body as PartnerBody | undefined,
          })
        ),
    },
    {
      name: "partner_delete",
      description: `Deletes the management partner for the objectId and tenantId from DELETE ${PARTNER_PATH}.`,
      method: "DELETE",
      path: PARTNER_PATH,
      operationId: "Partner_Delete",
      inputSchema: partnerIdSchemaObject,
      handler: (input) =>
        run(partnerIdSchemaObject, input, async (parsed): Promise<undefined> =>
          client.partnerDelete({ partnerId: parsed.partnerId, apiVersion: parsed.apiVersion })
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
