import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateRequest,
  type CertificateResponse,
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

/** Semantic MCP server exposing every operation of the certificate API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apisetu.gov.in-labourbih-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const uuidSchema = z
  .string()
  .uuid()
  .describe("A unique transaction id for this request in UUID format, used for tracking.");

const certificateParametersSchema = z
  .object({
    RefNo: z.string().min(1).describe("Reference No."),
    TokenNo: z
      .string()
      .min(1)
      .describe("Token ID, or the date of issue in dd/mm/yyyy when the token number is shorter."),
  })
  .strict()
  .describe("Parameters identifying the certificate.");

const consentArtifactSchema = z
  .object({
    consent: z
      .object({
        consentId: uuidSchema,
        timestamp: z.string().min(1).describe("UTC date-time, YYYY-MM-DDThh:mm:ss.vZ."),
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
            dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }).strict(),
            frequency: z
              .object({ unit: z.string().min(1), value: z.number(), repeats: z.number() })
              .strict(),
          })
          .strict(),
      })
      .strict(),
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict();

const certificateRequestSchema = z
  .object({
    txnId: uuidSchema,
    format: z.literal("pdf").describe("The format of the certificate in response."),
    certificateParameters: certificateParametersSchema.optional(),
    consentArtifact: consentArtifactSchema
      .optional()
      .describe("Consent artifact authorising the data exchange."),
  })
  .strict();

type CertificateInput = z.infer<typeof certificateRequestSchema>;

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

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function serializeCertificate(certificate: CertificateResponse): Record<string, unknown> {
  return {
    contentType: certificate.contentType,
    byteLength: certificate.bytes.byteLength,
    encoding: "base64",
    data: toBase64(certificate.bytes),
  };
}

function toRequest(input: CertificateInput): CertificateRequest {
  const request: CertificateRequest = { txnId: input.txnId, format: input.format };
  if (input.certificateParameters !== undefined) {
    request.certificateParameters = input.certificateParameters;
  }
  if (input.consentArtifact !== undefined) {
    request.consentArtifact = input.consentArtifact;
  }
  return request;
}

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly path: string;
  readonly execute: (client: OrchidClient, request: CertificateRequest) => Promise<CertificateResponse>;
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "inter_state_migrant_workmen_license",
    description:
      "Verify the Application for License for Inter State Migrant Workmen and download the certificate from POST /alimw/certificate.",
    operationId: "alimw",
    path: "/alimw/certificate",
    execute: (client, request) => client.getInterStateMigrantWorkmenCertificate(request),
  },
  {
    name: "boilers_license",
    description:
      "Verify the Application/ License for Boilers and download the certificate from POST /alsbl/certificate.",
    operationId: "alsbl",
    path: "/alsbl/certificate",
    execute: (client, request) => client.getBoilersCertificate(request),
  },
  {
    name: "factory_license",
    description:
      "Verify the Application/ License for Factory and download the certificate from POST /alsfc/certificate.",
    operationId: "alsfc",
    path: "/alsfc/certificate",
    execute: (client, request) => client.getFactoryCertificate(request),
  },
  {
    name: "trade_union_application",
    description:
      "Verify the Application related to Trade Unions and download the certificate from POST /apptu/certificate.",
    operationId: "apptu",
    path: "/apptu/certificate",
    execute: (client, request) => client.getTradeUnionCertificate(request),
  },
  {
    name: "contract_labour_registration",
    description:
      "Verify the Registration Certificate for Contract Labour License from POST /clcer/certificate.",
    operationId: "clcer",
    path: "/clcer/certificate",
    execute: (client, request) => client.getContractLabourCertificate(request),
  },
  {
    name: "closure_notice",
    description: "Verify the Notice of Closure and download the certificate from POST /noocl/certificate.",
    operationId: "noocl",
    path: "/noocl/certificate",
    execute: (client, request) => client.getClosureNoticeCertificate(request),
  },
  {
    name: "shops_establishment_registration",
    description:
      "Verify the Registration Certificate of Shops And Commercial Establishment from POST /srcer/certificate.",
    operationId: "srcer",
    path: "/srcer/certificate",
    execute: (client, request) => client.getShopsEstablishmentCertificate(request),
  },
];

async function runTool(
  definition: ToolDefinition,
  client: OrchidClient,
  input: unknown
): Promise<McpToolResult> {
  const parsed = certificateRequestSchema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(serializeCertificate(await definition.execute(client, toRequest(parsed.data))));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((definition) => ({
    name: definition.name,
    description: definition.description,
    method: "POST",
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: certificateRequestSchema,
    handler: (input: unknown) => runTool(definition, client, input),
  }));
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
