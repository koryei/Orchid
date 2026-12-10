import { z } from "zod";
import {
  ApiError,
  OamClient,
  OPERATIONS_METADATA,
  type ClientOptions,
  type JsonObject,
  type OamOperationId,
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

/** The subset of an MCP tool that a server advertises through `listTools`. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the OAM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-oam-2022-06-10-openapi";
const SERVER_VERSION = "2022-06-10";

const resourceArn = z
  .string()
  .regex(/^arn:(\w|-)+:oam:.+:.+:.+.*$/, "must be an OAM ARN")
  .describe("The ARN of the resource, for example arn:aws:oam:us-east-1:123456789012:sink/abc");
const identifier = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_:.\-/]{0,2047}$/, "must be a valid OAM ARN or identifier")
  .describe("The ARN of the link or sink");
const sinkIdentifier = identifier.describe("The ARN of the sink");
const labelTemplate = z
  .string()
  .min(1)
  .max(64)
  .describe(
    "A human-readable label for the source account, optionally using $AccountName, $AccountEmail or $AccountEmailNoDomain"
  );
const resourceTypes = z
  .array(z.enum(["AWS::CloudWatch::Metric", "AWS::Logs::LogGroup", "AWS::XRay::Trace"]))
  .min(1)
  .max(50)
  .describe("The types of observability data shared through the link");
const tags = z
  .record(z.string().max(256))
  .describe("Tag key/value pairs to associate with the resource");
const tagKeys = z
  .array(z.string().min(1).max(128))
  .min(1)
  .describe("The tag keys to remove from the resource");

const SCHEMAS = {
  CreateLink: z
    .object({
      LabelTemplate: labelTemplate,
      ResourceTypes: resourceTypes,
      SinkIdentifier: sinkIdentifier,
      Tags: tags.optional(),
    })
    .strict(),
  CreateSink: z
    .object({
      Name: z
        .string()
        .min(1)
        .max(255)
        .regex(/^[a-zA-Z0-9_.-]{1,255}$/, "must match [a-zA-Z0-9_.-]{1,255}")
        .describe("A name for the sink"),
      Tags: tags.optional(),
    })
    .strict(),
  DeleteLink: z.object({ Identifier: identifier.describe("The ARN of the link to delete") }).strict(),
  DeleteSink: z.object({ Identifier: identifier.describe("The ARN of the sink to delete") }).strict(),
  GetLink: z.object({ Identifier: identifier.describe("The ARN of the link to retrieve") }).strict(),
  GetSink: z.object({ Identifier: identifier.describe("The ARN of the sink to retrieve") }).strict(),
  GetSinkPolicy: z
    .object({
      SinkIdentifier: sinkIdentifier.describe("The ARN of the sink to retrieve the policy of"),
    })
    .strict(),
  ListAttachedLinks: z
    .object({
      SinkIdentifier: sinkIdentifier,
      MaxResults: z.number().int().min(1).max(1000).optional(),
      NextToken: z.string().min(1).optional(),
    })
    .strict(),
  ListLinks: z
    .object({
      MaxResults: z.number().int().min(1).max(5).optional(),
      NextToken: z.string().min(1).optional(),
    })
    .strict(),
  ListSinks: z
    .object({
      MaxResults: z.number().int().min(1).max(100).optional(),
      NextToken: z.string().min(1).optional(),
    })
    .strict(),
  ListTagsForResource: z.object({ ResourceArn: resourceArn }).strict(),
  TagResource: z.object({ ResourceArn: resourceArn, Tags: tags }).strict(),
  UntagResource: z.object({ ResourceArn: resourceArn, tagKeys }).strict(),
  PutSinkPolicy: z
    .object({
      SinkIdentifier: sinkIdentifier,
      Policy: z
        .string()
        .min(1)
        .describe(
          "The JSON policy document, with quotation marks escaped and no newlines, granting source accounts permission to link to this sink"
        ),
    })
    .strict(),
  UpdateLink: z
    .object({
      Identifier: identifier.describe("The ARN of the link to update"),
      ResourceTypes: resourceTypes,
    })
    .strict(),
} satisfies Record<OamOperationId, z.ZodTypeAny>;

const DESCRIPTIONS = {
  CreateLink: "Creates a link between a source account and a sink in a monitoring account.",
  CreateSink: "Creates a sink in the current account so it can act as a monitoring account.",
  DeleteLink: "Deletes a link between a monitoring account sink and a source account.",
  DeleteSink: "Deletes a sink; all links to the sink must be deleted first.",
  GetLink: "Returns complete information about one link.",
  GetSink: "Returns complete information about one monitoring account sink.",
  GetSinkPolicy: "Returns the current sink policy attached to a sink.",
  ListAttachedLinks: "Lists the source account links attached to a monitoring account sink.",
  ListLinks: "Lists the links from this source account to monitoring account sinks.",
  ListSinks: "Lists the sinks created in this monitoring account.",
  ListTagsForResource: "Displays the tags associated with an OAM sink or link.",
  TagResource: "Assigns one or more tags (key-value pairs) to a sink or link.",
  UntagResource: "Removes one or more tags from a sink or link.",
  PutSinkPolicy: "Creates or updates the resource policy that lets source accounts link to a sink.",
  UpdateLink: "Changes the types of data shared from a source account to its linked sink.",
} satisfies Record<OamOperationId, string>;

/** Convert an operation ID to a snake_case MCP tool name. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OamClient): readonly McpTool[] {
  return OPERATIONS_METADATA.map((operation): McpTool => {
    const operationId = operation.operationId;
    const inputSchema = SCHEMAS[operationId];
    return {
      name: toolName(operationId),
      description: DESCRIPTIONS[operationId],
      method: operation.method,
      path: operation.path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(
            new Error(
              `Invalid input: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`
            )
          );
        }
        try {
          const result: JsonObject = await client.invoke(operationId, parsed.data);
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OamClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OamClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OamClient());

export type { ClientOptions };
