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

/** Semantic MCP server exposing every operation of the KIADB certificate API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apisetu.gov.in-kiadb-3.0.0-openapi";
const SERVER_VERSION = "3.0.0";

const uuidSchema = z
  .string()
  .uuid()
  .describe("A unique transaction id for this request in UUID format, used for tracking.");

const certificateParametersSchema = z
  .object({
    RegNum: z.string().min(1).describe("Registration Number."),
    UID: z.string().min(1).describe("Aadhaar number."),
    FullName: z.string().min(1).describe("Full name."),
    DOB: z.string().min(1).describe("Date of birth in DD-MM-YYYY format."),
  })
  .strict()
  .describe("Parameters identifying the certificate holder.");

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
  .strict()
  .describe("Consent artifact authorising the data exchange.");

const certificateRequestSchema = z
  .object({
    txnId: uuidSchema,
    format: z.literal("pdf").describe("The format of the certificate in response."),
    certificateParameters: certificateParametersSchema.optional(),
    consentArtifact: consentArtifactSchema.optional(),
  })
  .strict();

/** One OpenAPI operation plus its semantic MCP metadata. */
interface OperationEntry {
  readonly operationId: string;
  readonly path: string;
  readonly summary: string;
  readonly toolName: string;
  readonly call: (client: OrchidClient, request: CertificateRequest) => Promise<CertificateResponse>;
}

const OPERATIONS: readonly OperationEntry[] = [
  {
    operationId: "alltr",
    path: "/alltr/certificate",
    summary: "Allotment Letter",
    toolName: "verify_allotment_letter",
    call: (client, request) => client.allotmentLetter(request),
  },
  {
    operationId: "bknoc",
    path: "/bknoc/certificate",
    summary: "NOC For Banks",
    toolName: "verify_bank_noc",
    call: (client, request) => client.bankNoc(request),
  },
  {
    operationId: "bpcer",
    path: "/bpcer/certificate",
    summary: "Building Plan",
    toolName: "verify_building_plan",
    call: (client, request) => client.buildingPlan(request),
  },
  {
    operationId: "cfltr",
    path: "/cfltr/certificate",
    summary: "Confirmatory Letter",
    toolName: "verify_confirmatory_letter",
    call: (client, request) => client.confirmatoryLetter(request),
  },
  {
    operationId: "lcsag",
    path: "/lcsag/certificate",
    summary: "Lease cum Sale Agreement",
    toolName: "verify_lease_cum_sale_agreement",
    call: (client, request) => client.leaseCumSaleAgreement(request),
  },
  {
    operationId: "pscer",
    path: "/pscer/certificate",
    summary: "Possession Certificate",
    toolName: "verify_possession_certificate",
    call: (client, request) => client.possessionCertificate(request),
  },
  {
    operationId: "psnoc",
    path: "/psnoc/certificate",
    summary: "NOC for New Power Supply",
    toolName: "verify_new_power_supply_noc",
    call: (client, request) => client.newPowerSupplyNoc(request),
  },
  {
    operationId: "wtrbl",
    path: "/wtrbl/certificate",
    summary: "Water Bill/ Connection",
    toolName: "verify_water_bill_connection",
    call: (client, request) => client.waterBillConnection(request),
  },
];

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

function toRequest(parsed: z.infer<typeof certificateRequestSchema>): CertificateRequest {
  const request: CertificateRequest = { txnId: parsed.txnId, format: parsed.format };
  if (parsed.certificateParameters !== undefined) {
    request.certificateParameters = parsed.certificateParameters;
  }
  if (parsed.consentArtifact !== undefined) {
    request.consentArtifact = parsed.consentArtifact;
  }
  return request;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => ({
    name: operation.toolName,
    description: `Verify and download the ${operation.summary} certificate from POST ${operation.path}.`,
    method: "POST",
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: certificateRequestSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = certificateRequestSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(serializeCertificate(await operation.call(client, toRequest(parsed.data))));
      } catch (error) {
        return errorResult(error);
      }
    },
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
