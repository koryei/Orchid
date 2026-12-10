import { z } from "zod";
import {
  RajasthanRajeduboardClient,
  type CertificateResponse,
  type ClientOptions,
} from "./client.js";

const CertificateParametersSchema = z
  .object({
    CNAME: z.string().min(1).describe("Candidate name."),
    ROLL: z.string().min(1).describe("Roll number of the candidate."),
    YEAR: z.string().min(1).describe("Examination year, e.g. 2018, 2019 or 2020."),
  })
  .strict();

const ConsentArtifactSchema = z
  .object({
    consent: z
      .object({
        consentId: z.string().min(1).describe("A unique consent id in UUID format."),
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

export const CertificateInput = z
  .object({
    apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
    txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Candidate parameters identifying the marksheet."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type CertificateInput = z.infer<typeof CertificateInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

function toRequest(parsed: CertificateInput): {
  params: {
    txnId: string;
    format: "pdf";
    certificateParameters?: CertificateInput["certificateParameters"];
    consentArtifact?: CertificateInput["consentArtifact"];
  };
  auth: { apiKey: string; clientId: string };
} {
  return {
    params: {
      txnId: parsed.txnId,
      format: parsed.format,
      certificateParameters: parsed.certificateParameters,
      consentArtifact: parsed.consentArtifact,
    },
    auth: { apiKey: parsed.apiKey, clientId: parsed.clientId },
  };
}

export function createClassXiiMarksheetTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return {
    name: "get_class_xii_marksheet",
    description:
      "Fetch the Rajasthan Board Class XII marksheet certificate (PDF) for a candidate using roll number, candidate name and examination year.",
    method: "POST",
    path: "/hscer/certificate",
    operationId: "hscer",
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const { params, auth } = toRequest(CertificateInput.parse(input));
      return new RajasthanRajeduboardClient(options).fetchClassXiiMarksheet(params, auth);
    },
  };
}

export function createClassXMarksheetTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return {
    name: "get_class_x_marksheet",
    description:
      "Fetch the Rajasthan Board Class X marksheet certificate (PDF) for a candidate using roll number, candidate name and examination year.",
    method: "POST",
    path: "/sscer/certificate",
    operationId: "sscer",
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const { params, auth } = toRequest(CertificateInput.parse(input));
      return new RajasthanRajeduboardClient(options).fetchClassXMarksheet(params, auth);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<CertificateInput>[] = [
  createClassXiiMarksheetTool(),
  createClassXMarksheetTool(),
];

export function findTool(name: string): McpTool<CertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
