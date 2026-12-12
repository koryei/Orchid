/**
 * Table-driven MCP tool surface of the Azure Security Center API: tool names,
 * strict Zod input schemas (generated from each path template) and handlers
 * wired to the SDK client are all derived from the endpoint table.
 */
import { z, type ZodTypeAny } from "zod";
import { ENDPOINT_ROWS } from "./endpoints";
import { ApiError } from "./errors";
import { TOOL_DESCRIPTIONS } from "./tool-descriptions";
import {
  advancedThreatProtectionSchema,
  advancedThreatProtectionSettingNameSchema,
  autoProvisioningSettingNameSchema,
  autoProvisioningSettingSchema,
  complianceNameSchema,
  informationProtectionPolicyNameSchema,
  informationProtectionPolicySchema,
  pricingNameSchema,
  pricingSchema,
  resourceGroupNameSchema,
  resourceIdSchema,
  scopeSchema,
  securityContactNameSchema,
  securityContactSchema,
  settingNameSchema,
  settingSchema,
  subscriptionIdSchema,
  workspaceSettingNameSchema,
  workspaceSettingSchema,
} from "./mcp-schemas";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** The SDK surface the tool handlers are wired to. */
export interface McpClient {
  call<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string | undefined>>,
    options?: { readonly body?: unknown; readonly signal?: AbortSignal }
  ): Promise<T>;
}

/** `AutoProvisioningSettings_List` -> `auto_provisioning_settings_list`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Path parameter names of a template, in order. */
function pathKeys(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Schema of one path parameter, chosen from the template it appears in. */
function paramSchema(template: string, key: string): ZodTypeAny {
  if (key === "subscriptionId") {
    return subscriptionIdSchema;
  }
  if (key === "resourceGroupName") {
    return resourceGroupNameSchema;
  }
  if (key === "pricingName") {
    return pricingNameSchema;
  }
  if (key === "securityContactName") {
    return securityContactNameSchema;
  }
  if (key === "workspaceSettingName") {
    return workspaceSettingNameSchema;
  }
  if (key === "resourceId") {
    return resourceIdSchema;
  }
  if (key === "scope") {
    return scopeSchema;
  }
  if (key === "complianceName") {
    return complianceNameSchema;
  }
  if (key === "informationProtectionPolicyName") {
    return informationProtectionPolicyNameSchema;
  }
  if (key === "settingName") {
    if (template.includes("autoProvisioningSettings")) {
      return autoProvisioningSettingNameSchema;
    }
    if (template.includes("advancedThreatProtectionSettings")) {
      return advancedThreatProtectionSettingNameSchema;
    }
    return settingNameSchema;
  }
  return z.string().min(1).describe(key);
}

/** Schema of the request body accepted by an operation, if it takes one. */
function bodySchema(method: string, template: string): ZodTypeAny | undefined {
  if (method !== "PUT" && method !== "PATCH") {
    return undefined;
  }
  if (template.includes("autoProvisioningSettings")) {
    return autoProvisioningSettingSchema;
  }
  if (template.includes("workspaceSettings")) {
    return workspaceSettingSchema;
  }
  if (template.includes("securityContacts")) {
    return securityContactSchema;
  }
  if (template.includes("advancedThreatProtectionSettings")) {
    return advancedThreatProtectionSchema;
  }
  if (template.includes("informationProtectionPolicies")) {
    return informationProtectionPolicySchema;
  }
  if (template.includes("pricings")) {
    return pricingSchema;
  }
  return settingSchema;
}

/** Strict input schema of one operation, generated from its path template. */
export function buildInputSchema(method: string, template: string): ZodTypeAny {
  const shape: Record<string, ZodTypeAny> = {};
  for (const key of pathKeys(template)) {
    shape[key] = paramSchema(template, key);
  }
  const body = bodySchema(method, template);
  if (body !== undefined) {
    shape.body = body;
  }
  return z.object(shape).strict();
}

/** Successful tool result carrying the JSON payload as text. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Failed tool result; the HTTP status prefixes the message when known. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Human description of one operation, from the package vocabulary. */
function describeOperation(operationId: string, method: string, template: string): string {
  return TOOL_DESCRIPTIONS[operationId] ?? `${operationId} (${method} ${template}).`;
}

/** Build the tool catalogue of an SDK client from the endpoint table. */
export function buildTools(client: McpClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map(([method, template, operationId]) => {
    const inputSchema = buildInputSchema(method, template);
    const keys = pathKeys(template);
    const takesBody = method === "PUT" || method === "PATCH";
    return {
      name: toolName(operationId),
      description: describeOperation(operationId, method, template),
      method,
      path: template,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const values = parsed.data as Record<string, unknown>;
        const params: Record<string, string | undefined> = {};
        for (const key of keys) {
          const value = values[key];
          params[key] = value === undefined ? undefined : String(value);
        }
        try {
          const data = await client.call<unknown>(method, template, params, {
            body: takesBody ? values.body : undefined,
          });
          return textResult(data === undefined ? null : data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function buildServer(client: McpClient, name: string, version: string): McpServer {
  const tools = buildTools(client);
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
