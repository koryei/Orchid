import { z } from "zod";
import { IdentityToolkitClient } from "./client.js";
import type { ClientOptions, QueryOptions } from "./types.js";
import type {
  CreateAuthUriResponse,
  DeleteAccountResponse,
  DownloadAccountResponse,
  EmailLinkSigninResponse,
  GetAccountInfoResponse,
  GetOobConfirmationCodeResponse,
  GetProjectConfigResponse,
  GetPublicKeysResponse,
  GetRecaptchaParamResponse,
  ResetPasswordResponse,
  SendVerificationCodeResponse,
  SetAccountInfoResponse,
  SetProjectConfigResponse,
  SignOutUserResponse,
  SignupNewUserResponse,
  UploadAccountResponse,
  VerifyAssertionResponse,
  VerifyCustomTokenResponse,
  VerifyPasswordResponse,
  VerifyPhoneNumberResponse,
} from "./types.js";

const commonQuery = {
  alt: z.literal("json").optional().describe("Data format for the response."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key identifying the calling project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Opaque string identifying a user for quota purposes."),
  userIp: z.string().min(1).optional().describe("Deprecated legacy IP address of the calling user."),
};

const stringList = z.array(z.string());

const emailTemplateShape = {
  body: z.string().optional(),
  format: z.string().optional(),
  from: z.string().optional(),
  fromDisplayName: z.string().optional(),
  replyTo: z.string().optional(),
  subject: z.string().optional(),
};

const idpConfigShape = {
  clientId: z.string().optional(),
  enabled: z.boolean().optional(),
  experimentPercent: z.number().int().optional(),
  provider: z.string().optional(),
  secret: z.string().optional(),
  whitelistedAudiences: stringList.optional(),
};

const providerUserInfoShape = {
  displayName: z.string().optional(),
  email: z.string().optional(),
  federatedId: z.string().optional(),
  phoneNumber: z.string().optional(),
  photoUrl: z.string().optional(),
  providerId: z.string().optional(),
  rawId: z.string().optional(),
  screenName: z.string().optional(),
};

const userInfoShape = {
  createdAt: z.string().optional(),
  customAttributes: z.string().optional(),
  customAuth: z.boolean().optional(),
  disabled: z.boolean().optional(),
  displayName: z.string().optional(),
  email: z.string().optional(),
  emailVerified: z.boolean().optional(),
  lastLoginAt: z.string().optional(),
  localId: z.string().optional(),
  passwordHash: z.string().optional(),
  passwordUpdatedAt: z.number().optional(),
  phoneNumber: z.string().optional(),
  photoUrl: z.string().optional(),
  providerUserInfo: z.array(z.object(providerUserInfoShape).strict()).optional(),
  rawPassword: z.string().optional(),
  salt: z.string().optional(),
  screenName: z.string().optional(),
  validSince: z.string().optional(),
  version: z.number().int().optional(),
};

const EmailTemplateInput = z.object(emailTemplateShape).strict();
const IdpConfigInput = z.object(idpConfigShape).strict();
const UserInfoInput = z.object(userInfoShape).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function toQuery(input: QueryOptions): QueryOptions {
  const query: QueryOptions = {};
  if (input.alt !== undefined) query.alt = input.alt;
  if (input.fields !== undefined) query.fields = input.fields;
  if (input.key !== undefined) query.key = input.key;
  if (input.oauthToken !== undefined) query.oauthToken = input.oauthToken;
  if (input.prettyPrint !== undefined) query.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) query.quotaUser = input.quotaUser;
  if (input.userIp !== undefined) query.userIp = input.userIp;
  return query;
}

function splitQuery<TInput extends QueryOptions>(
  input: TInput
): { query: QueryOptions; bodyPart: Record<string, unknown> } {
  const query = toQuery(input);
  const bodyPart: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key in commonQuery || value === undefined) continue;
    bodyPart[key] = value;
  }
  return { query, bodyPart };
}

