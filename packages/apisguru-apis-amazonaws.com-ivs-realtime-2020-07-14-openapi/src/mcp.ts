import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the IVS Real-Time API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-ivs-realtime-2020-07-14-openapi";
const SERVER_VERSION = "2020-07-14";

const stringMap = z.object({}).catchall(z.string());
const capabilities = z.array(z.enum(["PUBLISH", "SUBSCRIBE"])).min(0).max(2);
const stageArn = z.string().min(1).max(128).describe("Stage ARN, e.g. arn:aws:ivs:us-east-1:123456789012:stage/AbCdEfGhIjKl");
const sessionId = z.string().min(16).max(16).describe("Stage session id, e.g. st-AbCdEfGhIjKlMnOp");
const resourceArn = z
  .string()
  .min(1)
  .max(128)
  .describe("URL-encoded ARN of the resource, e.g. arn:aws:ivs:us-east-1:123456789012:stage/AbCdEfGhIjKl");
const pagination = {
  maxResults: z.number().int().min(1).max(100).optional().describe("Maximum number of results to return (default 50)."),
  nextToken: z.string().max(1024).optional().describe("Pagination token from a previous response."),
};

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
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const createParticipantTokenSchema = z
  .object({
    stageArn,
    attributes: stringMap.optional().describe("Attributes encoded into the token (max 1 KB total)."),
    capabilities: capabilities.optional().describe("Capabilities allowed in the stage (default PUBLISH, SUBSCRIBE)."),
    duration: z.number().int().min(1).max(20160).optional().describe("Token lifetime in minutes (default 720)."),
    userId: z.string().max(128).optional().describe("Customer-assigned name identifying the token."),
  })
  .strict();

const createStageSchema = z
  .object({
    name: z.string().max(128).optional().describe("Optional stage name."),
    participantTokenConfigurations: z
      .array(
        z
          .object({
            attributes: stringMap.optional(),
            capabilities: capabilities.optional(),
            duration: z.number().int().min(1).max(20160).optional(),
            userId: z.string().max(128).optional(),
          })
          .strict()
      )
      .max(12)
      .optional()
      .describe("Participant token configurations attached to the new stage."),
    tags: stringMap.optional().describe("Tags attached to the stage (max 50)."),
  })
  .strict();

const deleteStageSchema = z.object({ arn: stageArn.describe("ARN of the stage to be deleted.") }).strict();

const disconnectParticipantSchema = z
  .object({
    participantId: z.string().min(1).describe("Identifier of the participant to disconnect."),
    stageArn,
    reason: z.string().max(128).optional().describe("Why the participant is being disconnected."),
  })
  .strict();

const getParticipantSchema = z.object({ participantId: z.string().min(1), sessionId, stageArn }).strict();

const getStageSchema = z.object({ arn: stageArn }).strict();

const getStageSessionSchema = z.object({ sessionId, stageArn }).strict();

const listParticipantEventsSchema = z
  .object({ participantId: z.string().min(1), sessionId, stageArn, ...pagination })
  .strict();

const listParticipantsSchema = z
  .object({
    sessionId,
    stageArn,
    filterByPublished: z.boolean().optional().describe("Only participants who published."),
    filterByState: z.enum(["CONNECTED", "DISCONNECTED"]).optional().describe("Only participants in this state."),
    filterByUserId: z.string().max(128).optional().describe("Only participants matching this user id."),
    ...pagination,
  })
  .strict();

const listStageSessionsSchema = z.object({ stageArn, ...pagination }).strict();

const listStagesSchema = z.object({ ...pagination }).strict();

const listTagsForResourceSchema = z.object({ resourceArn }).strict();

const tagResourceSchema = z.object({ resourceArn, tags: stringMap.describe("Tags to add or update (max 50).") }).strict();

const untagResourceSchema = z
  .object({ resourceArn, tagKeys: z.array(z.string()).max(50).describe("Tag keys to remove.") })
  .strict();

