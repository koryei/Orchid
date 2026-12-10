import { z } from "zod";
import { HsbteClient, type CertificateResult, type ClientOptions } from "./client.js";

export const ConsentArtifactInput = z
  .object({
    consent: z
      .object({
        consentId: z.string().min(1).describe("A unique consent id in UUID format."),
        timestamp: z.string().min(1).describe("UTC timestamp YYYY-MM-DDThh:mm:ss.vZ."),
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

export type ConsentArtifactInput = z.infer<typeof ConsentArtifactInput>;

export const MarksheetParamsInput = z
  .object({
    RROLL: z.string().min(1).describe("Student Roll Number"),
    SEM: z
      .string()
      .min(1)
      .describe(
        "Semester / Year, for example 1 / First Year,2 / First Year,3 / Second Year,4 / Second Year,5 / Third Year,6 / Third Year"
      ),
    FullName: z.string().min(1).describe("Full name"),
  })
  .strict();

export type MarksheetParamsInput = z.infer<typeof MarksheetParamsInput>;

export const MarksheetInput = z
  .object({
    txnId: z
      .string()
      .min(1)
      .describe("A unique transaction id for this request in UUID format, used for tracking."),
    format: z.literal("pdf").describe("The format of the certificate in the response."),
    certificateParameters: MarksheetParamsInput.describe(
      "Parameters of the Degree/ Diploma Marksheet to verify."
    ),
    consentArtifact: ConsentArtifactInput.optional().describe(
      "Consent artifact issued for the data pull."
    ),
    apiKey: z.string().min(1).optional().describe("apisetu API key sent as X-APISETU-APIKEY."),
    clientId: z.string().min(1).optional().describe("apisetu client id sent as X-APISETU-CLIENTID."),
  })
  .strict();

export type MarksheetInput = z.infer<typeof MarksheetInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

function clientFor(options: ClientOptions, input: { apiKey?: string; clientId?: string }): HsbteClient {
  return new HsbteClient({
    ...options,
    apiKey: input.apiKey ?? options.apiKey,
    clientId: input.clientId ?? options.clientId,
  });
}

export function createMarksheetTool(options: ClientOptions = {}): McpTool<MarksheetInput> {
  return {
    name: "hsbte_degree_diploma_marksheet",
    description:
      "Verify a Haryana State Board of Technical Education (HSBTE) Degree/ Diploma Marksheet through apisetu DigiLocker using the student roll number, semester and full name, returning the certificate PDF or JSON payload.",
    method: "POST",
    path: "/dgmst/certificate",
    operationId: "dgmst",
    inputSchema: MarksheetInput,
    handler: async (input: MarksheetInput): Promise<CertificateResult> => {
      const parsed = MarksheetInput.parse(input);
      const client = clientFor(options, parsed);
      const { certificateParameters, txnId, format, consentArtifact } = parsed;
      return client.degreeDiplomaMarksheet({ certificateParameters, txnId, format, consentArtifact });
    },
  };
}

export const MCP_TOOLS: ReadonlyArray<McpTool<MarksheetInput>> = [createMarksheetTool()];

export function findTool(name: string): McpTool<MarksheetInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
