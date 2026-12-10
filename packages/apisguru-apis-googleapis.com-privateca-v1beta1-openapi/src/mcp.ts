/**
 * Semantic MCP server for the Google Cloud Certificate Authority Service API
 * (privateca v1beta1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  PrivateCaClient,
  type JsonObject,
  type ListParams,
  type Operation,
  type Policy,
} from "./client";

const nameSchema = z
  .string()
  .min(1)
  .describe("Resource name, for example projects/my-project/locations/us-east1/operations/123.");

const listParamsShape = {
  filter: z.string().optional().describe("A filter to narrow down results."),
  pageSize: z.number().int().min(1).optional().describe("Maximum number of results to return."),
  pageToken: z.string().optional().describe("Page token from a previous response."),
};

const conditionSchema = z.object({
  expression: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  location: z.string().optional(),
});

const bindingSchema = z.object({
  role: z.string().optional(),
  members: z.array(z.string()).optional(),
  condition: conditionSchema.optional(),
});

const auditLogConfigSchema = z.object({
  logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
  exemptedMembers: z.array(z.string()).optional(),
});

const auditConfigSchema = z.object({
  service: z.string().optional(),
  auditLogConfigs: z.array(auditLogConfigSchema).optional(),
});

const policySchema = z.object({
  version: z.number().int().optional(),
  bindings: z.array(bindingSchema).optional(),
  auditConfigs: z.array(auditConfigSchema).optional(),
  etag: z.string().optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PrivateCaClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PrivateCaClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: PrivateCaClient) => Promise<unknown>;
}

let sharedClient: PrivateCaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PrivateCaClient {
  if (sharedClient === null) {
    sharedClient = new PrivateCaClient();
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
    handler: (input: unknown, client?: PrivateCaClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function toListParams(input: { filter?: string; pageSize?: number; pageToken?: string }): ListParams {
  const params: ListParams = {};
  if (input.filter !== undefined) params.filter = input.filter;
  if (input.pageSize !== undefined) params.pageSize = input.pageSize;
  if (input.pageToken !== undefined) params.pageToken = input.pageToken;
  return params;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "deleteOperation",
    description:
      "Deletes a long-running operation. The operation is not cancelled; the client stops tracking its result.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: nameSchema }),
    handler: (input, client) => client.deleteOperation(input.name),
  }),
  defineTool({
    name: "getOperation",
    description: "Gets the latest state of a long-running operation so clients can poll the result.",
    method: "GET",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: nameSchema }),
    handler: (input, client): Promise<Operation> => client.getOperation(input.name),
  }),
  defineTool({
    name: "listLocations",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1beta1/{name}/locations",
    inputSchema: z.object({ name: nameSchema, ...listParamsShape }),
    handler: (input, client) => client.listLocations(input.name, toListParams(input)),
  }),
  defineTool({
    name: "listOperations",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1beta1/{name}/operations",
    inputSchema: z.object({ name: nameSchema, ...listParamsShape }),
    handler: (input, client) => client.listOperations(input.name, toListParams(input)),
  }),
  defineTool({
    name: "cancelOperation",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1beta1/{name}:cancel",
    inputSchema: z.object({ name: nameSchema }),
    handler: (input, client) => client.cancelOperation(input.name),
  }),
  defineTool({
    name: "getIamPolicy",
    description:
      "Gets the access control policy for a resource. Returns an empty policy if the resource exists and has no policy set.",
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    inputSchema: z.object({
      resource: z
        .string()
        .min(1)
        .describe("The resource for which the policy is being requested."),
      requestedPolicyVersion: z
        .number()
        .int()
        .min(0)
        .max(3)
        .optional()
        .describe("The maximum policy version used to format the policy (0, 1 or 3)."),
    }),
    handler: (input, client): Promise<Policy> =>
      client.getIamPolicy(
        input.resource,
        input.requestedPolicyVersion === undefined
          ? {}
          : { requestedPolicyVersion: input.requestedPolicyVersion }
      ),
  }),
  defineTool({
    name: "setIamPolicy",
    description:
      "Sets the access control policy on the specified resource, replacing any existing policy.",
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    inputSchema: z.object({
      resource: z
        .string()
        .min(1)
        .describe("The resource for which the policy is being specified."),
      policy: policySchema.describe("The complete policy to be applied to the resource."),
      updateMask: z
        .string()
        .optional()
        .describe("Field mask specifying which fields of the policy to modify."),
    }),
    handler: (input, client): Promise<Policy> =>
      client.setIamPolicy(input.resource, {
        policy: input.policy as Policy,
        ...(input.updateMask === undefined ? {} : { updateMask: input.updateMask }),
      }),
  }),
  defineTool({
    name: "testIamPermissions",
    description:
      "Returns permissions that a caller has on the specified resource, for permission-aware UIs and tooling.",
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    inputSchema: z.object({
      resource: z
        .string()
        .min(1)
        .describe("The resource for which the policy detail is being requested."),
      permissions: z
        .array(z.string().min(1))
        .min(1)
        .describe("The set of permissions to check, without wildcards."),
    }),
    handler: (input, client) => client.testIamPermissions(input.resource, {
      permissions: input.permissions,
    }),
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
  client?: PrivateCaClient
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
