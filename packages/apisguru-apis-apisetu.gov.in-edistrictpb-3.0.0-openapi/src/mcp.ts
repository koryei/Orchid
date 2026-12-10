import { z } from "zod";
import {
  EDistrictPunjabSdkClient,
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

const AuthShape = {
  apiKey: z.string().min(1).describe("API key forwarded as the X-APISETU-APIKEY header."),
  clientId: z.string().min(1).describe("Client id forwarded as the X-APISETU-CLIENTID header."),
  txnId: z.string().uuid().describe("Unique transaction id in UUID format used for tracking."),
  format: z.literal("pdf").describe("Response format of the certificate; the publisher only supports pdf."),
  consentArtifact: ConsentArtifactInput.optional().describe("DigiLocker consent artifact authorising the pull."),
};

const DobField = z.string().min(1).describe("Date of birth in DD-MM-YYYY format.");
const RegistrationIdField = z.string().min(1).describe("Registration number as printed on the certificate.");
const DsnNoField = z.string().min(1).describe("DSN number.");
const FatherField = z.string().min(1).describe("Father name.");
const FatherNameField = z.string().min(1).describe("Father name.");
const UidField = z.string().min(1).describe("Aadhaar number.");
const FullNameField = z.string().min(1).describe("Full name.");

export const BirthCertificateInput = z
  .object({ ...AuthShape, RegistrationID: RegistrationIdField, DOB: DobField })
  .strict();
export type BirthCertificateInput = z.infer<typeof BirthCertificateInput>;

export const DeathCertificateInput = z
  .object({ ...AuthShape, RegistrationID: RegistrationIdField, DOB: DobField })
  .strict();
export type DeathCertificateInput = z.infer<typeof DeathCertificateInput>;

export const EwsCertificateInput = z
  .object({ ...AuthShape, DSN: z.string().min(1).describe("DSN number, digits only."), DOB: DobField })
  .strict();
export type EwsCertificateInput = z.infer<typeof EwsCertificateInput>;

export const RuralAreaCertificateInput = z
  .object({ ...AuthShape, DSN: z.string().min(1).describe("DSN number, digits only."), DOB: DobField })
  .strict();
export type RuralAreaCertificateInput = z.infer<typeof RuralAreaCertificateInput>;

export const ObcCertificateInput = z
  .object({
    ...AuthShape,
    DSNNo: DsnNoField,
    Father: FatherField,
    UID: UidField,
    FullName: FullNameField,
    DOB: DobField,
  })
  .strict();
export type ObcCertificateInput = z.infer<typeof ObcCertificateInput>;

export const ResidenceCertificateInput = z
  .object({
    ...AuthShape,
    DSNNo: DsnNoField,
    FatherName: FatherNameField,
    UID: UidField,
    FullName: FullNameField,
    DOB: DobField,
  })
  .strict();
export type ResidenceCertificateInput = z.infer<typeof ResidenceCertificateInput>;

export const ScStCertificateInput = z
  .object({
    ...AuthShape,
    DSNNo: DsnNoField,
    Father: FatherField,
    UID: UidField,
    FullName: FullNameField,
    DOB: DobField,
  })
  .strict();
export type ScStCertificateInput = z.infer<typeof ScStCertificateInput>;

/** Union of every MCP tool input accepted by this server. */
export type EDistrictPunjabToolInput =
  | BirthCertificateInput
  | DeathCertificateInput
  | EwsCertificateInput
  | ObcCertificateInput
  | RuralAreaCertificateInput
  | ResidenceCertificateInput
  | ScStCertificateInput;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResult>;
}

