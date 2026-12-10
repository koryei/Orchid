/**
 * Semantic MCP server for the AWS Mobile API (2017-07-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { MobileClient, type JsonObject, type Platform } from "./client";

const projectIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("Unique AWS Mobile Hub project identifier.");

const bundleIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._-]+$/)
  .describe("Unique bundle identifier, for example `amazonaws.mobilehub.ToolChain`.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Maximum number of records to list in a single response.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(8192)
  .optional()
  .describe("Pagination token returned by a previous list call.");

const contentsSchema = z
  .string()
  .describe(
    "ZIP or YAML file contents as binary file data, typically the payload downloaded from an export operation."
  );

const platformSchema: z.ZodType<Platform> = z
  .enum(["OSX", "WINDOWS", "LINUX", "OBJC", "SWIFT", "ANDROID", "JAVASCRIPT"])
  .describe("Developer desktop or target mobile app or website platform.");

const projectNameSchema = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Name of the project.");

const projectRegionSchema = z
  .string()
  .min(1)
  .max(32)
  .optional()
  .describe("Default region where project resources should be created.");

const snapshotIdSchema = z
  .string()
  .min(1)
  .max(128)
  .optional()
  .describe(
    "Unique identifier for an exported snapshot of project configuration, as included in a share URL."
  );

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MobileClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MobileClient) => Promise<unknown>;
}

let sharedClient: MobileClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MobileClient {
  if (sharedClient === null) {
    sharedClient = new MobileClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: MobileClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateProject",
    description:
      "Creates an AWS Mobile Hub project from a ZIP or YAML configuration, optionally named and pinned to a region or snapshot.",
    method: "POST",
    path: "/projects",
    inputSchema: z.object({
      contents: contentsSchema.optional(),
      name: projectNameSchema,
      region: projectRegionSchema,
      snapshotId: snapshotIdSchema,
    }),
    handler: (input, client) => client.createProject(input),
  }),
  defineTool({
    name: "ListProjects",
    description: "Lists the AWS Mobile Hub projects in the account, with optional pagination.",
    method: "GET",
    path: "/projects",
    inputSchema: z.object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema }),
    handler: (input, client) => client.listProjects(input),
  }),
  defineTool({
    name: "DeleteProject",
    description:
      "Deletes an AWS Mobile Hub project and reports which resources were deleted or orphaned.",
    method: "DELETE",
    path: "/projects/{projectId}",
    inputSchema: z.object({ projectId: projectIdSchema }),
    handler: (input, client) => client.deleteProject(input),
  }),
  defineTool({
    name: "DescribeBundle",
    description: "Gets the details of a downloadable SDK/tool bundle by its bundle identifier.",
    method: "GET",
    path: "/bundles/{bundleId}",
    inputSchema: z.object({ bundleId: bundleIdSchema }),
    handler: (input, client) => client.describeBundle(input),
  }),
  defineTool({
    name: "ExportBundle",
    description:
      "Generates customized SDK and tool packages used to integrate a mobile or web client with backend AWS resources, returning a download URL.",
    method: "POST",
    path: "/bundles/{bundleId}",
    inputSchema: z.object({
      bundleId: bundleIdSchema,
      projectId: projectIdSchema.optional(),
      platform: platformSchema.optional(),
    }),
    handler: (input, client) => client.exportBundle(input),
  }),
  defineTool({
    name: "DescribeProject",
    description:
      "Gets details about a project, optionally synchronizing state from the other AWS services behind it.",
    method: "GET",
    path: "/project#projectId",
    inputSchema: z.object({
      projectId: projectIdSchema,
      syncFromResources: z
        .boolean()
        .optional()
        .describe("Synchronize information from other AWS services before describing."),
    }),
    handler: (input, client) => client.describeProject(input),
  }),
  defineTool({
    name: "ExportProject",
    description:
      "Exports a project configuration to a downloadable snapshot and a shareable URL.",
    method: "POST",
    path: "/exports/{projectId}",
    inputSchema: z.object({ projectId: projectIdSchema }),
    handler: (input, client) => client.exportProject(input),
  }),
  defineTool({
    name: "ListBundles",
    description: "Lists all available SDK and tool bundles with details, with optional pagination.",
    method: "GET",
    path: "/bundles",
    inputSchema: z.object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema }),
    handler: (input, client) => client.listBundles(input),
  }),
  defineTool({
    name: "UpdateProject",
    description: "Updates an existing project configuration from ZIP or YAML contents.",
    method: "POST",
    path: "/update#projectId",
    inputSchema: z.object({ projectId: projectIdSchema, contents: contentsSchema.optional() }),
    handler: (input, client) => client.updateProject(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: MobileClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
