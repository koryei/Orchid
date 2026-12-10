import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizeQuery,
  type BinaryResponse,
  type DeviceCodeRequest,
  type DocTypeRequest,
  type IssuersRequest,
  type PullDocumentRequest,
  type PushUriRequest,
  type RevokeTokenRequest,
  type SearchParametersRequest,
  type SignUpRequest,
  type StatisticsRequest,
  type UploadFileRequest,
  type VerifyAccountRequest,
  type VerifyOtpRequest,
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

/** Semantic MCP server exposing every operation of the Authorized Partner API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-digitallocker.gov.in-authpartner-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const hmacSchema = z
  .string()
  .min(1)
  .describe("SHA-256 HMAC of client secret, client id and timestamp, Base64 encoded.");
const tsSchema = z
  .string()
  .min(1)
  .describe("UNIX timestamp in the IST timezone, seconds, at most 30 minutes old.");
const clientIdSchema = z.string().min(1).describe("Client id issued on the Partners Portal.");

const pushUriSchema = z
  .object({
    action: z.string().min(1).optional().describe("A to add, U to update and D to delete the URI."),
    clientid: clientIdSchema.optional(),
    digilockerid: z.number().int().optional().describe("DigiLocker id of the account holder."),
    docid: z.string().min(1).optional().describe("Unique document number within the document type."),
    hmac: hmacSchema.optional(),
    issuedate: z.string().min(1).optional().describe("Issue date of the document in DDMMYYYY format."),
    ts: tsSchema.optional(),
    uri: z.string().min(1).optional().describe("Unique identifier of the document."),
    validfrom: z.number().int().optional().describe("Date from which the document is valid, DDMMYYYY."),
    validto: z.string().min(1).optional().describe("Expiry date of the document in DDMMYYYY format."),
  })
  .strict();

const verifyAccountSchema = z
  .object({
    clientid: clientIdSchema.optional(),
    hmac: hmacSchema.optional(),
    mobile: z.number().int().optional().describe("Mobile number of the user."),
    ts: tsSchema.optional(),
    uid: z.number().int().optional().describe("Aadhaar number of the user."),
  })
  .strict();

const authorizeSchema = z
  .object({
    client_id: clientIdSchema.optional(),
    response_type: z.string().min(1).describe("Grant type requested, either token or code."),
    redirect_uri: z.string().min(1).describe("URI the user is redirected to after authorization."),
    state: z.string().min(1).describe("Application specific data echoed back on redirect."),
    Code_challenge: z
      .string()
      .min(1)
      .optional()
      .describe("Base64URL without padding of the SHA256 hash of the code verifier."),
    Code_challenge_method: z.string().min(1).optional().describe("Only S256 is supported."),
    dl_flow: z.string().min(1).optional().describe("Set to signup to start the sign-up flow."),
    Verified_mobile: z.number().int().optional().describe("Verified mobile number for the sign-up flow."),
  })
  .strict();

const deviceCodeSchema = z
  .object({
    client_id: clientIdSchema.optional(),
    dl_mobile: z.number().int().optional().describe("Mobile number of the user."),
    dl_username: z.string().min(1).optional().describe("DigiLocker username of the user."),
    response_type: z.string().min(1).optional().describe("Must be set to device_code."),
  })
  .strict();

const uploadFileSchema = z
  .object({
    content: z.string().min(1).describe("File content as UTF-8 text (JPG, JPEG, PNG or PDF payloads)."),
    contentType: z.string().min(1).describe("Mime type of the file, e.g. application/pdf."),
    path: z.string().min(1).optional().describe("Destination path including the file name."),
    hmac: z.string().min(1).optional().describe("Base64 HMAC-SHA256 of the file content."),
  })
  .strict();

const uriPathSchema = z
  .object({ uri: z.string().min(1).describe("Unique identifier of the document.") })
  .strict();

const idPathSchema = z
  .object({ id: z.string().min(1).describe("Id of the folder to list.") })
  .strict();

const docTypeSchema = z
  .object({
    clientid: clientIdSchema.optional(),
    hmac: hmacSchema.optional(),
    orgid: z.string().min(1).optional().describe("Organization id of the issuer."),
    ts: tsSchema.optional(),
  })
  .strict();

const issuersSchema = z
  .object({
    clientid: clientIdSchema.optional(),
    hmac: hmacSchema.optional(),
    ts: tsSchema.optional(),
  })
  .strict();

const searchParametersSchema = z
  .object({
    clientid: clientIdSchema.optional(),
    doctype: z.string().min(1).optional().describe("5 character document type provided by DigiLocker."),
    hmac: hmacSchema.optional(),
    orgid: z.string().min(1).optional().describe("Organization id of the issuer."),
    ts: tsSchema.optional(),
  })
  .strict();

const pullDocumentSchema = z
  .object({
    chasis_no: z.string().min(1).optional().describe("Extra search parameter listed by the parameters API."),
    consent: z.string().min(1).optional().describe("User consent indicator, Y or N."),
    doctype: z.string().min(1).optional().describe("5 character document type provided by DigiLocker."),
    orgid: z.string().min(1).optional().describe("Organization id of the issuer."),
    reg_no: z.string().min(1).optional().describe("Extra search parameter listed by the parameters API."),
  })
  .strict();

const revokeSchema = z
  .object({
    token: z.string().min(1).describe("Token that needs to be revoked."),
    token_type_hint: z
      .enum(["refresh_token", "access_token"])
      .optional()
      .describe("Type of the token being revoked."),
  })
  .strict();

const accessTokenSchema = z
  .object({
    grant_type: z
      .string()
      .min(1)
      .describe("authorization_code, refresh_token or urn:ietf:params:oauth:grant-type:device_code."),
    client_id: clientIdSchema.optional(),
    client_secret: z.string().min(1).optional().describe("Client secret issued on the Partners Portal."),
    code: z.string().min(1).optional().describe("Authorization code returned by the authorize endpoint."),
    code_verifier: z.string().min(1).optional().describe("Original code verifier of the PKCE challenge."),
    redirect_uri: z.string().min(1).optional().describe("Redirect URI used for the authorization request."),
    device_code: z.string().min(1).optional().describe("Device verification code."),
    dl_otp: z.string().min(1).optional().describe("OTP collected from the user."),
    refresh_token: z.string().min(1).optional().describe("Refresh token of a previous grant."),
  })
  .strict();

const emptySchema = z.object({}).strict();

const verifyOtpSchema = z
  .object({
    clientid: clientIdSchema.optional(),
    hmac: hmacSchema.optional(),
    mobile: z.number().int().optional().describe("Mobile number of the user."),
    otp: z.number().int().optional().describe("OTP provided by the user."),
    ts: tsSchema.optional(),
  })
  .strict();

const signUpSchema = z
  .object({
    clientid: clientIdSchema.optional(),
    consent: z.string().min(1).optional().describe("User consent indicator, Y or N."),
    demoauth: z
      .string()
      .min(1)
      .optional()
      .describe("Y requires successful Aadhaar demographic authentication, N creates a basic account."),
    dob: z.number().int().optional().describe("Date of birth in DDMMYYYY format."),
    gender: z.enum(["M", "F", "T"]).optional().describe("Gender as mentioned in Aadhaar."),
    hmac: hmacSchema.optional(),
    mobile: z.number().int().optional().describe("Mobile number of the user."),
    name: z.string().min(1).optional().describe("Name of the user as mentioned in Aadhaar."),
    ts: tsSchema.optional(),
    uid: z.number().int().optional().describe("Aadhaar number of the user."),
    verification: z.string().min(1).optional().describe("Y to validate the mobile number with an OTP."),
  })
  .strict();

const statisticsSchema = issuersSchema;

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

function serializeBinary(payload: BinaryResponse): Record<string, unknown> {
  return {
    contentType: payload.contentType,
    byteLength: payload.bytes.byteLength,
    encoding: "base64",
    data: toBase64(payload.bytes),
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "push_uri",
      description: "Push, update or delete a document URI in a DigiLocker account (POST /account/1/pushuri).",
      method: "POST",
      path: "/account/1/pushuri",
      operationId: "Push URI to Account id",
      inputSchema: pushUriSchema,
      handler: (input) =>
        run(pushUriSchema, input, (parsed) => client.pushUri(parsed as PushUriRequest)),
    },
    {
      name: "verify_account",
      description: "Check whether a mobile or Aadhaar number is registered with DigiLocker (POST /account/2/verify).",
      method: "POST",
      path: "/account/2/verify",
      operationId: "Verify Account id",
      inputSchema: verifyAccountSchema,
      handler: (input) =>
        run(verifyAccountSchema, input, (parsed) => client.verifyAccount(parsed as VerifyAccountRequest)),
    },
    {
      name: "get_authorization_code",
      description: "Start the OAuth 2.0 authorization flow and obtain a code (GET /oauth2/1/authorize).",
      method: "GET",
      path: "/oauth2/1/authorize",
      operationId: "Get Authorization Code id",
      inputSchema: authorizeSchema,
      handler: (input) =>
        run(authorizeSchema, input, (parsed) => client.getAuthorizationCode(parsed as AuthorizeQuery)),
    },
    {
      name: "get_device_code",
      description: "Request a device code for limited input devices (POST /oauth2/1/code).",
      method: "POST",
      path: "/oauth2/1/code",
      operationId: "Get Device Code id",
      inputSchema: deviceCodeSchema,
      handler: (input) =>
        run(deviceCodeSchema, input, (parsed) => client.getDeviceCode(parsed as DeviceCodeRequest)),
    },
    {
      name: "upload_file",
      description: "Upload a file to the uploaded documents of a locker (POST /oauth2/1/file/upload).",
      method: "POST",
      path: "/oauth2/1/file/upload",
      operationId: "Upload File to Locker id",
      inputSchema: uploadFileSchema,
      handler: (input) =>
        run(uploadFileSchema, input, (parsed) => {
          const request: UploadFileRequest = { file: parsed.content, contentType: parsed.contentType };
          if (parsed.path !== undefined) {
            request.path = parsed.path;
          }
          if (parsed.hmac !== undefined) {
            request.hmac = parsed.hmac;
          }
          return client.uploadFile(request);
        }),
    },
    {
      name: "get_file",
      description: "Download a file (issued or uploaded) by URI (GET /oauth2/1/file/{uri}).",
      method: "GET",
      path: "/oauth2/1/file/{uri}",
      operationId: "Get File from URI id",
      inputSchema: uriPathSchema,
      handler: (input) =>
        run(uriPathSchema, input, async (parsed) => serializeBinary(await client.getFile(parsed.uri))),
    },
    {
      name: "list_files",
      description: "List the root folder of self uploaded documents (GET /oauth2/1/files/).",
      method: "GET",
      path: "/oauth2/1/files/",
      operationId: "Get List of Self Uploaded Documents",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.listFiles()),
    },
    {
      name: "list_issued_documents",
      description: "List the issued documents of the account, version 1 (GET /oauth2/1/files/issued).",
      method: "GET",
      path: "/oauth2/1/files/issued",
      operationId: "Get List of issued Documents Version1 id",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.listIssuedDocuments()),
    },
    {
      name: "list_files_by_id",
      description: "List the content of a locker folder by id (GET /oauth2/1/files/{id}).",
      method: "GET",
      path: "/oauth2/1/files/{id}",
      operationId: "Get List of Self Uploaded Documents id",
      inputSchema: idPathSchema,
      handler: (input) => run(idPathSchema, input, (parsed) => client.listFilesById(parsed.id)),
    },
    {
      name: "list_issuer_documents",
      description: "List the document types provided by an issuer (POST /oauth2/1/pull/doctype).",
      method: "POST",
      path: "/oauth2/1/pull/doctype",
      operationId: "Get List of Documents Provided by an Issuer id",
      inputSchema: docTypeSchema,
      handler: (input) =>
        run(docTypeSchema, input, (parsed) => client.listIssuerDocuments(parsed as DocTypeRequest)),
    },
    {
      name: "list_issuers",
      description: "List the issuers registered with DigiLocker (POST /oauth2/1/pull/issuers).",
      method: "POST",
      path: "/oauth2/1/pull/issuers",
      operationId: "Get List of Issuers id",
      inputSchema: issuersSchema,
      handler: (input) =>
        run(issuersSchema, input, (parsed) => client.listIssuers(parsed as IssuersRequest)),
    },
    {
      name: "get_search_parameters",
      description: "Get the search parameters of a document type (POST /oauth2/1/pull/parameters).",
      method: "POST",
      path: "/oauth2/1/pull/parameters",
      operationId: "Get Search Parameters for a Document id",
      inputSchema: searchParametersSchema,
      handler: (input) =>
        run(searchParametersSchema, input, (parsed) =>
          client.getSearchParameters(parsed as SearchParametersRequest)
        ),
    },
    {
      name: "pull_document",
      description: "Pull a document from the issuer repository into the account (POST /oauth2/1/pull/pulldocument).",
      method: "POST",
      path: "/oauth2/1/pull/pulldocument",
      operationId: "Pull Document id",
      inputSchema: pullDocumentSchema,
      handler: (input) =>
        run(pullDocumentSchema, input, (parsed) => client.pullDocument(parsed as PullDocumentRequest)),
    },
    {
      name: "revoke_token",
      description: "Revoke a previously obtained access or refresh token (POST /oauth2/1/revoke).",
      method: "POST",
      path: "/oauth2/1/revoke",
      operationId: "get token revocation id",
      inputSchema: revokeSchema,
      handler: (input) =>
        run(revokeSchema, input, async (parsed) => {
          await client.revokeToken(parsed as RevokeTokenRequest);
          return { revoked: true };
        }),
    },
    {
      name: "get_access_token",
      description: "Exchange a code, device code or refresh token for an access token (POST /oauth2/1/token).",
      method: "POST",
      path: "/oauth2/1/token",
      operationId: "getaccesstoken id",
      inputSchema: accessTokenSchema,
      handler: (input) => run(accessTokenSchema, input, (parsed) => client.getAccessToken(parsed)),
    },
    {
      name: "get_user_details",
      description: "Get the DigiLocker id, name, date of birth and gender of the account holder (GET /oauth2/1/user).",
      method: "GET",
      path: "/oauth2/1/user",
      operationId: "Account Detail API id",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getUserDetails()),
    },
    {
      name: "get_xml",
      description: "Get certificate data in machine readable XML for a URI (GET /oauth2/1/xml/{uri}).",
      method: "GET",
      path: "/oauth2/1/xml/{uri}",
      operationId: "Get Certificate Data in XML Format from URI id",
      inputSchema: uriPathSchema,
      handler: (input) => run(uriPathSchema, input, (parsed) => client.getXml(parsed.uri)),
    },
    {
      name: "list_issued_documents_v2",
      description: "List the issued documents of the account, version 2 (GET /oauth2/2/files/issued).",
      method: "GET",
      path: "/oauth2/2/files/issued",
      operationId: "Get List of issued Documents id",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.listIssuedDocumentsV2()),
    },
    {
      name: "get_eaadhaar_xml",
      description: "Get the e-Aadhaar data in XML format for the account (GET /oauth2/2/xml/eaadhaar).",
      method: "GET",
      path: "/oauth2/2/xml/eaadhaar",
      operationId: "Get e-Aadhaar Data in XML Format id",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getEaadhaarXml()),
    },
    {
      name: "verify_otp",
      description: "Verify the OTP sent during the DigiLocker sign-up flow (POST /signup/1/demoauthverify).",
      method: "POST",
      path: "/signup/1/demoauthverify",
      operationId: "Verify OTP id",
      inputSchema: verifyOtpSchema,
      handler: (input) =>
        run(verifyOtpSchema, input, (parsed) => client.verifyOtp(parsed as VerifyOtpRequest)),
    },
    {
      name: "sign_up",
      description: "Create a DigiLocker account with Aadhaar demographic authentication (POST /signup/2/demoauth).",
      method: "POST",
      path: "/signup/2/demoauth",
      operationId: "SIGN UP id",
      inputSchema: signUpSchema,
      handler: (input) => run(signUpSchema, input, (parsed) => client.signUp(parsed as SignUpRequest)),
    },
    {
      name: "get_statistics",
      description: "Get DigiLocker statistics for users, documents, issuers and requesters (POST /statistics/1/counts).",
      method: "POST",
      path: "/statistics/1/counts",
      operationId: "Get Statistics id",
      inputSchema: statisticsSchema,
      handler: (input) =>
        run(statisticsSchema, input, (parsed) => client.getStatistics(parsed as StatisticsRequest)),
    },
  ];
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
