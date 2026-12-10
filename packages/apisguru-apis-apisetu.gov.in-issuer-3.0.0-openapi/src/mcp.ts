import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  PULL_DOC_PATH,
  PULL_URI_PATH,
  type ClientOptions,
  type PullDocRequest,
  type PullUriRequest,
  type XmlResponse,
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

/** Semantic MCP server exposing every operation of the issuer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apisetu.gov.in-issuer-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const envelopeShape = {
  ver: z.string().min(1).describe("API version, for example 3.0."),
  ts: z.string().min(1).describe("Timestamp value used to decode the keyHash element."),
  txn: z.string().min(1).describe("Transaction id used to correlate request and response."),
  orgId: z.string().describe("User id provided to the Digital Locker application by the issuer."),
  format: z
    .string()
    .min(1)
    .describe("Desired response format: xml, pdf, both, or empty for Base64 encoded PDF."),
};

const pullDocSchema = z
  .object({
    ...envelopeShape,
    DocDetails: z
      .object({
        URI: z.string().min(1).describe("URI identifying the document uniquely."),
        DigiLockerId: z.string().min(1).describe("36 character DigiLocker Id of the user account."),
        UID: z.string().min(1).describe("Aadhaar number of the DigiLocker user."),
        FullName: z.string().min(1).describe("Name of the user as in Aadhaar."),
        DOB: z.string().min(1).describe("Date of birth as in Aadhaar in DD-MM-YYYY format."),
      })
      .strict()
      .describe("Document identity and user details for the requested certificate."),
  })
  .strict();

const pullUriSchema = z
  .object({
    ...envelopeShape,
    DocDetails: z
      .object({
        DocType: z.string().min(1).describe("Document type being searched, for example INCER."),
        DigiLockerId: z.string().min(1).describe("36 character DigiLocker Id of the user account."),
        UID: z.string().min(1).describe("Aadhaar number of the DigiLocker user."),
        FullName: z.string().min(1).describe("Name of the user as in Aadhaar."),
        DOB: z.string().min(1).describe("Date of birth as in Aadhaar in DD-MM-YYYY format."),
        Photo: z.string().describe("Base64 encoded contents of the JPEG photograph as on Aadhaar."),
        UDF1: z.string().describe("User defined search parameter 1."),
        UDF2: z.string().describe("User defined search parameter 2."),
        UDF3: z.string().describe("User defined search parameter 3."),
        UDFn: z.string().describe("Further user defined search parameter."),
      })
      .strict()
      .describe("Search criteria for the document in the issuer repository."),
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

function serializeXmlResponse(response: XmlResponse): Record<string, unknown> {
  return { status: response.status, contentType: response.contentType, body: response.body };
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
      name: "pull_doc",
      description: `Fetch certificate data for a known document URI via POST ${PULL_DOC_PATH}.`,
      method: "POST",
      path: PULL_DOC_PATH,
      operationId: "Pull Doc",
      inputSchema: pullDocSchema,
      handler: (input) =>
        run(pullDocSchema, input, async (parsed): Promise<Record<string, unknown>> => {
          const request: PullDocRequest = {
            ver: parsed.ver,
            ts: parsed.ts,
            txn: parsed.txn,
            orgId: parsed.orgId,
            format: parsed.format,
            DocDetails: parsed.DocDetails,
          };
          return serializeXmlResponse(await client.pullDoc(request));
        }),
    },
    {
      name: "pull_uri",
      description: `Search the issuer repository and return the document URI via POST ${PULL_URI_PATH}.`,
      method: "POST",
      path: PULL_URI_PATH,
      operationId: "Pull Uri",
      inputSchema: pullUriSchema,
      handler: (input) =>
        run(pullUriSchema, input, async (parsed): Promise<Record<string, unknown>> => {
          const request: PullUriRequest = {
            ver: parsed.ver,
            ts: parsed.ts,
            txn: parsed.txn,
            orgId: parsed.orgId,
            format: parsed.format,
            DocDetails: parsed.DocDetails,
          };
          return serializeXmlResponse(await client.pullUri(request));
        }),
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

export type { ClientOptions, PullDocRequest, PullUriRequest, XmlResponse };
