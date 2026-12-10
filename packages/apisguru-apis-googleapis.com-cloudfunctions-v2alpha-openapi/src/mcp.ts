/**
 * Semantic MCP server for the Cloud Functions API (v2alpha).
 *
 * Every endpoint in the OpenAPI document is exposed as an MCP tool with a
 * strict Zod input schema and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import {
  CloudFunctionsClient,
  type CloudFunctionsClientOptions,
  type Json,
} from "./client";

const nameField = z.string().min(1).describe("Resource name, e.g. projects/p/locations/l/functions/f");
const pageSize = z.number().int().positive().optional().describe("Maximum results per page");
const pageToken = z.string().optional().describe("Continuation token from a previous page");
const filter = z.string().optional().describe("AIP-160 filter expression");
const bodyField = z.record(z.string(), z.unknown()).optional().describe("JSON request body");

/** Strict input schemas, keyed by tool name. */
export const TOOL_SCHEMAS = {
  deleteFunction: z.object({ name: nameField }),
  getOperation: z.object({ name: z.string().min(1).describe("Operation resource name") }),
  updateFunction: z.object({
    name: nameField,
    updateMask: z.string().optional().describe("Field mask of fields to update"),
    body: bodyField,
  }),
  listLocations: z.object({
    name: z.string().min(1).describe("Resource that owns the locations collection"),
    filter: filter,
    pageSize: pageSize,
    pageToken: pageToken,
  }),
  listOperations: z.object({
    name: z.string().min(1).describe("The operation's parent resource"),
    filter: filter,
    pageSize: pageSize,
    pageToken: pageToken,
  }),
  abortFunctionUpgrade: z.object({ name: nameField, body: bodyField }),
  commitFunctionUpgrade: z.object({ name: nameField, body: bodyField }),
  generateDownloadUrl: z.object({ name: nameField, body: bodyField }),
  redirectFunctionUpgradeTraffic: z.object({ name: nameField, body: bodyField }),
  rollbackFunctionUpgradeTraffic: z.object({ name: nameField, body: bodyField }),
  setupFunctionUpgradeConfig: z.object({ name: nameField, body: bodyField }),
  listFunctions: z.object({
    parent: z.string().min(1).describe("projects/{project}/locations/{location}"),
    filter: filter,
    orderBy: z.string().optional().describe("Comma separated sort fields"),
    pageSize: pageSize,
    pageToken: pageToken,
  }),
  createFunction: z.object({
    parent: z.string().min(1).describe("projects/{project}/locations/{location}"),
    functionId: z.string().optional().describe("ID of the function to create"),
    body: bodyField,
  }),
  generateUploadUrl: z.object({
    parent: z.string().min(1).describe("projects/{project}/locations/{location}"),
    body: bodyField,
  }),
  listRuntimes: z.object({
    parent: z.string().min(1).describe("projects/{project}/locations/{location}"),
    filter: filter,
  }),
  getIamPolicy: z.object({
    resource: z.string().min(1).describe("Resource whose policy is requested"),
    requestedPolicyVersion: z.number().int().min(0).optional().describe("Maximum policy version to format"),
  }),
  setIamPolicy: z.object({
    resource: z.string().min(1).describe("Resource whose policy is set"),
    body: z.record(z.string(), z.unknown()).describe("SetIamPolicyRequest payload"),
  }),
  testIamPermissions: z.object({
    resource: z.string().min(1).describe("Resource whose permissions are tested"),
    body: z.record(z.string(), z.unknown()).describe("TestIamPermissionsRequest payload"),
  }),
} as const;

export type ToolName = keyof typeof TOOL_SCHEMAS;
export type ToolInput<K extends ToolName> = z.infer<(typeof TOOL_SCHEMAS)[K]>;

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: Json, client: CloudFunctionsClient) => Promise<Json>;
}

export interface McpServer {
  client: CloudFunctionsClient;
  tools: McpTool[];
  hasTool(name: string): boolean;
  callTool(name: string, input?: Json): Promise<Json>;
}

function asJson(value: unknown): Json {
  return value === undefined || value === null ? {} : (value as Json);
}

