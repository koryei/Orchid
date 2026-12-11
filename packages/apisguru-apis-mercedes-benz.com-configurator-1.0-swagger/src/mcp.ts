/**
 * Semantic MCP server for the Mercedes-Benz Car Configurator API.
 *
 * One tool per OpenAPI operation, generated from the {@link SDK_ENDPOINTS}
 * route table so 100% endpoint parity is structural rather than hand-typed.
 * Each tool gets a strict Zod schema derived from its path and query
 * parameters plus a handler that dispatches through the SDK client.
 */
import { z } from "zod";
import { OrchidClient, SDK_ENDPOINTS, type EndpointSpec, type Params } from "./client";
import { assertBoundedInput, scrubSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Car Configurator API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mercedes-benz.com-configurator-1.0-swagger";
const SERVER_VERSION = "1.0";
const MAX_ID_LENGTH = 128;
const MAX_TEXT_LENGTH = 1024;

const idSchema = z.string().min(1).max(MAX_ID_LENGTH);

const marketIdSchema = z
  .string()
  .max(MAX_ID_LENGTH)
  .regex(/^[a-z]{2}_[A-Z]{2}$/, "marketId must look like de_DE or en_GB")
  .describe("ISO 3166 market id, e.g. de_DE or en_GB");

const textSchema = z.string().min(1).max(MAX_TEXT_LENGTH);

/** Query parameters accepted per operation (`operationId name,name,...`). */
const QUERY_TABLE = `marketsGET language,country,fields
marketGET fields
bodiesGET classId,bodyId,productGroups,fields
bodyGET fields
classesGET classId,bodyId,productGroups,fields
classGET fields
modelsGET classId,bodyId,baumuster4prefix,baumuster,nationalSalesType,productGroups,fields
modelGET fields
modelConfigurationsGET fields
modelConfigurationGET fields
modelConfigurationAlternativesGET fields
imageVehicleGET perspectives,roofOpen,night
modelConfigurationSelectablesGET componentTypes,fields
onlineCodeGET fields
productGroupsGET fields`;

const QUERY_PARAMS: ReadonlyMap<string, readonly string[]> = new Map(
  QUERY_TABLE.split("\n").map((row) => {
    const [operationId, names] = row.split(" ");
    return [operationId ?? "", (names ?? "").split(",").filter(Boolean)];
  })
);

const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  fields: z
    .array(z.string().min(1).max(MAX_ID_LENGTH))
    .max(64)
    .optional()
    .describe("Fields that should be included in the result; all fields are returned when omitted"),
  language: z.string().min(2).max(16).optional().describe("ISO language code, e.g. de or en"),
  country: z.string().min(2).max(16).optional().describe("ISO country code, e.g. DE or CH"),
  classId: idSchema.optional().describe("Class id, e.g. 176"),
  bodyId: idSchema.optional().describe("Body id, e.g. 1"),
  baumuster: idSchema.optional().describe("Full baumuster, e.g. 176042"),
  nationalSalesType: idSchema.optional().describe("National sales type, e.g. 0001"),
  baumuster4prefix: z
    .string()
    .regex(/^[0-9]{4}$/, "baumuster4prefix must be four digits")
    .optional()
    .describe("First four digits of a baumuster, e.g. 1760"),
  productGroups: z
    .array(z.enum(["PKW", "VAN", "SMART"]))
    .max(8)
    .optional()
    .describe("Product groups to filter by: PKW, VAN or SMART"),
  componentTypes: z
    .array(
      z.enum([
        "WHEELS",
        "PAINTS",
        "UPHOLSTERIES",
        "TRIMS",
        "PACKAGES",
        "LINES",
        "SPECIAL_EDITION",
        "SPECIAL_EQUIPMENT",
      ])
    )
    .max(16)
    .optional()
    .describe("Component types to filter the selectables by"),
  perspectives: textSchema.optional().describe("Comma separated perspectives, e.g. EXT000,EXT010,INT1"),
  roofOpen: z.boolean().optional().describe("Request images with the roof open (cabrios only)"),
  night: z.boolean().optional().describe("Request images with a darker background and headlights on"),
};

const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  marketId: marketIdSchema,
  componentList: textSchema.describe("Component changes, e.g. +I-950_L-890,-I-953_L-696"),
  componentCode: idSchema.describe("Component group code, e.g. 245"),
  onlineCode: idSchema.describe("Online code of a stored configuration, e.g. MQKCIHRI"),
  modelId: idSchema.describe("Model id, e.g. 176042_002"),
  configurationId: idSchema.describe("Configuration id, e.g. E-AB5-D09_L-040_P-501"),
  bodyId: idSchema.describe("Body id, e.g. 1"),
  classId: idSchema.describe("Class id, e.g. 176"),
};

/** Extra body fields of `POST /markets/{marketId}/onlinecode`. */
const BODY_FIELDS = ["modelId", "configurationId"] as const;

const PARAM_PATTERN = /\{([^}]+)\}/g;
const SECRET_PATTERN = /(bearer\s+[A-Za-z0-9._~+/=-]+|api[-_]?key[=:\s]+[A-Za-z0-9._~+/=-]+)/gi;

function pathParamNames(path: string): readonly string[] {
  return Array.from(path.matchAll(PARAM_PATTERN), (match) => match[1] ?? "");
}

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function toolName(endpoint: EndpointSpec): string {
  const suffix = endpoint.method.toLowerCase();
  const base = endpoint.operationId.toLowerCase().endsWith(suffix)
    ? endpoint.operationId.slice(0, -suffix.length)
    : endpoint.operationId;
  return `${snakeCase(base)}_${suffix}`;
}

function buildSchema(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = PATH_SCHEMAS[name] ?? idSchema;
  }
  for (const name of QUERY_PARAMS.get(endpoint.operationId) ?? []) {
    const schema = QUERY_SCHEMAS[name];
    if (schema) {
      shape[name] = schema;
    }
  }
  if (endpoint.operationId === "onlineCodePOST") {
    for (const name of BODY_FIELDS) {
      shape[name] = PATH_SCHEMAS[name] ?? idSchema;
    }
  }
  return z.object(shape).strict();
}

function redact(message: string): string {
  return scrubSecrets(message.replace(SECRET_PATTERN, "[REDACTED]"), []);
}

/**
 * Serialize a tool result. An empty (204) upstream body arrives as
 * `undefined`, and `JSON.stringify(undefined)` is `undefined`, which is not a
 * legal text content block, so the fallback keeps `text` a string.
 */
function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? "");
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const status = typeof (error as { status?: unknown }).status === "number" ? (error as { status: number }).status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function bodyOf(operationId: string, parsed: Params): unknown {
  if (operationId !== "onlineCodePOST") {
    return undefined;
  }
  return { modelId: parsed.modelId, configurationId: parsed.configurationId };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const schema = buildSchema(endpoint);
    const name = toolName(endpoint);
    return {
      name,
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          assertBoundedInput(input);
        } catch (error) {
          return errorResult(error);
        }
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const params = parsed.data as Params;
        try {
          return textResult(await client.invoke(endpoint.operationId, params, {}, bodyOf(endpoint.operationId, params)));
        } catch (error) {
          return errorResult(error);
        }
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
