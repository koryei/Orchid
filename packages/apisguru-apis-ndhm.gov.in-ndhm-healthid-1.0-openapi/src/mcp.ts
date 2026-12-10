import { z } from "zod";
import { ApiError, HealthIdClient, type CallOptions } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Health ID Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ndhm.gov.in-ndhm-healthid-1.0-openapi";
const SERVER_VERSION = "0.0.1";

/** How the SDK method is invoked: with a JSON body, a query value, or options only. */
type ArgKind = "body" | "query" | "options";

interface ToolSpec {
  readonly m: string;
  readonly p: string;
  readonly id: string;
  readonly sdk: string;
  readonly args: ArgKind;
  readonly summary: string;
}

const ENDPOINTS: readonly ToolSpec[] = [
  { m: "POST", p: "/v1/account/aadhaar/generateOTP", id: "generatereKycAadharOTPUsingPOST", sdk: "accountAadhaarGenerateOtp", args: "body", summary: "Generate Aadhaar OTP on registrered for link account with aadhar number" },
  { m: "POST", p: "/v1/account/aadhaar/verifyOTP", id: "verifyAadharOTPOnlyUsingPOST_1", sdk: "accountAadhaarVerifyOtp", args: "body", summary: "Verify Aadhaar OTP to complete KYC/re-KYC verification." },
  { m: "GET", p: "/v1/account/benefits", id: "getBenefitsUsingGET", sdk: "getBenefits", args: "options", summary: "Get List of Benefits associated with HealthID." },
  { m: "POST", p: "/v1/account/change/passwd/byAadhaar", id: "changePasswordViaAadharUsingPOST", sdk: "changePasswordByAadhaar", args: "body", summary: "Change password via Aadhar for heath id." },
  { m: "POST", p: "/v1/account/change/passwd/byMobile", id: "changePasswordViaMobileUsingPOST", sdk: "changePasswordByMobile", args: "body", summary: "Change password via mobile for heath id." },
  { m: "GET", p: "/v1/account/change/passwd/generateAadhaarOTP", id: "generateAadharOTPUsingGET", sdk: "changePasswordGenerateAadhaarOtp", args: "options", summary: "Generate Aadhaar OTP on registrered mobile number." },
  { m: "GET", p: "/v1/account/change/passwd/generateMobileOTP", id: "generateMobileOTPUsingGET", sdk: "changePasswordGenerateMobileOtp", args: "options", summary: "Generate Mobile OTP to start registration." },
  { m: "POST", p: "/v1/account/change/password", id: "changePasswordViaUsingPOST", sdk: "changePassword", args: "body", summary: "Change password via password for heath id." },
  { m: "GET", p: "/v1/account/getCard", id: "generateCardUsingGET", sdk: "getCard", args: "options", summary: "Generate Health ID card in PDF format" },
  { m: "GET", p: "/v1/account/getPngCard", id: "generatePngCardUsingGET", sdk: "getPngCard", args: "options", summary: "Generate Health ID card PNG" },
  { m: "GET", p: "/v1/account/getSvgCard", id: "generateSvgCardUsingGET", sdk: "getSvgCard", args: "options", summary: "Generate Health ID card SVG" },
  { m: "DELETE", p: "/v1/account/profile", id: "deleteAccountUsingDELETE", sdk: "deleteAccount", args: "options", summary: "Delete account" },
  { m: "GET", p: "/v1/account/profile", id: "getAccountInformationUsingGET", sdk: "getAccount", args: "options", summary: "Get account information." },
  { m: "POST", p: "/v1/account/profile", id: "updateAccountInformationUsingPOST", sdk: "updateAccount", args: "body", summary: "Update account information" },
  { m: "GET", p: "/v1/account/qrCode", id: "getQrCodeUsingGET", sdk: "getQrCode", args: "options", summary: "Get Quick Response code in PNG format for this account." },
  { m: "POST", p: "/v1/account/token", id: "validateTokenUsingPOST", sdk: "validateToken", args: "body", summary: "Validate auth token" },
  { m: "POST", p: "/v1/auth/authPassword", id: "authenticateWithPasswordUsingPOST", sdk: "authPassword", args: "body", summary: "Authenticate using Health ID number / Health ID and password" },
  { m: "POST", p: "/v1/auth/authWithMobile", id: "authenticateUserUsingPOST", sdk: "authWithMobile", args: "body", summary: "Authenticate request to generate Mobile OTP using Health ID number / Health ID" },
  { m: "POST", p: "/v1/auth/authWithMobileToken", id: "authWithMobileTokenUsingPOST", sdk: "authWithMobileToken", args: "body", summary: "Authenticate using verified Mobile Number and user data" },
  { m: "GET", p: "/v1/auth/cert", id: "certUsingGET", sdk: "getCert", args: "options", summary: "Auth token public key." },
  { m: "POST", p: "/v1/auth/confirmWithAadhaarBio", id: "confirmWithAadhaarBioUsingPOST", sdk: "confirmWithAadhaarBio", args: "body", summary: "Authentication with Aadhaar Biometric based auth transaction." },
  { m: "POST", p: "/v1/auth/confirmWithAadhaarOtp", id: "confirmWithAadhaarOtpUsingPOST", sdk: "confirmWithAadhaarOtp", args: "body", summary: "Authentication with Aadhaar OTP based auth transaction." },
  { m: "POST", p: "/v1/auth/confirmWithDemographics", id: "confirmWithDemographicsUsingPOST", sdk: "confirmWithDemographics", args: "body", summary: "Authenticate using demographic data of user." },
  { m: "POST", p: "/v1/auth/confirmWithMobileOTP", id: "confirmWithMobileUsingPOST", sdk: "confirmWithMobileOtp", args: "body", summary: "Authentication with Mobile OTP based auth transaction." },
  { m: "POST", p: "/v1/auth/confirmWithPassword", id: "authAccountPasswordRequestUsingPOST", sdk: "confirmWithPassword", args: "body", summary: "Authentication with PASSWORD based auth transaction." },
  { m: "POST", p: "/v1/auth/init", id: "initiateAuthUsingPOST", sdk: "initiateAuth", args: "body", summary: "Initiate authentication process for given Health ID" },
  { m: "POST", p: "/v1/auth/resendAuthOTP", id: "resendAuthMobileOTPUsingPOST", sdk: "resendAuthOtp", args: "body", summary: "Resend Aadhaar/Mobile OTP for Authentication Transaction." },
  { m: "POST", p: "/v1/forgot/healthId/aadhaar", id: "retrievalHealthIdByAadharUsingPOST", sdk: "forgotHealthIdByAadhaar", args: "body", summary: "Verify aadhar OTP sent as part of forgetHealth id." },
  { m: "POST", p: "/v1/forgot/healthId/aadhaar/generateOtp", id: "generateAadharOTPUsingPOST_1", sdk: "forgotHealthIdAadhaarGenerateOtp", args: "body", summary: "Generate Aadhaar OTP on registrered mobile number" },
  { m: "POST", p: "/v1/forgot/healthId/mobile", id: "retrievalHealthIdByMobileUsingPOST", sdk: "forgotHealthIdByMobile", args: "body", summary: "Verify Mobile OTP sent as part of forgetHealth id." },
  { m: "POST", p: "/v1/forgot/healthId/mobile/generateOtp", id: "generateMobileOTPUsingPOST", sdk: "forgotHealthIdMobileGenerateOtp", args: "body", summary: "Generate Mobile OTP to start registration transaction." },
  { m: "GET", p: "/v1/ha/lgd/districts", id: "getDistrictsInStateUsingGET", sdk: "getDistricts", args: "query", summary: "Get a list of districts in a given State as per LGD." },
  { m: "GET", p: "/v1/ha/lgd/states", id: "getStatesUsingGET", sdk: "getStates", args: "options", summary: "Get a list of states as per LGD." },
  { m: "DELETE", p: "/v1/ha/tags", id: "deleteTagUsingDELETE", sdk: "deleteTag", args: "body", summary: "Delete tag against HealthId." },
  { m: "GET", p: "/v1/ha/tags", id: "getTagsUsingGET", sdk: "getTags", args: "options", summary: "Get list of Tags against HealthID." },
  { m: "POST", p: "/v1/ha/tags", id: "addTagUsingPOST", sdk: "addTag", args: "body", summary: "Add tag against HealthId." },
  { m: "POST", p: "/v1/health/facility/authenticate", id: "authenticateHealthFacilityUsingPOST", sdk: "authenticateHealthFacility", args: "body", summary: "Generate token for heath facility id." },
  { m: "POST", p: "/v1/health/facility/change/password", id: "changePasswordUsingPOST", sdk: "changeHealthFacilityPassword", args: "body", summary: "Change password for heath facility id." },
  { m: "POST", p: "/v1/health/facility/createHealthIdWithPreVerified", id: "createAadhaarAccountUsingPOST_1", sdk: "createHealthIdWithPreVerified", args: "body", summary: "Create Health ID for a health facility from pre-verified Aadhaar." },
  { m: "POST", p: "/v1/health/facility/generate/password", id: "generatePasswordUsingPOST", sdk: "generateHealthFacilityPassword", args: "body", summary: "Generates password for heath facility id." },
  { m: "POST", p: "/v1/health/facility/generateOtp", id: "generateFacilityOTPUsingPOST", sdk: "generateHealthFacilityOtp", args: "body", summary: "Generate health facility OTP on registrered mobile number" },
  { m: "GET", p: "/v1/health/facility/getSvgCard", id: "generateSvgCardUsingGET_1", sdk: "getHealthFacilitySvgCard", args: "options", summary: "Generate the Health ID SVG card for a health facility." },
  { m: "POST", p: "/v1/health/facility/reset/password", id: "resetPasswordUsingPOST", sdk: "resetHealthFacilityPassword", args: "body", summary: "Reset password for heath facility id." },
  { m: "POST", p: "/v1/hid/benefit/aadhaar/generateOtp", id: "generateAadharOTPUsingPOST_2", sdk: "benefitAadhaarGenerateOtp", args: "body", summary: "Generate Aadhaar OTP on registrered mobile number" },
  { m: "POST", p: "/v1/hid/benefit/aadhaar/verifyAadharOtp", id: "verifyAadharOtpUsingPOST", sdk: "benefitAadhaarVerifyOtp", args: "body", summary: "Create health id using Aadhaar Number OTP." },
  { m: "POST", p: "/v1/hid/benefit/aadhaar/verifyBio", id: "verifyBioUsingPOST", sdk: "benefitAadhaarVerifyBio", args: "body", summary: "Create health id using Biometric Authentication." },
  { m: "POST", p: "/v1/hid/benefit/createHealthId/demo/auth", id: "createHealthIdByDemoAuthUsingPOST", sdk: "benefitCreateHealthIdDemoAuth", args: "body", summary: "Create health id using Aadhaar Demo Auth." },
  { m: "POST", p: "/v1/hid/benefit/delink", id: "delinkHidBenefitUsingPOST", sdk: "benefitDelink", args: "body", summary: "De-Linked with hid." },
  { m: "POST", p: "/v1/hid/benefit/link", id: "linkHidBenefitUsingPOST", sdk: "benefitLink", args: "body", summary: "Linked with hid." },
  { m: "POST", p: "/v1/hid/benefit/mobile/createHealthId", id: "createHealthIdByMobileUsingPOST", sdk: "benefitMobileCreateHealthId", args: "body", summary: "Create health id using mobile Authentication." },
  { m: "POST", p: "/v1/hid/benefit/mobile/generateOtp", id: "generateMobileOtpUsingPOST", sdk: "benefitMobileGenerateOtp", args: "body", summary: "Generate mobile OTP on registrered mobile number" },
  { m: "POST", p: "/v1/hid/benefit/notify/benefit", id: "notifyBenefitUsingPOST", sdk: "benefitNotify", args: "body", summary: "Create health id using notify Benefit." },
  { m: "POST", p: "/v1/hid/benefit/search/aadhaar", id: "findByAadharUsingPOST", sdk: "benefitSearchAadhaar", args: "body", summary: "Search health id number using aadhar or aadhar token." },
  { m: "POST", p: "/v1/hid/benefit/search/healthIdNumber", id: "findByHealthIdUsingPOST", sdk: "benefitSearchHealthIdNumber", args: "body", summary: "Search benefit using health id number." },
  { m: "POST", p: "/v1/hid/benefit/update/mobile", id: "updateMobileInformationUsingPOST", sdk: "benefitUpdateMobile", args: "body", summary: "Update mobile number for account." },
  { m: "POST", p: "/v1/hid/benefit/update/profile", id: "updateAccountInformationUsingPOST_1", sdk: "benefitUpdateProfile", args: "body", summary: "Update account information" },
  { m: "POST", p: "/v1/hid/benefit/update/status", id: "updateStatusUsingPOST", sdk: "benefitUpdateStatus", args: "body", summary: "Update health id status." },
  { m: "POST", p: "/v1/registration/aadhaar/createHealthIdWithAadhaarOtp", id: "verifyAadharOTPUsingPOST", sdk: "registrationCreateHealthIdWithAadhaarOtp", args: "body", summary: "Verify Aadhaar OTP on registrered mobile number to create Health ID." },
  { m: "POST", p: "/v1/registration/aadhaar/createHealthIdWithPreVerified", id: "createAadhaarAccountUsingPOST", sdk: "registrationCreateHealthIdWithPreVerified", args: "body", summary: "Create Health ID using pre-verified Aadhaar & Mobile." },
  { m: "POST", p: "/v1/registration/aadhaar/generateMobileOTP", id: "generateMobileOTPForTxnUsingPOST", sdk: "registrationGenerateMobileOtp", args: "body", summary: "Generate Mobile OTP for verification." },
  { m: "POST", p: "/v1/registration/aadhaar/generateOtp", id: "generateAadharOTPUsingPOST", sdk: "registrationGenerateOtp", args: "body", summary: "Generate Aadhaar OTP on registrered mobile number" },
  { m: "POST", p: "/v1/registration/aadhaar/resendAadhaarOtp", id: "resendAadharOTPUsingPOST", sdk: "registrationResendAadhaarOtp", args: "body", summary: "Resend Aadhaar OTP on registrered mobile number to create Health ID." },
  { m: "POST", p: "/v1/registration/aadhaar/search/aadhar", id: "getHealthIdNumbersByAadharUsingPOST", sdk: "registrationSearchAadhaar", args: "body", summary: "Search health id number using aadhar." },
  { m: "POST", p: "/v1/registration/aadhaar/verifyBio", id: "verifyAadharBioUsingPOST", sdk: "registrationVerifyBio", args: "body", summary: "Verify Aadhaar using biometrics." },
  { m: "POST", p: "/v1/registration/aadhaar/verifyMobileOTP", id: "verifyMobileOTPForTxnUsingPOST", sdk: "registrationVerifyMobileOtp", args: "body", summary: "Verify Mobile OTP in an existing transaction." },
  { m: "POST", p: "/v1/registration/aadhaar/verifyOTP", id: "verifyAadharOTPOnlyUsingPOST", sdk: "registrationVerifyOtp", args: "body", summary: "Verify Aadhaar OTP and continue for mobile verification." },
  { m: "POST", p: "/v1/registration/mobile/createHealthId", id: "verifyUserViaMobileUsingPOST", sdk: "mobileCreateHealthId", args: "body", summary: "Create Health ID with verified mobile token" },
  { m: "POST", p: "/v1/registration/mobile/generateOtp", id: "generateMobileOTPUsingPOST_1", sdk: "mobileGenerateOtp", args: "body", summary: "Generate Mobile OTP to start registration" },
  { m: "POST", p: "/v1/registration/mobile/resendOtp", id: "resentOtpUsingPOST", sdk: "mobileResendOtp", args: "body", summary: "Resend Mobile OTP for Health ID registration" },
  { m: "POST", p: "/v1/registration/mobile/verifyOtp", id: "verifyMobileOTPUsingPOST", sdk: "mobileVerifyOtp", args: "body", summary: "Verify Mobile OTP sent as part of registration transaction." },
  { m: "POST", p: "/v1/search/existsByHealthId", id: "searchUserByUseridUsingPOST", sdk: "existsByHealthId", args: "body", summary: "Search a user by Health IDs." },
  { m: "POST", p: "/v1/search/searchByHealthId", id: "searchUserByAccountUsingPOST", sdk: "searchByHealthId", args: "body", summary: "Search a user by Health ID Number." },
  { m: "POST", p: "/v1/search/searchByMobile", id: "searchUserByMobileUsingPOST", sdk: "searchByMobile", args: "body", summary: "Search users with a mobile number." },
];

