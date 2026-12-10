/**
 * Semantic MCP server for the Amazon Augmented AI Runtime API (2019-11-07).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  A2iRuntimeClient,
  type HumanLoopDataAttributes,
  type JsonObject,
  type StartHumanLoopRequest,
  type StopHumanLoopRequest,
} from "./client";

const humanLoopNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-z0-9](-*[a-z0-9])*$/)
  .describe("Name of the human loop: lowercase letters, digits and hyphens, 1-63 characters.");

const flowDefinitionArnSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^arn:aws[a-z-]*:sagemaker:[a-z0-9-]*:\d{12}:flow-definition\/.+/)
  .describe(
    "Amazon Resource Name of the flow definition, e.g. arn:aws:sagemaker:us-east-1:123456789012:flow-definition/flow-1."
  );

const creationTimeSchema = z
  .string()
  .datetime({ offset: true })
  .optional()
  .describe("ISO 8601 timestamp used to bound the creation time of the returned human loops.");

const sortOrderSchema = z
  .enum(["Ascending", "Descending"])
  .optional()
  .describe("Order in which the results are displayed.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Total number of items to return; a NextToken is returned when more items exist.");

const nextTokenSchema = z
  .string()
  .max(8192)
  .optional()
  .describe("Pagination token returned by a previous truncated response.");

const contentClassifiersSchema = z
  .array(z.enum(["FreeOfPersonallyIdentifiableInformation", "FreeOfAdultContent"]))
  .min(1)
  .max(256)
  .describe("Declares that the content is free of personally identifiable information or adult content.");

const humanLoopInputSchema = z
  .object({
    InputContent: z
      .string()
      .max(3145728)
      .describe("Serialized input for the human loop: a string representation of a JSON file."),
  })
  .describe("An object containing the human loop input in JSON format.");

const dataAttributesSchema = z
  .object({ ContentClassifiers: contentClassifiersSchema })
  .describe("Attributes of the data specified by the customer, used to describe the data to be labeled.");

const startHumanLoopSchema = z.object({
  HumanLoopName: humanLoopNameSchema,
  FlowDefinitionArn: flowDefinitionArnSchema,
  HumanLoopInput: humanLoopInputSchema,
  DataAttributes: dataAttributesSchema.optional(),
});

const stopHumanLoopSchema = z.object({
  HumanLoopName: humanLoopNameSchema,
});

const listHumanLoopsSchema = z.object({
  FlowDefinitionArn: flowDefinitionArnSchema,
  CreationTimeAfter: creationTimeSchema,
  CreationTimeBefore: creationTimeSchema,
  SortOrder: sortOrderSchema,
  NextToken: nextTokenSchema,
  MaxResults: maxResultsSchema,
});

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: A2iRuntimeClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: A2iRuntimeClient) => Promise<unknown>;
}

let sharedClient: A2iRuntimeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): A2iRuntimeClient {
  if (sharedClient === null) {
    sharedClient = new A2iRuntimeClient();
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
    handler: (input: unknown, client?: A2iRuntimeClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DeleteHumanLoop",
    description: "Deletes the specified human loop for a flow definition.",
    method: "DELETE",
    path: "/human-loops/{HumanLoopName}",
    inputSchema: z.object({ HumanLoopName: humanLoopNameSchema }),
    handler: (input, client) => client.deleteHumanLoop(input.HumanLoopName),
  }),
  defineTool({
    name: "DescribeHumanLoop",
    description: "Returns information about the specified human loop.",
    method: "GET",
    path: "/human-loops/{HumanLoopName}",
    inputSchema: z.object({ HumanLoopName: humanLoopNameSchema }),
    handler: (input, client) => client.describeHumanLoop(input.HumanLoopName),
  }),
  defineTool({
    name: "ListHumanLoops",
    description: "Returns information about human loops for the given flow definition.",
    method: "GET",
    path: "/human-loops#FlowDefinitionArn",
    inputSchema: listHumanLoopsSchema,
    handler: (input, client) => client.listHumanLoops(input),
  }),
  defineTool({
    name: "StartHumanLoop",
    description: "Starts a human loop, provided that at least one activation condition is met.",
    method: "POST",
    path: "/human-loops",
    inputSchema: startHumanLoopSchema,
    handler: (input, client) =>
      client.startHumanLoop({
        ...input,
        DataAttributes: input.DataAttributes as HumanLoopDataAttributes | undefined,
      } as StartHumanLoopRequest),
  }),
  defineTool({
    name: "StopHumanLoop",
    description: "Stops the specified human loop.",
    method: "POST",
    path: "/human-loops/stop",
    inputSchema: stopHumanLoopSchema,
    handler: (input, client) => client.stopHumanLoop(input as StopHumanLoopRequest),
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
  client?: A2iRuntimeClient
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
