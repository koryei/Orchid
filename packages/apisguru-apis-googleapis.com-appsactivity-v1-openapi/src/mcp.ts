/**
 * Semantic MCP server for the Google Drive Activity API (appsactivity v1).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AppsActivityClient,
  type ClientOptions,
  type ListActivitiesParams,
  type ListActivitiesResponse,
} from "./client.js";

const ancestorIdSchema = z
  .string()
  .min(1)
  .describe("Identifies the Drive folder containing the items for which to return activities.");

const fileIdSchema = z.string().min(1).describe("Identifies the Drive item to return activities for.");

const groupingStrategySchema = z
  .enum(["driveUi", "none"])
  .describe("Strategy used when grouping singleEvents items in the associated combinedEvent object.");

const pageSizeSchema = z
  .number()
  .int()
  .positive()
  .describe("Maximum number of events to return on a page; a continuation token is returned when more exist.");

const pageTokenSchema = z.string().min(1).describe("Token that retrieves a specific page of results.");

const sourceSchema = z
  .string()
  .min(1)
  .describe("The Google service from which to return activities, for example drive.google.com.");

const userIdSchema = z
  .string()
  .min(1)
  .describe("ID used for ACL checks; use the special value me for the authenticated user.");

const altSchema = z.enum(["json"]).describe("Data format for the response.");

const fieldsSchema = z.string().min(1).describe("Selector specifying which fields to include in a partial response.");

const keySchema = z.string().min(1).describe("API key identifying your project, used for quota and reports.");

const oauthTokenSchema = z.string().min(1).describe("OAuth 2.0 token for the current user.");

const prettyPrintSchema = z.boolean().describe("Returns the response with indentations and line breaks.");

const quotaUserSchema = z
  .string()
  .min(1)
  .max(40)
  .describe("Opaque string representing a user for quota purposes; at most 40 characters.");

const userIpSchema = z.string().min(1).describe("Deprecated client IP hint; use quotaUser instead.");

/** Strict query schema for GET /activities. */
export const listActivitiesInput = z
  .object({
    ancestorId: ancestorIdSchema.optional(),
    fileId: fileIdSchema.optional(),
    groupingStrategy: groupingStrategySchema.optional(),
    pageSize: pageSizeSchema.optional(),
    pageToken: pageTokenSchema.optional(),
    source: sourceSchema.optional(),
    userId: userIdSchema.optional(),
    alt: altSchema.optional(),
    fields: fieldsSchema.optional(),
    key: keySchema.optional(),
    oauthToken: oauthTokenSchema.optional(),
    prettyPrint: prettyPrintSchema.optional(),
    quotaUser: quotaUserSchema.optional(),
    userIp: userIpSchema.optional(),
  })
  .strict();

export type ListActivitiesInput = z.infer<typeof listActivitiesInput>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

function toParams(input: ListActivitiesInput): ListActivitiesParams {
  const params: ListActivitiesParams = {};
  if (input.ancestorId !== undefined) params.ancestorId = input.ancestorId;
  if (input.fileId !== undefined) params.fileId = input.fileId;
  if (input.groupingStrategy !== undefined) params.groupingStrategy = input.groupingStrategy;
  if (input.pageSize !== undefined) params.pageSize = input.pageSize;
  if (input.pageToken !== undefined) params.pageToken = input.pageToken;
  if (input.source !== undefined) params.source = input.source;
  if (input.userId !== undefined) params.userId = input.userId;
  if (input.alt !== undefined) params.alt = input.alt;
  if (input.fields !== undefined) params.fields = input.fields;
  if (input.key !== undefined) params.key = input.key;
  if (input.oauthToken !== undefined) params.oauthToken = input.oauthToken;
  if (input.prettyPrint !== undefined) params.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) params.quotaUser = input.quotaUser;
  if (input.userIp !== undefined) params.userIp = input.userIp;
  return params;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: AppsActivityClient): readonly McpTool[] {
  return [
    {
      name: "appsactivity_activities_list",
      description:
        "Returns a list of activities visible to the current logged in user, optionally scoped to a Drive folder, file, Google service or user, with pagination support.",
      method: "GET",
      path: "/activities",
      operationId: "appsactivity.activities.list",
      inputSchema: listActivitiesInput,
      handler: async (input: unknown): Promise<ListActivitiesResponse> =>
        client.listActivities(toParams(listActivitiesInput.parse(input))),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new AppsActivityClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new AppsActivityClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
