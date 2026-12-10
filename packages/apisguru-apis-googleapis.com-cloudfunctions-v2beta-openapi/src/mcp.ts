/**
 * Semantic MCP server for the Google Cloud Functions API (v2beta).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { CloudFunctionsClient } from "./client";
import { CloudFunctionsClient as CloudFunctionsClientImpl } from "./client";
import type { FunctionResource, SetIamPolicyRequest, TestIamPermissionsRequest } from "./types";

const strictObject = <T extends z.ZodRawShape>(shape: T): z.ZodObject<T, "strict"> =>
  z.object(shape).strict();

/** Query parameters shared by every Google API method. */
export const standardQuerySchema = strictObject({
  dollarXgafv: z.enum(["1", "2"]).optional(),
  accessToken: z.string().optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauthToken: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().optional(),
  uploadProtocol: z.string().optional(),
  uploadType: z.string().optional(),
});

const pagingShape = {
  filter: z.string().optional(),
  pageSize: z.number().int().min(1).optional(),
  pageToken: z.string().optional(),
};

/** Resource name argument used by single-resource methods. */
export const nameInputSchema = strictObject({
  name: z.string().min(1),
  query: standardQuerySchema.optional(),
});

/** Parent resource argument used by collection methods. */
export const parentInputSchema = strictObject({
  parent: z.string().min(1),
  query: standardQuerySchema.optional(),
});

const functionPatchSchema = strictObject({
  name: z.string().min(1),
  body: z.record(z.string(), z.unknown()),
  query: standardQuerySchema.extend({ updateMask: z.string().optional() }).optional(),
});

const upgradeLifecycleSchema = strictObject({
  name: z.string().min(1),
  body: z.record(z.string(), z.unknown()).optional(),
  query: standardQuerySchema.optional(),
});

const listResourcesSchema = strictObject({
  name: z.string().min(1),
  query: standardQuerySchema.extend(pagingShape).optional(),
});

const listFunctionsSchema = strictObject({
  parent: z.string().min(1),
  query: standardQuerySchema.extend({ ...pagingShape, orderBy: z.string().optional() }).optional(),
});

const createFunctionSchema = strictObject({
  parent: z.string().min(1),
  body: z.record(z.string(), z.unknown()),
  query: standardQuerySchema.extend({ functionId: z.string().optional() }).optional(),
});

const generateUploadUrlSchema = strictObject({
  parent: z.string().min(1),
  body: z.record(z.string(), z.unknown()),
  query: standardQuerySchema.optional(),
});

const listRuntimesSchema = strictObject({
  parent: z.string().min(1),
  query: standardQuerySchema.extend({ filter: z.string().optional() }).optional(),
});

const getIamPolicySchema = strictObject({
  resource: z.string().min(1),
  query: standardQuerySchema
    .extend({ "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional() })
    .optional(),
});

const setIamPolicySchema = strictObject({
  resource: z.string().min(1),
  body: z.record(z.string(), z.unknown()),
  query: standardQuerySchema.optional(),
});

const testIamPermissionsSchema = strictObject({
  resource: z.string().min(1),
  body: z.record(z.string(), z.unknown()),
  query: standardQuerySchema.optional(),
});

/** Arguments accepted by every tool, used to type the handler contract. */
type ToolArgs = Record<string, unknown>;

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: CloudFunctionsClient, args: unknown) => Promise<unknown>;
}

function queryOf(args: ToolArgs): Record<string, unknown> | undefined {
  const query = args.query;
  return query && typeof query === "object" ? (query as Record<string, unknown>) : undefined;
}

function stringArg(args: ToolArgs, key: string): string {
  const value = args[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required argument: ${key}`);
  }
  return value;
}

function objectArg(args: ToolArgs, key: string): Record<string, unknown> {
  const value = args[key];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Missing required object argument: ${key}`);
  }
  return value as Record<string, unknown>;
}