export const CreateAuthUriInput = z
  .object({
    appId: z.string().optional().describe("App ID of the mobile app."),
    authFlowType: z.string().optional().describe("Explicit auth flow type, for example CODE_FLOW."),
    clientId: z.string().optional().describe("Relying party OAuth client ID."),
    context: z.string().optional().describe("Opaque client context value."),
    continueUri: z.string().optional().describe("URI the IdP redirects to after federated login."),
    customParameter: z.record(z.string()).optional().describe("Custom query parameters for the auth URL."),
    hostedDomain: z.string().optional().describe("Hosted domain restricting sign-in."),
    identifier: z.string().optional().describe("Email or federated ID of the user."),
    oauthConsumerKey: z.string().optional().describe("Consumer key for OpenId OAuth extension."),
    oauthScope: z.string().optional().describe("Additional OAuth scopes to request."),
    openidRealm: z.string().optional().describe("Realm for the OpenID protocol."),
    otaApp: z.string().optional().describe("Native app package for OTA installation."),
    providerId: z.string().optional().describe("IdP identifier or short domain name."),
    sessionId: z.string().optional().describe("Session ID passed by the client."),
    tenantId: z.string().optional().describe("Tenant ID for multi-tenant projects."),
    tenantProjectNumber: z.string().optional().describe("Tenant project number used for IDP discovery."),
    ...commonQuery,
  })
  .strict();

export const DeleteAccountInput = z
  .object({
    delegatedProjectNumber: z.string().optional().describe("Delegated GCP project number."),
    idToken: z.string().optional().describe("Authenticated user token."),
    localId: z.string().optional().describe("Local ID of the user to delete."),
    ...commonQuery,
  })
  .strict();

export const DownloadAccountInput = z
  .object({
    delegatedProjectNumber: z.string().optional().describe("Delegated GCP project number."),
    maxResults: z.number().int().optional().describe("Maximum number of accounts to return."),
    nextPageToken: z.string().optional().describe("Token for the next page of results."),
    targetProjectId: z.string().optional().describe("Project ID to operate on."),
    ...commonQuery,
  })
  .strict();

export const EmailLinkSigninInput = z
  .object({
    email: z.string().optional().describe("Email address of the user."),
    idToken: z.string().optional().describe("Token for the linking flow."),
    oobCode: z.string().optional().describe("The email action confirmation code."),
    ...commonQuery,
  })
  .strict();

export const GetAccountInfoInput = z
  .object({
    delegatedProjectNumber: z.string().optional().describe("Delegated GCP project number."),
    email: stringList.optional().describe("Emails of the users to look up."),
    idToken: z.string().optional().describe("Authenticated user token."),
    localId: stringList.optional().describe("Local IDs of the users to look up."),
    phoneNumber: stringList.optional().describe("Phone numbers of the users to look up."),
    ...commonQuery,
  })
  .strict();

export const GetOobConfirmationCodeInput = z
  .object({
    androidInstallApp: z.boolean().optional().describe("Install the Android app when opening the link."),
    androidMinimumVersion: z.string().optional().describe("Minimum supported Android app version."),
    androidPackageName: z.string().optional().describe("Android package name handling the action code."),
    canHandleCodeInApp: z.boolean().optional().describe("Whether the app handles the code without the web."),
    captchaResp: z.string().optional().describe("Recaptcha response from the user."),
    challenge: z.string().optional().describe("Recaptcha challenge presented to the user."),
    continueUrl: z.string().optional().describe("URL to continue to in the Gitkit app."),
    email: z.string().optional().describe("Email of the user."),
    iOSAppStoreId: z.string().optional().describe("iOS app store ID."),
    iOSBundleId: z.string().optional().describe("iOS bundle ID handling the action code."),
    idToken: z.string().optional().describe("User token used for email change."),
    kind: z.string().optional().describe("Fixed string identitytoolkit#relyingparty."),
    newEmail: z.string().optional().describe("New email when the code is for an email change."),
    requestType: z.string().optional().describe("The request type, for example PASSWORD_RESET."),
    ...commonQuery,
  })
  .strict();