/** Parsed shape shared by every tool input schema. */
interface ToolInput {
  readonly token?: string;
  readonly acceptLanguage?: string;
  readonly healthId?: string;
  readonly stateCode?: string;
  readonly body?: Record<string, unknown>;
}

function toSnakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function toolName(spec: ToolSpec): string {
  return `${toSnakeCase(spec.sdk)}_${spec.m.toLowerCase()}`;
}

function schemaFor(spec: ToolSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {
    token: z.string().min(1).optional().describe("Auth token sent as the X-Token header"),
    acceptLanguage: z.string().min(1).optional().describe("Accept-Language header, defaults to en-US"),
    healthId: z.string().min(1).optional().describe("Health-ID header value, e.g. demo@ndhm"),
  };
  if (spec.args === "body") {
    shape.body = z.record(z.string(), z.unknown()).describe(`JSON request body for ${spec.m} ${spec.p}`);
  }
  if (spec.args === "query") {
    shape.stateCode = z.string().min(1).describe("LGD state code used as the stateCode query parameter");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/**
 * Invoke a typed SDK method by name. The dispatcher keeps the MCP catalogue in
 * lockstep with the SDK surface without duplicating per-endpoint plumbing.
 */
function invoke(client: HealthIdClient, method: string, args: readonly unknown[]): Promise<unknown> {
  const surface = client as unknown as Record<string, ((...rest: unknown[]) => Promise<unknown>) | undefined>;
  const fn = surface[method];
  if (typeof fn !== "function") {
    return Promise.reject(new Error(`Unknown SDK method: ${method}`));
  }
  return fn.apply(client, [...args]);
}

function buildTool(client: HealthIdClient, spec: ToolSpec): McpTool {
  const inputSchema = schemaFor(spec);
  return {
    name: toolName(spec),
    description: `${spec.summary} (${spec.m} ${spec.p})`,
    method: spec.m,
    path: spec.p,
    operationId: spec.id,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const value = parsed.data as ToolInput;
      const options: CallOptions = {
        token: value.token,
        acceptLanguage: value.acceptLanguage,
        healthId: value.healthId,
      };
      const args: unknown[] =
        spec.args === "body" ? [value.body, options] : spec.args === "query" ? [value.stateCode, options] : [options];
      try {
        return textResult(await invoke(client, spec.sdk, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: HealthIdClient): readonly McpTool[] {
  return ENDPOINTS.map((spec) => buildTool(client, spec));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HealthIdClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HealthIdClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HealthIdClient());
