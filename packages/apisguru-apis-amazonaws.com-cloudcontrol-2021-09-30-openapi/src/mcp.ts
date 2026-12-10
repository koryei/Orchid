/**
 * Semantic MCP server for the AWS Cloud Control API (2021-09-30).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CloudControlClient,
  type CancelResourceRequestInput,
  type CreateResourceInput,
  type DeleteResourceInput,
  type GetResourceInput,
  type GetResourceRequestStatusInput,
  type JsonObject,
  type ListResourceRequestsInput,
  type ListResourcesInput,
  type UpdateResourceInput,
} from "./client";

const requestTokenSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[-A-Za-z0-9+/=]+$/)
  .describe("Unique token from a ProgressEvent identifying one resource operation request.");

const typeNameSchema = z
  .string()
  .min(10)
  .max(196)
  .regex(/^[A-Za-z0-9]{2,64}::[A-Za-z0-9]{2,64}::[A-Za-z0-9]{2,64}$/)
  .describe("CloudFormation resource type name, e.g. AWS::S3::Bucket.");

const typeVersionIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9-]+$/)
  .describe("Type version for private resource types; defaults to the registered version.");

const roleArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:.+:iam::[0-9]{12}:role\/.+$/)
  .describe("IAM role ARN Cloud Control API assumes for this resource operation.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[-A-Za-z0-9+/=]+$/)
  .describe("Idempotency token, valid for 36 hours, distinguishing retries from new requests.");

const identifierSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Primary or secondary resource identifier; compound primary ids join with |.");

const propertiesSchema = z
  .string()
  .min(1)
  .max(65536)
  .describe("JSON encoded resource properties, or a local path to a JSON file.");

const patchDocumentSchema = z
  .string()
  .min(1)
  .max(65536)
  .describe("RFC 6902 JSON patch document listing the property updates to apply.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results returned by a single call, between 1 and 100.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^[-A-Za-z0-9+/=]+$/)
  .describe("Opaque pagination token from a previous truncated response.");

const handlerNextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque pagination token returned by the resource handler.");

const operationSchema = z
  .enum(["CREATE", "DELETE", "UPDATE"])
  .describe("Resource operation kind.");

const operationStatusSchema = z
  .enum(["PENDING", "IN_PROGRESS", "SUCCESS", "FAILED", "CANCEL_IN_PROGRESS", "CANCEL_COMPLETE"])
  .describe("Status of a resource operation request.");

const resourceRequestStatusFilterSchema = z
  .object({
    Operations: z
      .array(operationSchema)
      .describe("Only include requests for these resource operation kinds."),
    OperationStatuses: z
      .array(operationStatusSchema)
      .describe("Only include requests in these operation statuses."),
  })
  .partial()
  .describe("Filter criteria applied to the returned resource operation requests.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CloudControlClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudControlClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: CloudControlClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: CloudControlClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudControlClient {
  if (sharedClient === null) {
    sharedClient = new CloudControlClient();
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
    handler: (input: unknown, client?: CloudControlClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelResourceRequest",
    description:
      "Cancels a pending or in-progress resource operation request identified by its RequestToken.",
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.CancelResourceRequest",
    inputSchema: z.object({ RequestToken: requestTokenSchema }),
    handler: (input, client) =>
      client.cancelResourceRequest(input as CancelResourceRequestInput),
  }),
  defineTool({
    name: "CreateResource",
    description:
      "Creates a resource of the given type from a JSON desired state and returns a ProgressEvent to track.",
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.CreateResource",
    inputSchema: z.object({
      TypeName: typeNameSchema,
      DesiredState: propertiesSchema,
      TypeVersionId: typeVersionIdSchema.optional(),
      RoleArn: roleArnSchema.optional(),
      ClientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createResource(input as CreateResourceInput),
  }),
  defineTool({
    name: "DeleteResource",
    description: "Deletes a resource of the given type and identifier and returns a ProgressEvent.",
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.DeleteResource",
    inputSchema: z.object({
      TypeName: typeNameSchema,
      Identifier: identifierSchema,
      TypeVersionId: typeVersionIdSchema.optional(),
      RoleArn: roleArnSchema.optional(),
      ClientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteResource(input as DeleteResourceInput),
  }),
  defineTool({
    name: "GetResource",
    description:
      "Reads the current state of one provisioned resource, returning its identifier and properties.",
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.GetResource",
    inputSchema: z.object({
      TypeName: typeNameSchema,
      Identifier: identifierSchema,
      TypeVersionId: typeVersionIdSchema.optional(),
      RoleArn: roleArnSchema.optional(),
    }),
    handler: (input, client) => client.getResource(input as GetResourceInput),
  }),
  defineTool({
    name: "GetResourceRequestStatus",
    description: "Tracks the progress of a resource operation request by its RequestToken.",
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.GetResourceRequestStatus",
    inputSchema: z.object({ RequestToken: requestTokenSchema }),
    handler: (input, client) =>
      client.getResourceRequestStatus(input as GetResourceRequestStatusInput),
  }),
  defineTool({
    name: "ListResourceRequests",
    description:
      "Lists existing resource operation requests of every status, optionally filtered and paginated.",
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.ListResourceRequests",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      ResourceRequestStatusFilter: resourceRequestStatusFilterSchema.optional(),
    }),
    handler: (input, client) =>
      client.listResourceRequests(input as ListResourceRequestsInput),
  }),
  defineTool({
    name: "ListResources",
    description:
      "Discovers resources of a given type in the account and region, optionally matching a resource model.",
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.ListResources",
    inputSchema: z.object({
      TypeName: typeNameSchema,
      TypeVersionId: typeVersionIdSchema.optional(),
      RoleArn: roleArnSchema.optional(),
      NextToken: handlerNextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      ResourceModel: propertiesSchema.optional(),
    }),
    handler: (input, client) => client.listResources(input as ListResourcesInput),
  }),
  defineTool({
    name: "UpdateResource",
    description:
      "Applies an RFC 6902 JSON patch to a resource identified by type and identifier, returning a ProgressEvent.",
    method: "POST",
    path: "/#X-Amz-Target=CloudApiService.UpdateResource",
    inputSchema: z.object({
      TypeName: typeNameSchema,
      Identifier: identifierSchema,
      PatchDocument: patchDocumentSchema,
      TypeVersionId: typeVersionIdSchema.optional(),
      RoleArn: roleArnSchema.optional(),
      ClientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateResource(input as UpdateResourceInput),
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
  client?: CloudControlClient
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