export const GetProjectConfigInput = z
  .object({
    delegatedProjectNumber: z.string().optional().describe("Delegated GCP project number of the request."),
    projectNumber: z.string().optional().describe("GCP project number of the request."),
    ...commonQuery,
  })
  .strict();

export const CommonQueryInput = z.object({ ...commonQuery }).strict();

export const ResetPasswordInput = z
  .object({
    email: z.string().optional().describe("Email address of the user."),
    newPassword: z.string().optional().describe("New password chosen by the user."),
    oldPassword: z.string().optional().describe("Current password of the user."),
    oobCode: z.string().optional().describe("Out-of-band confirmation code."),
    ...commonQuery,
  })
  .strict();

export const SendVerificationCodeInput = z
  .object({
    iosReceipt: z.string().optional().describe("APNS receipt for iOS token validation."),
    iosSecret: z.string().optional().describe("Secret delivered to the iOS app via APNS."),
    phoneNumber: z.string().optional().describe("Phone number in E.164 format."),
    recaptchaToken: z.string().optional().describe("Recaptcha solution."),
    ...commonQuery,
  })
  .strict();

export const SetAccountInfoInput = z
  .object({
    captchaChallenge: z.string().optional().describe("Captcha challenge."),
    captchaResponse: z.string().optional().describe("Response to the captcha."),
    createdAt: z.string().optional().describe("Account creation timestamp."),
    customAttributes: z.string().optional().describe("Custom attributes set in the user id token."),
    delegatedProjectNumber: z.string().optional().describe("Delegated GCP project number."),
    deleteAttribute: stringList.optional().describe("Attributes the user requests to delete."),
    deleteProvider: stringList.optional().describe("IDPs the user requests to delete."),
    disableUser: z.boolean().optional().describe("Whether to disable the user."),
    displayName: z.string().optional().describe("Display name of the user."),
    email: z.string().optional().describe("Email of the user."),
    emailVerified: z.boolean().optional().describe("Mark the email as verified."),
    idToken: z.string().optional().describe("Authenticated user token."),
    instanceId: z.string().optional().describe("Instance ID token of the app."),
    lastLoginAt: z.string().optional().describe("Last login timestamp."),
    localId: z.string().optional().describe("Local ID of the user."),
    oobCode: z.string().optional().describe("Out-of-band code of the change email request."),
    password: z.string().optional().describe("New password of the user."),
    phoneNumber: z.string().optional().describe("Phone number of the user."),
    photoUrl: z.string().optional().describe("Photo URL of the user."),
    provider: stringList.optional().describe("Associated IDPs of the user."),
    returnSecureToken: z.boolean().optional().describe("Return STS id token and refresh token."),
    upgradeToFederatedLogin: z.boolean().optional().describe("Mark the user to upgrade to federated login."),
    validSince: z.string().optional().describe("Timestamp in seconds for valid login token."),
    ...commonQuery,
  })
  .strict();

export const SetProjectConfigInput = z
  .object({
    allowPasswordUser: z.boolean().optional().describe("Allow password sign in or sign up."),
    apiKey: z.string().optional().describe("Browser API key."),
    authorizedDomains: stringList.optional().describe("Authorized domains for widget redirect."),
    changeEmailTemplate: EmailTemplateInput.optional().describe("Change email template."),
    delegatedProjectNumber: z.string().optional().describe("Delegated GCP project number."),
    enableAnonymousUser: z.boolean().optional().describe("Whether to enable anonymous users."),
    idpConfig: z.array(IdpConfigInput).optional().describe("OAuth2 provider configuration."),
    legacyResetPasswordTemplate: EmailTemplateInput.optional().describe("Legacy reset password template."),
    resetPasswordTemplate: EmailTemplateInput.optional().describe("Reset password template."),
    useEmailSending: z.boolean().optional().describe("Whether to use Firebear email sending."),
    verifyEmailTemplate: EmailTemplateInput.optional().describe("Verify email template."),
    ...commonQuery,
  })
  .strict();

