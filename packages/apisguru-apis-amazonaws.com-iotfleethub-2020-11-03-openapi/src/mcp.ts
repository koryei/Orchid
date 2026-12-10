/**
 * Semantic MCP server for AWS IoT Fleet Hub (2020-11-03).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  FleetHubClient,
  type ApplicationState,
  type CreateApplicationRequest,
  type CreateApplicationResponse,
  type DeleteApplicationResponse,
  type DescribeApplicationResponse,
  type JsonObject,
  type ListApplicationsResponse,
  type ListTagsForResourceResponse,
  type TagResourceResponse,
  type UntagResourceResponse,
  type UpdateApplicationResponse,
} from "./client";

const applicationIdSchema = z
  .string()
  .length(36)
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  .describe("Unique Id of the web application (UUID).");

const applicationNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[ -~]*$/)
  .describe("Name of the web application.");

const applicationDescriptionSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^[ -~]*$/)
  .describe("Optional description of the web application.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9-_]+$/)
  .describe("Idempotency token; do not reuse it for a different request.");

const roleArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .regex(/^arn:[!-~]+$/)
  .describe("ARN of the role the web application assumes to interact with AWS IoT Core.");

const resourceArnSchema = z
  .string()
  .min(1)
  .describe("ARN of the resource whose tags are managed.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^[A-Za-z0-9+/=]+$/)
  .describe("Token used to get the next set of results.");

const tagValueSchema = z.string().min(1).max(256).describe("Value of one tag.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Key of one tag.");

const tagMapSchema = z
  .record(tagValueSchema)
  .refine((tags) => Object.keys(tags).length >= 1 && Object.keys(tags).length <= 50, {
    message: "tags must contain between 1 and 50 entries",
  })
  .describe("Set of key/value pairs used to manage the web application resource.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: FleetHubClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: FleetHubClient) => Promise<unknown>;
}

let sharedClient: FleetHubClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FleetHubClient {
  if (sharedClient === null) {
    sharedClient = new FleetHubClient();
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
    handler: (input: unknown, client?: FleetHubClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateApplication",
    description: "Creates a Fleet Hub for AWS IoT Device Management web application.",
    method: "POST",
    path: "/applications",
    inputSchema: z.object({
      applicationName: applicationNameSchema,
      applicationDescription: applicationDescriptionSchema.optional(),
      clientToken: clientTokenSchema.optional(),
      roleArn: roleArnSchema,
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client): Promise<CreateApplicationResponse> =>
      client.createApplication(input as CreateApplicationRequest),
  }),
  defineTool({
    name: "ListApplications",
    description: "Gets a list of Fleet Hub web applications for the current account.",
    method: "GET",
    path: "/applications",
    inputSchema: z.object({
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client): Promise<ListApplicationsResponse> => client.listApplications(input),
  }),
  defineTool({
    name: "DeleteApplication",
    description: "Deletes a Fleet Hub for AWS IoT Device Management web application.",
    method: "DELETE",
    path: "/applications/{applicationId}",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client): Promise<DeleteApplicationResponse> => client.deleteApplication(input),
  }),
  defineTool({
    name: "DescribeApplication",
    description: "Gets information about a Fleet Hub for AWS IoT Device Management web application.",
    method: "GET",
    path: "/applications/{applicationId}",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
    }),
    handler: (input, client): Promise<DescribeApplicationResponse> =>
      client.describeApplication(input),
  }),
  defineTool({
    name: "UpdateApplication",
    description: "Updates information about a Fleet Hub for AWS IoT Device Management web application.",
    method: "PATCH",
    path: "/applications/{applicationId}",
    inputSchema: z.object({
      applicationId: applicationIdSchema,
      applicationName: applicationNameSchema.optional(),
      applicationDescription: applicationDescriptionSchema.optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client): Promise<UpdateApplicationResponse> => client.updateApplication(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for the specified resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
    }),
    handler: (input, client): Promise<ListTagsForResourceResponse> =>
      client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds to or modifies the tags of the specified resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tags: tagMapSchema,
    }),
    handler: (input, client): Promise<TagResourceResponse> => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the specified tags (metadata) from the resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(tagKeySchema)
        .min(1)
        .describe("Keys of the tags to be removed from the resource."),
    }),
    handler: (input, client): Promise<UntagResourceResponse> => client.untagResource(input),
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
  client?: FleetHubClient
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

/** Lifecycle state accepted by application describe responses. */
export type FleetHubApplicationState = ApplicationState;
