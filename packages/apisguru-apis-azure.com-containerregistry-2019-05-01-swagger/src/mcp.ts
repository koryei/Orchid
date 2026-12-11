import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "./client";
import type {
  ClientOptions,
  ImportImageParameters,
  RegenerateCredentialParameters,
  Registry,
  RegistryNameCheckRequest,
  RegistryUpdateParameters,
  Replication,
  ReplicationUpdateParameters,
  WebhookCreateParameters,
  WebhookUpdateParameters,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Container Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-2019-05-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Hard limits that keep hostile payloads from exhausting the process. */
const MAX_TEXT = 2_048;
const MAX_ITEMS = 64;
const MAX_INPUT_LENGTH = 65_536;
const MAX_DEPTH = 24;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const boundedText = (description: string, max: number = MAX_TEXT): z.ZodString =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[^\u0000-\u001f\u007f]*$/, "must not contain control characters")
    .describe(description);

const nameText = (description: string): z.ZodString =>
  z
    .string()
    .min(5)
    .max(50)
    .regex(/^[a-zA-Z0-9]*$/, "must contain only alphanumeric characters")
    .describe(description);

/** Record schema that refuses prototype keys and unbounded entry counts. */
const safeRecord = (value: z.ZodTypeAny, max: number = MAX_ITEMS): z.ZodTypeAny =>
  z
    .record(value)
    .refine((record: Record<string, unknown>) => Object.keys(record).length <= max, "too many entries")
    .refine(
      (record: Record<string, unknown>) => Object.keys(record).every((key) => !FORBIDDEN_KEYS.has(key)),
      "forbidden key"
    );

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "must look like 2019-05-01")
  .optional()
  .describe("Client API version query parameter, e.g. 2019-05-01");

const skuSchema = z
  .object({
    name: z.enum(["Classic", "Basic", "Standard", "Premium"]),
    tier: z.enum(["Classic", "Basic", "Standard", "Premium"]).optional(),
  })
  .strict();

const ipRuleSchema = z
  .object({ action: z.enum(["Allow"]).optional(), value: boundedText("IP or IP range in CIDR format", 64) })
  .strict();

const virtualNetworkRuleSchema = z
  .object({ action: z.enum(["Allow"]).optional(), id: boundedText("Resource ID of a subnet", 512) })
  .strict();

const networkRuleSetSchema = z
  .object({
    defaultAction: z.enum(["Allow", "Deny"]),
    ipRules: z.array(ipRuleSchema).max(MAX_ITEMS).optional(),
    virtualNetworkRules: z.array(virtualNetworkRuleSchema).max(MAX_ITEMS).optional(),
  })
  .strict();

const policyStatusSchema = z.enum(["enabled", "disabled"]);

const policiesSchema = z
  .object({
    quarantinePolicy: z.object({ status: policyStatusSchema.optional() }).strict().optional(),
    retentionPolicy: z
      .object({
        days: z.number().int().min(0).max(36_500).optional(),
        lastUpdatedTime: boundedText("Last update timestamp", 64).optional(),
        status: policyStatusSchema.optional(),
      })
      .strict()
      .optional(),
    trustPolicy: z
      .object({ status: policyStatusSchema.optional(), type: z.enum(["Notary"]).optional() })
      .strict()
      .optional(),
  })
  .strict();

const statusSchema = z
  .object({
    displayStatus: boundedText("Short status", 256).optional(),
    message: boundedText("Detailed status message", MAX_TEXT).optional(),
    timestamp: boundedText("Timestamp", 64).optional(),
  })
  .strict();

const provisioningStateSchema = z.enum(["Creating", "Updating", "Deleting", "Succeeded", "Failed", "Canceled"]);

const registryPropertiesSchema = z
  .object({
    adminUserEnabled: z.boolean().optional(),
    creationDate: boundedText("Creation date", 64).optional(),
    loginServer: boundedText("Login server", 256).optional(),
    networkRuleSet: networkRuleSetSchema.optional(),
    policies: policiesSchema.optional(),
    provisioningState: provisioningStateSchema.optional(),
    status: statusSchema.optional(),
    storageAccount: z.object({ id: boundedText("Storage account resource id", 512) }).strict().optional(),
  })
  .strict();

