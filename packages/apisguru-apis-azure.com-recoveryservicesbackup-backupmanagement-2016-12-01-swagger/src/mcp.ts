import { z } from "zod";
import {
  ApiError,
  BackupManagementClient,
  SDK_ENDPOINTS,
  methodName,
  toolName,
  type FilterOptions,
  type VaultParams,
} from "./client";
import { MAX_VALUE_LENGTH, redact, safeInput, safeSegment } from "./security";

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

/** Semantic MCP server exposing every operation of the backup management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservicesbackup-backupmanagement-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest accepted string in a tool input. */
const MAX_PARAM = MAX_VALUE_LENGTH;

/** Longest accepted tag map. */
const MAX_TAGS = 256;

/** Header/CRLF control characters. */
const CONTROL = /[\u0000-\u0008\u000a-\u001f\u007f]/;

const isSegment = (value: string): boolean => {
  try {
    safeSegment("param", value);
    return true;
  } catch {
    return false;
  }
};

/** A validated string parameter. */
type Param = z.ZodType<string, z.ZodTypeDef, string>;

const pathParam = (description: string): Param =>
  z
    .string()
    .min(1)
    .max(MAX_PARAM, "Value too long")
    .refine(isSegment, "Path parameter must be a single segment without traversal")
    .describe(description);

const queryParam = (description: string): Param =>
  z
    .string()
    .max(MAX_PARAM, "Value too long")
    .refine((value) => !CONTROL.test(value), "Control characters rejected")
    .describe(description);

/** A non-empty validated string, used for required discriminators. */
const requiredParam = (description: string): Param =>
  z
    .string()
    .min(1)
    .max(MAX_PARAM, "Value too long")
    .refine((value) => !CONTROL.test(value), "Control characters rejected")
    .describe(description);

/** Human description of each path parameter used by the document. */
const PARAM_DOCS: Readonly<Record<string, string>> = {
  subscriptionId: "The subscription Id.",
  resourceGroupName: "Resource group of the Recovery Services vault.",
  vaultName: "The name of the Recovery Services vault.",
  fabricName: "Fabric name.",
  containerName: "Container name.",
  protectedItemName: "Backed up item name.",
  recoveryPointId: "Recovery point ID.",
  operationId: "Operation ID.",
  policyName: "Backup policy name.",
  jobName: "Job name.",
  backupEngineName: "Name of the backup management server.",
};

/** Path parameters of a template, in document order. */
function pathParams(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** Shape of the path parameters of one route. */
function pathShape(template: string): Record<string, Param> {
  const shape: Record<string, Param> = {};
  for (const name of pathParams(template)) {
    shape[name] = pathParam(PARAM_DOCS[name] ?? `${name} path parameter.`);
  }
  return shape;
}

const filter = queryParam("OData filter options.").optional();
const skipToken = queryParam("skipToken filter.").optional();

const resourceSchema = z
  .object({
    eTag: queryParam("Entity tag.").optional(),
    id: queryParam("Resource id.").optional(),
    location: queryParam("Resource location.").optional(),
    name: queryParam("Resource name.").optional(),
    tags: z
      .record(queryParam("Tag value."))
      .refine((tags) => Object.keys(tags).length <= MAX_TAGS, "Too many tag entries")
      .optional(),
    type: queryParam("Resource type.").optional(),
  })
  .strict();

/** ARM envelope around a `properties` bag. */
function envelope(properties: z.ZodTypeAny): z.ZodTypeAny {
  return resourceSchema.extend({ properties: properties.optional() }).strict();
}

const BODIES: Readonly<Record<string, z.ZodTypeAny>> = {
  protectedItemsCreateOrUpdate: envelope(
    z
      .object({
        backupManagementType: queryParam("Backup management type.").optional(),
        containerName: queryParam("Container name.").optional(),
        lastRecoveryPoint: queryParam("Last recovery point.").optional(),
        policyId: queryParam("Policy id.").optional(),
        protectedItemType: queryParam("Protected item type.").optional(),
        sourceResourceId: queryParam("Source resource id.").optional(),
      })
      .strict()
  ),
  backupsTrigger: envelope(
    z.object({ objectType: requiredParam("Workload-specific request discriminator.") }).strict()
  ),
  itemLevelRecoveryConnectionsProvision: envelope(
    z.object({ objectType: requiredParam("Workload-specific ILR discriminator.") }).strict()
  ),
  restoresTrigger: envelope(
    z.object({ objectType: requiredParam("Workload-specific restore discriminator.") }).strict()
  ),
  protectionPoliciesCreateOrUpdate: envelope(
    z
      .object({
        backupManagementType: requiredParam("Backup management type."),
        protectedItemsCount: z.number().int().min(0).optional(),
      })
      .strict()
  ),
  backupResourceVaultConfigsUpdate: envelope(
    z
      .object({
        enhancedSecurityState: queryParam("Enhanced security state.").optional(),
        storageType: queryParam("Storage type.").optional(),
        storageTypeState: queryParam("Storage type state.").optional(),
      })
      .strict()
  ),
};

/** Query filter flags of the routes that accept OData options. */
const FILTERS: Readonly<Record<string, string>> = {
  BackupEngines_List: "l",
  BackupEngines_Get: "l",
  ProtectedItems_Get: "f",
  Jobs_Export: "f",
  RecoveryPoints_List: "f",
  BackupPolicies_List: "f",
  BackupProtectionContainers_List: "f",
  BackupProtectableItems_List: "l",
  BackupProtectedItems_List: "l",
  BackupUsageSummaries_List: "l",
};

/** Input schema of one route: path parameters, optional filters and optional body. */
function inputSchema(template: string, operationId: string): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = pathShape(template);
  const flags = FILTERS[operationId] ?? "";
  if (flags.includes("f")) {
    shape.filter = filter;
  }
  if (flags.includes("l")) {
    shape.skipToken = skipToken;
  }
  const body = BODIES[methodName(operationId)];
  if (body !== undefined) {
    shape.body = body;
  }
  return z.object(shape).strict();
}

/** Short description of one route. */
function describe(method: string, template: string, operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group} ${action} (${method} ${template}).`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Dispatch one tool call through the SDK after validating its input. */
async function run(
  schema: z.ZodObject<z.ZodRawShape>,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    safeInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  const data = parsed.data as Record<string, unknown>;
  try {
    return textResult(await execute(data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Call one generated SDK operation method. */
function call(client: BackupManagementClient, name: string, parsed: Record<string, unknown>): Promise<unknown> {
  const target = (client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[name];
  if (target === undefined) {
    return Promise.reject(new Error(`Unknown operation: ${name}`));
  }
  const params = parsed as unknown as VaultParams & FilterOptions;
  return parsed.body === undefined ? target.call(client, params) : target.call(client, params, parsed.body);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BackupManagementClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = inputSchema(endpoint.path, endpoint.operationId);
    const name = methodName(endpoint.operationId);
    return {
      name: toolName(endpoint.operationId),
      description: describe(endpoint.method, endpoint.path, endpoint.operationId),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input: unknown) => run(schema, input, (parsed) => call(client, name, parsed)),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BackupManagementClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BackupManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BackupManagementClient());