const updateStageSchema = z
  .object({ arn: stageArn, name: z.string().max(128).optional().describe("New stage name.") })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "create_participant_token",
      description: "Create an additional participant token for a stage (POST /CreateParticipantToken).",
      method: "POST",
      path: "/CreateParticipantToken",
      operationId: "CreateParticipantToken",
      inputSchema: createParticipantTokenSchema,
      handler: (input) =>
        run(createParticipantTokenSchema, input, (parsed) => client.createParticipantToken(parsed)),
    },
    {
      name: "create_stage",
      description: "Create a stage, optionally with participant tokens (POST /CreateStage).",
      method: "POST",
      path: "/CreateStage",
      operationId: "CreateStage",
      inputSchema: createStageSchema,
      handler: (input) => run(createStageSchema, input, (parsed) => client.createStage(parsed)),
    },
    {
      name: "delete_stage",
      description: "Shut down and delete a stage, disconnecting all participants (POST /DeleteStage).",
      method: "POST",
      path: "/DeleteStage",
      operationId: "DeleteStage",
      inputSchema: deleteStageSchema,
      handler: (input) => run(deleteStageSchema, input, (parsed) => client.deleteStage(parsed)),
    },
    {
      name: "disconnect_participant",
      description: "Disconnect and revoke a participant from a stage (POST /DisconnectParticipant).",
      method: "POST",
      path: "/DisconnectParticipant",
      operationId: "DisconnectParticipant",
      inputSchema: disconnectParticipantSchema,
      handler: (input) => run(disconnectParticipantSchema, input, (parsed) => client.disconnectParticipant(parsed)),
    },
    {
      name: "get_participant",
      description: "Get information about a participant token (POST /GetParticipant).",
      method: "POST",
      path: "/GetParticipant",
      operationId: "GetParticipant",
      inputSchema: getParticipantSchema,
      handler: (input) => run(getParticipantSchema, input, (parsed) => client.getParticipant(parsed)),
    },
    {
      name: "get_stage",
      description: "Get information for a stage (POST /GetStage).",
      method: "POST",
      path: "/GetStage",
      operationId: "GetStage",
      inputSchema: getStageSchema,
      handler: (input) => run(getStageSchema, input, (parsed) => client.getStage(parsed)),
    },
    {
      name: "get_stage_session",
      description: "Get information for a stage session (POST /GetStageSession).",
      method: "POST",
      path: "/GetStageSession",
      operationId: "GetStageSession",
      inputSchema: getStageSessionSchema,
      handler: (input) => run(getStageSessionSchema, input, (parsed) => client.getStageSession(parsed)),
    },
    {
      name: "list_participant_events",
      description: "List events for a participant during a stage session (POST /ListParticipantEvents).",
      method: "POST",
      path: "/ListParticipantEvents",
      operationId: "ListParticipantEvents",
      inputSchema: listParticipantEventsSchema,
      handler: (input) => run(listParticipantEventsSchema, input, (parsed) => client.listParticipantEvents(parsed)),
    },
    {
      name: "list_participants",
      description: "List all participants in a stage session (POST /ListParticipants).",
      method: "POST",
      path: "/ListParticipants",
      operationId: "ListParticipants",
      inputSchema: listParticipantsSchema,
      handler: (input) => run(listParticipantsSchema, input, (parsed) => client.listParticipants(parsed)),
    },
    {
      name: "list_stage_sessions",
      description: "List all sessions for a stage (POST /ListStageSessions).",
      method: "POST",
      path: "/ListStageSessions",
      operationId: "ListStageSessions",
      inputSchema: listStageSessionsSchema,
      handler: (input) => run(listStageSessionsSchema, input, (parsed) => client.listStageSessions(parsed)),
    },
    {
      name: "list_stages",
      description: "List summary information about all stages in the region (POST /ListStages).",
      method: "POST",
      path: "/ListStages",
      operationId: "ListStages",
      inputSchema: listStagesSchema,
      handler: (input) => run(listStagesSchema, input, (parsed) => client.listStages(parsed)),
    },
    {
      name: "list_tags_for_resource",
      description: "Get AWS tags for the specified ARN (GET /tags/{resourceArn}).",
      method: "GET",
      path: "/tags/{resourceArn}",
      operationId: "ListTagsForResource",
      inputSchema: listTagsForResourceSchema,
      handler: (input) => run(listTagsForResourceSchema, input, (parsed) => client.listTagsForResource(parsed)),
    },
    {
      name: "tag_resource",
      description: "Add or update tags for the specified ARN (POST /tags/{resourceArn}).",
      method: "POST",
      path: "/tags/{resourceArn}",
      operationId: "TagResource",
      inputSchema: tagResourceSchema,
      handler: (input) => run(tagResourceSchema, input, (parsed) => client.tagResource(parsed)),
    },
    {
      name: "untag_resource",
      description: "Remove tags from the specified ARN (DELETE /tags/{resourceArn}#tagKeys).",
      method: "DELETE",
      path: "/tags/{resourceArn}#tagKeys",
      operationId: "UntagResource",
      inputSchema: untagResourceSchema,
      handler: (input) => run(untagResourceSchema, input, (parsed) => client.untagResource(parsed)),
    },
    {
      name: "update_stage",
      description: "Update a stage configuration (POST /UpdateStage).",
      method: "POST",
      path: "/UpdateStage",
      operationId: "UpdateStage",
      inputSchema: updateStageSchema,
      handler: (input) => run(updateStageSchema, input, (parsed) => client.updateStage(parsed)),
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
