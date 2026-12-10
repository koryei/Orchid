import { z } from "zod";
import {
  KotakGeneralInsuranceSdkClient,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
} from "./client.js";

const ConsentArtifactInput: z.ZodType<ConsentArtifact> = z.object({
  consent: z.object({
    consentId: z.string().min(1),
    timestamp: z.string().min(1),
    dataConsumer: z.object({ id: z.string().min(1) }),
    dataProvider: z.object({ id: z.string().min(1) }),
    purpose: z.object({ description: z.string().min(1) }),
    user: z.object({
      idType: z.string().min(1),
      idNumber: z.string().min(1),
      mobile: z.string().min(1),
      email: z.string().min(1),
    }),
    data: z.object({ id: z.string().min(1) }),
    permission: z.object({
      access: z.string().min(1),
      dateRange: z.object({ from: z.string().min(1), to: z.string().min(1) }),
      frequency: z.object({ unit: z.string().min(1), value: z.number(), repeats: z.number() }),
    }),
  }),
  signature: z.object({ signature: z.string() }),
});

const CertificateInputShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z
    .literal("pdf")
    .describe("Response format of the certificate; the publisher only supports pdf."),
  PolicyNo: z.string().min(1).describe("Policy number of the insurance policy."),
  Verification: z
    .string()
    .min(1)
    .describe("Verification field, for example EngineNumber, ChasisNumber or MobileNumber."),
  Val: z
    .string()
    .min(1)
    .describe(
      "Value to verify: engine and chassis number for motor cases, mobile number for health cases."
    ),
  consentArtifact: ConsentArtifactInput.optional().describe(
    "DigiLocker consent artifact authorising the pull."
  ),
};

export const CertificateInput = z.object(CertificateInputShape).strict();
export type CertificateInput = z.infer<typeof CertificateInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<CertificateInput>;
  readonly handler: (input: CertificateInput) => Promise<CertificateResult>;
}

function toRequest(input: CertificateInput) {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: {
      PolicyNo: input.PolicyNo,
      Verification: input.Verification,
      Val: input.Val,
    },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

type Invoke = (
  client: KotakGeneralInsuranceSdkClient,
  input: CertificateInput
) => Promise<CertificateResult>;

function createTool(
  name: string,
  description: string,
  path: string,
  operationId: string,
  invoke: Invoke,
  options: ClientOptions
): McpTool {
  return {
    name,
    description,
    method: "POST",
    path,
    operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      const client = new KotakGeneralInsuranceSdkClient(options);
      return invoke(client, parsed);
    },
  };
}

export function createCarInsuranceCertificateTool(options: ClientOptions = {}): McpTool {
  return createTool(
    "get_car_insurance_certificate",
    "Verify and fetch an Insurance Policy certificate for a Car from Kotak Mahindra General Insurance through DigiLocker.",
    "/cripc/certificate",
    "cripc",
    (client, input) => client.getCarInsuranceCertificate(toRequest(input)),
    options
  );
}

export function createCommercialVehicleInsuranceCertificateTool(
  options: ClientOptions = {}
): McpTool {
  return createTool(
    "get_commercial_vehicle_insurance_certificate",
    "Verify and fetch an Insurance Policy certificate for a Commercial Vehicle from Kotak Mahindra General Insurance through DigiLocker.",
    "/cvipc/certificate",
    "cvipc",
    (client, input) => client.getCommercialVehicleInsuranceCertificate(toRequest(input)),
    options
  );
}

export function createGroupInsuranceCertificateTool(options: ClientOptions = {}): McpTool {
  return createTool(
    "get_group_insurance_certificate",
    "Verify and fetch an Insurance Policy certificate for a Group cover from Kotak Mahindra General Insurance through DigiLocker.",
    "/gicer/certificate",
    "gicer",
    (client, input) => client.getGroupInsuranceCertificate(toRequest(input)),
    options
  );
}

export function createHealthInsuranceCertificateTool(options: ClientOptions = {}): McpTool {
  return createTool(
    "get_health_insurance_certificate",
    "Verify and fetch an Insurance Policy certificate for Health cover from Kotak Mahindra General Insurance through DigiLocker.",
    "/hlipc/certificate",
    "hlipc",
    (client, input) => client.getHealthInsuranceCertificate(toRequest(input)),
    options
  );
}

