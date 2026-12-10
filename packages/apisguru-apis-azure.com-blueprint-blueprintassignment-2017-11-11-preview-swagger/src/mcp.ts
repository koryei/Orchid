import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Assignment,
  type AssignmentList,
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

/** Semantic MCP server exposing every operation of the Blueprint Assignment API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-blueprint-blueprintassignment-2017-11-11-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ASSIGNMENTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments";
const ASSIGNMENT_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Blueprint/blueprintAssignments/{assignmentName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-11-11-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscriptionId the Blueprint assignment is scoped to");

const assignmentNameSchema = z
  .string()
  .min(1)
  .describe("Name of the Blueprint assignment");

const managedServiceIdentitySchema = z
  .object({
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    type: z.enum(["None", "SystemAssigned", "UserAssigned"]),
  })
  .strict();

const parameterValueCollectionSchema = z
  .record(
    z
      .object({
        description: z.string().optional(),
        value: z.unknown().optional(),
        reference: z
          .object({
            keyVault: z.object({ id: z.string() }).strict(),
            secretName: z.string(),
            secretVersion: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
  )
  .describe("Dictionary of Blueprint parameter names to their values or secret references");

const resourceGroupValueCollectionSchema = z
  .record(
    z
      .object({
        location: z.string().optional(),
        name: z.string().optional(),
      })
      .strict()
  )
  .describe("Dictionary mapping resource group placeholders to the resource groups to create");

const assignmentSchema = z
  .object({
    location: z.string().describe("The location of this Blueprint assignment"),
    identity: managedServiceIdentitySchema,
    properties: z
      .object({
        blueprintId: z.string().optional(),
        description: z.string().max(500).optional(),
        displayName: z.string().max(256).optional(),
        locks: z.object({ mode: z.enum(["None", "AllResources"]).optional() }).strict().optional(),
        parameters: parameterValueCollectionSchema,
        resourceGroups: resourceGroupValueCollectionSchema,
      })
      .strict(),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const assignmentsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    assignmentName: assignmentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const assignmentCreateOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    assignmentName: assignmentNameSchema,
    apiVersion: apiVersionSchema,
    body: assignmentSchema,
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
      name: "assignments_list",
      description: `List Blueprint assignments within a subscription from GET ${ASSIGNMENTS_PATH}.`,
      method: "GET",
      path: ASSIGNMENTS_PATH,
      operationId: "Assignments_List",
      inputSchema: assignmentsListSchema,
      handler: (input) =>
        run(
          assignmentsListSchema,
          input,
          async (parsed): Promise<AssignmentList> =>
            client.assignmentsList({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "assignments_get",
      description: `Get a Blueprint assignment from GET ${ASSIGNMENT_PATH}.`,
      method: "GET",
      path: ASSIGNMENT_PATH,
      operationId: "Assignments_Get",
      inputSchema: assignmentSchemaInput,
      handler: (input) =>
        run(
          assignmentSchemaInput,
          input,
          async (parsed): Promise<Assignment> =>
            client.assignmentsGet({
              subscriptionId: parsed.subscriptionId,
              assignmentName: parsed.assignmentName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "assignments_create_or_update",
      description: `Create or update a Blueprint assignment from PUT ${ASSIGNMENT_PATH}.`,
      method: "PUT",
      path: ASSIGNMENT_PATH,
      operationId: "Assignments_CreateOrUpdate",
      inputSchema: assignmentCreateOrUpdateSchema,
      handler: (input) =>
        run(
          assignmentCreateOrUpdateSchema,
          input,
          async (parsed): Promise<Assignment> =>
            client.assignmentsCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              assignmentName: parsed.assignmentName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as Assignment,
            })
        ),
    },
    {
      name: "assignments_delete",
      description: `Delete a Blueprint assignment from DELETE ${ASSIGNMENT_PATH}.`,
      method: "DELETE",
      path: ASSIGNMENT_PATH,
      operationId: "Assignments_Delete",
      inputSchema: assignmentSchemaInput,
      handler: (input) =>
        run(
          assignmentSchemaInput,
          input,
          async (parsed): Promise<Assignment | undefined> =>
            client.assignmentsDelete({
              subscriptionId: parsed.subscriptionId,
              assignmentName: parsed.assignmentName,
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
