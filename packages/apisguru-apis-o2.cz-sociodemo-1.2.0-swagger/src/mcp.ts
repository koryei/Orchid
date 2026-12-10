import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CountResult,
  type InfoResult,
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

/** Semantic MCP server exposing every operation of the Socio-demo API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-o2.cz-sociodemo-1.2.0-swagger";
const SERVER_VERSION = "1.2.0";

const locationSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9_-]+$/, "location must be a basic residential unit code")
  .describe("Basic residential unit, e.g. 127752");

const hourSchema = z
  .string()
  .regex(/^(?:[0-9]|1[0-9]|2[0-3])$/, "hour must be an integer from 0 to 23")
  .describe("Time interval for the count aggregation (from 0 to 23)");

const occurenceTypeSchema = z
  .enum(["1", "2"])
  .describe("Occurence type in the basic residential unit (1 - transit, 2 - visit)");

const ageGroupSchema = z
  .enum(["1", "2", "3", "4", "5"])
  .describe("Age group (1: 8-18, 2: 19-25, 3: 26-35, 4: 36-55, 5: 56+)");

const ageSchema = z
  .object({
    location: locationSchema,
    ageGroup: ageGroupSchema,
    occurenceType: occurenceTypeSchema,
    hour: hourSchema,
  })
  .strict();

const genderSchema = z
  .object({
    location: locationSchema,
    g: z.enum(["1", "2"]).describe("Gender specification (1 - male, 2 - female)"),
    occurenceType: occurenceTypeSchema,
    hour: hourSchema,
  })
  .strict();

const infoSchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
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
  return [
    {
      name: "age_presence",
      description:
        "Get the count of people in a given location and hour, aggregated by age group, from GET /age/{location}.",
      method: "GET",
      path: "/age/{location}",
      operationId: "age",
      inputSchema: ageSchema,
      handler: (input) =>
        run(ageSchema, input, async (parsed): Promise<CountResult | undefined> => client.age(parsed)),
    },
    {
      name: "gender_presence",
      description:
        "Get the count of people in a given location and hour, aggregated by gender, from GET /gender/{location}.",
      method: "GET",
      path: "/gender/{location}",
      operationId: "gender",
      inputSchema: genderSchema,
      handler: (input) =>
        run(genderSchema, input, async (parsed): Promise<CountResult | undefined> => client.gender(parsed)),
    },
    {
      name: "service_info",
      description:
        "Information about versions of the application and of the underlying data, from GET /info.",
      method: "GET",
      path: "/info",
      operationId: "getInfo",
      inputSchema: infoSchema,
      handler: (input) => run(infoSchema, input, async (): Promise<InfoResult> => client.getInfo()),
    },
  ];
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
