/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Workflows API v1beta.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link WorkflowsClient}.
 */
import { z } from "zod";
import { WorkflowsClient } from "./client";

/** A single MCP tool exposing one Workflows operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: WorkflowsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: WorkflowsClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: WorkflowsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/**
 * Google resource names may contain slashes (`projects/p/locations/l/workflows/w`),
 * so the pattern allows `/` while rejecting traversal segments.
 */
const resourceName = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9._~@-]+(\/[A-Za-z0-9._~@-]+)*$/, "must be a slash-separated Google resource name")
  .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."), {
    message: "must not contain traversal segments",
  })
  .describe("Google resource name, e.g. projects/my-project/locations/us-central1/workflows/wf1");

const workflowName = resourceName.describe("Fully qualified workflow resource name");
const parentName = resourceName.describe("Parent resource, e.g. projects/my-project/locations/us-central1");
const locationParentName = resourceName.describe("Resource that owns the locations collection");

const googleQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota user identifier"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
  upload_protocol: z.string().optional().describe("Upload protocol for media"),
};

const googleQuery = z.object(googleQueryShape).strict();

const listPagingShape = {
  filter: z.string().optional().describe("Filter expression (AIP-160)"),
  pageSize: z.number().int().positive().optional().describe("Maximum number of results to return"),
  pageToken: z.string().optional().describe("Token from a previous call's nextPageToken"),
};

const workflowBody = z
  .object({
    name: z.string().optional().describe("Resource name of the workflow"),
    description: z.string().max(1000).optional().describe("User supplied description"),
    labels: z.record(z.string(), z.string()).optional().describe("Labels attached to the workflow"),
    serviceAccount: z.string().optional().describe("Service account identity used by the workflow"),
    sourceContents: z.string().optional().describe("Workflow code to execute"),
  })
  .strict()
  .describe("Workflow definition to create or update");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_workflow",
    description: "Gets details of a single workflow.",
    method: "GET",
    path: "/v1beta/{name}",
    inputSchema: z.object({ name: workflowName, query: googleQuery.optional() }).strict(),
    handler: (input, client) => client.getWorkflow(input.name, input.query),
  }),
  defineTool({
    name: "delete_workflow",
    description: "Deletes a workflow with the specified name, cancelling and deleting all running executions.",
    method: "DELETE",
    path: "/v1beta/{name}",
    inputSchema: z.object({ name: workflowName, query: googleQuery.optional() }).strict(),
    handler: (input, client) => client.deleteWorkflow(input.name, input.query),
  }),
  defineTool({
    name: "update_workflow",
    description: "Updates an existing workflow; a new revision may be created and used by future executions.",
    method: "PATCH",
    path: "/v1beta/{name}",
    inputSchema: z
      .object({
        name: workflowName,
        body: workflowBody,
        query: z.object({ ...googleQueryShape, updateMask: z.string().optional().describe("Fields to update") }).strict().optional(),
      })
      .strict(),
    handler: (input, client) => client.updateWorkflow(input.name, input.body, input.query),
  }),
  defineTool({
    name: "list_locations",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1beta/{name}/locations",
    inputSchema: z.object({ name: locationParentName, query: z.object({ ...googleQueryShape, ...listPagingShape }).strict().optional() }).strict(),
    handler: (input, client) => client.listLocations(input.name, input.query),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1beta/{name}/operations",
    inputSchema: z.object({ name: parentName, query: z.object({ ...googleQueryShape, ...listPagingShape }).strict().optional() }).strict(),
    handler: (input, client) => client.listOperations(input.name, input.query),
  }),
  defineTool({
    name: "list_workflows",
    description: "Lists workflows in a given project and location.",
    method: "GET",
    path: "/v1beta/{parent}/workflows",
    inputSchema: z
      .object({
        parent: parentName,
        query: z
          .object({
            ...googleQueryShape,
            ...listPagingShape,
            orderBy: z.string().optional().describe("Comma-separated ordering fields"),
          })
          .strict()
          .optional(),
      })
      .strict(),
    handler: (input, client) => client.listWorkflows(input.parent, input.query),
  }),
  defineTool({
    name: "create_workflow",
    description: "Creates a new workflow in the given project and location.",
    method: "POST",
    path: "/v1beta/{parent}/workflows",
    inputSchema: z
      .object({
        parent: parentName,
        body: workflowBody,
        query: z.object({ ...googleQueryShape, workflowId: z.string().optional().describe("ID of the workflow to create") }).strict().optional(),
      })
      .strict(),
    handler: (input, client) => client.createWorkflow(input.parent, input.body, input.query),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: WorkflowsClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
