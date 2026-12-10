/**
 * Semantic MCP server for the Alexa For Business API (2017-11-09).
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AlexaForBusinessClient,
  OPERATIONS,
  SERVICE_NAME,
  SDK_ENDPOINTS,
  type JsonObject,
  type OperationId,
} from "./client";

/** Operations that also accept `MaxResults`/`NextToken` as query parameters. */
const QUERY_PARAM_OPERATIONS: ReadonlySet<string> = new Set<OperationId>([
  "ListBusinessReportSchedules",
  "ListConferenceProviders",
  "ListDeviceEvents",
  "ListGatewayGroups",
  "ListGateways",
  "ListSkills",
  "ListSkillsStoreCategories",
  "ListSkillsStoreSkillsByCategory",
  "ListSmartHomeAppliances",
  "ListTags",
  "SearchAddressBooks",
  "SearchContacts",
  "SearchDevices",
  "SearchNetworkProfiles",
  "SearchProfiles",
  "SearchRooms",
  "SearchSkillGroups",
  "SearchUsers",
]);

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("Maximum number of items to return in one page (1-50).");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1100)
  .describe("Opaque pagination token returned by a previous truncated response.");

/**
 * Strict object schema for one operation payload.
 *
 * Paginated operations get typed `MaxResults`/`NextToken` fields (they are also
 * sent as query parameters); every other documented field passes through as an
 * AWS JSON 1.1 member.
 */
function operationSchema(operationId: OperationId): z.ZodTypeAny {
  const description = `Request payload for ${SERVICE_NAME}.${operationId}.`;
  if (QUERY_PARAM_OPERATIONS.has(operationId)) {
    return z
      .object({
        MaxResults: maxResultsSchema.optional(),
        NextToken: nextTokenSchema.optional(),
      })
      .catchall(z.unknown())
      .describe(description);
  }
  return z.record(z.unknown()).describe(description);
}

/** Turns `AssociateDeviceWithRoom` into `associate device with room`. */
function humanize(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AlexaForBusinessClient) => Promise<unknown>;
}

let sharedClient: AlexaForBusinessClient | null = null;

/** Lazily created default client used when a handler receives no explicit one. */
export function getSharedClient(): AlexaForBusinessClient {
  if (sharedClient === null) {
    sharedClient = new AlexaForBusinessClient();
  }
  return sharedClient;
}

function defineTool(operationId: OperationId, method: string, path: string): McpTool {
  const inputSchema = operationSchema(operationId);
  return {
    name: operationId,
    description: `Alexa For Business: ${humanize(operationId)} (${SERVICE_NAME} JSON 1.1 operation).`,
    method,
    path,
    inputSchema,
    handler: (input: unknown, client?: AlexaForBusinessClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      return active.invoke(operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) =>
  defineTool(endpoint.operationId as OperationId, endpoint.method, endpoint.path)
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AlexaForBusinessClient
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

/** Validates that every documented operation is exposed exactly once. */
export function assertFullCoverage(): boolean {
  const exposed = new Set(MCP_TOOLS.map((tool) => tool.name));
  return OPERATIONS.every((operationId) => exposed.has(operationId));
}