export const SignOutUserInput = z
  .object({
    instanceId: z.string().optional().describe("Instance ID token of the app."),
    localId: z.string().optional().describe("Local ID of the user."),
    ...commonQuery,
  })
  .strict();

export const SignupNewUserInput = z
  .object({
    captchaChallenge: z.string().optional().describe("Captcha challenge."),
    captchaResponse: z.string().optional().describe("Response to the captcha."),
    disabled: z.boolean().optional().describe("Whether to disable the user."),
    displayName: z.string().optional().describe("Display name of the user."),
    email: z.string().optional().describe("Email of the user."),
    emailVerified: z.boolean().optional().describe("Mark the email as verified."),
    idToken: z.string().optional().describe("Authenticated user token."),
    instanceId: z.string().optional().describe("Instance ID token of the app."),
    localId: z.string().optional().describe("Requested local ID for the new user."),
    password: z.string().optional().describe("Password of the user."),
    phoneNumber: z.string().optional().describe("Phone number of the user."),
    photoUrl: z.string().optional().describe("Photo URL of the user."),
    tenantId: z.string().optional().describe("Tenant ID for multi-tenant projects."),
    tenantProjectNumber: z.string().optional().describe("Tenant project number for IDP discovery."),
    ...commonQuery,
  })
  .strict();

export const UploadAccountInput = z
  .object({
    allowOverwrite: z.boolean().optional().describe("Allow overwriting existing accounts."),
    blockSize: z.number().int().optional().describe("Scrypt block size."),
    cpuMemCost: z.number().int().optional().describe("Scrypt CPU and memory cost."),
    delegatedProjectNumber: z.string().optional().describe("Delegated GCP project number."),
    dkLen: z.number().int().optional().describe("Scrypt derived key length."),
    hashAlgorithm: z.string().optional().describe("Password hash algorithm."),
    memoryCost: z.number().int().optional().describe("Memory cost for hash calculation."),
    parallelization: z.number().int().optional().describe("Scrypt parallelization factor."),
    rounds: z.number().int().optional().describe("Hash calculation rounds."),
    saltSeparator: z.string().optional().describe("Salt separator."),
    sanityCheck: z.boolean().optional().describe("Run duplicate email and federated ID checks."),
    signerKey: z.string().optional().describe("Key used to hash the password."),
    targetProjectId: z.string().optional().describe("Project ID to operate on."),
    users: z.array(UserInfoInput).optional().describe("Account info to be stored."),
    ...commonQuery,
  })
  .strict();

export const VerifyAssertionInput = z
  .object({
    autoCreate: z.boolean().optional().describe("Automatically create an account when the user is unknown."),
    delegatedProjectNumber: z.string().optional().describe("Delegated GCP project number."),
    idToken: z.string().optional().describe("Authenticated user token."),
    instanceId: z.string().optional().describe("Instance ID token of the app."),
    pendingIdToken: z.string().optional().describe("Token of the non-trusted IDP pending confirmation."),
    postBody: z.string().optional().describe("Post body when the request is an HTTP POST."),
    requestUri: z.string().optional().describe("URI the IDP redirects the user back to."),
    returnIdpCredential: z.boolean().optional().describe("Return IDP credential for linked federated IDs."),
    returnRefreshToken: z.boolean().optional().describe("Whether to return refresh tokens."),
    returnSecureToken: z.boolean().optional().describe("Return STS id token and refresh token."),
    sessionId: z.string().optional().describe("Session ID matching the createAuthUri request."),
    tenantId: z.string().optional().describe("Tenant ID for multi-tenant projects."),
    tenantProjectNumber: z.string().optional().describe("Tenant project number for IDP discovery."),
    ...commonQuery,
  })
  .strict();

export const VerifyCustomTokenInput = z
  .object({
    delegatedProjectNumber: z.string().optional().describe("Delegated GCP project number."),
    instanceId: z.string().optional().describe("Instance ID token of the app."),
    returnSecureToken: z.boolean().optional().describe("Return STS id token and refresh token."),
    token: z.string().optional().describe("Custom token to verify."),
    ...commonQuery,
  })
  .strict();

