/**
 * Semantic MCP server for the AWS Elemental MediaStore API (2017-09-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { MediaStoreClient, type JsonObject } from "./client";

const containerName = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[\w.-]+$/)
  .describe("The name of the container.");

const containerArn = z
  .string()
  .min(1)
  .max(1024)
  .describe("The Amazon Resource Name (ARN) of the container.");

const containerPolicy = z
  .string()
  .min(1)
  .max(8192)
  .describe("The access policy document, as a JSON string.");

const lifecyclePolicy = z
  .string()
  .max(8192)
  .describe("The object lifecycle policy document, as a JSON string.");

const header = z.string().min(1).max(8192).describe("A response or request header name.");

const corsRule = z
  .object({
    AllowedOrigins: z
      .array(z.string().min(1).max(2048))
      .min(1)
      .max(100)
      .describe("Origins allowed to make cross-origin requests."),
    AllowedHeaders: z
      .array(header)
      .min(0)
      .max(100)
      .describe("Headers allowed in a preflight OPTIONS request."),
    AllowedMethods: z
      .array(z.enum(["PUT", "GET", "DELETE", "HEAD"]))
      .min(1)
      .max(4)
      .optional()
      .describe("HTTP methods the origin is allowed to execute."),
    MaxAgeSeconds: z
      .number()
      .int()
      .min(0)
      .max(2147483647)
      .optional()
      .describe("Seconds the browser caches the preflight response."),
    ExposeHeaders: z
      .array(header)
      .min(0)
      .max(100)
      .optional()
      .describe("Response headers exposed to the application."),
  })
  .describe("One CORS rule; a CORS policy holds up to 100 rules.");

const corsPolicy = z.array(corsRule).min(1).max(100).describe("The CORS policy of the container.");

const metricPolicyRule = z
  .object({
    ObjectGroup: z
      .string()
      .min(1)
      .max(900)
      .describe("A path or file name that defines which objects belong to the group."),
    ObjectGroupName: z
      .string()
      .min(1)
      .max(30)
      .regex(/^[a-zA-Z0-9_]+$/)
      .describe("A name that allows you to refer to the object group."),
  })
  .describe("A setting that enables metrics at the object level.");

const metricPolicy = z
  .object({
    ContainerLevelMetrics: z
      .enum(["ENABLED", "DISABLED"])
      .describe("A setting to enable or disable metrics at the container level."),
    MetricPolicyRules: z
      .array(metricPolicyRule)
      .min(1)
      .max(300)
      .optional()
      .describe("Rules that enable metrics at the object level."),
  })
  .describe("The metric policy associated with the container.");

const tag = z
  .object({
    Key: z.string().min(1).max(128).describe("The tag key."),
    Value: z.string().max(256).optional().describe("The tag value."),
  })
  .describe("A key:value pair attached to a container.");

const tagList = z.array(tag).min(1).max(200).describe("Tags to add to the container.");

const tagKeyList = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(200)
  .describe("The keys of the tags to remove.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MediaStoreClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MediaStoreClient) => Promise<unknown>;
}

let sharedClient: MediaStoreClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MediaStoreClient {
  if (sharedClient === null) {
    sharedClient = new MediaStoreClient();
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
    handler: (input: unknown, client?: MediaStoreClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const containerInput = { ContainerName: containerName };

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateContainer",
    description: "Creates a storage container to hold objects, similar to an S3 bucket.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.CreateContainer",
    inputSchema: z.object({
      ContainerName: containerName,
      Tags: tagList.optional().describe("Key:value pairs to associate with the container."),
    }),
    handler: (input, client) => client.createContainer(input),
  }),
  defineTool({
    name: "DeleteContainer",
    description: "Deletes the specified container; the container must be empty first.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DeleteContainer",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.deleteContainer(input),
  }),
  defineTool({
    name: "DeleteContainerPolicy",
    description: "Deletes the access policy associated with the specified container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DeleteContainerPolicy",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.deleteContainerPolicy(input),
  }),
  defineTool({
    name: "DeleteCorsPolicy",
    description: "Deletes the cross-origin resource sharing configuration of the container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DeleteCorsPolicy",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.deleteCorsPolicy(input),
  }),
  defineTool({
    name: "DeleteLifecyclePolicy",
    description: "Removes the object lifecycle policy from a container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DeleteLifecyclePolicy",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.deleteLifecyclePolicy(input),
  }),
  defineTool({
    name: "DeleteMetricPolicy",
    description: "Deletes the metric policy associated with the specified container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DeleteMetricPolicy",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.deleteMetricPolicy(input),
  }),
  defineTool({
    name: "DescribeContainer",
    description: "Retrieves the properties and endpoint of the requested container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.DescribeContainer",
    inputSchema: z.object({ ContainerName: containerName.optional() }),
    handler: (input, client) => client.describeContainer(input),
  }),
  defineTool({
    name: "GetContainerPolicy",
    description: "Retrieves the access policy for the specified container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.GetContainerPolicy",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.getContainerPolicy(input),
  }),
  defineTool({
    name: "GetCorsPolicy",
    description: "Returns the CORS configuration that is set for the container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.GetCorsPolicy",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.getCorsPolicy(input),
  }),
  defineTool({
    name: "GetLifecyclePolicy",
    description: "Retrieves the object lifecycle policy assigned to a container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.GetLifecyclePolicy",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.getLifecyclePolicy(input),
  }),
  defineTool({
    name: "GetMetricPolicy",
    description: "Returns the metric policy for the specified container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.GetMetricPolicy",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.getMetricPolicy(input),
  }),
  defineTool({
    name: "ListContainers",
    description: "Lists the properties of containers, with optional pagination.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.ListContainers",
    inputSchema: z.object({
      NextToken: z
        .string()
        .min(1)
        .max(1024)
        .optional()
        .describe("Token from a previous truncated response."),
      MaxResults: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Maximum number of containers to return."),
    }),
    handler: (input, client) => client.listContainers(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns the list of tags assigned to the specified container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.ListTagsForResource",
    inputSchema: z.object({ Resource: containerArn }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "PutContainerPolicy",
    description: "Creates or replaces the access policy for the specified container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.PutContainerPolicy",
    inputSchema: z.object({
      ContainerName: containerName,
      Policy: containerPolicy,
    }),
    handler: (input, client) => client.putContainerPolicy(input),
  }),
  defineTool({
    name: "PutCorsPolicy",
    description: "Sets the cross-origin resource sharing configuration on a container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.PutCorsPolicy",
    inputSchema: z.object({
      ContainerName: containerName,
      CorsPolicy: corsPolicy,
    }),
    handler: (input, client) => client.putCorsPolicy(input),
  }),
  defineTool({
    name: "PutLifecyclePolicy",
    description: "Writes an object lifecycle policy to a container, replacing any existing one.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.PutLifecyclePolicy",
    inputSchema: z.object({
      ContainerName: containerName,
      LifecyclePolicy: lifecyclePolicy,
    }),
    handler: (input, client) => client.putLifecyclePolicy(input),
  }),
  defineTool({
    name: "PutMetricPolicy",
    description: "Adds a metric policy so MediaStore can publish metrics to CloudWatch.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.PutMetricPolicy",
    inputSchema: z.object({
      ContainerName: containerName,
      MetricPolicy: metricPolicy,
    }),
    handler: (input, client) => client.putMetricPolicy(input),
  }),
  defineTool({
    name: "StartAccessLogging",
    description: "Starts access logging on the specified container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.StartAccessLogging",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.startAccessLogging(input),
  }),
  defineTool({
    name: "StopAccessLogging",
    description: "Stops access logging on the specified container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.StopAccessLogging",
    inputSchema: z.object(containerInput),
    handler: (input, client) => client.stopAccessLogging(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to the specified MediaStore container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.TagResource",
    inputSchema: z.object({
      Resource: containerArn,
      Tags: tagList,
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified container.",
    method: "POST",
    path: "/#X-Amz-Target=MediaStore_20170901.UntagResource",
    inputSchema: z.object({
      Resource: containerArn,
      TagKeys: tagKeyList,
    }),
    handler: (input, client) => client.untagResource(input),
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
  client?: MediaStoreClient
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
