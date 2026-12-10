import { z } from "zod";
import {
  TransportasClient,
  type CertificateFormat,
  type CertificateResponse,
  type ClientOptions,
  type ConsentArtifact,
} from "./client.js";

const formatSchema = z
  .enum(["xml", "pdf"])
  .describe("The format of the certificate in the response.");

export const ConsentArtifactSchema = z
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

export const DrivingLicenseParametersSchema = z
  .object({
    dlno: z.string().min(1).describe("Driving License No, as printed on the license."),
    UID: z.string().min(1).describe("Aadhaar number."),
    FullName: z.string().min(1).describe("Full name of the license holder."),
    DOB: z
      .string()
      .regex(/^\d{2}-\d{2}-\d{4}$/, "Date of birth must be in DD-MM-YYYY format")
      .describe("Date of birth in DD-MM-YYYY format."),
  })
  .strict();

export const VehicleRegistrationParametersSchema = z
  .object({
    reg_no: z.string().min(1).describe("Registration No, as printed on the certificate."),
    chasis_no: z.string().min(1).describe("Chassis No, as printed on the certificate."),
    UID: z.string().min(1).describe("Aadhaar number."),
    FullName: z.string().min(1).describe("Full name of the vehicle owner."),
  })
  .strict();

const credentialsShape = {
  apiKey: z.string().min(1).describe("APISetu API key sent as X-APISETU-APIKEY."),
  clientId: z.string().min(1).describe("APISetu client id sent as X-APISETU-CLIENTID."),
  txnId: z.string().uuid().describe("A unique transaction id in UUID format used for tracking."),
  consentArtifact: ConsentArtifactSchema.optional().describe(
    "Consent artifact authorising the data fetch."
  ),
};

export const DrivingLicenseInput = z
  .object({
    ...credentialsShape,
    format: formatSchema,
    certificateParameters: DrivingLicenseParametersSchema.optional().describe(
      "Driving license parameters identifying the certificate."
    ),
  })
  .strict();

export const VehicleRegistrationInput = z
  .object({
    ...credentialsShape,
    format: formatSchema,
    certificateParameters: VehicleRegistrationParametersSchema.optional().describe(
      "Vehicle registration parameters identifying the certificate."
    ),
  })
  .strict();

export type DrivingLicenseInput = z.infer<typeof DrivingLicenseInput>;
export type VehicleRegistrationInput = z.infer<typeof VehicleRegistrationInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<CertificateResponse>;
}

interface CertificateEnvelope<TParameters> {
  apiKey: string;
  clientId: string;
  txnId: string;
  format: CertificateFormat;
  certificateParameters?: TParameters;
  consentArtifact?: ConsentArtifact;
}

function toParams<TParameters>(
  parsed: CertificateEnvelope<TParameters>
): { certificateParameters?: TParameters; consentArtifact?: ConsentArtifact; txnId: string; format: CertificateFormat } {
  const params: {
    txnId: string;
    format: CertificateFormat;
    certificateParameters?: TParameters;
    consentArtifact?: ConsentArtifact;
  } = { txnId: parsed.txnId, format: parsed.format };
  if (parsed.certificateParameters !== undefined) {
    params.certificateParameters = parsed.certificateParameters;
  }
  if (parsed.consentArtifact !== undefined) {
    params.consentArtifact = parsed.consentArtifact;
  }
  return params;
}

export function createDrivingLicenseTool(
  options: ClientOptions = {}
): McpTool<DrivingLicenseInput> {
  return {
    name: "get_driving_license",
    description:
      "Fetch the Assam Driving License certificate (PDF or XML) for a license holder using the license number, Aadhaar number, full name and date of birth.",
    method: "POST",
    path: "/drvlc/certificate",
    operationId: "drvlc",
    inputSchema: DrivingLicenseInput,
    handler: async (input: DrivingLicenseInput): Promise<CertificateResponse> => {
      const parsed = DrivingLicenseInput.parse(input);
      return new TransportasClient(options).fetchDrivingLicense(
        toParams(parsed),
        { apiKey: parsed.apiKey, clientId: parsed.clientId }
      );
    },
  };
}

export function createVehicleRegistrationTool(
  options: ClientOptions = {}
): McpTool<VehicleRegistrationInput> {
  return {
    name: "get_vehicle_registration",
    description:
      "Fetch the Assam Vehicle Registration Certificate (PDF or XML) for a vehicle using the registration number, chassis number, Aadhaar number and owner full name.",
    method: "POST",
    path: "/rvcer/certificate",
    operationId: "rvcer",
    inputSchema: VehicleRegistrationInput,
    handler: async (input: VehicleRegistrationInput): Promise<CertificateResponse> => {
      const parsed = VehicleRegistrationInput.parse(input);
      return new TransportasClient(options).fetchVehicleRegistration(
        toParams(parsed),
        { apiKey: parsed.apiKey, clientId: parsed.clientId }
      );
    },
  };
}

export const MCP_TOOLS = [
  createDrivingLicenseTool(),
  createVehicleRegistrationTool(),
] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