export const VerifyPasswordInput = z
  .object({
    captchaChallenge: z.string().optional().describe("Captcha challenge."),
    captchaResponse: z.string().optional().describe("Response to the captcha."),
    delegatedProjectNumber: z.string().optional().describe("Delegated GCP project number."),
    email: z.string().optional().describe("Email of the user."),
    idToken: z.string().optional().describe("Authenticated user token."),
    instanceId: z.string().optional().describe("Instance ID token of the app."),
    password: z.string().optional().describe("Password entered by the user."),
    pendingIdToken: z.string().optional().describe("Token of the non-trusted IDP pending confirmation."),
    returnSecureToken: z.boolean().optional().describe("Return STS id token and refresh token."),
    tenantId: z.string().optional().describe("Tenant ID for multi-tenant projects."),
    tenantProjectNumber: z.string().optional().describe("Tenant project number for IDP discovery."),
    ...commonQuery,
  })
  .strict();

export const VerifyPhoneNumberInput = z
  .object({
    code: z.string().optional().describe("SMS verification code."),
    idToken: z.string().optional().describe("Authenticated user token."),
    operation: z.string().optional().describe("The phone number operation to perform."),
    phoneNumber: z.string().optional().describe("Phone number in E.164 format."),
    sessionInfo: z.string().optional().describe("Session info returned by sendVerificationCode."),
    temporaryProof: z.string().optional().describe("Temporary proof for the phone number."),
    verificationProof: z.string().optional().describe("Verification proof for the phone number."),
    ...commonQuery,
  })
  .strict();

export type CreateAuthUriInput = z.infer<typeof CreateAuthUriInput>;
export type DeleteAccountInput = z.infer<typeof DeleteAccountInput>;
export type DownloadAccountInput = z.infer<typeof DownloadAccountInput>;
export type EmailLinkSigninInput = z.infer<typeof EmailLinkSigninInput>;
export type GetAccountInfoInput = z.infer<typeof GetAccountInfoInput>;
export type GetOobConfirmationCodeInput = z.infer<typeof GetOobConfirmationCodeInput>;
export type GetProjectConfigInput = z.infer<typeof GetProjectConfigInput>;
export type CommonQueryInput = z.infer<typeof CommonQueryInput>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordInput>;
export type SendVerificationCodeInput = z.infer<typeof SendVerificationCodeInput>;
export type SetAccountInfoInput = z.infer<typeof SetAccountInfoInput>;
export type SetProjectConfigInput = z.infer<typeof SetProjectConfigInput>;
export type SignOutUserInput = z.infer<typeof SignOutUserInput>;
export type SignupNewUserInput = z.infer<typeof SignupNewUserInput>;
export type UploadAccountInput = z.infer<typeof UploadAccountInput>;
export type VerifyAssertionInput = z.infer<typeof VerifyAssertionInput>;
export type VerifyCustomTokenInput = z.infer<typeof VerifyCustomTokenInput>;
export type VerifyPasswordInput = z.infer<typeof VerifyPasswordInput>;
export type VerifyPhoneNumberInput = z.infer<typeof VerifyPhoneNumberInput>;

function tool<TInput extends QueryOptions, TOutput>(
  options: ClientOptions,
  definition: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
    inputSchema: z.ZodType<TInput>;
    call: (client: IdentityToolkitClient, input: TInput) => Promise<TOutput>;
  }
): McpTool<TInput, TOutput> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = definition.inputSchema.parse(input);
      const client = new IdentityToolkitClient(options);
      return definition.call(client, parsed);
    },
  };
}