const registrySchema = z
  .object({
    id: boundedText("Resource id", 512).optional(),
    location: boundedText("The location of the resource", 128),
    name: boundedText("Resource name", 128).optional(),
    type: boundedText("Resource type", 128).optional(),
    tags: safeRecord(z.string().max(256)).optional(),
    sku: skuSchema,
    properties: registryPropertiesSchema.optional(),
  })
  .strict();

const registryUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        adminUserEnabled: z.boolean().optional(),
        networkRuleSet: networkRuleSetSchema.optional(),
        policies: policiesSchema.optional(),
      })
      .strict()
      .optional(),
    sku: skuSchema.optional(),
    tags: safeRecord(z.string().max(256)).optional(),
  })
  .strict();

const registryNameCheckRequestSchema = z
  .object({ name: nameText("The registry name"), type: z.literal("Microsoft.ContainerRegistry/registries") })
  .strict();

const regenerateCredentialParametersSchema = z.object({ name: z.enum(["password", "password2"]) }).strict();

const importImageParametersSchema = z
  .object({
    mode: z.enum(["NoForce", "Force"]).optional(),
    source: z
      .object({
        credentials: z
          .object({
            password: boundedText("Source password", 512),
            username: boundedText("Source username", 256).optional(),
          })
          .strict()
          .optional(),
        registryUri: boundedText("Source registry URI", 512).optional(),
        resourceId: boundedText("Source resource id", 512).optional(),
        sourceImage: boundedText("Source image", 512),
      })
      .strict(),
    targetTags: z.array(boundedText("Target tag", 256)).max(MAX_ITEMS).optional(),
    untaggedTargetRepositories: z.array(boundedText("Repository name", 256)).max(MAX_ITEMS).optional(),
  })
  .strict();

const replicationSchema = z
  .object({
    id: boundedText("Resource id", 512).optional(),
    location: boundedText("The location of the resource", 128),
    name: boundedText("Resource name", 128).optional(),
    type: boundedText("Resource type", 128).optional(),
    tags: safeRecord(z.string().max(256)).optional(),
    properties: z
      .object({ provisioningState: provisioningStateSchema.optional(), status: statusSchema.optional() })
      .strict()
      .optional(),
  })
  .strict();

const replicationUpdateParametersSchema = z.object({ tags: safeRecord(z.string().max(256)).optional() }).strict();

const webhookActionSchema = z.enum(["push", "delete", "quarantine", "chart_push", "chart_delete"]);

const webhookCreateParametersSchema = z
  .object({
    location: boundedText("The location of the resource", 128),
    properties: z
      .object({
        actions: z.array(webhookActionSchema).min(1).max(MAX_ITEMS),
        customHeaders: safeRecord(z.string().max(1024)).optional(),
        scope: boundedText("The scope of the webhook", 512).optional(),
        serviceUri: boundedText("The service URI for the webhook", 2_048),
        status: policyStatusSchema.optional(),
      })
      .strict()
      .optional(),
    tags: safeRecord(z.string().max(256)).optional(),
  })
  .strict();

const webhookUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        actions: z.array(webhookActionSchema).max(MAX_ITEMS).optional(),
        customHeaders: safeRecord(z.string().max(1024)).optional(),
        scope: boundedText("The scope of the webhook", 512).optional(),
        serviceUri: boundedText("The service URI for the webhook", 2_048).optional(),
        status: policyStatusSchema.optional(),
      })
      .strict()
      .optional(),
    tags: safeRecord(z.string().max(256)).optional(),
  })
  .strict();

const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: boundedText("The Microsoft Azure subscription ID", 256),
  resourceGroupName: boundedText("The name of the resource group", 256),
  registryName: nameText("The name of the container registry"),
  replicationName: nameText("The name of the replication"),
  webhookName: nameText("The name of the webhook"),
};

