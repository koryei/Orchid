import { z } from "zod";
import { HsscboardmhClient, type CertificateResponse, type ClientOptions } from "./client.js";

const CertificateParametersSchema = z
  .object({
    year: z.string().min(1).describe("Year of the examination, e.g. 2015."),
    rollnumber: z.string().min(1).describe("Seat number of the candidate."),
    exsession: z.string().min(1).describe("Exam session, e.g. MAR or OCT."),
    totalmarks: z.string().min(1).describe("Total marks obtained."),
    FullName: z.string().min(1).describe("Full name of the candidate."),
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
    format: z
      .enum(["xml", "pdf"])
      .describe("The format of the certificate in the response."),
    certificateParameters: CertificateParametersSchema.optional().describe(
      "Candidate parameters identifying the certificate."
    ),
    consentArtifact: ConsentArtifactSchema.optional().describe(
      "Consent artifact authorising the data fetch."
    ),
  })
  .strict();

export type CertificateInput = z.infer<typeof CertificateInput>;

export type CertificateFormat = CertificateInput["format"];

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

interface CertificateParams {
  txnId: string;
  format: CertificateFormat;
  certificateParameters?: CertificateInput["certificateParameters"];
  consentArtifact?: CertificateInput["consentArtifact"];
}

interface CertificateAuth {
  apiKey: string;
  clientId: string;
}

function toRequest(parsed: CertificateInput): {
  params: CertificateParams;
  auth: CertificateAuth;
} {
  const params: CertificateParams = { txnId: parsed.txnId, format: parsed.format };
  if (parsed.certificateParameters !== undefined) {
    params.certificateParameters = parsed.certificateParameters;
  }
  if (parsed.consentArtifact !== undefined) {
    params.consentArtifact = parsed.consentArtifact;
  }
  return { params, auth: { apiKey: parsed.apiKey, clientId: parsed.clientId } };
}

function certificateTool(
  name: string,
  description: string,
  path: string,
  operationId: string,
  invoke: (client: HsscboardmhClient, params: CertificateParams, auth: CertificateAuth) => Promise<CertificateResponse>,
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return {
    name,
    description,
    method: "POST",
    path,
    operationId,
    inputSchema: CertificateInput,
    handler: async (input: CertificateInput): Promise<CertificateResponse> => {
      const { params, auth } = toRequest(CertificateInput.parse(input));
      return invoke(new HsscboardmhClient(options), params, auth);
    },
  };
}

export function createClassXiiPassingCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return certificateTool(
    "get_class_xii_passing_certificate",
    "Fetch the Maharashtra Board Class XII passing certificate for a candidate.",
    "/hpcer/certificate",
    "hpcer",
    (client, params, auth) => client.fetchClassXiiPassingCertificate(params, auth),
    options
  );
}

export function createClassXiiMarksheetTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return certificateTool(
    "get_class_xii_marksheet",
    "Fetch the Maharashtra Board Class XII marksheet for a candidate.",
    "/hscer/certificate",
    "hscer",
    (client, params, auth) => client.fetchClassXiiMarksheet(params, auth),
    options
  );
}

export function createClassXPassingCertificateTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return certificateTool(
    "get_class_x_passing_certificate",
    "Fetch the Maharashtra Board Class X passing certificate for a candidate.",
    "/spcer/certificate",
    "spcer",
    (client, params, auth) => client.fetchClassXPassingCertificate(params, auth),
    options
  );
}

export function createClassXMarksheetTool(
  options: ClientOptions = {}
): McpTool<CertificateInput> {
  return certificateTool(
    "get_class_x_marksheet",
    "Fetch the Maharashtra Board Class X marksheet for a candidate.",
    "/sscer/certificate",
    "sscer",
    (client, params, auth) => client.fetchClassXMarksheet(params, auth),
    options
  );
}

export function createMcpTools(options: ClientOptions = {}): McpTool<CertificateInput>[] {
  return [
    createClassXiiPassingCertificateTool(options),
    createClassXiiMarksheetTool(options),
    createClassXPassingCertificateTool(options),
    createClassXMarksheetTool(options),
  ];
}

const TOOL_FACTORIES: Readonly<Record<string, (options: ClientOptions) => McpTool<CertificateInput>>> = {
  "/hpcer/certificate": createClassXiiPassingCertificateTool,
  "/hscer/certificate": createClassXiiMarksheetTool,
  "/spcer/certificate": createClassXPassingCertificateTool,
  "/sscer/certificate": createClassXMarksheetTool,
};

export function createToolForPath(
  path: string,
  options: ClientOptions = {}
): McpTool<CertificateInput> | undefined {
  const factory = TOOL_FACTORIES[path];
  return factory ? factory(options) : undefined;
}

export const MCP_TOOLS: readonly McpTool<CertificateInput>[] = createMcpTools();

export function findTool(name: string): McpTool<CertificateInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
