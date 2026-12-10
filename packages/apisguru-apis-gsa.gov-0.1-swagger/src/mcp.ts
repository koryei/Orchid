import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Discovery Market Research API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gsa.gov-0.1-swagger";
const SERVER_VERSION = "0.1.0";
const DUNS = z
  .string()
  .regex(/^\d{9}$/, "duns must be a 9-digit DUNS number")
  .describe("A 9-digit DUNS number that uniquely identifies a vendor");

const contractsSchema = z
  .object({
    duns: DUNS,
    naics: z
      .string()
      .min(1)
      .optional()
      .describe("A six digit NAICS code used to filter by contracts with a certain NAICS"),
    sort: z
      .string()
      .min(1)
      .optional()
      .describe("A field to sort on. Choices are date, status, agency, and amount"),
    direction: z
      .string()
      .min(1)
      .optional()
      .describe("The sort direction of the results. Choices are asc or desc"),
    page: z
      .string()
      .min(1)
      .optional()
      .describe("The page to start on. Results are paginated in increments of 100, beginning at 1"),
  })
  .strict();

const metadataSchema = z.object({}).strict();

const naicsSchema = z.object({}).strict();

const vendorSchema = z.object({ duns: DUNS }).strict();

const vendorsSchema = z
  .object({
    naics: z.string().min(1).describe("A six digit NAICS code (required)"),
    setasides: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
      .optional()
      .describe("Two character setaside codes, e.g. A6,A5, or an array like [A6, A5]"),
    vehicle: z
      .string()
      .min(1)
      .optional()
      .describe("Either oasis or oasissb, filtering vendors by contracting vehicle"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
      name: "list_contracts",
      description:
        "Return FPDS contract history for a vendor DUNS number, optionally filtered by NAICS, sorted by date/status/agency/amount and paginated from GET /api/contracts/.",
      method: "GET",
      path: "/api/contracts/",
      operationId: "List_Contracts_GET",
      inputSchema: contractsSchema,
      handler: (input) =>
        run(contractsSchema, input, async (parsed): Promise<unknown> =>
          client.listContracts({
            duns: parsed.duns,
            naics: parsed.naics,
            sort: parsed.sort,
            direction: parsed.direction,
            page: parsed.page,
          })
        ),
    },
    {
      name: "get_metadata",
      description:
        "Return metadata for the most recent SAM and FPDS data loads from GET /api/metadata/.",
      method: "GET",
      path: "/api/metadata/",
      operationId: "Metadata_GET",
      inputSchema: metadataSchema,
      handler: (input) => run(metadataSchema, input, async (): Promise<unknown> => client.getMetadata()),
    },
    {
      name: "list_naics",
      description:
        "List every NAICS code relevant to the OASIS family of vehicles from GET /api/naics/.",
      method: "GET",
      path: "/api/naics/",
      operationId: "List_Naics_GET",
      inputSchema: naicsSchema,
      handler: (input) => run(naicsSchema, input, async (): Promise<unknown> => client.listNaics()),
    },
    {
      name: "get_vendor",
      description:
        "Return a single vendor by its 9 digit DUNS number from GET /api/vendor/{duns}.",
      method: "GET",
      path: "/api/vendor/{duns}",
      operationId: "Get_Vendor_GET",
      inputSchema: vendorSchema,
      handler: (input) =>
        run(vendorSchema, input, async (parsed): Promise<unknown> => client.getVendor(parsed.duns)),
    },
    {
      name: "list_vendors",
      description:
        "List vendors filtered by a NAICS code (mapping to an OASIS pool), optionally narrowed by setaside codes or contracting vehicle from GET /api/vendors/.",
      method: "GET",
      path: "/api/vendors/",
      operationId: "List_Vendors_GET",
      inputSchema: vendorsSchema,
      handler: (input) =>
        run(vendorsSchema, input, async (parsed): Promise<unknown> =>
          client.listVendors({
            naics: parsed.naics,
            setasides: parsed.setasides,
            vehicle: parsed.vehicle,
          })
        ),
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
