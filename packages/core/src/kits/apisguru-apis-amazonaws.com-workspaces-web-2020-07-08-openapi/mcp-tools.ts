import type { z } from "zod";
import { ApiError } from "./errors";
import { ROUTES, type Route } from "./rows";
import {
  CONTROL_CHARS,
  MAX_ERROR_CHARS,
  MAX_INPUT_CHARS,
  MAX_INPUT_DEPTH,
  TOOL_SCHEMAS,
} from "./mcp-schemas";
import type { HardenedAwsClient } from "./transport";
import { dispatch } from "./dispatch";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of Amazon WorkSpaces Web. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** `AssociateBrowserSettings` becomes `associate_browser_settings`. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Short human description of one tool, used as the tool description. */
const DESCRIPTIONS: ReadonlyMap<string, string> = new Map<string, string>([
  ["associate_browser_settings", "Associate a browser settings resource with a web portal."],
  ["associate_ip_access_settings", "Associate an IP access settings resource with a web portal."],
  ["associate_network_settings", "Associate a network settings resource with a web portal."],
  ["associate_trust_store", "Associate a trust store with a web portal."],
  ["associate_user_access_logging_settings", "Associate user access logging settings with a web portal."],
  ["associate_user_settings", "Associate a user settings resource with a web portal."],
  ["create_browser_settings", "Create a browser settings resource that controls browser behaviour for a portal."],
  ["list_browser_settings", "Retrieve a paginated list of browser settings."],
  ["create_identity_provider", "Create an identity provider resource that is then associated with a web portal."],
  ["create_ip_access_settings", "Create an IP access settings resource that can be associated with a web portal."],
  ["list_ip_access_settings", "Retrieve a paginated list of IP access settings."],
  ["create_network_settings", "Create a network settings resource defining how streaming instances connect to your VPC."],
  ["list_network_settings", "Retrieve a paginated list of network settings."],
  ["create_portal", "Create a web portal."],
  ["list_portals", "Retrieve a paginated list of web portals."],
  ["create_trust_store", "Create a trust store containing certificate authority certificates."],
  ["list_trust_stores", "Retrieve a paginated list of trust stores."],
  ["create_user_access_logging_settings", "Create a user access logging settings resource that can be associated with a web portal."],
  ["list_user_access_logging_settings", "Retrieve a paginated list of user access logging settings."],
  ["create_user_settings", "Create a user settings resource controlling data transfer for a portal."],
  ["list_user_settings", "Retrieve a paginated list of user settings."],
  ["get_portal_service_provider_metadata", "Get the service provider SAML metadata of a portal."],
  ["get_trust_store_certificate", "Get a trust store certificate by thumbprint."],
  ["list_identity_providers", "Retrieve a paginated list of identity providers for a web portal."],
  ["list_tags_for_resource", "Retrieve the tags of a resource."],
  ["tag_resource", "Add or overwrite one or more tags for the specified resource."],
  ["list_trust_store_certificates", "Retrieve a paginated list of trust store certificates."],
  ["untag_resource", "Remove one or more tags from the specified resource."],
]);

function redact(text: string): string {
  const cleaned = text
    .replace(/(Authorization|X-Amz-Security-Token|X-Amz-Credential)(\s*[:=]\s*)\S+/gi, "$1$2[REDACTED]")
    .replace(/\b(AKIA|ASIA)[A-Z0-9]{12,}\b/g, "[REDACTED]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
  return cleaned.length > MAX_ERROR_CHARS ? `${cleaned.slice(0, MAX_ERROR_CHARS)}[truncated]` : cleaned;
}

function measureDepth(value: unknown, depth = 0): number {
  if (depth > MAX_INPUT_DEPTH) {
    return depth;
  }
  if (value === null || typeof value !== "object") {
    return depth;
  }
  let deepest = depth;
  for (const item of Array.isArray(value) ? value : Object.values(value as Record<string, unknown>)) {
    const child = measureDepth(item, depth + 1);
    if (child > deepest) {
      deepest = child;
    }
  }
  return deepest;
}

/** Reject oversized or pathologically nested tool input before Zod parses it. */
function assertBoundedInput(input: unknown): void {
  if (measureDepth(input) > MAX_INPUT_DEPTH) {
    throw new Error("MCP input rejected: nesting depth exceeded");
  }
  let serialized = "";
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    throw new Error("MCP input rejected: not serializable");
  }
  if (serialized.length > MAX_INPUT_CHARS) {
    throw new Error("MCP input rejected: payload too large");
  }
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redact(CONTROL_CHARS.test(message) ? message.replace(CONTROL_CHARS, " ") : message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

function makeTool(client: HardenedAwsClient, route: Route): McpTool {
  const name = toolName(route.operationId);
  const schema = TOOL_SCHEMAS.get(name);
  if (!schema) {
    throw new Error(`Missing schema for tool: ${name}`);
  }
  return {
    name,
    description: DESCRIPTIONS.get(name) ?? `${route.operationId}: ${route.method} ${route.path}`,
    method: route.method,
    path: route.path,
    operationId: route.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: unknown;
      try {
        assertBoundedInput(input);
        parsed = schema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        const data = await dispatch<unknown>(client, route, parsed as Record<string, unknown>, {});
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function buildMcpTools(client: HardenedAwsClient): readonly McpTool[] {
  return ROUTES.map((route) => makeTool(client, route));
}

/** Build a semantic MCP server over an SDK client. */
export function buildMcpServer(client: HardenedAwsClient, name: string, version: string): McpServer {
  const tools = buildMcpTools(client);
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (toolNameValue, input) => {
      const tool = tools.find((entry) => entry.name === toolNameValue);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolNameValue}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
