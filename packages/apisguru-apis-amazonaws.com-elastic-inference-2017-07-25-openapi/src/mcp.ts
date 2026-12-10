/**
 * Semantic MCP server for Amazon Elastic Inference (2017-07-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ElasticInferenceClient,
  type DescribeAcceleratorsRequest,
  type JsonObject,
  type TagResourceRequest,
} from "./client";

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(
    /^arn:aws[^\s:]*:elastic-inference:[^\s:]+:\d{12}:elastic-inference-accelerator\/eia-[0-9a-f]+$/,
    "Must be an Elastic Inference accelerator ARN"
  )
  .describe(
    "ARN of an Elastic Inference accelerator, e.g. arn:aws:elastic-inference:us-east-1:123456789012:elastic-inference-accelerator/eia-1234abcd."
  );

const acceleratorTypeNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^\S+$/, "Accelerator type names contain no whitespace")
  .describe("Name of an Elastic Inference accelerator type, e.g. eia2.medium.");

const acceleratorIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^eia-[0-9a-f]+$/, "Accelerator ids look like eia-1234abcd")
  .describe("Identifier of an Elastic Inference accelerator.");

const locationTypeSchema = z
  .enum(["region", "availability-zone", "availability-zone-id"])
  .describe(
    "Location granularity: region returns regional offerings, availability-zone and availability-zone-id return zone-level offerings."
  );

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .describe("Maximum number of items to return in one page.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^[A-Za-z0-9+/]+={0,2}$/, "Pagination tokens are base64 encoded")
  .describe("Token from a previously truncated response, used to resume pagination.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^\S$/, "Tag keys are a single non-whitespace character")
  .describe("Key of a tag.");

const tagValueSchema = z.string().max(256).describe("Value of a tag.");

const tagMapSchema = z
  .record(tagKeySchema, tagValueSchema)
  .refine((map) => Object.keys(map).length >= 1, "At least one tag is required")
  .refine((map) => Object.keys(map).length <= 50, "At most 50 tags are allowed")
  .describe("Tags to add, keyed by tag key.");

const filterSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .max(128)
      .regex(/^\S+$/)
      .optional()
      .describe(
        "Filter name: accelerator-type filters by accelerator type, instance-id filters by EC2 instance id."
      ),
    values: z
      .array(z.string().max(500000))
      .max(100)
      .optional()
      .describe("Values for the filter."),
  })
  .describe("A filter expression for the accelerator list.");

const tagKeysSchema = z
  .array(tagKeySchema)
  .min(1)
  .max(50)
  .describe("Tag keys to remove from the accelerator.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ElasticInferenceClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ElasticInferenceClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ElasticInferenceClient) => Promise<unknown>;
}

let sharedClient: ElasticInferenceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ElasticInferenceClient {
  if (sharedClient === null) {
    sharedClient = new ElasticInferenceClient();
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
    handler: (input: unknown, client?: ElasticInferenceClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const TAGS_PATH = "/tags/{resourceArn}";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DescribeAcceleratorOfferings",
    description:
      "Describes the locations in which a given accelerator type or set of types is present in a region.",
    method: "POST",
    path: "/describe-accelerator-offerings",
    inputSchema: z.object({
      locationType: locationTypeSchema,
      acceleratorTypes: z
        .array(acceleratorTypeNameSchema)
        .max(100)
        .optional()
        .describe("Accelerator types to describe; all types when omitted."),
    }),
    handler: (input, client) => client.describeAcceleratorOfferings(input),
  }),
  defineTool({
    name: "DescribeAcceleratorTypes",
    description:
      "Describes the accelerator types available in a region, including their memory and throughput characteristics.",
    method: "GET",
    path: "/describe-accelerator-types",
    inputSchema: z.object({}).describe("This operation takes no input parameters."),
    handler: (_input, client) => client.describeAcceleratorTypes(),
  }),
  defineTool({
    name: "DescribeAccelerators",
    description:
      "Describes information over a provided set of accelerators belonging to an account, with optional filters and pagination.",
    method: "POST",
    path: "/describe-accelerators",
    inputSchema: z.object({
      acceleratorIds: z
        .array(acceleratorIdSchema)
        .max(1000)
        .optional()
        .describe("Ids of the accelerators to describe."),
      filters: z
        .array(filterSchema)
        .max(100)
        .optional()
        .describe("Filters applied to the accelerator list; names and values are case-sensitive."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.describeAccelerators(input as DescribeAcceleratorsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns all tags of an Elastic Inference accelerator.",
    method: "GET",
    path: TAGS_PATH,
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds the specified tags to an Elastic Inference accelerator.",
    method: "POST",
    path: TAGS_PATH,
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, { tags: input.tags } as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the specified tags from an Elastic Inference accelerator.",
    method: "DELETE",
    path: `${TAGS_PATH}#tagKeys`,
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeysSchema }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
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
  client?: ElasticInferenceClient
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