export type EDistrictPunjabMcpTool = McpTool<EDistrictPunjabToolInput>;

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodType<EDistrictPunjabToolInput>;
  readonly call: (
    client: EDistrictPunjabSdkClient,
    input: EDistrictPunjabToolInput
  ) => Promise<CertificateResult>;
}

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "get_birth_certificate",
    description: "Verify and fetch a Birth Certificate issued by eDistrict Punjab through DigiLocker.",
    path: "/btcer/certificate",
    operationId: "btcer",
    schema: BirthCertificateInput,
    call: (client, input) => {
      const { apiKey, clientId, txnId, format, consentArtifact, RegistrationID, DOB } =
        BirthCertificateInput.parse(input);
      return client.getBirthCertificate({
        apiKey,
        clientId,
        txnId,
        format,
        ...(consentArtifact === undefined ? {} : { consentArtifact }),
        certificateParameters: { RegistrationID, DOB },
      });
    },
  },
  {
    name: "get_death_certificate",
    description: "Verify and fetch a Death Certificate issued by eDistrict Punjab through DigiLocker.",
    path: "/dtcer/certificate",
    operationId: "dtcer",
    schema: DeathCertificateInput,
    call: (client, input) => {
      const { apiKey, clientId, txnId, format, consentArtifact, RegistrationID, DOB } =
        DeathCertificateInput.parse(input);
      return client.getDeathCertificate({
        apiKey,
        clientId,
        txnId,
        format,
        ...(consentArtifact === undefined ? {} : { consentArtifact }),
        certificateParameters: { RegistrationID, DOB },
      });
    },
  },
  {
    name: "get_ews_certificate",
    description: "Verify and fetch an Economically Weaker Section Certificate issued by eDistrict Punjab.",
    path: "/ewcer/certificate",
    operationId: "ewcer",
    schema: EwsCertificateInput,
    call: (client, input) => {
      const { apiKey, clientId, txnId, format, consentArtifact, DSN, DOB } = EwsCertificateInput.parse(input);
      return client.getEwsCertificate({
        apiKey,
        clientId,
        txnId,
        format,
        ...(consentArtifact === undefined ? {} : { consentArtifact }),
        certificateParameters: { DSN, DOB },
      });
    },
  },
  {
    name: "get_obc_certificate",
    description: "Verify and fetch an OBC Certificate issued by eDistrict Punjab through DigiLocker.",
    path: "/obcer/certificate",
    operationId: "obcer",
    schema: ObcCertificateInput,
    call: (client, input) => {
      const { apiKey, clientId, txnId, format, consentArtifact, DSNNo, Father, UID, FullName, DOB } =
        ObcCertificateInput.parse(input);
      return client.getObcCertificate({
        apiKey,
        clientId,
        txnId,
        format,
        ...(consentArtifact === undefined ? {} : { consentArtifact }),
        certificateParameters: { DSNNo, Father, UID, FullName, DOB },
      });
    },
  },
  {
    name: "get_rural_area_certificate",
    description: "Verify and fetch a Rural Area Certificate issued by eDistrict Punjab.",
    path: "/racer/certificate",
    operationId: "racer",
    schema: RuralAreaCertificateInput,
    call: (client, input) => {
      const { apiKey, clientId, txnId, format, consentArtifact, DSN, DOB } =
        RuralAreaCertificateInput.parse(input);
      return client.getRuralAreaCertificate({
        apiKey,
        clientId,
        txnId,
        format,
        ...(consentArtifact === undefined ? {} : { consentArtifact }),
        certificateParameters: { DSN, DOB },
      });
    },
  },
  {
    name: "get_residence_certificate",
    description: "Verify and fetch a Residence Certificate issued by eDistrict Punjab through DigiLocker.",
    path: "/rscer/certificate",
    operationId: "rscer",
    schema: ResidenceCertificateInput,
    call: (client, input) => {
      const { apiKey, clientId, txnId, format, consentArtifact, DSNNo, FatherName, UID, FullName, DOB } =
        ResidenceCertificateInput.parse(input);
      return client.getResidenceCertificate({
        apiKey,
        clientId,
        txnId,
        format,
        ...(consentArtifact === undefined ? {} : { consentArtifact }),
        certificateParameters: { DSNNo, FatherName, UID, FullName, DOB },
      });
    },
  },
  {
    name: "get_sc_st_certificate",
    description: "Verify and fetch an SC/ST Certificate issued by eDistrict Punjab through DigiLocker.",
    path: "/shcer/certificate",
    operationId: "shcer",
    schema: ScStCertificateInput,
    call: (client, input) => {
      const { apiKey, clientId, txnId, format, consentArtifact, DSNNo, Father, UID, FullName, DOB } =
        ScStCertificateInput.parse(input);
      return client.getScStCertificate({
        apiKey,
        clientId,
        txnId,
        format,
        ...(consentArtifact === undefined ? {} : { consentArtifact }),
        certificateParameters: { DSNNo, Father, UID, FullName, DOB },
      });
    },
  },
];

function makeTool(spec: ToolSpec, options: ClientOptions): EDistrictPunjabMcpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: async (input: EDistrictPunjabToolInput): Promise<CertificateResult> =>
      spec.call(new EDistrictPunjabSdkClient(options), input),
  };
}

export function createMcpTools(options: ClientOptions = {}): readonly EDistrictPunjabMcpTool[] {
  return TOOL_SPECS.map((spec) => makeTool(spec, options));
}

export const MCP_TOOLS: readonly EDistrictPunjabMcpTool[] = createMcpTools();

export function findTool(name: string): EDistrictPunjabMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
