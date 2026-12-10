import { z } from "zod";
import {
  ApiError,
  FUNCTION_TYPES,
  OrchidClient,
  type ClientOptions,
  type FunctionType,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Automation Actions V4 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-hubapi.com-automation-v4-openapi";
const SERVER_VERSION = "0.0.1";

const appIdField = z.number().int().describe("The app id (developer portal app) owning the definition");
const definitionIdField = z.string().min(1).describe("The extension definition id");
const functionTypeField = z.enum(FUNCTION_TYPES).describe("The function hook type");
const functionIdField = z.string().min(1).describe("The function id");
const revisionIdField = z.string().min(1).describe("The revision id");
const jsonObjectField = z.record(z.string(), z.unknown()).describe("A JSON object payload");
const outputFieldsField = z
  .record(z.string(), z.string())
  .describe("Output fields produced by the callback, keyed by field name");
const archivedField = z.boolean().optional().describe("Return only archived results");
const limitField = z.number().int().optional().describe("The maximum number of results to display per page");
const afterField = z
  .string()
  .optional()
  .describe("The paging cursor token of the last successfully read resource");

const definitionPageSchema = z
  .object({ appId: appIdField, limit: limitField, after: afterField, archived: archivedField })
  .strict();

const createDefinitionSchema = z.object({ appId: appIdField, body: jsonObjectField }).strict();

const definitionIdSchema = z.object({ appId: appIdField, definitionId: definitionIdField }).strict();

const getDefinitionSchema = z
  .object({ appId: appIdField, definitionId: definitionIdField, archived: archivedField })
  .strict();

const patchDefinitionSchema = z
  .object({ appId: appIdField, definitionId: definitionIdField, body: jsonObjectField })
  .strict();

const functionTypeSchema = z
  .object({ appId: appIdField, definitionId: definitionIdField, functionType: functionTypeField })
  .strict();

const functionIdSchema = z
  .object({
    appId: appIdField,
    definitionId: definitionIdField,
    functionType: functionTypeField,
    functionId: functionIdField,
  })
  .strict();

const functionSourceField = z.string().describe("The source code of the function");

const putFunctionByTypeSchema = functionTypeSchema
  .extend({ functionSource: functionSourceField })
  .strict();

const putFunctionByIdSchema = functionIdSchema.extend({ functionSource: functionSourceField }).strict();

const revisionPageSchema = z
  .object({ appId: appIdField, definitionId: definitionIdField, limit: limitField, after: afterField })
  .strict();

const revisionIdSchema = z
  .object({ appId: appIdField, definitionId: definitionIdField, revisionId: revisionIdField })
  .strict();

const callbackCompleteSchema = z
  .object({ callbackId: z.string().min(1).describe("The callback id"), outputFields: outputFieldsField })
  .strict();

const callbackBatchSchema = z
  .object({
    inputs: z
      .array(z.object({ callbackId: z.string().min(1), outputFields: outputFieldsField }).strict())
      .min(1)
      .describe("Callbacks to complete"),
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "complete_callback_batch",
      description: "Completes a batch of callbacks (POST /automation/v4/actions/callbacks/complete).",
      method: "POST",
      path: "/automation/v4/actions/callbacks/complete",
      operationId: "completeCallbackBatch",
      inputSchema: callbackBatchSchema,
      handler: (input) =>
        run(callbackBatchSchema, input, async (parsed) =>
          client.completeCallbackBatch({ inputs: parsed.inputs })
        ),
    },
    {
      name: "complete_callback",
      description:
        "Completes a single callback (POST /automation/v4/actions/callbacks/{callbackId}/complete).",
      method: "POST",
      path: "/automation/v4/actions/callbacks/{callbackId}/complete",
      operationId: "completeCallback",
      inputSchema: callbackCompleteSchema,
      handler: (input) =>
        run(callbackCompleteSchema, input, async (parsed) =>
          client.completeCallback(parsed.callbackId, { outputFields: parsed.outputFields })
        ),
    },
    {
      name: "get_action_definitions_page",
      description: "Get paged extension definitions for an app (GET /automation/v4/actions/{appId}).",
      method: "GET",
      path: "/automation/v4/actions/{appId}",
      operationId: "getActionDefinitionsPage",
      inputSchema: definitionPageSchema,
      handler: (input) =>
        run(definitionPageSchema, input, async (parsed) =>
          client.getActionDefinitionsPage(parsed.appId, {
            limit: parsed.limit,
            after: parsed.after,
            archived: parsed.archived,
          })
        ),
    },
    {
      name: "create_action_definition",
      description: "Create a new extension definition (POST /automation/v4/actions/{appId}).",
      method: "POST",
      path: "/automation/v4/actions/{appId}",
      operationId: "createActionDefinition",
      inputSchema: createDefinitionSchema,
      handler: (input) =>
        run(createDefinitionSchema, input, async (parsed) =>
          client.createActionDefinition(parsed.appId, parsed.body as JsonObject)
        ),
    },
    {
      name: "archive_action_definition",
      description:
        "Archive an extension definition (DELETE /automation/v4/actions/{appId}/{definitionId}).",
      method: "DELETE",
      path: "/automation/v4/actions/{appId}/{definitionId}",
      operationId: "archiveActionDefinition",
      inputSchema: definitionIdSchema,
      handler: (input) =>
        run(definitionIdSchema, input, async (parsed) =>
          client.archiveActionDefinition(parsed.appId, parsed.definitionId)
        ),
    },
    {
      name: "get_action_definition_by_id",
      description:
        "Get extension definition by id (GET /automation/v4/actions/{appId}/{definitionId}).",
      method: "GET",
      path: "/automation/v4/actions/{appId}/{definitionId}",
      operationId: "getActionDefinitionById",
      inputSchema: getDefinitionSchema,
      handler: (input) =>
        run(getDefinitionSchema, input, async (parsed) =>
          client.getActionDefinitionById(parsed.appId, parsed.definitionId, { archived: parsed.archived })
        ),
    },
    {
      name: "patch_action_definition",
      description:
        "Patch an existing extension definition (PATCH /automation/v4/actions/{appId}/{definitionId}).",
      method: "PATCH",
      path: "/automation/v4/actions/{appId}/{definitionId}",
      operationId: "patchActionDefinition",
      inputSchema: patchDefinitionSchema,
      handler: (input) =>
        run(patchDefinitionSchema, input, async (parsed) =>
          client.patchActionDefinition(parsed.appId, parsed.definitionId, parsed.body as JsonObject)
        ),
    },
    {
      name: "get_action_functions_page",
      description:
        "Get all functions for a given definition (GET /automation/v4/actions/{appId}/{definitionId}/functions).",
      method: "GET",
      path: "/automation/v4/actions/{appId}/{definitionId}/functions",
      operationId: "getActionFunctionsPage",
      inputSchema: definitionIdSchema,
      handler: (input) =>
        run(definitionIdSchema, input, async (parsed) =>
          client.getActionFunctionsPage(parsed.appId, parsed.definitionId)
        ),
    },
    {
      name: "archive_action_function_by_type",
      description:
        "Delete a function for a definition by type (DELETE /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}).",
      method: "DELETE",
      path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}",
      operationId: "archiveActionFunctionByType",
      inputSchema: functionTypeSchema,
      handler: (input) =>
        run(functionTypeSchema, input, async (parsed) =>
          client.archiveActionFunctionByType(
            parsed.appId,
            parsed.definitionId,
            parsed.functionType as FunctionType
          )
        ),
    },
    {
      name: "get_action_function_by_type",
      description:
        "Get a function by type for a definition (GET /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}).",
      method: "GET",
      path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}",
      operationId: "getActionFunctionByType",
      inputSchema: functionTypeSchema,
      handler: (input) =>
        run(functionTypeSchema, input, async (parsed) =>
          client.getActionFunctionByType(
            parsed.appId,
            parsed.definitionId,
            parsed.functionType as FunctionType
          )
        ),
    },
    {
      name: "create_or_replace_action_function_by_type",
      description:
        "Insert a function for a definition by type (PUT /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}).",
      method: "PUT",
      path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}",
      operationId: "createOrReplaceActionFunctionByType",
      inputSchema: putFunctionByTypeSchema,
      handler: (input) =>
        run(putFunctionByTypeSchema, input, async (parsed) =>
          client.createOrReplaceActionFunctionByType(
            parsed.appId,
            parsed.definitionId,
            parsed.functionType as FunctionType,
            parsed.functionSource
          )
        ),
    },
    {
      name: "archive_action_function",
      description:
        "Archive a function for a definition (DELETE /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}).",
      method: "DELETE",
      path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}",
      operationId: "archiveActionFunction",
      inputSchema: functionIdSchema,
      handler: (input) =>
        run(functionIdSchema, input, async (parsed) =>
          client.archiveActionFunction(
            parsed.appId,
            parsed.definitionId,
            parsed.functionType as FunctionType,
            parsed.functionId
          )
        ),
    },
    {
      name: "get_action_function_by_id",
      description:
        "Get a function for a given definition (GET /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}).",
      method: "GET",
      path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}",
      operationId: "getActionFunctionById",
      inputSchema: functionIdSchema,
      handler: (input) =>
        run(functionIdSchema, input, async (parsed) =>
          client.getActionFunctionById(
            parsed.appId,
            parsed.definitionId,
            parsed.functionType as FunctionType,
            parsed.functionId
          )
        ),
    },
    {
      name: "create_or_replace_action_function",
      description:
        "Insert a function for a definition (PUT /automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}).",
      method: "PUT",
      path: "/automation/v4/actions/{appId}/{definitionId}/functions/{functionType}/{functionId}",
      operationId: "createOrReplaceActionFunction",
      inputSchema: putFunctionByIdSchema,
      handler: (input) =>
        run(putFunctionByIdSchema, input, async (parsed) =>
          client.createOrReplaceActionFunction(
            parsed.appId,
            parsed.definitionId,
            parsed.functionType as FunctionType,
            parsed.functionId,
            parsed.functionSource
          )
        ),
    },
    {
      name: "get_action_revisions_page",
      description:
        "Get all revisions for a given definition (GET /automation/v4/actions/{appId}/{definitionId}/revisions).",
      method: "GET",
      path: "/automation/v4/actions/{appId}/{definitionId}/revisions",
      operationId: "getActionRevisionsPage",
      inputSchema: revisionPageSchema,
      handler: (input) =>
        run(revisionPageSchema, input, async (parsed) =>
          client.getActionRevisionsPage(parsed.appId, parsed.definitionId, {
            limit: parsed.limit,
            after: parsed.after,
          })
        ),
    },
    {
      name: "get_action_revision_by_id",
      description:
        "Get a revision for a definition by revision id (GET /automation/v4/actions/{appId}/{definitionId}/revisions/{revisionId}).",
      method: "GET",
      path: "/automation/v4/actions/{appId}/{definitionId}/revisions/{revisionId}",
      operationId: "getActionRevisionById",
      inputSchema: revisionIdSchema,
      handler: (input) =>
        run(revisionIdSchema, input, async (parsed) =>
          client.getActionRevisionById(parsed.appId, parsed.definitionId, parsed.revisionId)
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