const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  Registries_CheckNameAvailability: registryNameCheckRequestSchema,
  Registries_Update: registryUpdateParametersSchema,
  Registries_Create: registrySchema,
  Registries_ImportImage: importImageParametersSchema,
  Registries_RegenerateCredential: regenerateCredentialParametersSchema,
  Replications_Update: replicationUpdateParametersSchema,
  Replications_Create: replicationSchema,
  Webhooks_Update: webhookUpdateParametersSchema,
  Webhooks_Create: webhookCreateParametersSchema,
};

type Parsed = Record<string, unknown>;

const str = (parsed: Parsed, key: string): string => parsed[key] as string;

const optionalStr = (parsed: Parsed, key: string): string | undefined => {
  const value = parsed[key];
  return typeof value === "string" ? value : undefined;
};

const apiVersion = (parsed: Parsed): string | undefined => optionalStr(parsed, "apiVersion");

const pathParams = (
  parsed: Parsed
): { subscriptionId: string; resourceGroupName: string; apiVersion: string | undefined } => ({
  subscriptionId: str(parsed, "subscriptionId"),
  resourceGroupName: str(parsed, "resourceGroupName"),
  apiVersion: apiVersion(parsed),
});

/** One dispatcher per OpenAPI operation, wired to the typed SDK client. */
const DISPATCH: Readonly<Record<string, (client: OrchidClient, parsed: Parsed) => Promise<unknown>>> = {
  Operations_List: (client, parsed) => client.operationsList({ apiVersion: apiVersion(parsed) }),
  Registries_CheckNameAvailability: (client, parsed) =>
    client.registriesCheckNameAvailability({
      subscriptionId: str(parsed, "subscriptionId"),
      apiVersion: apiVersion(parsed),
      body: parsed["body"] as RegistryNameCheckRequest,
    }),
  Registries_List: (client, parsed) =>
    client.registriesList({ subscriptionId: str(parsed, "subscriptionId"), apiVersion: apiVersion(parsed) }),
  Registries_ListByResourceGroup: (client, parsed) => client.registriesListByResourceGroup(pathParams(parsed)),
  Registries_Delete: (client, parsed) =>
    client.registriesDelete({ ...pathParams(parsed), registryName: str(parsed, "registryName") }),
  Registries_Get: (client, parsed) =>
    client.registriesGet({ ...pathParams(parsed), registryName: str(parsed, "registryName") }),
  Registries_Update: (client, parsed) =>
    client.registriesUpdate({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      body: parsed["body"] as RegistryUpdateParameters,
    }),
  Registries_Create: (client, parsed) =>
    client.registriesCreate({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      body: parsed["body"] as Registry,
    }),
  Registries_ImportImage: (client, parsed) =>
    client.registriesImportImage({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      body: parsed["body"] as ImportImageParameters,
    }),
  Registries_ListCredentials: (client, parsed) =>
    client.registriesListCredentials({ ...pathParams(parsed), registryName: str(parsed, "registryName") }),
  Registries_ListUsages: (client, parsed) =>
    client.registriesListUsages({ ...pathParams(parsed), registryName: str(parsed, "registryName") }),
  Registries_RegenerateCredential: (client, parsed) =>
    client.registriesRegenerateCredential({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      body: parsed["body"] as RegenerateCredentialParameters,
    }),
  Replications_List: (client, parsed) =>
    client.replicationsList({ ...pathParams(parsed), registryName: str(parsed, "registryName") }),
  Replications_Delete: (client, parsed) =>
    client.replicationsDelete({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      replicationName: str(parsed, "replicationName"),
    }),
  Replications_Get: (client, parsed) =>
    client.replicationsGet({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      replicationName: str(parsed, "replicationName"),
    }),
  Replications_Update: (client, parsed) =>
    client.replicationsUpdate({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      replicationName: str(parsed, "replicationName"),
      body: parsed["body"] as ReplicationUpdateParameters,
    }),
  Replications_Create: (client, parsed) =>
    client.replicationsCreate({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      replicationName: str(parsed, "replicationName"),
      body: parsed["body"] as Replication,
    }),
  Webhooks_List: (client, parsed) =>
    client.webhooksList({ ...pathParams(parsed), registryName: str(parsed, "registryName") }),
  Webhooks_Delete: (client, parsed) =>
    client.webhooksDelete({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      webhookName: str(parsed, "webhookName"),
    }),
  Webhooks_Get: (client, parsed) =>
    client.webhooksGet({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      webhookName: str(parsed, "webhookName"),
    }),
  Webhooks_Update: (client, parsed) =>
    client.webhooksUpdate({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      webhookName: str(parsed, "webhookName"),
      body: parsed["body"] as WebhookUpdateParameters,
    }),
  Webhooks_Create: (client, parsed) =>
    client.webhooksCreate({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      webhookName: str(parsed, "webhookName"),
      body: parsed["body"] as WebhookCreateParameters,
    }),
  Webhooks_GetCallbackConfig: (client, parsed) =>
    client.webhooksGetCallbackConfig({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      webhookName: str(parsed, "webhookName"),
    }),
  Webhooks_ListEvents: (client, parsed) =>
    client.webhooksListEvents({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      webhookName: str(parsed, "webhookName"),
    }),
  Webhooks_Ping: (client, parsed) =>
    client.webhooksPing({
      ...pathParams(parsed),
      registryName: str(parsed, "registryName"),
      webhookName: str(parsed, "webhookName"),
    }),
};

