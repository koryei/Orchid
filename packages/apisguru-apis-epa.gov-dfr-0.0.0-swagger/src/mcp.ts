import { z } from "zod";
import {
  ApiError,
  DFR_SERVICES,
  OrchidClient,
  isDownloadOperation,
  type ClientOptions,
  type DfrQuery,
  type DfrResponse,
  type DfrServiceKey,
  type HttpMethod,
} from "./client";
import {
  MAX_QUERY_VALUE_LENGTH,
  assertInputBounds,
  redactSecrets,
  sanitizeJson,
} from "./security";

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

/** Semantic MCP server exposing every operation of the DFR REST services. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-epa.gov-dfr-0.0.0-swagger";
const SERVER_VERSION = "0.0.0";

/** The single POST operation whose parameters the OpenAPI document declares as query parameters. */
const POST_QUERY_KEY = "get_d80d90s_details";

/**
 * Linear-time identifier pattern (no nested quantifiers, so ReDoS is impossible):
 * letters, digits, dots, dashes, underscores and single spaces.
 */
const IDENTIFIER = /^[A-Za-z0-9._ -]+$/;

/** Linear-time callback name pattern for JSONP output. */
const CALLBACK = /^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/;

/** Linear-time system acronym pattern. */
const SYSTEM = /^[A-Za-z0-9]{1,16}$/;

/** Linear-time month/quarter index pattern. */
const QM_VALUE = /^[0-9]{1,3}$/;

const outputSchema = z
  .enum(["JSON", "JSONP", "XML"])
  .optional()
  .describe("Output format flag: JSON (default), JSONP or XML.");

const callbackSchema = z
  .string()
  .max(64)
  .regex(CALLBACK, "Callback must be a JavaScript identifier")
  .optional()
  .describe("JSONP callback function name; only used with JSONP output.");

const pIdSchema = z
  .string()
  .min(1)
  .max(MAX_QUERY_VALUE_LENGTH)
  .regex(IDENTIFIER, "Identifier may contain letters, digits, dots, dashes, underscores and spaces")
  .describe(
    "EPA FRS REGISTRY_ID, or the facility identifier of RCRAINFO (HANDLER_ID), AFS (SCSC), ICIS NPDES (NPDES_ID) or SDWIS (PWS_ID)."
  );

/** Parameters of the DFR data services. */
const dataSchema = z
  .object({
    p_id: pIdSchema,
    output: outputSchema,
    callback: callbackSchema,
    p_system: z
      .string()
      .max(16)
      .regex(SYSTEM, "System acronym must be alphanumeric")
      .optional()
      .describe("Single EPA system acronym used to filter results."),
  })
  .strict();

/** Parameters of the D80/D90 detail service. */
const d80d90Schema = z
  .object({
    p_id: pIdSchema,
    output: outputSchema,
    callback: callbackSchema,
    p_npdes_id: z
      .string()
      .max(64)
      .regex(IDENTIFIER, "NPDES identifier may contain letters, digits, dots, dashes, underscores and spaces")
      .optional()
      .describe("NPDES permit identifier."),
    p_missinglate: z
      .enum(["MISSING", "LATE"])
      .optional()
      .describe("Whether MISSING or LATE DMR violations are downloaded."),
    p_qmtype: z.enum(["MONTH", "QUARTER"]).optional().describe("Time frame type: MONTH or QUARTER."),
    p_qmvalue: z
      .string()
      .max(3)
      .regex(QM_VALUE, "Month or quarter number must be numeric")
      .optional()
      .describe("Month or quarter number, 1 to 39."),
  })
  .strict();

/** Parameters of the CSV download services (the document declares none). */
const downloadSchema = z
  .object({
    output: outputSchema,
    callback: callbackSchema,
  })
  .strict();

function schemaFor(key: DfrServiceKey): z.ZodTypeAny {
  if (key === POST_QUERY_KEY) {
    return d80d90Schema;
  }
  return isDownloadOperation(key) ? downloadSchema : dataSchema;
}

function capitalize(part: string): string {
  return part.charAt(0).toUpperCase() + part.slice(1);
}

/** camelCase operation id, e.g. `(GET, get_dfr)` -> `getDfr`. */
function operationId(method: HttpMethod, key: string): string {
  const base = key.startsWith("get_") ? key.slice(4) : key;
  const parts = base.split("_").filter((part) => part.length > 0);
  return method.toLowerCase() + parts.map(capitalize).join("");
}

function describeTool(key: DfrServiceKey, method: HttpMethod): string {
  const path = `/dfr_rest_services.${key}`;
  if (isDownloadOperation(key)) {
    return `${method} ${path}: download the ${key.replace(/_/g, " ")} file (CSV).`;
  }
  const section = key.replace(/^get_/, "").replace(/_/g, " ");
  return `${method} ${path}: ${section} data of the EPA ECHO Detailed Facility Report.`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: DfrQuery) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    assertInputBounds(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(sanitizeJson(parsed.data) as DfrQuery));
  } catch (error) {
    return errorResult(error);
  }
}

function buildTool(client: OrchidClient, method: HttpMethod, key: DfrServiceKey): McpTool {
  const schema = schemaFor(key);
  const id = operationId(method, key);
  return {
    name: id,
    description: describeTool(key, method),
    method,
    path: `/dfr_rest_services.${key}`,
    operationId: id,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, (parsed) => client.call<DfrResponse | string>(method, key, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [];
  for (const key of DFR_SERVICES) {
    tools.push(buildTool(client, "GET", key));
    tools.push(buildTool(client, "POST", key));
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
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