export function createCreateAuthUriTool(
  options: ClientOptions = {}
): McpTool<CreateAuthUriInput, CreateAuthUriResponse> {
  return tool(options, {
    name: "identitytoolkit_create_auth_uri",
    description: "Create the IdP authentication URI for a user identifier.",
    method: "POST",
    path: "/createAuthUri",
    operationId: "identitytoolkit.relyingparty.createAuthUri",
    inputSchema: CreateAuthUriInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.createAuthUri(bodyPart, query);
    },
  });
}

export function createDeleteAccountTool(
  options: ClientOptions = {}
): McpTool<DeleteAccountInput, DeleteAccountResponse> {
  return tool(options, {
    name: "identitytoolkit_delete_account",
    description: "Delete a user account by local ID or authenticated token.",
    method: "POST",
    path: "/deleteAccount",
    operationId: "identitytoolkit.relyingparty.deleteAccount",
    inputSchema: DeleteAccountInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.deleteAccount(bodyPart, query);
    },
  });
}

export function createDownloadAccountTool(
  options: ClientOptions = {}
): McpTool<DownloadAccountInput, DownloadAccountResponse> {
  return tool(options, {
    name: "identitytoolkit_download_account",
    description: "Batch download user accounts with pagination.",
    method: "POST",
    path: "/downloadAccount",
    operationId: "identitytoolkit.relyingparty.downloadAccount",
    inputSchema: DownloadAccountInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.downloadAccount(bodyPart, query);
    },
  });
}

export function createEmailLinkSigninTool(
  options: ClientOptions = {}
): McpTool<EmailLinkSigninInput, EmailLinkSigninResponse> {
  return tool(options, {
    name: "identitytoolkit_email_link_signin",
    description: "Sign a user in with an email action link code.",
    method: "POST",
    path: "/emailLinkSignin",
    operationId: "identitytoolkit.relyingparty.emailLinkSignin",
    inputSchema: EmailLinkSigninInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.emailLinkSignin(bodyPart, query);
    },
  });
}

export function createGetAccountInfoTool(
  options: ClientOptions = {}
): McpTool<GetAccountInfoInput, GetAccountInfoResponse> {
  return tool(options, {
    name: "identitytoolkit_get_account_info",
    description: "Look up user accounts by email, local ID or phone number.",
    method: "POST",
    path: "/getAccountInfo",
    operationId: "identitytoolkit.relyingparty.getAccountInfo",
    inputSchema: GetAccountInfoInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.getAccountInfo(bodyPart, query);
    },
  });
}

export function createGetOobConfirmationCodeTool(
  options: ClientOptions = {}
): McpTool<GetOobConfirmationCodeInput, GetOobConfirmationCodeResponse> {
  return tool(options, {
    name: "identitytoolkit_get_oob_confirmation_code",
    description: "Request an out-of-band confirmation code for password reset or email change.",
    method: "POST",
    path: "/getOobConfirmationCode",
    operationId: "identitytoolkit.relyingparty.getOobConfirmationCode",
    inputSchema: GetOobConfirmationCodeInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.getOobConfirmationCode(bodyPart, query);
    },
  });
}

export function createGetProjectConfigTool(
  options: ClientOptions = {}
): McpTool<GetProjectConfigInput, GetProjectConfigResponse> {
  return tool(options, {
    name: "identitytoolkit_get_project_config",
    description: "Read the relying party project configuration.",
    method: "GET",
    path: "/getProjectConfig",
    operationId: "identitytoolkit.relyingparty.getProjectConfig",
    inputSchema: GetProjectConfigInput,
    call: (client, input) => {
      const { query } = splitQuery(input);
      return client.getProjectConfig({
        ...query,
        delegatedProjectNumber: input.delegatedProjectNumber,
        projectNumber: input.projectNumber,
      });
    },
  });
}

export function createGetRecaptchaParamTool(
  options: ClientOptions = {}
): McpTool<CommonQueryInput, GetRecaptchaParamResponse> {
  return tool(options, {
    name: "identitytoolkit_get_recaptcha_param",
    description: "Read the recaptcha site key and secure token for the project.",
    method: "GET",
    path: "/getRecaptchaParam",
    operationId: "identitytoolkit.relyingparty.getRecaptchaParam",
    inputSchema: CommonQueryInput,
    call: (client, input) => client.getRecaptchaParam(toQuery(input)),
  });
}

