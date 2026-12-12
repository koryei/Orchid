/**
 * Semantic MCP server for the AWS Migration Hub Orchestrator API.
 *
 * Every OpenAPI operation is one row of the endpoint table, so each tool's
 * strict Zod schema and its handler are generated from that row instead of
 * being written out by hand. Schemas, payload bounds and registry helpers come
 * from @factory/core.
 */
import { z } from "zod";
import {
  defineToolWith,
  findToolIn,
  callToolIn,
  listToolsIn,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/mcp-kit";
import type { JsonObject } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";
import { MigrationHubOrchestratorClient, type RequestOptions } from "./client";
import { FIELD_SCHEMAS, idSchema, nameSchema, workflowStatusSchema } from "./vocabulary";
import { humanize, methodName, ROUTES, type Route } from "./routes";
import { routeFieldNames, routeFragmentNames, routePathNames, routeQueryNames } from "./dispatch";

let sharedClient: MigrationHubOrchestratorClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MigrationHubOrchestratorClient {
  if (sharedClient === null) {
    sharedClient = new MigrationHubOrchestratorClient();
  }
  return sharedClient;
}

/** Schema of one field, `required` deciding whether it is optional. */
function fieldSchema(route: Route, field: string): z.ZodTypeAny {
  if (route.operationId === "ListWorkflows" && field === "status") return workflowStatusSchema;
  const base =
    FIELD_SCHEMAS[field] ??
    (field === "templateId" ? nameSchema : field === "workflowId" ? idSchema : nameSchema);
  const required =
    routePathNames(route).includes(field) ||
    routeFragmentNames(route).includes(field) ||
    route.fields.includes(`!${field}`);
  return required ? base : base.optional();
}

/** Input schema of one route: path params, query params and body fields. */
function routeSchema(route: Route): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of routePathNames(route)) shape[name] = fieldSchema(route, name);
  for (const name of routeQueryNames(route)) shape[name] = fieldSchema(route, name);
  if (route.flags.includes("b")) {
    for (const name of routeFieldNames(route)) {
      if (!(name in shape)) shape[name] = fieldSchema(route, name);
    }
  }
  return z.object(shape).strict();
}

/** Positional arguments of the SDK method for one route call. */
function routeArgs(route: Route, input: Record<string, unknown>): unknown[] {
  const args: unknown[] = [];
  for (const name of routePathNames(route)) args.push(String(input[name] ?? ""));
  const query: Record<string, unknown> = {};
  for (const name of routeQueryNames(route)) {
    if (input[name] !== undefined) query[name] = input[name];
  }
  if (routeQueryNames(route).length > 0) args.push(query);
  if (route.flags.includes("b")) {
    const body: JsonObject = {};
    for (const name of routeFieldNames(route)) {
      if (input[name] !== undefined) body[name] = input[name];
    }
    args.push(body);
  }
  return args;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ROUTES.map((route) =>
  defineToolWith(() => getSharedClient(), {
    name: route.operationId,
    description: `${humanize(route.operationId)} (${route.method} ${route.path.split("#")[0]}).`,
    method: route.method,
    path: route.path,
    inputSchema: routeSchema(route),
    handler: (input, client) => {
      const methods = client as unknown as Record<
        string,
        (...callArgs: unknown[]) => Promise<unknown>
      >;
      const method = methods[methodName(route.operationId)];
      if (method === undefined) {
        throw new Error(`Unknown operation: ${route.operationId}`);
      }
      return method(...routeArgs(route, input as Record<string, unknown>));
    },
  })
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return findToolIn(MCP_TOOLS, name);
}

/** Invokes a tool by name with raw input, validating it against its schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: MigrationHubOrchestratorClient
): Promise<unknown> {
  return callToolIn(MCP_TOOLS, name, input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return listToolsIn(MCP_TOOLS);
}

export type { McpTool, RequestOptions };
