import { z } from "zod";
import {
  OrientalInsuranceSdkClient,
  type CertificateOperation,
  type CertificateRequest,
  type CertificateResult,
  type ClientOptions,
  type ConsentArtifact,
} from "./client.js";

const ConsentFrequencyInput = z
  .object({
    unit: z.string().min(1).describe("Billing unit of the consent frequency, e.g. MONTH."),
    value: z.number().describe("Number of units per repeat."),
    repeats: z.number().describe("How many times the frequency repeats."),
  })
  .strict();

const ConsentArtifactInput: z.ZodType<ConsentArtifact> = z
  .object({
    consent: z
      .object({
        consentId: z.string().uuid().describe("Unique consent id in UUID format."),
        timestamp: z.string().min(1).describe("Consent timestamp in UTC ISO-8601."),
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
            frequency: ConsentFrequencyInput,
          })
          .strict(),
      })
      .strict(),
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict();

/** Strict input schema shared by every certificate tool. */
export const CertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
    clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
    txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
    INSCODE: z.string().min(1).describe("Insurer code assigned by the publisher, e.g. 99999999."),
    POLNO: z.string().min(1).describe("Policy number issued by the insurer."),
    STARTDT: z.string().min(1).describe("Policy start date formatted DD-MMM-YYYY, e.g. 13-APR-2019."),
    consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
  })
  .strict();

export type CertificateInput = z.infer<typeof CertificateInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: CertificateOperation;
  readonly inputSchema: z.ZodType<CertificateInput>;
  readonly handler: (input: CertificateInput) => Promise<CertificateResult>;
}

interface OperationMeta {
  readonly operationId: CertificateOperation;
  readonly toolName: string;
  readonly description: string;
}

const OPERATIONS: readonly OperationMeta[] = [
  {
    operationId: "cripc",
    toolName: "get_car_insurance_certificate",
    description: "Verify and fetch an Insurance Policy certificate for a Car issued by The Oriental Insurance Co. Ltd.",
  },
  {
    operationId: "cvipc",
    toolName: "get_commercial_vehicle_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Commercial Vehicle issued by The Oriental Insurance Co. Ltd.",
  },
  {
    operationId: "egipc",
    toolName: "get_engineering_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Engineering risks issued by The Oriental Insurance Co. Ltd.",
  },
  {
    operationId: "hlipc",
    toolName: "get_health_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Health cover issued by The Oriental Insurance Co. Ltd.",
  },
  {
    operationId: "hmipc",
    toolName: "get_home_insurance_certificate",
    description: "Verify and fetch an Insurance Policy certificate for a Home issued by The Oriental Insurance Co. Ltd.",
  },
  {
    operationId: "mripc",
    toolName: "get_marine_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Marine cover issued by The Oriental Insurance Co. Ltd.",
  },
  {
    operationId: "podoc",
    toolName: "get_policy_document",
    description: "Verify and fetch the Policy Document issued by The Oriental Insurance Co. Ltd.",
  },
  {
    operationId: "pripc",
    toolName: "get_property_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for Property issued by The Oriental Insurance Co. Ltd.",
  },
  {
    operationId: "tripc",
    toolName: "get_travel_insurance_certificate",
    description: "Verify and fetch an Insurance Policy certificate for Travel issued by The Oriental Insurance Co. Ltd.",
  },
  {
    operationId: "twipc",
    toolName: "get_two_wheeler_insurance_certificate",
    description:
      "Verify and fetch an Insurance Policy certificate for a Two Wheeler issued by The Oriental Insurance Co. Ltd.",
  },
];

function toRequest(input: CertificateInput): CertificateRequest {
  return {
    apiKey: input.apiKey,
    clientId: input.clientId,
    txnId: input.txnId,
    format: input.format,
    certificateParameters: { INSCODE: input.INSCODE, POLNO: input.POLNO, STARTDT: input.STARTDT },
    ...(input.consentArtifact === undefined ? {} : { consentArtifact: input.consentArtifact }),
  };
}

/** Build every certificate tool bound to one SDK client configuration. */
export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  return OPERATIONS.map((meta) => ({
    name: meta.toolName,
    description: meta.description,
    method: "POST",
    path: `/${meta.operationId}/certificate`,
    operationId: meta.operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResult> => {
      const parsed = CertificateInput.parse(input);
      const client = new OrientalInsuranceSdkClient(options);
      return client.call(meta.operationId, toRequest(parsed));
    },
  }));
}

/** One semantic MCP tool per OpenAPI operation, covering 100% of endpoints. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