export function createGetPublicKeysTool(
  options: ClientOptions = {}
): McpTool<CommonQueryInput, GetPublicKeysResponse> {
  return tool(options, {
    name: "identitytoolkit_get_public_keys",
    description: "Read the token signing public keys of the project.",
    method: "GET",
    path: "/publicKeys",
    operationId: "identitytoolkit.relyingparty.getPublicKeys",
    inputSchema: CommonQueryInput,
    call: (client, input) => client.getPublicKeys(toQuery(input)),
  });
}

export function createResetPasswordTool(
  options: ClientOptions = {}
): McpTool<ResetPasswordInput, ResetPasswordResponse> {
  return tool(options, {
    name: "identitytoolkit_reset_password",
    description: "Reset the password of a user with an out-of-band code.",
    method: "POST",
    path: "/resetPassword",
    operationId: "identitytoolkit.relyingparty.resetPassword",
    inputSchema: ResetPasswordInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.resetPassword(bodyPart, query);
    },
  });
}

export function createSendVerificationCodeTool(
  options: ClientOptions = {}
): McpTool<SendVerificationCodeInput, SendVerificationCodeResponse> {
  return tool(options, {
    name: "identitytoolkit_send_verification_code",
    description: "Send an SMS verification code to a phone number.",
    method: "POST",
    path: "/sendVerificationCode",
    operationId: "identitytoolkit.relyingparty.sendVerificationCode",
    inputSchema: SendVerificationCodeInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.sendVerificationCode(bodyPart, query);
    },
  });
}

export function createSetAccountInfoTool(
  options: ClientOptions = {}
): McpTool<SetAccountInfoInput, SetAccountInfoResponse> {
  return tool(options, {
    name: "identitytoolkit_set_account_info",
    description: "Update profile, password, email or provider data of a user account.",
    method: "POST",
    path: "/setAccountInfo",
    operationId: "identitytoolkit.relyingparty.setAccountInfo",
    inputSchema: SetAccountInfoInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.setAccountInfo(bodyPart, query);
    },
  });
}

export function createSetProjectConfigTool(
  options: ClientOptions = {}
): McpTool<SetProjectConfigInput, SetProjectConfigResponse> {
  return tool(options, {
    name: "identitytoolkit_set_project_config",
    description: "Update the relying party project configuration.",
    method: "POST",
    path: "/setProjectConfig",
    operationId: "identitytoolkit.relyingparty.setProjectConfig",
    inputSchema: SetProjectConfigInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.setProjectConfig(bodyPart, query);
    },
  });
}

export function createSignOutUserTool(
  options: ClientOptions = {}
): McpTool<SignOutUserInput, SignOutUserResponse> {
  return tool(options, {
    name: "identitytoolkit_sign_out_user",
    description: "Sign a user out and revoke the active session.",
    method: "POST",
    path: "/signOutUser",
    operationId: "identitytoolkit.relyingparty.signOutUser",
    inputSchema: SignOutUserInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.signOutUser(bodyPart, query);
    },
  });
}

export function createSignupNewUserTool(
  options: ClientOptions = {}
): McpTool<SignupNewUserInput, SignupNewUserResponse> {
  return tool(options, {
    name: "identitytoolkit_signup_new_user",
    description: "Create a new user, an anonymous user or reauthenticate an anonymous user.",
    method: "POST",
    path: "/signupNewUser",
    operationId: "identitytoolkit.relyingparty.signupNewUser",
    inputSchema: SignupNewUserInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.signupNewUser(bodyPart, query);
    },
  });
}

export function createUploadAccountTool(
  options: ClientOptions = {}
): McpTool<UploadAccountInput, UploadAccountResponse> {
  return tool(options, {
    name: "identitytoolkit_upload_account",
    description: "Batch upload existing user accounts with hashed passwords.",
    method: "POST",
    path: "/uploadAccount",
    operationId: "identitytoolkit.relyingparty.uploadAccount",
    inputSchema: UploadAccountInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.uploadAccount(bodyPart, query);
    },
  });
}