function queryOf(input: Json): Record<string, string | number | boolean | undefined> {
  const query: Record<string, string | number | boolean | undefined> = {};
  const keys = ["filter", "orderBy", "pageSize", "pageToken", "functionId", "updateMask"];
  for (const key of keys) {
    const value = input[key];
    if (value !== undefined && value !== null) query[key] = value as string | number | boolean;
  }
  if (input.requestedPolicyVersion !== undefined) {
    query["options.requestedPolicyVersion"] = input.requestedPolicyVersion as number;
  }
  return query;
}

function opts(input: Json) {
  return { query: queryOf(input), body: input.body as Json | undefined };
}

export function createMcpServer(options: CloudFunctionsClientOptions = {}): McpServer {
  const client = new CloudFunctionsClient(options);
  const byName = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));
  return {
    client,
    tools: MCP_TOOLS,
    hasTool(name: string): boolean {
      return byName.has(name);
    },
    async callTool(name: string, input: Json = {}): Promise<Json> {
      const tool = byName.get(name);
      if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
      const parsed = tool.inputSchema.parse(input) as Json;
      return tool.handler(parsed, client);
    },
  };
}

export const MCP_TOOLS: McpTool[] = [
  {
    name: "deleteFunction",
    description: "Deletes a function with the given name from the specified project.",
    method: "DELETE",
    path: "/v2alpha/{name}",
    operationId: "cloudfunctions.projects.locations.functions.delete",
    inputSchema: TOOL_SCHEMAS.deleteFunction,
    handler: (input, client) => client.deleteFunction(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "getOperation",
    description: "Gets the latest state of a long-running operation.",
    method: "GET",
    path: "/v2alpha/{name}",
    operationId: "cloudfunctions.projects.locations.operations.get",
    inputSchema: TOOL_SCHEMAS.getOperation,
    handler: (input, client) => client.getOperation(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "updateFunction",
    description: "Updates an existing function.",
    method: "PATCH",
    path: "/v2alpha/{name}",
    operationId: "cloudfunctions.projects.locations.functions.patch",
    inputSchema: TOOL_SCHEMAS.updateFunction,
    handler: (input, client) => client.updateFunction(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "listLocations",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v2alpha/{name}/locations",
    operationId: "cloudfunctions.projects.locations.list",
    inputSchema: TOOL_SCHEMAS.listLocations,
    handler: (input, client) => client.listLocations(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "listOperations",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v2alpha/{name}/operations",
    operationId: "cloudfunctions.projects.locations.operations.list",
    inputSchema: TOOL_SCHEMAS.listOperations,
    handler: (input, client) => client.listOperations(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "abortFunctionUpgrade",
    description: "Aborts the generation upgrade process for a function.",
    method: "POST",
    path: "/v2alpha/{name}:abortFunctionUpgrade",
    operationId: "cloudfunctions.projects.locations.functions.abortFunctionUpgrade",
    inputSchema: TOOL_SCHEMAS.abortFunctionUpgrade,
    handler: (input, client) => client.abortFunctionUpgrade(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "commitFunctionUpgrade",
    description: "Finalizes the upgrade after which the function upgrade cannot be rolled back.",
    method: "POST",
    path: "/v2alpha/{name}:commitFunctionUpgrade",
    operationId: "cloudfunctions.projects.locations.functions.commitFunctionUpgrade",
    inputSchema: TOOL_SCHEMAS.commitFunctionUpgrade,
    handler: (input, client) => client.commitFunctionUpgrade(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "generateDownloadUrl",
    description: "Returns a signed URL for downloading deployed function source code.",
    method: "POST",
    path: "/v2alpha/{name}:generateDownloadUrl",
    operationId: "cloudfunctions.projects.locations.functions.generateDownloadUrl",
    inputSchema: TOOL_SCHEMAS.generateDownloadUrl,
    handler: (input, client) => client.generateDownloadUrl(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "redirectFunctionUpgradeTraffic",
    description: "Changes the traffic target of a function to the 2nd Gen copy.",
    method: "POST",
    path: "/v2alpha/{name}:redirectFunctionUpgradeTraffic",
    operationId: "cloudfunctions.projects.locations.functions.redirectFunctionUpgradeTraffic",
    inputSchema: TOOL_SCHEMAS.redirectFunctionUpgradeTraffic,
    handler: (input, client) =>
      client.redirectFunctionUpgradeTraffic(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "rollbackFunctionUpgradeTraffic",
    description: "Reverts the traffic target of a function to the 1st Gen function.",
    method: "POST",
    path: "/v2alpha/{name}:rollbackFunctionUpgradeTraffic",
    operationId: "cloudfunctions.projects.locations.functions.rollbackFunctionUpgradeTraffic",
    inputSchema: TOOL_SCHEMAS.rollbackFunctionUpgradeTraffic,
    handler: (input, client) =>
      client.rollbackFunctionUpgradeTraffic(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "setupFunctionUpgradeConfig",
    description: "Creates a 2nd Gen copy of the function configuration.",
    method: "POST",
    path: "/v2alpha/{name}:setupFunctionUpgradeConfig",
    operationId: "cloudfunctions.projects.locations.functions.setupFunctionUpgradeConfig",
    inputSchema: TOOL_SCHEMAS.setupFunctionUpgradeConfig,
    handler: (input, client) =>
      client.setupFunctionUpgradeConfig(input.name as string, opts(input)).then(asJson),
  },
  {
    name: "listFunctions",
    description: "Returns a list of functions that belong to the requested project.",
    method: "GET",
    path: "/v2alpha/{parent}/functions",
    operationId: "cloudfunctions.projects.locations.functions.list",
    inputSchema: TOOL_SCHEMAS.listFunctions,
    handler: (input, client) => client.listFunctions(input.parent as string, opts(input)).then(asJson),
  },
  {
    name: "createFunction",
    description: "Creates a new function.",
    method: "POST",
    path: "/v2alpha/{parent}/functions",
    operationId: "cloudfunctions.projects.locations.functions.create",
    inputSchema: TOOL_SCHEMAS.createFunction,
    handler: (input, client) => client.createFunction(input.parent as string, opts(input)).then(asJson),
  },
  {
    name: "generateUploadUrl",
    description: "Returns a signed URL for uploading function source code.",
    method: "POST",
    path: "/v2alpha/{parent}/functions:generateUploadUrl",
    operationId: "cloudfunctions.projects.locations.functions.generateUploadUrl",
    inputSchema: TOOL_SCHEMAS.generateUploadUrl,
    handler: (input, client) => client.generateUploadUrl(input.parent as string, opts(input)).then(asJson),
  },
  {
    name: "listRuntimes",
    description: "Returns a list of runtimes supported for the requested project.",
    method: "GET",
    path: "/v2alpha/{parent}/runtimes",
    operationId: "cloudfunctions.projects.locations.runtimes.list",
    inputSchema: TOOL_SCHEMAS.listRuntimes,
    handler: (input, client) => client.listRuntimes(input.parent as string, opts(input)).then(asJson),
  },
  {
    name: "getIamPolicy",
    description: "Gets the access control policy for a resource.",
    method: "GET",
    path: "/v2alpha/{resource}:getIamPolicy",
    operationId: "cloudfunctions.projects.locations.functions.getIamPolicy",
    inputSchema: TOOL_SCHEMAS.getIamPolicy,
    handler: (input, client) => client.getIamPolicy(input.resource as string, opts(input)).then(asJson),
  },
  {
    name: "setIamPolicy",
    description: "Sets the access control policy on the specified resource.",
    method: "POST",
    path: "/v2alpha/{resource}:setIamPolicy",
    operationId: "cloudfunctions.projects.locations.functions.setIamPolicy",
    inputSchema: TOOL_SCHEMAS.setIamPolicy,
    handler: (input, client) => client.setIamPolicy(input.resource as string, opts(input)).then(asJson),
  },
  {
    name: "testIamPermissions",
    description: "Returns permissions that a caller has on the specified resource.",
    method: "POST",
    path: "/v2alpha/{resource}:testIamPermissions",
    operationId: "cloudfunctions.projects.locations.functions.testIamPermissions",
    inputSchema: TOOL_SCHEMAS.testIamPermissions,
    handler: (input, client) => client.testIamPermissions(input.resource as string, opts(input)).then(asJson),
  },
];
