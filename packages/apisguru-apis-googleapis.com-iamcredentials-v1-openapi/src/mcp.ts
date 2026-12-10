import { z } from "zod";
import {
  IamCredentialsClient,
  type ClientOptions,
  type GenerateAccessTokenResponse,
  type GenerateIdTokenResponse,
  type SignBlobResponse,
  type SignJwtResponse,
} from "./client.js";

/** Query parameters shared by every Google API v1 method. */
const googleQueryShape = {
  xgafv: z
    .enum(["1", "2"])
    .optional()
    .describe("V1 error format. Use \"1\" for the legacy error envelope or \"2\" for the current one."),
  accessToken: z.string().min(1).optional().describe("OAuth access token supplied as a query parameter."),
  alt: z
    .enum(["json", "media", "proto"])
    .optional()
    .describe("Data format for the response: json, media or proto."),
  callback: z.string().min(1).optional().describe("JSONP callback function name."),
  fields: z
    .string()
    .min(1)
    .optional()
    .describe("Selector specifying which fields to include in a partial response."),
  key: z
    .string()
    .min(1)
    .optional()
    .describe("API key identifying the project for quota and billing."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentation and line breaks."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque quota identifier for server-side applications, at most 40 characters."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media uploads."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media uploads."),
};

const resourceName = z
  .string()
  .min(1)
  .describe(
    "Required. Resource name of the service account in the format projects/-/serviceAccounts/{ACCOUNT_EMAIL_OR_UNIQUEID}. The - wildcard is required."
  );

const delegates = z
  .array(z.string().min(1))
  .optional()
  .describe("Sequence of service accounts forming a delegation chain, each as projects/-/serviceAccounts/{ACCOUNT}.");

export const GenerateAccessTokenInput = z
  .object({
    name: resourceName,
    ...googleQueryShape,
    body: z
      .object({
        delegates,
        lifetime: z
          .string()
          .min(1)
          .optional()
          .describe("Desired access token lifetime in seconds, expressed as a Google duration such as 3600s."),
        scope: z
          .array(z.string().min(1))
          .optional()
          .describe("Scopes to include in the OAuth 2.0 access token. At least one value is required."),
      })
      .strict()
      .optional()
      .describe("GenerateAccessTokenRequest payload."),
  })
  .strict();

export const GenerateIdTokenInput = z
  .object({
    name: resourceName,
    ...googleQueryShape,
    body: z
      .object({
        audience: z
          .string()
          .min(1)
          .describe("Required. Audience for the token, such as the API or account it grants access to."),
        delegates,
        includeEmail: z
          .boolean()
          .optional()
          .describe("Include the service account email claims (email and email_verified) in the token."),
      })
      .strict()
      .optional()
      .describe("GenerateIdTokenRequest payload."),
  })
  .strict();

export const SignBlobInput = z
  .object({
    name: resourceName,
    ...googleQueryShape,
    body: z
      .object({
        delegates,
        payload: z.string().min(1).describe("Required. The bytes to sign, base64 encoded."),
      })
      .strict()
      .optional()
      .describe("SignBlobRequest payload."),
  })
  .strict();

export const SignJwtInput = z
  .object({
    name: resourceName,
    ...googleQueryShape,
    body: z
      .object({
        delegates,
        payload: z
          .string()
          .min(1)
          .describe("Required. Serialized JSON JWT Claims Set to sign, for example {\"sub\":\"user@example.com\"}."),
      })
      .strict()
      .optional()
      .describe("SignJwtRequest payload."),
  })
  .strict();

export type GenerateAccessTokenInput = z.infer<typeof GenerateAccessTokenInput>;
export type GenerateIdTokenInput = z.infer<typeof GenerateIdTokenInput>;
export type SignBlobInput = z.infer<typeof SignBlobInput>;
export type SignJwtInput = z.infer<typeof SignJwtInput>;

export interface McpTool<TSchema extends z.ZodTypeAny, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: TSchema;
  readonly handler: (input: z.infer<TSchema>) => Promise<TOutput>;
}

export function createGenerateAccessTokenTool(
  options: ClientOptions = {}
): McpTool<typeof GenerateAccessTokenInput, GenerateAccessTokenResponse> {
  return {
    name: "generate_access_token",
    description:
      "Generates a short-lived OAuth 2.0 access token for a service account, optionally scoped and delegated.",
    method: "POST",
    path: "/v1/{name}:generateAccessToken",
    operationId: "iamcredentials.projects.serviceAccounts.generateAccessToken",
    inputSchema: GenerateAccessTokenInput,
    handler: async (input: GenerateAccessTokenInput): Promise<GenerateAccessTokenResponse> => {
      const parsed = GenerateAccessTokenInput.parse(input);
      const client = new IamCredentialsClient(options);
      return client.generateAccessToken(parsed);
    },
  };
}

export function createGenerateIdTokenTool(
  options: ClientOptions = {}
): McpTool<typeof GenerateIdTokenInput, GenerateIdTokenResponse> {
  return {
    name: "generate_id_token",
    description: "Generates an OpenID Connect ID token for a service account with a caller supplied audience.",
    method: "POST",
    path: "/v1/{name}:generateIdToken",
    operationId: "iamcredentials.projects.serviceAccounts.generateIdToken",
    inputSchema: GenerateIdTokenInput,
    handler: async (input: GenerateIdTokenInput): Promise<GenerateIdTokenResponse> => {
      const parsed = GenerateIdTokenInput.parse(input);
      const client = new IamCredentialsClient(options);
      return client.generateIdToken(parsed);
    },
  };
}

export function createSignBlobTool(
  options: ClientOptions = {}
): McpTool<typeof SignBlobInput, SignBlobResponse> {
  return {
    name: "sign_blob",
    description: "Signs a base64 encoded blob with a service account's system-managed private key.",
    method: "POST",
    path: "/v1/{name}:signBlob",
    operationId: "iamcredentials.projects.serviceAccounts.signBlob",
    inputSchema: SignBlobInput,
    handler: async (input: SignBlobInput): Promise<SignBlobResponse> => {
      const parsed = SignBlobInput.parse(input);
      const client = new IamCredentialsClient(options);
      return client.signBlob(parsed);
    },
  };
}

export function createSignJwtTool(
  options: ClientOptions = {}
): McpTool<typeof SignJwtInput, SignJwtResponse> {
  return {
    name: "sign_jwt",
    description: "Signs a serialized JSON JWT Claims Set with a service account's system-managed private key.",
    method: "POST",
    path: "/v1/{name}:signJwt",
    operationId: "iamcredentials.projects.serviceAccounts.signJwt",
    inputSchema: SignJwtInput,
    handler: async (input: SignJwtInput): Promise<SignJwtResponse> => {
      const parsed = SignJwtInput.parse(input);
      const client = new IamCredentialsClient(options);
      return client.signJwt(parsed);
    },
  };
}

export const MCP_TOOLS = [
  createGenerateAccessTokenTool(),
  createGenerateIdTokenTool(),
  createSignBlobTool(),
  createSignJwtTool(),
] as const;

export type IamCredentialsMcpTool = (typeof MCP_TOOLS)[number];

export function findTool(name: string): IamCredentialsMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