export function createVerifyAssertionTool(
  options: ClientOptions = {}
): McpTool<VerifyAssertionInput, VerifyAssertionResponse> {
  return tool(options, {
    name: "identitytoolkit_verify_assertion",
    description: "Verify the assertion returned by a federated identity provider.",
    method: "POST",
    path: "/verifyAssertion",
    operationId: "identitytoolkit.relyingparty.verifyAssertion",
    inputSchema: VerifyAssertionInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.verifyAssertion(bodyPart, query);
    },
  });
}

export function createVerifyCustomTokenTool(
  options: ClientOptions = {}
): McpTool<VerifyCustomTokenInput, VerifyCustomTokenResponse> {
  return tool(options, {
    name: "identitytoolkit_verify_custom_token",
    description: "Verify a developer asserted custom token and exchange it for an ID token.",
    method: "POST",
    path: "/verifyCustomToken",
    operationId: "identitytoolkit.relyingparty.verifyCustomToken",
    inputSchema: VerifyCustomTokenInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.verifyCustomToken(bodyPart, query);
    },
  });
}

export function createVerifyPasswordTool(
  options: ClientOptions = {}
): McpTool<VerifyPasswordInput, VerifyPasswordResponse> {
  return tool(options, {
    name: "identitytoolkit_verify_password",
    description: "Verify the password entered by a user and issue tokens.",
    method: "POST",
    path: "/verifyPassword",
    operationId: "identitytoolkit.relyingparty.verifyPassword",
    inputSchema: VerifyPasswordInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.verifyPassword(bodyPart, query);
    },
  });
}

export function createVerifyPhoneNumberTool(
  options: ClientOptions = {}
): McpTool<VerifyPhoneNumberInput, VerifyPhoneNumberResponse> {
  return tool(options, {
    name: "identitytoolkit_verify_phone_number",
    description: "Verify ownership of a phone number and create or update the user account.",
    method: "POST",
    path: "/verifyPhoneNumber",
    operationId: "identitytoolkit.relyingparty.verifyPhoneNumber",
    inputSchema: VerifyPhoneNumberInput,
    call: (client, input) => {
      const { query, bodyPart } = splitQuery(input);
      return client.verifyPhoneNumber(bodyPart, query);
    },
  });
}

export type AnyMcpTool = McpTool<QueryOptions, unknown>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createCreateAuthUriTool() as AnyMcpTool,
  createDeleteAccountTool() as AnyMcpTool,
  createDownloadAccountTool() as AnyMcpTool,
  createEmailLinkSigninTool() as AnyMcpTool,
  createGetAccountInfoTool() as AnyMcpTool,
  createGetOobConfirmationCodeTool() as AnyMcpTool,
  createGetProjectConfigTool() as AnyMcpTool,
  createGetRecaptchaParamTool() as AnyMcpTool,
  createGetPublicKeysTool() as AnyMcpTool,
  createResetPasswordTool() as AnyMcpTool,
  createSendVerificationCodeTool() as AnyMcpTool,
  createSetAccountInfoTool() as AnyMcpTool,
  createSetProjectConfigTool() as AnyMcpTool,
  createSignOutUserTool() as AnyMcpTool,
  createSignupNewUserTool() as AnyMcpTool,
  createUploadAccountTool() as AnyMcpTool,
  createVerifyAssertionTool() as AnyMcpTool,
  createVerifyCustomTokenTool() as AnyMcpTool,
  createVerifyPasswordTool() as AnyMcpTool,
  createVerifyPhoneNumberTool() as AnyMcpTool,
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

export function toolsForEndpoint(method: string, path: string): AnyMcpTool[] {
  const upper = method.toUpperCase();
  return MCP_TOOLS.filter((entry) => entry.method === upper && entry.path === path);
}
