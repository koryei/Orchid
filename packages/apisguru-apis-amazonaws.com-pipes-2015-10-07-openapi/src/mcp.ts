/**
 * Semantic MCP server for Amazon EventBridge Pipes (2015-10-07).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PipesClient,
  type CreatePipeRequest,
  type JsonObject,
  type UpdatePipeRequest,
} from "./client";

const pipeNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[.\-_A-Za-z0-9]+$/)
  .describe("Name of the pipe, for example `orders-to-lambda`.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .regex(/^arn:aws([a-z]|-)*:([a-zA-Z0-9-]+):([a-z]|\d|-)*:([0-9]{12})?:(.+)$/)
  .describe("ARN of the pipe whose tags are addressed.");

const roleArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .regex(/^arn:(aws[a-zA-Z-]*)?:iam::\d{12}:role\/?[a-zA-Z0-9+=,.@\-_/]+$/)
  .describe("ARN of the IAM role that lets the pipe send data to the target.");

const sourceArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("ARN of the source resource, or an `smk://` bootstrap server URL.");

const targetArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("ARN of the target resource.");

const enrichmentArnSchema = z
  .string()
  .max(1600)
  .describe("ARN of the enrichment resource, or an empty string for none.");

const pipeStateSchema = z
  .enum(["RUNNING", "STOPPED"])
  .describe("Desired state of the pipe.");

const currentStateSchema = z
  .enum([
    "RUNNING",
    "STOPPED",
    "CREATING",
    "UPDATING",
    "DELETING",
    "STARTING",
    "STOPPING",
    "CREATE_FAILED",
    "UPDATE_FAILED",
    "START_FAILED",
    "STOP_FAILED",
  ])
  .describe("Current state the pipe must be in to be listed.");

const descriptionSchema = z
  .string()
  .max(512)
  .describe("Human readable description of the pipe.");

const parametersSchema = z
  .record(z.unknown())
  .describe(
    "Service specific parameters object, for example `{\"SqsQueueParameters\":{\"BatchSize\":10}}`."
  );

const tagsSchema = z
  .record(z.string().max(256))
  .describe("Key-value pairs to associate with the pipe (at most 50).");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque pagination token returned by a previous call.");

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of pipes to include in the response (1-100).");

const namePrefixSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[.\-_A-Za-z0-9]+$/)
  .describe("Only pipes whose name starts with this prefix are returned.");

const arnPrefixSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("Only pipes whose source (or target) matches this prefix are returned.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .min(0)
  .max(50)
  .describe("Keys of the tags to remove from the pipe.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PipesClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly schema: S;
  readonly run: (input: z.infer<S>, client: PipesClient) => Promise<unknown>;
}

let sharedClient: PipesClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PipesClient {
  if (sharedClient === null) {
    sharedClient = new PipesClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.schema,
    handler: (input: unknown, client?: PipesClient): Promise<unknown> => {
      const parsed = spec.schema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.run(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreatePipe",
    description:
      "Create a pipe. Amazon EventBridge Pipes connect event sources to targets and reduce the need for specialized knowledge and integration code.",
    method: "POST",
    path: "/v1/pipes/{Name}",
    schema: z.object({
      Name: pipeNameSchema,
      RoleArn: roleArnSchema,
      Source: sourceArnSchema,
      Target: targetArnSchema,
      Description: descriptionSchema.optional(),
      DesiredState: pipeStateSchema.optional(),
      Enrichment: enrichmentArnSchema.optional(),
      EnrichmentParameters: parametersSchema.optional(),
      SourceParameters: parametersSchema.optional(),
      TargetParameters: parametersSchema.optional(),
      Tags: tagsSchema.optional(),
    }),
    run: (input, client) =>
      client.createPipe(input.Name, input as CreatePipeRequest),
  }),
  defineTool({
    name: "DeletePipe",
    description: "Delete an existing pipe.",
    method: "DELETE",
    path: "/v1/pipes/{Name}",
    schema: z.object({ Name: pipeNameSchema }),
    run: (input, client) => client.deletePipe(input.Name),
  }),
  defineTool({
    name: "DescribePipe",
    description: "Get the information about an existing pipe.",
    method: "GET",
    path: "/v1/pipes/{Name}",
    schema: z.object({ Name: pipeNameSchema }),
    run: (input, client) => client.describePipe(input.Name),
  }),
  defineTool({
    name: "UpdatePipe",
    description:
      "Update an existing pipe. Only the fields included in the request are changed; service specific parameter objects are updated atomically as one.",
    method: "PUT",
    path: "/v1/pipes/{Name}",
    schema: z.object({
      Name: pipeNameSchema,
      RoleArn: roleArnSchema,
      Description: descriptionSchema.optional(),
      DesiredState: pipeStateSchema.optional(),
      Enrichment: enrichmentArnSchema.optional(),
      EnrichmentParameters: parametersSchema.optional(),
      SourceParameters: parametersSchema.optional(),
      Target: targetArnSchema.optional(),
      TargetParameters: parametersSchema.optional(),
    }),
    run: (input, client) => client.updatePipe(input.Name, input as UpdatePipeRequest),
  }),
  defineTool({
    name: "ListPipes",
    description: "Get the pipes associated with this account.",
    method: "GET",
    path: "/v1/pipes",
    schema: z.object({
      CurrentState: currentStateSchema.optional(),
      DesiredState: pipeStateSchema.optional(),
      Limit: limitSchema.optional(),
      NamePrefix: namePrefixSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      SourcePrefix: arnPrefixSchema.optional(),
      TargetPrefix: arnPrefixSchema.optional(),
    }),
    run: (input, client) => client.listPipes(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Displays the tags associated with a pipe.",
    method: "GET",
    path: "/tags/{resourceArn}",
    schema: z.object({ resourceArn: resourceArnSchema }),
    run: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description:
      "Assigns one or more tags (key-value pairs) to the specified pipe, replacing the value of an existing key.",
    method: "POST",
    path: "/tags/{resourceArn}",
    schema: z.object({
      resourceArn: resourceArnSchema,
      tags: tagsSchema,
    }),
    run: (input, client) => client.tagResource(input.resourceArn, input.tags),
  }),
  defineTool({
    name: "StartPipe",
    description: "Start an existing pipe.",
    method: "POST",
    path: "/v1/pipes/{Name}/start",
    schema: z.object({ Name: pipeNameSchema }),
    run: (input, client) => client.startPipe(input.Name),
  }),
  defineTool({
    name: "StopPipe",
    description: "Stop an existing pipe.",
    method: "POST",
    path: "/v1/pipes/{Name}/stop",
    schema: z.object({ Name: pipeNameSchema }),
    run: (input, client) => client.stopPipe(input.Name),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified pipe.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    schema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: tagKeyListSchema,
    }),
    run: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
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
  client?: PipesClient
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
