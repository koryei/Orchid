/**
 * Shared request/response types for the Google Identity Toolkit v3 relying party API.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type HttpMethod = "GET" | "POST";

export interface QueryOptions {
  alt?: "json";
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface GetProjectConfigParams extends QueryOptions {
  delegatedProjectNumber?: string;
  projectNumber?: string;
}

export interface EmailTemplate {
  body?: string;
  format?: string;
  from?: string;
  fromDisplayName?: string;
  replyTo?: string;
  subject?: string;
}

export interface IdpConfig {
  clientId?: string;
  enabled?: boolean;
  experimentPercent?: number;
  provider?: string;
  secret?: string;
  whitelistedAudiences?: string[];
}

export interface ProviderUserInfo {
  displayName?: string;
  email?: string;
  federatedId?: string;
  phoneNumber?: string;
  photoUrl?: string;
  providerId?: string;
  rawId?: string;
  screenName?: string;
}

export interface UserInfo {
  createdAt?: string;
  customAttributes?: string;
  customAuth?: boolean;
  disabled?: boolean;
  displayName?: string;
  email?: string;
  emailVerified?: boolean;
  lastLoginAt?: string;
  localId?: string;
  passwordHash?: string;
  passwordUpdatedAt?: number;
  phoneNumber?: string;
  photoUrl?: string;
  providerUserInfo?: ProviderUserInfo[];
  rawPassword?: string;
  salt?: string;
  screenName?: string;
  validSince?: string;
  version?: number;
}

export interface UploadAccountError {
  index?: number;
  message?: string;
}

export interface CreateAuthUriRequest {
  appId?: string;
  authFlowType?: string;
  clientId?: string;
  context?: string;
  continueUri?: string;
  customParameter?: Record<string, string>;
  hostedDomain?: string;
  identifier?: string;
  oauthConsumerKey?: string;
  oauthScope?: string;
  openidRealm?: string;
  otaApp?: string;
  providerId?: string;
  sessionId?: string;
  tenantId?: string;
  tenantProjectNumber?: string;
}

export interface DeleteAccountRequest {
  delegatedProjectNumber?: string;
  idToken?: string;
  localId?: string;
}

export interface DownloadAccountRequest {
  delegatedProjectNumber?: string;
  maxResults?: number;
  nextPageToken?: string;
  targetProjectId?: string;
}

export interface EmailLinkSigninRequest {
  email?: string;
  idToken?: string;
  oobCode?: string;
}

export interface GetAccountInfoRequest {
  delegatedProjectNumber?: string;
  email?: string[];
  idToken?: string;
  localId?: string[];
  phoneNumber?: string[];
}

export interface OobConfirmationCodeRequest {
  androidInstallApp?: boolean;
  androidMinimumVersion?: string;
  androidPackageName?: string;
  canHandleCodeInApp?: boolean;
  captchaResp?: string;
  challenge?: string;
  continueUrl?: string;
  email?: string;
  iOSAppStoreId?: string;
  iOSBundleId?: string;
  idToken?: string;
  kind?: string;
  newEmail?: string;
  requestType?: string;
  userIp?: string;
}

export interface ResetPasswordRequest {
  email?: string;
  newPassword?: string;
  oldPassword?: string;
  oobCode?: string;
}

export interface SendVerificationCodeRequest {
  iosReceipt?: string;
  iosSecret?: string;
  phoneNumber?: string;
  recaptchaToken?: string;
}

export interface SetAccountInfoRequest {
  captchaChallenge?: string;
  captchaResponse?: string;
  createdAt?: string;
  customAttributes?: string;
  delegatedProjectNumber?: string;
  deleteAttribute?: string[];
  deleteProvider?: string[];
  disableUser?: boolean;
  displayName?: string;
  email?: string;
  emailVerified?: boolean;
  idToken?: string;
  instanceId?: string;
  lastLoginAt?: string;
  localId?: string;
  oobCode?: string;
  password?: string;
  phoneNumber?: string;
  photoUrl?: string;
  provider?: string[];
  returnSecureToken?: boolean;
  upgradeToFederatedLogin?: boolean;
  validSince?: string;
}

export interface SetProjectConfigRequest {
  allowPasswordUser?: boolean;
  apiKey?: string;
  authorizedDomains?: string[];
  changeEmailTemplate?: EmailTemplate;
  delegatedProjectNumber?: string;
  enableAnonymousUser?: boolean;
  idpConfig?: IdpConfig[];
  legacyResetPasswordTemplate?: EmailTemplate;
  resetPasswordTemplate?: EmailTemplate;
  useEmailSending?: boolean;
  verifyEmailTemplate?: EmailTemplate;
}

export interface SignOutUserRequest {
  instanceId?: string;
  localId?: string;
}

export interface SignupNewUserRequest {
  captchaChallenge?: string;
  captchaResponse?: string;
  disabled?: boolean;
  displayName?: string;
  email?: string;
  emailVerified?: boolean;
  idToken?: string;
  instanceId?: string;
  localId?: string;
  password?: string;
  phoneNumber?: string;
  photoUrl?: string;
  tenantId?: string;
  tenantProjectNumber?: string;
}

export interface UploadAccountRequest {
  allowOverwrite?: boolean;
  blockSize?: number;
  cpuMemCost?: number;
  delegatedProjectNumber?: string;
  dkLen?: number;
  hashAlgorithm?: string;
  memoryCost?: number;
  parallelization?: number;
  rounds?: number;
  saltSeparator?: string;
  sanityCheck?: boolean;
  signerKey?: string;
  targetProjectId?: string;
  users?: UserInfo[];
}

export interface VerifyAssertionRequest {
  autoCreate?: boolean;
  delegatedProjectNumber?: string;
  idToken?: string;
  instanceId?: string;
  pendingIdToken?: string;
  postBody?: string;
  requestUri?: string;
  returnIdpCredential?: boolean;
  returnRefreshToken?: boolean;
  returnSecureToken?: boolean;
  sessionId?: string;
  tenantId?: string;
  tenantProjectNumber?: string;
}

export interface VerifyCustomTokenRequest {
  delegatedProjectNumber?: string;
  instanceId?: string;
  returnSecureToken?: boolean;
  token?: string;
}

export interface VerifyPasswordRequest {
  captchaChallenge?: string;
  captchaResponse?: string;
  delegatedProjectNumber?: string;
  email?: string;
  idToken?: string;
  instanceId?: string;
  password?: string;
  pendingIdToken?: string;
  returnSecureToken?: boolean;
  tenantId?: string;
  tenantProjectNumber?: string;
}

export interface VerifyPhoneNumberRequest {
  code?: string;
  idToken?: string;
  operation?: string;
  phoneNumber?: string;
  sessionInfo?: string;
  temporaryProof?: string;
  verificationProof?: string;
}

export interface CreateAuthUriResponse {
  allProviders?: string[];
  authUri?: string;
  captchaRequired?: boolean;
  forExistingProvider?: boolean;
  kind?: string;
  providerId?: string;
  registered?: boolean;
  sessionId?: string;
  signinMethods?: string[];
}

export interface DeleteAccountResponse {
  kind?: string;
}

export interface DownloadAccountResponse {
  kind?: string;
  nextPageToken?: string;
  users?: UserInfo[];
}

export interface EmailLinkSigninResponse {
  email?: string;
  expiresIn?: string;
  idToken?: string;
  isNewUser?: boolean;
  kind?: string;
  localId?: string;
  refreshToken?: string;
}

export interface GetAccountInfoResponse {
  kind?: string;
  users?: UserInfo[];
}

export interface GetOobConfirmationCodeResponse {
  email?: string;
  kind?: string;
  oobCode?: string;
}

export interface GetProjectConfigResponse {
  allowPasswordUser?: boolean;
  apiKey?: string;
  authorizedDomains?: string[];
  changeEmailTemplate?: EmailTemplate;
  dynamicLinksDomain?: string;
  enableAnonymousUser?: boolean;
  idpConfig?: IdpConfig[];
  legacyResetPasswordTemplate?: EmailTemplate;
  projectId?: string;
  resetPasswordTemplate?: EmailTemplate;
  useEmailSending?: boolean;
  verifyEmailTemplate?: EmailTemplate;
}

export interface GetRecaptchaParamResponse {
  kind?: string;
  recaptchaSiteKey?: string;
  recaptchaStoken?: string;
}

export type GetPublicKeysResponse = Record<string, string>;

export interface ResetPasswordResponse {
  email?: string;
  kind?: string;
  newEmail?: string;
  requestType?: string;
}

export interface SendVerificationCodeResponse {
  sessionInfo?: string;
}

export interface SetAccountInfoResponse {
  displayName?: string;
  email?: string;
  emailVerified?: boolean;
  expiresIn?: string;
  idToken?: string;
  kind?: string;
  localId?: string;
  newEmail?: string;
  passwordHash?: string;
  photoUrl?: string;
  providerUserInfo?: ProviderUserInfo[];
  refreshToken?: string;
}

export interface SetProjectConfigResponse {
  projectId?: string;
}

export interface SignOutUserResponse {
  localId?: string;
}

export interface SignupNewUserResponse {
  displayName?: string;
  email?: string;
  expiresIn?: string;
  idToken?: string;
  kind?: string;
  localId?: string;
  refreshToken?: string;
}

export interface UploadAccountResponse {
  error?: UploadAccountError[];
  kind?: string;
}

export interface VerifyAssertionResponse {
  action?: string;
  appInstallationUrl?: string;
  appScheme?: string;
  context?: string;
  dateOfBirth?: string;
  displayName?: string;
  email?: string;
  emailRecycled?: boolean;
  emailVerified?: boolean;
  errorMessage?: string;
  expiresIn?: string;
  federatedId?: string;
  firstName?: string;
  fullName?: string;
  idToken?: string;
  inputEmail?: string;
  isNewUser?: boolean;
  kind?: string;
  language?: string;
  lastName?: string;
  localId?: string;
  needConfirmation?: boolean;
  needEmail?: boolean;
  nickName?: string;
  oauthAccessToken?: string;
  oauthAuthorizationCode?: string;
  oauthExpireIn?: number;
  oauthIdToken?: string;
  oauthRequestToken?: string;
  oauthScope?: string;
  oauthTokenSecret?: string;
  originalEmail?: string;
  photoUrl?: string;
  providerId?: string;
  rawUserInfo?: string;
  refreshToken?: string;
  screenName?: string;
  timeZone?: string;
  verifiedProvider?: string[];
}

export interface VerifyCustomTokenResponse {
  expiresIn?: string;
  idToken?: string;
  isNewUser?: boolean;
  kind?: string;
  refreshToken?: string;
}

export interface VerifyPasswordResponse {
  displayName?: string;
  email?: string;
  expiresIn?: string;
  idToken?: string;
  kind?: string;
  localId?: string;
  oauthAccessToken?: string;
  oauthAuthorizationCode?: string;
  oauthExpireIn?: number;
  photoUrl?: string;
  refreshToken?: string;
  registered?: boolean;
}

export interface VerifyPhoneNumberResponse {
  expiresIn?: string;
  idToken?: string;
  isNewUser?: boolean;
  localId?: string;
  phoneNumber?: string;
  refreshToken?: string;
  temporaryProof?: string;
  temporaryProofExpiresIn?: string;
  verificationProof?: string;
  verificationProofExpiresIn?: string;
}
