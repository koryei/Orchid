import { z } from "zod";
import {
  TransportApClient,
  SDK_ENDPOINTS,
  type ApiErrorBody,
  type CertificateFormat,
  type CertificateResponse,
  type ClientOptions,
  type ConsentArtifact,
  type ConsentPermission,
  type OperationId,
} from "./client.js";

const ConsentPermissionSchema = z
  .object({
    access: z.string().min(1).describe("Access level granted by the consent."),
    dateRange: z
      .object({
        from: z.string().min(1).describe("Consent validity start in UTC ISO-8601."),
        to: z.string().min(1).describe("Consent validity end in UTC ISO-8601."),
      })
      .strict(),
    frequency: z
      .object({ unit: z.string().min(1), value: z.number(), repeats: z.number() })
      .strict(),
  })
  .strict();

export const ConsentArtifactSchema = z
  .object({
    consent: z
      .object({
        consentId: z.string().uuid().describe("A unique consent id in UUID format."),
        timestamp: z.string().min(1).describe("Consent timestamp in UTC ISO-8601 format."),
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
        permission: ConsentPermissionSchema,
      })
      .strict(),
    signature: z.object({ signature: z.string() }).strict(),
  })
  .strict();

export interface CertificateInput {
  /** APISetu API key sent as X-APISETU-APIKEY. */
  apiKey: string;
  /** APISetu client id sent as X-APISETU-CLIENTID. */
  clientId: string;
  /** Unique transaction id in UUID format used for tracking the request. */
  txnId: string;
  /** Requested certificate representation. */
  format: CertificateFormat;
  /** Certificate lookup parameters required by the operation. */
  certificateParameters: Record<string, string>;
  /** Consent artifact authorising the data fetch. */
  consentArtifact?: ConsentArtifact;
}

const PARAMETER_DESCRIPTIONS: Record<string, string> = {
  dlno: "Driving License number as printed on the license, e.g. TN0119920009646.",
  reg_no: "Vehicle registration number, e.g. DL01AA0101.",
  chasis_no: "Vehicle chassis number as printed on the registration certificate.",
  UID: "Aadhaar number of the certificate holder.",
  FullName: "Full name of the certificate holder.",
  DOB: "Date of birth in DD-MM-YYYY format (driving license only).",
};

function certificateParametersSchema(keys: readonly string[]): z.ZodObject<Record<string, z.ZodString>> {
  const shape: Record<string, z.ZodString> = {};
  for (const key of keys) {
    shape[key] = z.string().min(1).describe(PARAMETER_DESCRIPTIONS[key] ?? key);
  }
  return z.object(shape).strict();
}

function buildInputSchema(
  keys: readonly string[],
  formats: readonly CertificateFormat[]
): z.ZodType<CertificateInput> {
  const formatSchema =
    formats.length === 1
      ? z.literal(formats[0] as CertificateFormat)
      : z.enum(formats as [CertificateFormat, ...CertificateFormat[]]);
  return z
    .object({
      apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
      clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
      txnId: z.string().uuid().describe("Unique transaction id in UUID format."),
      format: formatSchema.describe("Requested certificate representation."),
      certificateParameters: certificateParametersSchema(keys).describe(
        "Certificate lookup parameters for this operation."
      ),
      consentArtifact: ConsentArtifactSchema.optional().describe(
        "Consent artifact authorising the data fetch."
      ),
    })
    .strict();
}

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

function createTool(
  endpoint: (typeof SDK_ENDPOINTS)[number],
  options: ClientOptions
): McpTool<CertificateInput> {
  const inputSchema = buildInputSchema(endpoint.parameters, endpoint.formats);
  const operationId = endpoint.operationId as OperationId;
  return {
    name: `transportap_${endpoint.operationId}`,
    description: `${endpoint.summary} - POST ${endpoint.path} on the APISetu Transport Department Andhra Pradesh API. Returns the certificate as ${endpoint.formats.join(" or ")}.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const parsed = inputSchema.parse(input);
      const client = new TransportApClient(options);
      return client.request(
        operationId,
        {
          txnId: parsed.txnId,
          format: parsed.format,
          certificateParameters: parsed.certificateParameters,
          consentArtifact: parsed.consentArtifact,
        },
        { apiKey: parsed.apiKey, clientId: parsed.clientId }
      );
    },
  };
}

export function createTools(options: ClientOptions = {}): McpTool<CertificateInput>[] {
  return SDK_ENDPOINTS.map((endpoint) => createTool(endpoint, options));
}

export const MCP_TOOLS: readonly McpTool<CertificateInput>[] = createTools();

export function findTool(name: string): McpTool<CertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export type TransportApErrorBody = ApiErrorBody;
export type TransportApConsentPermission = ConsentPermission;