const toolName = (operationId: string): string =>
  operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();

function textResult(data: unknown): McpToolResult {
  let body: string;
  if (data === undefined) {
    body = "null";
  } else if (typeof data === "string") {
    body = data;
  } else {
    body = JSON.stringify(data);
  }
  return { content: [{ type: "text", text: body }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.slice(0, 5).map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Maximum nesting depth of a value, capped so cyclic or hostile input cannot recurse forever. */
const depthOf = (value: unknown, depth: number): number => {
  if (depth > MAX_DEPTH) {
    return depth;
  }
  if (Array.isArray(value)) {
    let max = depth;
    for (const entry of value as readonly unknown[]) {
      max = Math.max(max, depthOf(entry, depth + 1));
    }
    return max;
  }
  if (value !== null && typeof value === "object") {
    let max = depth;
    for (const entry of Object.values(value as Record<string, unknown>)) {
      max = Math.max(max, depthOf(entry, depth + 1));
    }
    return max;
  }
  return depth;
};

/** Reject oversized or pathologically nested input before any schema walks it. */
const guardInput = (input: unknown): string | null => {
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(input);
  } catch {
    return "Input is not serializable";
  }
  if (serialized !== undefined && serialized.length > MAX_INPUT_LENGTH) {
    return "Input exceeds the maximum accepted size";
  }
  if (depthOf(input, 0) > MAX_DEPTH) {
    return "Input exceeds the maximum accepted nesting depth";
  }
  return null;
};

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const problem = guardInput(input);
  if (problem !== null) {
    return { content: [{ type: "text", text: `Invalid input: ${problem}` }], isError: true };
  }
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const shapes: z.ZodRawShape = { apiVersion: apiVersionSchema };
    for (const match of endpoint.path.matchAll(/\{(\w+)\}/g)) {
      const param = match[1] ?? "param";
      shapes[param] = PARAM_SCHEMAS[param] ?? boundedText(param, 256);
    }
    const bodySchema = BODY_SCHEMAS[endpoint.operationId];
    if (bodySchema !== undefined) {
      shapes["body"] = bodySchema;
    }
    const inputSchema = z.object(shapes).strict();
    const dispatch = DISPATCH[endpoint.operationId];
    return {
      name: toolName(endpoint.operationId),
      description: `Calls ${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the Azure Container Registry API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: (input: unknown): Promise<McpToolResult> => {
        if (dispatch === undefined) {
          return Promise.resolve({ content: [{ type: "text", text: "Unsupported operation" }], isError: true });
        }
        return run(inputSchema, input, (parsed) => dispatch(client, parsed as Parsed));
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
