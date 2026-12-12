/**
 * Generic builders that turn the route table into the MCP tool catalogue, so
 * no endpoint schema or handler is written by hand.
 */
import { z } from "zod";
import { pathNames } from "./transport";
import type { RouteSpec } from "./routes";
import {
  associationSchema,
  clientSchema,
  clientUserSchema,
  creativeSchema,
  filterSetSchema,
  googleQuerySchema,
  invitationSchema,
  noteSchema,
  proposalSchema,
} from "./schemas";
import { defineTool, type McpTool } from "./mcp-kit";
import type { AdExchangeBuyerClient } from "./transport";
import type { CallParams } from "./types";

/** Every named query parameter the API documents, as a Zod field. */
export const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  ...googleQuerySchema,
  pageSize: z.number().int().min(0).optional().describe("Requested page size."),
  pageToken: z
    .string()
    .optional()
    .describe("Token identifying the page of results to return."),
  partnerClientId: z.string().optional(),
  query: z.string().optional().describe("Optional PQL filter for the listed resources."),
  duplicateIdMode: z.enum(["NO_DUPLICATES", "FORCE_ENABLE_DUPLICATE_IDS"]).optional(),
  filter: z.string().optional(),
  filterSyntax: z.enum(["FILTER_SYNTAX_UNSPECIFIED", "PQL", "LIST_FILTER"]).optional(),
  isTransient: z.boolean().optional().describe("Whether the filter set is transient."),
};

/** Descriptions of the path parameters that need more than their name. */
const PATH_HINTS: Readonly<Record<string, string>> = {
  accountId: "Numerical account ID of the sponsor buyer.",
  filterSetName: "Resource name of the filter set.",
  name: "Full resource name of the filter set.",
  ownerName: "Owner (bidder or account) of the filter sets.",
  creativeStatusId: "Creative status ID to break down by.",
};

/** Body schema of each tool, keyed by MCP tool name. */
export const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  accounts_clients_create: clientSchema,
  accounts_clients_update: clientSchema,
  accounts_clients_invitations_create: invitationSchema,
  accounts_clients_users_update: clientUserSchema,
  accounts_creatives_create: creativeSchema,
  accounts_creatives_update: creativeSchema,
  accounts_creatives_dealAssociations_add: z
    .object({ association: associationSchema.optional() })
    .passthrough(),
  accounts_creatives_dealAssociations_remove: z
    .object({ association: associationSchema.optional() })
    .passthrough(),
  accounts_creatives_stopWatching: z.object({}).passthrough().optional(),
  accounts_creatives_watch: z.object({ topic: z.string().optional() }).passthrough(),
  accounts_finalizedProposals_pause: z
    .object({
      externalDealIds: z.array(z.string()).optional(),
      reason: z.string().max(1000).optional(),
    })
    .passthrough(),
  accounts_finalizedProposals_resume: z
    .object({ externalDealIds: z.array(z.string()).optional() })
    .passthrough(),
  accounts_proposals_create: proposalSchema,
  accounts_proposals_update: proposalSchema,
  accounts_proposals_accept: z.object({ proposalRevision: z.string().optional() }).passthrough(),
  accounts_proposals_addNote: z.object({ note: noteSchema.optional() }).passthrough(),
  accounts_proposals_cancelNegotiation: z.object({}).passthrough().optional(),
  accounts_proposals_completeSetup: z.object({}).passthrough().optional(),
  accounts_proposals_pause: z.object({ reason: z.string().max(1000).optional() }).passthrough(),
  accounts_proposals_resume: z.object({}).passthrough().optional(),
  buyers_filterSets_create: filterSetSchema,
};

/** Body schemas that are optional and default to an empty object. */
export const OPTIONAL_BODIES: ReadonlySet<string> = new Set([
  "accounts_creatives_stopWatching",
  "accounts_proposals_cancelNegotiation",
  "accounts_proposals_completeSetup",
  "accounts_proposals_resume",
]);

/** Path parameter schema: a described non-empty string or an integer id. */
function pathSchema(name: string): z.ZodTypeAny {
  const hint = PATH_HINTS[name] ?? `Path parameter {${name}}`;
  if (name === "creativeStatusId") {
    return z.number().int().describe(hint);
  }
  return z.string().min(1).describe(hint);
}

/** The full zod object shape of one route: path, query and body fields. */
export function toolShape(route: RouteSpec): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames(route.path)) {
    shape[name] = pathSchema(name);
  }
  for (const name of route.query) {
    const schema = QUERY_SCHEMAS[name];
    if (schema !== undefined) {
      shape[name] = schema;
    }
  }
  const body = BODY_SCHEMAS[route.tool];
  if (body !== undefined) {
    shape["body"] = body;
  }
  return shape;
}

/** Splits a parsed tool input into path/query parameters and a JSON body. */
export function splitInput(
  route: RouteSpec,
  input: Record<string, unknown>
): { params: CallParams; body: Record<string, unknown> | undefined } {
  const pathSet = new Set(pathNames(route.path));
  const querySet = new Set(route.query);
  const params: CallParams = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "body" || value === undefined) {
      continue;
    }
    if (!pathSet.has(key) && !querySet.has(key)) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      params[key] = value;
    }
  }
  const raw = input["body"];
  const body = raw === undefined ? undefined : (raw as Record<string, unknown>);
  return { params, body: body ?? (OPTIONAL_BODIES.has(route.tool) ? {} : undefined) };
}

/** Executes one route against a client, applying the shared input split. */
export function callRoute(
  client: AdExchangeBuyerClient,
  route: RouteSpec,
  input: Record<string, unknown>
): Promise<unknown> {
  const { params, body } = splitInput(route, input);
  return client.call<unknown>([route.method, route.path], params, undefined, body);
}

/** Builds the MCP tool of one route. */
export function routeTool(route: RouteSpec): McpTool {
  return defineTool({
    name: route.tool,
    description: `${route.method} ${route.path}`,
    method: route.method,
    path: route.path,
    inputSchema: z.object(toolShape(route)),
    handler: (input, client) => callRoute(client, route, input as Record<string, unknown>),
  });
}

/** Builds every MCP tool of the API from the route table. */
export function buildTools(routes: readonly RouteSpec[]): McpTool[] {
  return routes.map(routeTool);
}