function optionalObjectArg(args: ToolArgs, key: string): Record<string, unknown> {
  const value = args[key];
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Argument ${key} must be an object`);
  }
  return value as Record<string, unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "delete_function",
    description:
      "Deletes a function with the given name from the specified project. If the function is used by a trigger, the trigger is updated to remove it.",
    method: "DELETE",
    path: "/v2beta/{name}",
    operationId: "cloudfunctions.projects.locations.functions.delete",
    inputSchema: nameInputSchema,
    handler: async (client, raw) => {
      const args = nameInputSchema.parse(raw) as ToolArgs;
      return client.deleteFunction(stringArg(args, "name"), { query: queryOf(args) });
    },
  },
  {
    name: "get_operation",
    description:
      "Gets the latest state of a long-running operation so the result can be polled at the recommended intervals.",
    method: "GET",
    path: "/v2beta/{name}",
    operationId: "cloudfunctions.projects.locations.operations.get",
    inputSchema: nameInputSchema,
    handler: async (client, raw) => {
      const args = nameInputSchema.parse(raw) as ToolArgs;
      return client.getOperation(stringArg(args, "name"), { query: queryOf(args) });
    },
  },
  {
    name: "patch_function",
    description:
      "Updates an existing function. When no field mask is supplied every provided field is updated.",
    method: "PATCH",
    path: "/v2beta/{name}",
    operationId: "cloudfunctions.projects.locations.functions.patch",
    inputSchema: functionPatchSchema,
    handler: async (client, raw) => {
      const args = functionPatchSchema.parse(raw) as ToolArgs;
      return client.patchFunction(stringArg(args, "name"), objectArg(args, "body") as FunctionResource, {
        query: queryOf(args),
      });
    },
  },
  {
    name: "list_locations",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v2beta/{name}/locations",
    operationId: "cloudfunctions.projects.locations.list",
    inputSchema: listResourcesSchema,
    handler: async (client, raw) => {
      const args = listResourcesSchema.parse(raw) as ToolArgs;
      return client.listLocations(stringArg(args, "name"), { query: queryOf(args) });
    },
  },
  {
    name: "list_operations",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v2beta/{name}/operations",
    operationId: "cloudfunctions.projects.locations.operations.list",
    inputSchema: listResourcesSchema,
    handler: async (client, raw) => {
      const args = listResourcesSchema.parse(raw) as ToolArgs;
      return client.listOperations(stringArg(args, "name"), { query: queryOf(args) });
    },
  },
  {
    name: "abort_function_upgrade",
    description:
      "Aborts the generation upgrade process for a function, deleting all 2nd Gen configuration and resources created during the upgrade.",
    method: "POST",
    path: "/v2beta/{name}:abortFunctionUpgrade",
    operationId: "cloudfunctions.projects.locations.functions.abortFunctionUpgrade",
    inputSchema: upgradeLifecycleSchema,
    handler: async (client, raw) => {
      const args = upgradeLifecycleSchema.parse(raw) as ToolArgs;
      return client.abortFunctionUpgrade(stringArg(args, "name"), optionalObjectArg(args, "body"), {
        query: queryOf(args),
      });
    },
  },
  {
    name: "commit_function_upgrade",
    description:
      "Finalizes the upgrade after which the function upgrade cannot be rolled back, deleting the original 1st Gen configuration and resources.",
    method: "POST",
    path: "/v2beta/{name}:commitFunctionUpgrade",
    operationId: "cloudfunctions.projects.locations.functions.commitFunctionUpgrade",
    inputSchema: upgradeLifecycleSchema,
    handler: async (client, raw) => {
      const args = upgradeLifecycleSchema.parse(raw) as ToolArgs;
      return client.commitFunctionUpgrade(stringArg(args, "name"), optionalObjectArg(args, "body"), {
        query: queryOf(args),
      });
    },
  },
  {
    name: "generate_download_url",
    description:
      "Returns a signed URL for downloading deployed function source code. The URL is valid for 30 minutes.",
    method: "POST",
    path: "/v2beta/{name}:generateDownloadUrl",
    operationId: "cloudfunctions.projects.locations.functions.generateDownloadUrl",
    inputSchema: upgradeLifecycleSchema,
    handler: async (client, raw) => {
      const args = upgradeLifecycleSchema.parse(raw) as ToolArgs;
      return client.generateDownloadUrl(stringArg(args, "name"), optionalObjectArg(args, "body"), {
        query: queryOf(args),
      });
    },
  },
  {
    name: "redirect_function_upgrade_traffic",
    description:
      "Changes the traffic target of a function from the 1st Gen function to the 2nd Gen copy so new traffic is served by 2nd Gen.",
    method: "POST",
    path: "/v2beta/{name}:redirectFunctionUpgradeTraffic",
    operationId: "cloudfunctions.projects.locations.functions.redirectFunctionUpgradeTraffic",
    inputSchema: upgradeLifecycleSchema,
    handler: async (client, raw) => {
      const args = upgradeLifecycleSchema.parse(raw) as ToolArgs;
      return client.redirectFunctionUpgradeTraffic(
        stringArg(args, "name"),
        optionalObjectArg(args, "body"),
        { query: queryOf(args) },
      );
    },
  },
  {
    name: "rollback_function_upgrade_traffic",
    description:
      "Reverts the traffic target of a function from the 2nd Gen copy back to the original 1st Gen function.",
    method: "POST",
    path: "/v2beta/{name}:rollbackFunctionUpgradeTraffic",
    operationId: "cloudfunctions.projects.locations.functions.rollbackFunctionUpgradeTraffic",
    inputSchema: upgradeLifecycleSchema,
    handler: async (client, raw) => {
      const args = upgradeLifecycleSchema.parse(raw) as ToolArgs;
      return client.rollbackFunctionUpgradeTraffic(
        stringArg(args, "name"),
        optionalObjectArg(args, "body"),
        { query: queryOf(args) },
      );
    },
  },
  {
    name: "setup_function_upgrade_config",
    description:
      "Creates a 2nd Gen copy of the function configuration from the 1st Gen function; traffic continues to be served by 1st Gen.",
    method: "POST",
    path: "/v2beta/{name}:setupFunctionUpgradeConfig",
    operationId: "cloudfunctions.projects.locations.functions.setupFunctionUpgradeConfig",
    inputSchema: upgradeLifecycleSchema,
    handler: async (client, raw) => {
      const args = upgradeLifecycleSchema.parse(raw) as ToolArgs;
      return client.setupFunctionUpgradeConfig(stringArg(args, "name"), optionalObjectArg(args, "body"), {
        query: queryOf(args),
      });
    },
  },
  {
    name: "list_functions",
    description: "Returns a list of functions that belong to the requested project.",
    method: "GET",
    path: "/v2beta/{parent}/functions",
    operationId: "cloudfunctions.projects.locations.functions.list",
    inputSchema: listFunctionsSchema,
    handler: async (client, raw) => {
      const args = listFunctionsSchema.parse(raw) as ToolArgs;
      return client.listFunctions(stringArg(args, "parent"), { query: queryOf(args) });
    },
  },
  {
    name: "create_function",
    description:
      "Creates a new function. If a function with the given name already exists the operation returns ALREADY_EXISTS.",
    method: "POST",
    path: "/v2beta/{parent}/functions",
    operationId: "cloudfunctions.projects.locations.functions.create",
    inputSchema: createFunctionSchema,
    handler: async (client, raw) => {
      const args = createFunctionSchema.parse(raw) as ToolArgs;
      return client.createFunction(stringArg(args, "parent"), objectArg(args, "body") as FunctionResource, {
        query: queryOf(args),
      });
    },
  },
  {
    name: "generate_upload_url",
    description:
      "Returns a signed URL for uploading function source code, later referenced by CreateFunction or UpdateFunction.",
    method: "POST",
    path: "/v2beta/{parent}/functions:generateUploadUrl",
    operationId: "cloudfunctions.projects.locations.functions.generateUploadUrl",
    inputSchema: generateUploadUrlSchema,
    handler: async (client, raw) => {
      const args = generateUploadUrlSchema.parse(raw) as ToolArgs;
      return client.generateUploadUrl(stringArg(args, "parent"), objectArg(args, "body"), {
        query: queryOf(args),
      });
    },
  },
  {
    name: "list_runtimes",
    description: "Returns a list of runtimes that are supported for the requested project.",
    method: "GET",
    path: "/v2beta/{parent}/runtimes",
    operationId: "cloudfunctions.projects.locations.runtimes.list",
    inputSchema: listRuntimesSchema,
    handler: async (client, raw) => {
      const args = listRuntimesSchema.parse(raw) as ToolArgs;
      return client.listRuntimes(stringArg(args, "parent"), { query: queryOf(args) });
    },
  },
  {
    name: "get_iam_policy",
    description:
      "Gets the access control policy for a resource, returning an empty policy when the resource has no policy set.",
    method: "GET",
    path: "/v2beta/{resource}:getIamPolicy",
    operationId: "cloudfunctions.projects.locations.functions.getIamPolicy",
    inputSchema: getIamPolicySchema,
    handler: async (client, raw) => {
      const args = getIamPolicySchema.parse(raw) as ToolArgs;
      const query = queryOf(args) as { "options.requestedPolicyVersion"?: number } | undefined;
      return client.getIamPolicy(stringArg(args, "resource"), { query });
    },
  },
  {
    name: "set_iam_policy",
    description: "Sets the access control policy on the specified resource, replacing any existing policy.",
    method: "POST",
    path: "/v2beta/{resource}:setIamPolicy",
    operationId: "cloudfunctions.projects.locations.functions.setIamPolicy",
    inputSchema: setIamPolicySchema,
    handler: async (client, raw) => {
      const args = setIamPolicySchema.parse(raw) as ToolArgs;
      return client.setIamPolicy(stringArg(args, "resource"), objectArg(args, "body") as SetIamPolicyRequest, {
        query: queryOf(args),
      });
    },
  },
  {
    name: "test_iam_permissions",
    description:
      "Returns permissions that a caller has on the specified resource, designed for permission-aware UIs.",
    method: "POST",
    path: "/v2beta/{resource}:testIamPermissions",
    operationId: "cloudfunctions.projects.locations.functions.testIamPermissions",
    inputSchema: testIamPermissionsSchema,
    handler: async (client, raw) => {
      const args = testIamPermissionsSchema.parse(raw) as ToolArgs;
      return client.testIamPermissions(
        stringArg(args, "resource"),
        objectArg(args, "body") as TestIamPermissionsRequest,
        { query: queryOf(args) },
      );
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(
  client: CloudFunctionsClient,
  name: string,
  args: unknown,
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(
  client: CloudFunctionsClient = new CloudFunctionsClientImpl(),
): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