export function createHomeInsuranceCertificateTool(options: ClientOptions = {}): McpTool {
  return createTool(
    "get_home_insurance_certificate",
    "Verify and fetch an Insurance Policy certificate for a Home from Kotak Mahindra General Insurance through DigiLocker.",
    "/hmipc/certificate",
    "hmipc",
    (client, input) => client.getHomeInsuranceCertificate(toRequest(input)),
    options
  );
}

export function createTwoWheelerInsuranceCertificateTool(options: ClientOptions = {}): McpTool {
  return createTool(
    "get_two_wheeler_insurance_certificate",
    "Verify and fetch an Insurance Policy certificate for a Two Wheeler from Kotak Mahindra General Insurance through DigiLocker.",
    "/twipc/certificate",
    "twipc",
    (client, input) => client.getTwoWheelerInsuranceCertificate(toRequest(input)),
    options
  );
}

export const MCP_TOOLS: readonly McpTool[] = [
  createCarInsuranceCertificateTool(),
  createCommercialVehicleInsuranceCertificateTool(),
  createGroupInsuranceCertificateTool(),
  createHealthInsuranceCertificateTool(),
  createHomeInsuranceCertificateTool(),
  createTwoWheelerInsuranceCertificateTool(),
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** MCP protocol revision implemented by this server. */
export const MCP_PROTOCOL_VERSION = "2024-11-05";

export interface JsonRpcRequest {
  readonly jsonrpc: "2.0";
  readonly id?: string | number;
  readonly method: string;
  readonly params?: unknown;
}

export interface JsonRpcError {
  readonly code: number;
  readonly message: string;
}

export interface JsonRpcResponse {
  readonly jsonrpc: "2.0";
  readonly id: string | number | null;
  readonly result?: unknown;
  readonly error?: JsonRpcError;
}

export const JSON_RPC_INVALID_REQUEST = -32600;
export const JSON_RPC_METHOD_NOT_FOUND = -32601;
export const JSON_RPC_INVALID_PARAMS = -32602;

/** Lists the MCP tools in the shape expected by `tools/list`. */
export function listMcpTools(tools: readonly McpTool[] = MCP_TOOLS): McpTool[] {
  return [...tools];
}

function readParam(params: unknown, key: string): unknown {
  if (params !== null && typeof params === "object" && key in params) {
    return (params as Record<string, unknown>)[key];
  }
  return undefined;
}

/**
 * Handles a single JSON-RPC 2.0 message, supporting the MCP `initialize`,
 * `tools/list` and `tools/call` methods.
 */
export async function handleJsonRpc(
  message: JsonRpcRequest,
  tools: readonly McpTool[] = MCP_TOOLS
): Promise<JsonRpcResponse> {
  const id = message.id ?? null;
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: JSON_RPC_INVALID_REQUEST, message: "Invalid JSON-RPC 2.0 request" },
    };
  }

  if (message.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: MCP_PROTOCOL_VERSION,
        serverInfo: { name: "kotakgeneralinsurance-mcp", version: "0.1.0" },
        capabilities: { tools: {} },
      },
    };
  }

  if (message.method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        tools: tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
        })),
      },
    };
  }

  if (message.method === "tools/call") {
    const name = readParam(message.params, "name");
    const tool = typeof name === "string" ? tools.find((entry) => entry.name === name) : undefined;
    if (!tool) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: JSON_RPC_INVALID_PARAMS, message: `Unknown tool: ${String(name)}` },
      };
    }
    const parsed = tool.inputSchema.safeParse(readParam(message.params, "arguments"));
    if (!parsed.success) {
      return {
        jsonrpc: "2.0",
        id,
        error: {
          code: JSON_RPC_INVALID_PARAMS,
          message: parsed.error.issues[0]?.message ?? "Invalid params",
        },
      };
    }
    try {
      const result = await tool.handler(parsed.data);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: `status=${result.status} contentType=${result.contentType} bytes=${result.bytes.length}`,
            },
          ],
        },
      };
    } catch (error) {
      return {
        jsonrpc: "2.0",
        id,
        error: {
          code: JSON_RPC_INVALID_REQUEST,
          message: error instanceof Error ? error.message : "Tool execution failed",
        },
      };
    }
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: JSON_RPC_METHOD_NOT_FOUND, message: `Method not found: ${message.method}` },
  };
}
