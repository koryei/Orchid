/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * Serverless VPC Access API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link VpcAccessClient}.
 */
import { z } from "zod";
import { VpcAccessClient } from "./client";
import type { CommonQuery } from "./client";

/** A single MCP tool exposing one VPC Access operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: VpcAccessClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: VpcAccessClient) => Promise<unknown>;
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
    handler: (args: unknown, client: VpcAccessClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/**
 * Google resource names are slash-joined hierarchies such as
 * `projects/p/locations/l/connectors/c`. Segments cannot be empty, `.` or `..`.
 */
const resourceName = z
  .string()
  .min(3)
  .max(1024)
  .refine((value) => !/[\r\n\\%]/.test(value), {
    message: "resource name may not contain CR, LF, backslash or percent",
  })
  .refine(
    (value) => value.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== ".."),
    { message: "resource name must be a clean slash-joined hierarchy" }
  );

const parentName = resourceName.describe("Parent location, e.g. `projects/my-project/locations/us-central1`");
const operationName = resourceName.describe("Operation name, e.g. `projects/p/locations/l/operations/op-1`");
const connectorName = resourceName.describe("Connector name, e.g. `projects/p/locations/l/connectors/c`");

/** The Google system parameters accepted by every v1 method. */
const commonQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string available for quota purposes"),
  upload_protocol: z.string().optional().describe("Upload protocol for media (e.g. `raw`)"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (e.g. `media`)"),
};

const COMMON_KEYS = Object.keys(commonQueryShape) as (keyof typeof commonQueryShape)[];

/** Picks only the Google system parameters out of validated tool input. */
function commonFields(input: Record<string, unknown>): CommonQuery {
  const out: Record<string, string | boolean> = {};
  for (const key of COMMON_KEYS) {
    const value = input[key];
    if (typeof value === "string" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out as CommonQuery;
}

const subnetSchema = z
  .object({
    name: z.string().describe("Subnet name (relative, not fully qualified)"),
    projectId: z.string().describe("Project in which the subnet exists"),
  })
  .strict()
  .describe("The subnet in which to house the connector");

const connectorState = z
  .enum(["STATE_UNSPECIFIED", "READY", "CREATING", "DELETING", "ERROR", "UPDATING"])
  .describe("Output only. Connector lifecycle state");

const connectorBodySchema = z
  .object({
    connectedProjects: z.array(z.string()).optional().describe("Output only. Projects using the connector"),
    ipCidrRange: z
      .string()
      .optional()
      .describe("Internal address range in RFC 4632 notation, e.g. `10.132.0.0/28`"),
    machineType: z.string().optional().describe("Machine type of the VM underlying the connector"),
    maxInstances: z.number().int().nonnegative().optional().describe("Maximum instances in the autoscaling group"),
    maxThroughput: z.number().int().min(300).max(1000).optional().describe("Maximum throughput in Mbps"),
    minInstances: z.number().int().nonnegative().optional().describe("Minimum instances in the autoscaling group"),
    minThroughput: z.number().int().min(200).max(900).optional().describe("Minimum throughput in Mbps"),
    name: z.string().optional().describe("Resource name `projects/*/locations/*/connectors/*`"),
    network: z.string().optional().describe("Name of a VPC network"),
    state: connectorState.optional(),
    subnet: subnetSchema.optional(),
  })
  .strict()
  .describe("A Serverless VPC Access connector");

// ---- tools ----------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_connectors",
    description: "Lists the Serverless VPC Access connectors under a project location.",
    method: "GET",
    path: "/v1/{parent}/connectors",
    inputSchema: z
      .object({
        parent: parentName,
        pageSize: z.number().int().positive().max(1000).optional().describe("Maximum number of connectors to return"),
        pageToken: z.string().optional().describe("Continuation token from a previous response"),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, client) =>
      client.listConnectors(input.parent, {
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        ...commonFields(input),
      }),
  }),
  defineTool({
    name: "create_connector",
    description: "Creates a Serverless VPC Access connector and returns a long-running operation.",
    method: "POST",
    path: "/v1/{parent}/connectors",
    inputSchema: z
      .object({
        parent: parentName,
        connectorId: z.string().min(1).max(63).optional().describe("The ID to use for this connector"),
        body: connectorBodySchema,
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, client) =>
      client.createConnector(input.parent, input.body, {
        connectorId: input.connectorId,
        ...commonFields(input),
      }),
  }),
  defineTool({
    name: "update_connector",
    description: "Updates a Serverless VPC Access connector and returns a long-running operation.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: connectorName,
        updateMask: z.string().optional().describe("Fields to update; all modifiable fields when empty"),
        body: connectorBodySchema,
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, client) =>
      client.updateConnector(input.name, input.body, {
        updateMask: input.updateMask,
        ...commonFields(input),
      }),
  }),
  defineTool({
    name: "delete_connector",
    description: "Deletes a Serverless VPC Access connector and returns a long-running operation.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: connectorName, ...commonQueryShape }).strict(),
    handler: (input, client) => client.deleteConnector(input.name, commonFields(input)),
  }),
  defineTool({
    name: "get_operation",
    description: "Gets the latest state of a long-running operation so its result can be polled.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: operationName, ...commonQueryShape }).strict(),
    handler: (input, client) => client.getOperation(input.name, commonFields(input)),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations that match a filter under a parent resource.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z
      .object({
        name: resourceName.describe("The operation's parent resource"),
        filter: z.string().optional().describe("The standard list filter"),
        pageSize: z.number().int().positive().optional().describe("The standard list page size"),
        pageToken: z.string().optional().describe("The standard list page token"),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, client) =>
      client.listOperations(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        ...commonFields(input),
      }),
  }),
  defineTool({
    name: "list_locations",
    description: "Lists the Google Cloud locations supported by the VPC Access service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z
      .object({
        name: resourceName.describe("The resource that owns the locations collection"),
        filter: z.string().optional().describe("A filter to narrow down results, e.g. `displayName=tokyo`"),
        pageSize: z.number().int().positive().optional().describe("Maximum number of results to return"),
        pageToken: z.string().optional().describe("Page token from a previous response"),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, client) =>
      client.listLocations(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        ...commonFields(input),
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: VpcAccessClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
