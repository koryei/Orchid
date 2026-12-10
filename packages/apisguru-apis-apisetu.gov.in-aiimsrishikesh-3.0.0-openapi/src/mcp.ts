import { z } from "zod";
import { ApiError, OrchidClient, type CertificateDocument, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the AIIMS Rishikesh API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apisetu.gov.in-aiimsrishikesh-3.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const dateRangeSchema = z
  .object({
    from: z.string().datetime().describe("Consent validity start in UTC ISO-8601"),
    to: z.string().datetime().describe("Consent validity end in UTC ISO-8601"),
  })
  .strict();

const consentSchema = z
  .object({
    consentId: z.string().uuid().describe("Unique DigiLocker consent id"),
    timestamp: z.string().datetime().describe("Consent grant timestamp in UTC ISO-8601"),
    dataConsumer: z.object({ id: z.string().min(1) }).strict(),
    dataProvider: z.object({ id: z.string().min(1) }).strict(),
    purpose: z.object({ description: z.string().min(1) }).strict(),
    user: z
      .object({
        idType: z.string().min(1),
        idNumber: z.string().min(1),
        mobile: z.string().min(1),
        email: z.string().min(1),
      })
      .strict(),
    data: z.object({ id: z.string().min(1) }).strict(),
    permission: z
      .object({
        access: z.string().min(1),
        dateRange: dateRangeSchema,
        frequency: z
          .object({
            unit: z.string().min(1),
            value: z.number(),
            repeats: z.number(),
          })
          .strict(),
      })
      .strict(),
  })
  .strict();

const consentArtifactSchema = z
  .object({
    consent: consentSchema,
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict();

const certificateParametersSchema = z
  .object({
    RROLL: z.string().min(1).describe("Roll number of the student, e.g. M20XXXX1"),
    FullName: z.string().min(1).describe("Full name of the student, e.g. Sunil Kumar"),
  })
  .strict();

const dgcerSchema = z
  .object({
    txnId: z.string().uuid().describe("Unique transaction id in UUID format"),
    format: z.literal("pdf").describe("Response certificate format"),
    certificateParameters: certificateParametersSchema
      .optional()
      .describe("Student lookup fields (roll number and full name)"),
    consentArtifact: consentArtifactSchema.optional().describe("Signed DigiLocker consent artifact"),
  })
  .strict();

type DgcerInput = z.infer<typeof dgcerSchema>;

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

function summarizeDocument(doc: CertificateDocument): Record<string, unknown> {
  return {
    contentType: doc.contentType,
    byteLength: doc.bytes.byteLength,
    json: doc.json,
  };
}

async function run<Out>(execute: () => Promise<Out>): Promise<McpToolResult> {
  try {
    return textResult(await execute());
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "dgcer_certificate",
      description:
        "Verify and pull a Degree/Diploma certificate issued by AIIMS Rishikesh for a student " +
        "(POST /dgcer/certificate). Requires a UUID transaction id, the pdf format, the student " +
        "roll number and full name, and optionally a signed DigiLocker consent artifact.",
      method: "POST",
      path: "/dgcer/certificate",
      operationId: "dgcer",
      inputSchema: dgcerSchema,
      handler: (input: unknown) => {
        const parsed = dgcerSchema.safeParse(input);
        if (!parsed.success) {
          return Promise.resolve(errorResult(parsed.error));
        }
        const body: DgcerInput = parsed.data;
        return run(async () => summarizeDocument(await client.dgcerCertificate(body)));
      },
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
