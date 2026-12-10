/**
 * Semantic MCP server for Amazon Cognito Identity Provider (2016-04-18).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CognitoIdpClient,
  operationPath,
  type JsonObject,
  type OperationId,
} from "./client";

const userPoolId = z
  .string()
  .min(1)
  .max(55)
  .regex(/^[\w-]+_[0-9a-zA-Z]+$/)
  .describe("ID of the user pool, for example us-east-1_abc123.");

const clientId = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[\w+]+$/)
  .describe("App client ID of the user pool client.");

const username = z.string().min(1).max(128).describe("User name or alias of a user pool user.");

const accessToken = z
  .string()
  .min(1)
  .describe("Access token that Amazon Cognito issued to the user.");

const secretHash = z
  .string()
  .min(1)
  .max(128)
  .describe("HMAC of the user name and client ID computed with the client secret.");

const password = z
  .string()
  .min(1)
  .max(256)
  .regex(/\S+/)
  .describe("Password that complies with the password policy of the user pool.");

const deviceKey = z
  .string()
  .min(1)
  .max(55)
  .describe("Key of a tracked user device.");

const groupName = z.string().min(1).max(128).describe("Name of a user pool group.");

const providerName = z
  .string()
  .min(1)
  .max(32)
  .describe("Name of an identity provider, for example Google or a SAML provider.");

const session = z
  .string()
  .min(20)
  .max(2048)
  .describe("Session token passed between challenge-response calls.");

const confirmationCode = z
  .string()
  .min(1)
  .max(2048)
  .describe("Confirmation code that was sent to the user.");

const attributeName = z
  .string()
  .min(1)
  .max(32)
  .describe("Name of a user attribute, for example email.");

const attributeType = z
  .object({
    Name: attributeName,
    Value: z.string().max(2048).optional().describe("Value of the attribute."),
  })
  .strict()
  .describe("One user attribute name-value pair.");

const attributeList = z
  .array(attributeType)
  .describe("Name-value pairs of user attributes.");

const attributeNameList = z
  .array(attributeName)
  .min(1)
  .describe("Names of user attributes.");

const clientMetadata = z
  .record(z.string())
  .describe("Custom key-value pairs passed to Lambda triggers.");

const analyticsMetadata = z
  .object({
    AnalyticsEndpointId: z.string().optional().describe("Amazon Pinpoint endpoint ID."),
  })
  .strict()
  .describe("Amazon Pinpoint analytics metadata.");

const userContextData = z
  .object({
    IpAddress: z.string().optional().describe("Source IP address of the user device."),
    EncodedData: z.string().optional().describe("Encoded device-fingerprint details."),
  })
  .strict()
  .describe("Contextual data about the user session.");

const httpHeader = z
  .object({
    headerName: z.string().optional().describe("Header name."),
    headerValue: z.string().optional().describe("Header value."),
  })
  .strict();

const contextData = z
  .object({
    IpAddress: z.string().describe("Source IP address of the user device."),
    ServerName: z.string().describe("Server endpoint where the API is invoked."),
    ServerPath: z.string().describe("Server path where the API is invoked."),
    HttpHeaders: z.array(httpHeader).describe("HTTP headers received by the server, in order."),
    EncodedData: z.string().optional().describe("Encoded device-fingerprint details."),
  })
  .strict()
  .describe("Contextual data used for risk evaluation.");

const tags = z
  .record(z.string().max(256))
  .describe("Tag keys and values assigned to a user pool.");

const resourceArn = z
  .string()
  .min(20)
  .max(2048)
  .describe(
    "ARN of a user pool, for example arn:aws:cognito-idp:us-east-1:123456789012:userpool/us-east-1_abc123."
  );

const limit = z
  .number()
  .int()
  .min(0)
  .max(60)
  .describe("Maximum number of results to return.");

const nextToken = z
  .string()
  .min(1)
  .describe("Pagination token returned by a previous call.");

const paginationToken = z
  .string()
  .min(1)
  .describe("Pagination token returned by a previous call.");

const challengeName = z
  .enum([
    "SMS_MFA",
    "SOFTWARE_TOKEN_MFA",
    "SELECT_MFA_TYPE",
    "MFA_SETUP",
    "PASSWORD_VERIFIER",
    "CUSTOM_CHALLENGE",
    "DEVICE_SRP_AUTH",
    "DEVICE_PASSWORD_VERIFIER",
    "ADMIN_NO_SRP_AUTH",
    "NEW_PASSWORD_REQUIRED",
  ])
  .describe("Name of the authentication challenge to answer.");

const challengeResponses = z
  .record(z.string())
  .describe("Inputs that answer the challenge, keyed by challenge parameter name.");

const authFlow = z
  .enum([
    "USER_SRP_AUTH",
    "REFRESH_TOKEN_AUTH",
    "REFRESH_TOKEN",
    "CUSTOM_AUTH",
    "ADMIN_NO_SRP_AUTH",
    "USER_PASSWORD_AUTH",
    "ADMIN_USER_PASSWORD_AUTH",
  ])
  .describe("Authentication flow that the request runs.");

const authParameters = z
  .record(z.string())
  .describe("Inputs for the chosen authentication flow, keyed by parameter name.");

const mfaOption = z
  .object({
    DeliveryMedium: z.enum(["SMS", "EMAIL"]).optional().describe("Delivery medium of the code."),
    AttributeName: attributeName.optional().describe("Attribute that holds the destination."),
  })
  .strict()
  .describe("Legacy SMS MFA option.");

const mfaOptionList = z.array(mfaOption).min(1).describe("MFA options of the user.");

const smsMfaSettings = z
  .object({
    Enabled: z.boolean().optional().describe("Whether SMS MFA is active."),
    PreferredMfa: z.boolean().optional().describe("Whether SMS is the preferred MFA method."),
  })
  .strict()
  .describe("SMS text message MFA settings.");

const softwareTokenMfaSettings = z
  .object({
    Enabled: z.boolean().optional().describe("Whether TOTP MFA is active."),
    PreferredMfa: z.boolean().optional().describe("Whether TOTP is the preferred MFA method."),
  })
  .strict()
  .describe("Time-based one-time password MFA settings.");

const timeUnit = z.enum(["seconds", "minutes", "hours", "days"]).describe("Time unit of a token.");

const tokenValidityUnits = z
  .object({
    AccessToken: timeUnit.optional(),
    IdToken: timeUnit.optional(),
    RefreshToken: timeUnit.optional(),
  })
  .strict()
  .describe("Time units of the ID, access and refresh token validity values.");

const providerType = z
  .enum(["SAML", "Facebook", "Google", "LoginWithAmazon", "SignInWithApple", "OIDC"])
  .describe("Type of the identity provider.");

const providerDetails = z
  .record(z.string())
  .describe("Provider details such as client_id, client_secret or MetadataURL.");

const providerUserIdentifier = z
  .object({
    ProviderName: providerName.optional(),
    ProviderAttributeName: z.string().optional().describe("Provider attribute to match on."),
    ProviderAttributeValue: z.string().optional().describe("Value of the provider attribute."),
  })
  .strict()
  .describe("Identifier of a user at an identity provider.");

const idpIdentifiers = z.array(z.string().min(1).max(40)).describe("Identifiers of an IdP.");

const attributeMapping = z
  .record(z.string())
  .describe("Mapping of IdP attributes to user pool attributes.");

const resourceServerScope = z
  .object({
    ScopeName: z.string().min(1).max(256).describe("Name of the scope."),
    ScopeDescription: z.string().min(1).max(256).describe("Description of the scope."),
  })
  .strict();

const resourceServerScopes = z.array(resourceServerScope).max(100).describe("Scopes of a resource server.");

const lambdaConfig = z
  .record(z.string())
  .describe(
    "Lambda trigger ARNs keyed by trigger name, for example PreSignUp, PostConfirmation or CustomMessage."
  );

const passwordPolicy = z
  .object({
    MinimumLength: z.number().int().min(6).max(99).optional(),
    RequireUppercase: z.boolean().optional(),
    RequireLowercase: z.boolean().optional(),
    RequireNumbers: z.boolean().optional(),
    RequireSymbols: z.boolean().optional(),
    TemporaryPasswordValidityDays: z.number().int().min(0).max(365).optional(),
  })
  .strict();

const userPoolPolicy = z
  .object({ PasswordPolicy: passwordPolicy.optional() })
  .strict()
  .describe("Password policy of a user pool.");

const verifiedAttributes = z
  .array(z.enum(["phone_number", "email"]))
  .describe("Attributes that are automatically verified.");

const aliasAttributes = z
  .array(z.enum(["phone_number", "email", "preferred_username"]))
  .describe("Attributes usable as sign-in aliases.");

const usernameAttributes = z
  .array(z.enum(["phone_number", "email"]))
  .describe("Attributes usable as user names.");

const userPoolMfaType = z.enum(["OFF", "ON", "OPTIONAL"]).describe("MFA configuration of a user pool.");

const emailConfiguration = z
  .object({
    SourceArn: z.string().optional(),
    ReplyToEmailAddress: z.string().optional(),
    EmailSendingAccount: z.enum(["COGNITO_DEFAULT", "DEVELOPER"]).optional(),
    From: z.string().optional(),
    ConfigurationSet: z.string().optional(),
  })
  .strict()
  .describe("Email configuration of a user pool.");

const smsConfiguration = z
  .object({
    SnsCallerArn: z.string().describe("ARN of the IAM role that Amazon SNS uses to send SMS."),
    ExternalId: z.string().optional(),
    SnsRegion: z.string().optional(),
  })
  .strict()
  .describe("SMS configuration of a user pool.");

const deviceConfiguration = z
  .object({
    ChallengeRequiredOnNewDevice: z.boolean().optional(),
    DeviceOnlyRememberedOnUserPrompt: z.boolean().optional(),
  })
  .strict()
  .describe("Device remembering configuration.");

const adminCreateUserConfig = z
  .object({
    AllowAdminCreateUserOnly: z.boolean().optional(),
    UnusedAccountValidityDays: z.number().int().min(0).max(365).optional(),
    InviteMessageTemplate: z
      .object({
        SMSMessage: z.string().optional(),
        EmailMessage: z.string().optional(),
        EmailSubject: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Configuration of AdminCreateUser requests.");

const userPoolAddOns = z
  .object({ AdvancedSecurityMode: z.enum(["OFF", "AUDIT", "ENFORCED"]) })
  .strict()
  .describe("Advanced security add-ons of a user pool.");

const usernameConfiguration = z
  .object({ CaseSensitive: z.boolean() })
  .strict()
  .describe("User name case sensitivity configuration.");

const accountRecoverySetting = z
  .object({
    RecoveryMechanisms: z
      .array(
        z
          .object({
            Priority: z.number().int().min(1).max(2),
            Name: z.enum(["verified_email", "verified_phone_number", "admin_only"]),
          })
          .strict()
      )
      .min(1)
      .max(2)
      .optional(),
  })
  .strict()
  .describe("Account recovery options of a user pool.");

const verificationMessageTemplate = z
  .object({
    SmsMessage: z.string().optional(),
    EmailMessage: z.string().optional(),
    EmailSubject: z.string().optional(),
    EmailMessageByLink: z.string().optional(),
    EmailSubjectByLink: z.string().optional(),
    DefaultEmailOption: z.enum(["CONFIRM_WITH_LINK", "CONFIRM_WITH_CODE"]).optional(),
  })
  .strict()
  .describe("Verification message templates of a user pool.");

const userAttributeUpdateSettings = z
  .object({ AttributesRequireVerificationBeforeUpdate: verifiedAttributes.optional() })
  .strict();

const logConfiguration = z
  .object({
    LogLevel: z.enum(["ERROR"]).describe("Log level of detailed activity logging."),
    EventSource: z.enum(["userNotification"]).describe("Source of the logged events."),
    CloudWatchLogsConfiguration: z
      .object({ LogGroupArn: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const logConfigurationList = z
  .array(logConfiguration)
  .min(0)
  .max(1)
  .describe("Detailed activity logging configurations of a user pool.");

const compromisedCredentialsRiskConfiguration = z
  .object({
    EventFilter: z
      .array(z.enum(["SIGN_IN", "PASSWORD_CHANGE", "SIGN_UP"]))
      .optional(),
    Actions: z.object({ EventAction: z.enum(["BLOCK", "NO_ACTION"]) }).strict(),
  })
  .strict();

const accountTakeoverRiskConfiguration = z
  .object({
    NotifyConfiguration: z
      .object({
        From: z.string().optional(),
        ReplyTo: z.string().optional(),
        SourceArn: z.string(),
        BlockEmail: z
          .object({ Subject: z.string(), HtmlBody: z.string().optional(), TextBody: z.string().optional() })
          .strict()
          .optional(),
        NoActionEmail: z
          .object({ Subject: z.string(), HtmlBody: z.string().optional(), TextBody: z.string().optional() })
          .strict()
          .optional(),
        MfaEmail: z
          .object({ Subject: z.string(), HtmlBody: z.string().optional(), TextBody: z.string().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    Actions: z
      .object({
        LowAction: z
          .object({
            Notify: z.boolean(),
            EventAction: z.enum(["BLOCK", "MFA_IF_CONFIGURED", "MFA_REQUIRED", "NO_ACTION"]),
          })
          .strict()
          .optional(),
        MediumAction: z
          .object({
            Notify: z.boolean(),
            EventAction: z.enum(["BLOCK", "MFA_IF_CONFIGURED", "MFA_REQUIRED", "NO_ACTION"]),
          })
          .strict()
          .optional(),
        HighAction: z
          .object({
            Notify: z.boolean(),
            EventAction: z.enum(["BLOCK", "MFA_IF_CONFIGURED", "MFA_REQUIRED", "NO_ACTION"]),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const riskExceptionConfiguration = z
  .object({
    BlockedIPRangeList: z.array(z.string()).max(200).optional(),
    SkippedIPRangeList: z.array(z.string()).max(200).optional(),
  })
  .strict();

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CognitoIdpClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CognitoIdpClient) => Promise<unknown>;
}

let sharedClient: CognitoIdpClient | null = null;

/** Lazily created default client used when a handler is called without one. */
export function getSharedClient(): CognitoIdpClient {
  if (sharedClient === null) {
    sharedClient = new CognitoIdpClient();
  }
  return sharedClient;
}

function tool<S extends z.ZodRawShape>(
  op: OperationId,
  description: string,
  shape: S,
  call: (client: CognitoIdpClient, input: z.infer<z.ZodObject<S>>) => Promise<unknown>
): McpTool {
  const schema = z.object(shape).strict();
  return {
    name: op,
    description,
    method: "POST",
    path: operationPath(op),
    inputSchema: schema,
    handler: (input: unknown, client?: CognitoIdpClient): Promise<unknown> => {
      const parsed = schema.parse(input);
      return call(client ?? getSharedClient(), parsed);
    },
  };
}

function bodyTool<S extends z.ZodRawShape>(
  op: OperationId,
  description: string,
  shape: S,
  call: (client: CognitoIdpClient, body: JsonObject) => Promise<JsonObject>
): McpTool {
  return tool(op, description, shape, (client, input) => call(client, { ...input }));
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  bodyTool(
    "AddCustomAttributes",
    "Adds additional custom attributes to the schema of a user pool.",
    {
      UserPoolId: userPoolId,
      CustomAttributes: z
        .array(
          z
            .object({
              Name: z.string().min(1).max(20).optional(),
              AttributeDataType: z.enum(["String", "Number", "DateTime", "Boolean"]).optional(),
              DeveloperOnlyAttribute: z.boolean().optional(),
              Mutable: z.boolean().optional(),
              Required: z.boolean().optional(),
              StringAttributeConstraints: z
                .object({ MinLength: z.string().optional(), MaxLength: z.string().optional() })
                .strict()
                .optional(),
              NumberAttributeConstraints: z
                .object({ MinValue: z.string().optional(), MaxValue: z.string().optional() })
                .strict()
                .optional(),
            })
            .strict()
        )
        .min(1)
        .max(25),
    },
    (client, input) => client.addCustomAttributes(input)
  ),
  bodyTool(
    "AdminAddUserToGroup",
    "Adds the specified user to the specified group.",
    { UserPoolId: userPoolId, Username: username, GroupName: groupName },
    (client, input) => client.adminAddUserToGroup(input)
  ),
  bodyTool(
    "AdminConfirmSignUp",
    "Confirms user registration as an administrator without a confirmation code.",
    { UserPoolId: userPoolId, Username: username, ClientMetadata: clientMetadata.optional() },
    (client, input) => client.adminConfirmSignUp(input)
  ),
  bodyTool(
    "AdminCreateUser",
    "Creates a new user in the specified user pool.",
    {
      UserPoolId: userPoolId,
      Username: username,
      UserAttributes: attributeList.optional(),
      ValidationData: attributeList.optional(),
      TemporaryPassword: password.optional(),
      ForceAliasCreation: z.boolean().optional(),
      MessageAction: z.enum(["RESEND", "SUPPRESS"]).optional(),
      DesiredDeliveryMediums: z.array(z.enum(["SMS", "EMAIL"])).optional(),
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.adminCreateUser(input)
  ),
  bodyTool(
    "AdminDeleteUser",
    "Deletes a user as an administrator.",
    { UserPoolId: userPoolId, Username: username },
    (client, input) => client.adminDeleteUser(input)
  ),
  bodyTool(
    "AdminDeleteUserAttributes",
    "Deletes user attributes as an administrator.",
    {
      UserPoolId: userPoolId,
      Username: username,
      UserAttributeNames: attributeNameList,
    },
    (client, input) => client.adminDeleteUserAttributes(input)
  ),
  bodyTool(
    "AdminDisableProviderForUser",
    "Prevents a user from signing in with an external identity provider.",
    { UserPoolId: userPoolId, User: providerUserIdentifier },
    (client, input) => client.adminDisableProviderForUser(input)
  ),
  bodyTool(
    "AdminDisableUser",
    "Deactivates a user and revokes all access tokens for the user.",
    { UserPoolId: userPoolId, Username: username },
    (client, input) => client.adminDisableUser(input)
  ),
  bodyTool(
    "AdminEnableUser",
    "Enables the specified user as an administrator.",
    { UserPoolId: userPoolId, Username: username },
    (client, input) => client.adminEnableUser(input)
  ),
  bodyTool(
    "AdminForgetDevice",
    "Forgets a tracked device, as an administrator.",
    { UserPoolId: userPoolId, Username: username, DeviceKey: deviceKey },
    (client, input) => client.adminForgetDevice(input)
  ),
  bodyTool(
    "AdminGetDevice",
    "Gets a tracked device, as an administrator.",
    { DeviceKey: deviceKey, UserPoolId: userPoolId, Username: username },
    (client, input) => client.adminGetDevice(input)
  ),
  bodyTool(
    "AdminGetUser",
    "Gets the specified user by user name in a user pool as an administrator.",
    { UserPoolId: userPoolId, Username: username },
    (client, input) => client.adminGetUser(input)
  ),
  bodyTool(
    "AdminInitiateAuth",
    "Initiates the authentication flow, as an administrator.",
    {
      UserPoolId: userPoolId,
      ClientId: clientId,
      AuthFlow: authFlow,
      AuthParameters: authParameters.optional(),
      ClientMetadata: clientMetadata.optional(),
      AnalyticsMetadata: analyticsMetadata.optional(),
      ContextData: contextData.optional(),
    },
    (client, input) => client.adminInitiateAuth(input)
  ),
  bodyTool(
    "AdminLinkProviderForUser",
    "Links an existing user account to an external identity provider user.",
    {
      UserPoolId: userPoolId,
      DestinationUser: providerUserIdentifier,
      SourceUser: providerUserIdentifier,
    },
    (client, input) => client.adminLinkProviderForUser(input)
  ),
  bodyTool(
    "AdminListDevices",
    "Lists devices, as an administrator.",
    {
      UserPoolId: userPoolId,
      Username: username,
      Limit: limit.optional(),
      PaginationToken: paginationToken.optional(),
    },
    (client, input) => client.adminListDevices(input)
  ),
  bodyTool(
    "AdminListGroupsForUser",
    "Lists the groups that the user belongs to.",
    {
      Username: username,
      UserPoolId: userPoolId,
      Limit: limit.optional(),
      NextToken: nextToken.optional(),
    },
    (client, input) => client.adminListGroupsForUser(input)
  ),
  bodyTool(
    "AdminListUserAuthEvents",
    "Lists the authentication events and risk evaluations of a user.",
    {
      UserPoolId: userPoolId,
      Username: username,
      MaxResults: limit.optional(),
      NextToken: nextToken.optional(),
    },
    (client, input) => client.adminListUserAuthEvents(input)
  ),
  bodyTool(
    "AdminRemoveUserFromGroup",
    "Removes the specified user from the specified group.",
    { UserPoolId: userPoolId, Username: username, GroupName: groupName },
    (client, input) => client.adminRemoveUserFromGroup(input)
  ),
  bodyTool(
    "AdminResetUserPassword",
    "Resets the password of a user as an administrator.",
    { UserPoolId: userPoolId, Username: username, ClientMetadata: clientMetadata.optional() },
    (client, input) => client.adminResetUserPassword(input)
  ),
  bodyTool(
    "AdminRespondToAuthChallenge",
    "Responds to an authentication challenge, as an administrator.",
    {
      UserPoolId: userPoolId,
      ClientId: clientId,
      ChallengeName: challengeName,
      ChallengeResponses: challengeResponses.optional(),
      Session: session.optional(),
      AnalyticsMetadata: analyticsMetadata.optional(),
      ContextData: contextData.optional(),
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.adminRespondToAuthChallenge(input)
  ),
  bodyTool(
    "AdminSetUserMFAPreference",
    "Sets the MFA preference of a user as an administrator.",
    {
      Username: username,
      UserPoolId: userPoolId,
      SMSMfaSettings: smsMfaSettings.optional(),
      SoftwareTokenMfaSettings: softwareTokenMfaSettings.optional(),
    },
    (client, input) => client.adminSetUserMfaPreference(input)
  ),
  bodyTool(
    "AdminSetUserPassword",
    "Sets the password of a user as an administrator.",
    {
      UserPoolId: userPoolId,
      Username: username,
      Password: password,
      Permanent: z.boolean().optional().describe("True for a permanent password."),
    },
    (client, input) => client.adminSetUserPassword(input)
  ),
  bodyTool(
    "AdminSetUserSettings",
    "Sets the SMS MFA settings of a user as an administrator.",
    { UserPoolId: userPoolId, Username: username, MFAOptions: mfaOptionList },
    (client, input) => client.adminSetUserSettings(input)
  ),
  bodyTool(
    "AdminUpdateAuthEventFeedback",
    "Provides feedback about an authentication event risk evaluation.",
    {
      UserPoolId: userPoolId,
      Username: username,
      EventId: z.string().min(1).max(50).describe("ID of the authentication event."),
      FeedbackValue: z.enum(["Valid", "Invalid"]).describe("Trust decision for the event."),
      FeedbackToken: z.string().optional().describe("Token that identifies the event feedback."),
    },
    (client, input) => client.adminUpdateAuthEventFeedback(input)
  ),
  bodyTool(
    "AdminUpdateDeviceStatus",
    "Updates the status of a tracked device as an administrator.",
    {
      UserPoolId: userPoolId,
      Username: username,
      DeviceKey: deviceKey,
      DeviceRememberedStatus: z.enum(["remembered", "not_remembered"]).optional(),
    },
    (client, input) => client.adminUpdateDeviceStatus(input)
  ),
  bodyTool(
    "AdminUpdateUserAttributes",
    "Updates the attributes of a user as an administrator.",
    {
      UserPoolId: userPoolId,
      Username: username,
      UserAttributes: attributeList,
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.adminUpdateUserAttributes(input)
  ),
  bodyTool(
    "AdminUserGlobalSignOut",
    "Signs out a user from all devices, as an administrator.",
    { UserPoolId: userPoolId, Username: username },
    (client, input) => client.adminUserGlobalSignOut(input)
  ),
];
MCP_TOOLS.push(
  bodyTool(
    "AssociateSoftwareToken",
    "Generates a secret code for TOTP software token MFA setup.",
    { AccessToken: accessToken.optional(), Session: session.optional() },
    (client, input) => client.associateSoftwareToken(input)
  ),
  bodyTool(
    "ChangePassword",
    "Changes the password of the signed-in user.",
    { PreviousPassword: password, ProposedPassword: password, AccessToken: accessToken },
    (client, input) => client.changePassword(input)
  ),
  bodyTool(
    "ConfirmDevice",
    "Confirms tracking of a device for the signed-in user.",
    {
      AccessToken: accessToken,
      DeviceKey: deviceKey,
      DeviceSecretVerifierConfig: z
        .object({ PasswordVerifier: z.string().optional(), Salt: z.string().optional() })
        .strict()
        .optional(),
      DeviceName: z.string().min(1).max(1024).optional(),
    },
    (client, input) => client.confirmDevice(input)
  ),
  bodyTool(
    "ConfirmForgotPassword",
    "Confirms a forgotten password with the code the user received.",
    {
      ClientId: clientId,
      SecretHash: secretHash.optional(),
      Username: username,
      ConfirmationCode: confirmationCode,
      Password: password,
      AnalyticsMetadata: analyticsMetadata.optional(),
      UserContextData: userContextData.optional(),
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.confirmForgotPassword(input)
  ),
  bodyTool(
    "ConfirmSignUp",
    "Confirms registration of a new user with the code they received.",
    {
      ClientId: clientId,
      SecretHash: secretHash.optional(),
      Username: username,
      ConfirmationCode: confirmationCode,
      ForceAliasCreation: z.boolean().optional(),
      AnalyticsMetadata: analyticsMetadata.optional(),
      UserContextData: userContextData.optional(),
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.confirmSignUp(input)
  ),
  bodyTool(
    "CreateGroup",
    "Creates a new group in the specified user pool.",
    {
      GroupName: groupName,
      UserPoolId: userPoolId,
      Description: z.string().max(2048).optional(),
      RoleArn: z.string().optional(),
      Precedence: z.number().int().min(0).optional(),
    },
    (client, input) => client.createGroup(input)
  ),
  bodyTool(
    "CreateIdentityProvider",
    "Creates an identity provider for a user pool.",
    {
      UserPoolId: userPoolId,
      ProviderName: providerName.min(3),
      ProviderType: providerType,
      ProviderDetails: providerDetails,
      AttributeMapping: attributeMapping.optional(),
      IdpIdentifiers: idpIdentifiers.optional(),
    },
    (client, input) => client.createIdentityProvider(input)
  ),
  bodyTool(
    "CreateResourceServer",
    "Creates an OAuth 2.0 resource server with custom scopes.",
    {
      UserPoolId: userPoolId,
      Identifier: z.string().min(1).max(256).describe("Unique identifier of the resource server."),
      Name: z.string().min(1).max(256).describe("Friendly name of the resource server."),
      Scopes: resourceServerScopes.optional(),
    },
    (client, input) => client.createResourceServer(input)
  ),
  bodyTool(
    "CreateUserImportJob",
    "Creates a user import job for a user pool.",
    {
      JobName: z.string().min(1).max(128),
      UserPoolId: userPoolId,
      CloudWatchLogsRoleArn: z.string().min(20).max(2048),
    },
    (client, input) => client.createUserImportJob(input)
  ),
  bodyTool(
    "CreateUserPool",
    "Creates a new Amazon Cognito user pool and sets its password policy.",
    {
      PoolName: z.string().min(1).max(128),
      Policies: userPoolPolicy.optional(),
      DeletionProtection: z.enum(["ACTIVE", "INACTIVE"]).optional(),
      LambdaConfig: lambdaConfig.optional(),
      AutoVerifiedAttributes: verifiedAttributes.optional(),
      AliasAttributes: aliasAttributes.optional(),
      UsernameAttributes: usernameAttributes.optional(),
      SmsVerificationMessage: z.string().min(6).max(140).optional(),
      EmailVerificationMessage: z.string().min(6).max(20000).optional(),
      EmailVerificationSubject: z.string().min(1).max(140).optional(),
      VerificationMessageTemplate: verificationMessageTemplate.optional(),
      SmsAuthenticationMessage: z.string().min(6).max(140).optional(),
      MfaConfiguration: userPoolMfaType.optional(),
      UserAttributeUpdateSettings: userAttributeUpdateSettings.optional(),
      DeviceConfiguration: deviceConfiguration.optional(),
      EmailConfiguration: emailConfiguration.optional(),
      SmsConfiguration: smsConfiguration.optional(),
      UserPoolTags: tags.optional(),
      AdminCreateUserConfig: adminCreateUserConfig.optional(),
      Schema: z.array(z.record(z.unknown())).min(1).max(50).optional(),
      UserPoolAddOns: userPoolAddOns.optional(),
      UsernameConfiguration: usernameConfiguration.optional(),
      AccountRecoverySetting: accountRecoverySetting.optional(),
    },
    (client, input) => client.createUserPool(input)
  ),
  bodyTool(
    "CreateUserPoolClient",
    "Creates an app client for a user pool.",
    {
      UserPoolId: userPoolId,
      ClientName: z.string().min(1).max(128),
      GenerateSecret: z.boolean().optional(),
      RefreshTokenValidity: z.number().int().min(0).max(315_360_000).optional(),
      AccessTokenValidity: z.number().int().min(1).max(86400).optional(),
      IdTokenValidity: z.number().int().min(1).max(86400).optional(),
      TokenValidityUnits: tokenValidityUnits.optional(),
      ReadAttributes: z.array(z.string()).optional(),
      WriteAttributes: z.array(z.string()).optional(),
      ExplicitAuthFlows: z
        .array(
          z.enum([
            "ADMIN_NO_SRP_AUTH",
            "CUSTOM_AUTH_FLOW_ONLY",
            "USER_PASSWORD_AUTH",
            "ALLOW_ADMIN_USER_PASSWORD_AUTH",
            "ALLOW_CUSTOM_AUTH",
            "ALLOW_USER_PASSWORD_AUTH",
            "ALLOW_USER_SRP_AUTH",
            "ALLOW_REFRESH_TOKEN_AUTH",
          ])
        )
        .optional(),
      SupportedIdentityProviders: z.array(providerName).optional(),
      CallbackURLs: z.array(z.string().min(1).max(1024)).max(100).optional(),
      LogoutURLs: z.array(z.string().min(1).max(1024)).max(100).optional(),
      DefaultRedirectURI: z.string().min(1).max(1024).optional(),
      AllowedOAuthFlows: z.array(z.enum(["code", "implicit", "client_credentials"])).max(3).optional(),
      AllowedOAuthScopes: z.array(z.string().min(1).max(256)).max(50).optional(),
      AllowedOAuthFlowsUserPoolClient: z.boolean().optional(),
      AnalyticsConfiguration: z
        .object({
          ApplicationId: z.string().optional(),
          ApplicationArn: z.string().optional(),
          RoleArn: z.string().optional(),
          ExternalId: z.string().optional(),
          UserDataShared: z.boolean().optional(),
        })
        .strict()
        .optional(),
      PreventUserExistenceErrors: z.enum(["LEGACY", "ENABLED"]).optional(),
      EnableTokenRevocation: z.boolean().optional(),
      EnablePropagateAdditionalUserContextData: z.boolean().optional(),
      AuthSessionValidity: z.number().int().min(3).max(15).optional(),
    },
    (client, input) => client.createUserPoolClient(input)
  ),
  bodyTool(
    "CreateUserPoolDomain",
    "Creates a domain for the hosted UI of a user pool.",
    {
      Domain: z
        .string()
        .min(1)
        .max(63)
        .regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/)
        .describe("Domain prefix or fully qualified custom domain."),
      UserPoolId: userPoolId,
      CustomDomainConfig: z
        .object({ CertificateArn: z.string().min(20).max(2048) })
        .strict()
        .optional(),
    },
    (client, input) => client.createUserPoolDomain(input)
  ),
  bodyTool(
    "DeleteGroup",
    "Deletes a group from a user pool.",
    { GroupName: groupName, UserPoolId: userPoolId },
    (client, input) => client.deleteGroup(input)
  ),
  bodyTool(
    "DeleteIdentityProvider",
    "Deletes an identity provider from a user pool.",
    { UserPoolId: userPoolId, ProviderName: providerName },
    (client, input) => client.deleteIdentityProvider(input)
  ),
  bodyTool(
    "DeleteResourceServer",
    "Deletes a resource server from a user pool.",
    {
      UserPoolId: userPoolId,
      Identifier: z.string().min(1).max(256).describe("Identifier of the resource server."),
    },
    (client, input) => client.deleteResourceServer(input)
  ),
  bodyTool(
    "DeleteUser",
    "Deletes the profile of the signed-in user.",
    { AccessToken: accessToken },
    (client, input) => client.deleteUser(input)
  ),
  bodyTool(
    "DeleteUserAttributes",
    "Deletes attributes of the signed-in user.",
    { UserAttributeNames: attributeNameList, AccessToken: accessToken },
    (client, input) => client.deleteUserAttributes(input)
  ),
  bodyTool(
    "DeleteUserPool",
    "Deletes the specified user pool.",
    { UserPoolId: userPoolId },
    (client, input) => client.deleteUserPool(input)
  ),
  bodyTool(
    "DeleteUserPoolClient",
    "Deletes an app client of a user pool.",
    { UserPoolId: userPoolId, ClientId: clientId },
    (client, input) => client.deleteUserPoolClient(input)
  ),
  bodyTool(
    "DeleteUserPoolDomain",
    "Deletes a domain of a user pool.",
    {
      Domain: z
        .string()
        .min(1)
        .max(63)
        .regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/)
        .describe("Domain prefix or fully qualified custom domain."),
      UserPoolId: userPoolId,
    },
    (client, input) => client.deleteUserPoolDomain(input)
  ),
  bodyTool(
    "DescribeIdentityProvider",
    "Gets information about an identity provider of a user pool.",
    { UserPoolId: userPoolId, ProviderName: providerName },
    (client, input) => client.describeIdentityProvider(input)
  ),
  bodyTool(
    "DescribeResourceServer",
    "Describes a resource server of a user pool.",
    {
      UserPoolId: userPoolId,
      Identifier: z.string().min(1).max(256).describe("Identifier of the resource server."),
    },
    (client, input) => client.describeResourceServer(input)
  ),
  bodyTool(
    "DescribeRiskConfiguration",
    "Describes the risk configuration of a user pool or app client.",
    { UserPoolId: userPoolId, ClientId: clientId.optional() },
    (client, input) => client.describeRiskConfiguration(input)
  ),
  bodyTool(
    "DescribeUserImportJob",
    "Describes a user import job.",
    {
      UserPoolId: userPoolId,
      JobId: z.string().min(1).max(55).describe("ID of the user import job."),
    },
    (client, input) => client.describeUserImportJob(input)
  ),
  bodyTool(
    "DescribeUserPool",
    "Returns the configuration and metadata of a user pool.",
    { UserPoolId: userPoolId },
    (client, input) => client.describeUserPool(input)
  ),
  bodyTool(
    "DescribeUserPoolClient",
    "Returns the configuration and metadata of a user pool app client.",
    { UserPoolId: userPoolId, ClientId: clientId },
    (client, input) => client.describeUserPoolClient(input)
  ),
  bodyTool(
    "DescribeUserPoolDomain",
    "Gets information about a user pool domain.",
    {
      Domain: z
        .string()
        .min(1)
        .max(63)
        .regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/)
        .describe("Domain prefix or fully qualified custom domain."),
    },
    (client, input) => client.describeUserPoolDomain(input)
  )
);
MCP_TOOLS.push(
  bodyTool(
    "ForgetDevice",
    "Forgets a tracked device of the signed-in user.",
    { DeviceKey: deviceKey, AccessToken: accessToken.optional() },
    (client, input) => client.forgetDevice(input)
  ),
  bodyTool(
    "ForgotPassword",
    "Sends a confirmation code to the user so they can reset their password.",
    {
      ClientId: clientId,
      SecretHash: secretHash.optional(),
      UserContextData: userContextData.optional(),
      Username: username,
      AnalyticsMetadata: analyticsMetadata.optional(),
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.forgotPassword(input)
  ),
  bodyTool(
    "GetCSVHeader",
    "Gets the CSV header of the user import file for a user pool.",
    { UserPoolId: userPoolId },
    (client, input) => client.getCsvHeader(input)
  ),
  bodyTool(
    "GetDevice",
    "Gets a tracked device of the signed-in user.",
    { DeviceKey: deviceKey, AccessToken: accessToken.optional() },
    (client, input) => client.getDevice(input)
  ),
  bodyTool(
    "GetGroup",
    "Gets a group of a user pool.",
    { GroupName: groupName, UserPoolId: userPoolId },
    (client, input) => client.getGroup(input)
  ),
  bodyTool(
    "GetIdentityProviderByIdentifier",
    "Gets an identity provider by its identifier.",
    {
      UserPoolId: userPoolId,
      IdpIdentifier: z.string().min(1).max(40).describe("Identifier of the identity provider."),
    },
    (client, input) => client.getIdentityProviderByIdentifier(input)
  ),
  bodyTool(
    "GetLogDeliveryConfiguration",
    "Gets the detailed activity logging configuration of a user pool.",
    { UserPoolId: userPoolId },
    (client, input) => client.getLogDeliveryConfiguration(input)
  ),
  bodyTool(
    "GetSigningCertificate",
    "Returns the signing certificate of a user pool.",
    { UserPoolId: userPoolId },
    (client, input) => client.getSigningCertificate(input)
  ),
  bodyTool(
    "GetUICustomization",
    "Gets the hosted UI customization of a user pool or app client.",
    { UserPoolId: userPoolId, ClientId: clientId.optional() },
    (client, input) => client.getUiCustomization(input)
  ),
  bodyTool(
    "GetUser",
    "Gets the attributes and metadata of the signed-in user.",
    { AccessToken: accessToken },
    (client, input) => client.getUser(input)
  ),
  bodyTool(
    "GetUserAttributeVerificationCode",
    "Sends a verification code for one attribute of the signed-in user.",
    {
      AccessToken: accessToken,
      AttributeName: attributeName,
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.getUserAttributeVerificationCode(input)
  ),
  bodyTool(
    "GetUserPoolMfaConfig",
    "Gets the MFA configuration of a user pool.",
    { UserPoolId: userPoolId },
    (client, input) => client.getUserPoolMfaConfig(input)
  ),
  bodyTool(
    "GlobalSignOut",
    "Signs out the signed-in user from all devices.",
    { AccessToken: accessToken },
    (client, input) => client.globalSignOut(input)
  ),
  bodyTool(
    "InitiateAuth",
    "Initiates sign-in for a user in the user pool.",
    {
      AuthFlow: authFlow,
      AuthParameters: authParameters.optional(),
      ClientId: clientId,
      ClientMetadata: clientMetadata.optional(),
      AnalyticsMetadata: analyticsMetadata.optional(),
      UserContextData: userContextData.optional(),
    },
    (client, input) => client.initiateAuth(input)
  ),
  bodyTool(
    "ListDevices",
    "Lists the devices registered to the signed-in user.",
    {
      AccessToken: accessToken,
      Limit: limit.optional(),
      PaginationToken: paginationToken.optional(),
    },
    (client, input) => client.listDevices(input)
  ),
  bodyTool(
    "ListGroups",
    "Lists the groups of a user pool.",
    { UserPoolId: userPoolId, Limit: limit.optional(), NextToken: nextToken.optional() },
    (client, input) => client.listGroups(input)
  ),
  bodyTool(
    "ListIdentityProviders",
    "Lists the identity providers of a user pool.",
    {
      UserPoolId: userPoolId,
      MaxResults: z.number().int().min(0).max(60).optional(),
      NextToken: nextToken.optional(),
    },
    (client, input) => client.listIdentityProviders(input)
  ),
  bodyTool(
    "ListResourceServers",
    "Lists the resource servers of a user pool.",
    {
      UserPoolId: userPoolId,
      MaxResults: z.number().int().min(1).max(50).optional(),
      NextToken: nextToken.optional(),
    },
    (client, input) => client.listResourceServers(input)
  ),
  bodyTool(
    "ListTagsForResource",
    "Lists the tags assigned to a user pool.",
    { ResourceArn: resourceArn },
    (client, input) => client.listTagsForResource(input)
  ),
  bodyTool(
    "ListUserImportJobs",
    "Lists the user import jobs of a user pool.",
    {
      UserPoolId: userPoolId,
      MaxResults: z.number().int().min(1).max(60).describe("Maximum number of jobs to return."),
      PaginationToken: paginationToken.optional(),
    },
    (client, input) => client.listUserImportJobs(input)
  ),
  bodyTool(
    "ListUserPoolClients",
    "Lists the app clients of a user pool.",
    {
      UserPoolId: userPoolId,
      MaxResults: z.number().int().min(1).max(60).optional(),
      NextToken: nextToken.optional(),
    },
    (client, input) => client.listUserPoolClients(input)
  ),
  bodyTool(
    "ListUserPools",
    "Lists the user pools of an AWS account.",
    {
      NextToken: nextToken.optional(),
      MaxResults: z.number().int().min(1).max(60).describe("Maximum number of user pools to return."),
    },
    (client, input) => client.listUserPools(input)
  ),
  bodyTool(
    "ListUsers",
    "Lists users and their basic details in a user pool.",
    {
      UserPoolId: userPoolId,
      AttributesToGet: z.array(attributeName).optional(),
      Limit: limit.optional(),
      PaginationToken: paginationToken.optional(),
      Filter: z.string().max(256).optional(),
    },
    (client, input) => client.listUsers(input)
  ),
  bodyTool(
    "ListUsersInGroup",
    "Lists the users in a group.",
    {
      UserPoolId: userPoolId,
      GroupName: groupName,
      Limit: limit.optional(),
      NextToken: nextToken.optional(),
    },
    (client, input) => client.listUsersInGroup(input)
  ),
  bodyTool(
    "ResendConfirmationCode",
    "Resends the confirmation code to a user.",
    {
      ClientId: clientId,
      SecretHash: secretHash.optional(),
      UserContextData: userContextData.optional(),
      Username: username,
      AnalyticsMetadata: analyticsMetadata.optional(),
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.resendConfirmationCode(input)
  ),
  bodyTool(
    "RespondToAuthChallenge",
    "Responds to the authentication challenge of a user.",
    {
      ClientId: clientId,
      ChallengeName: challengeName,
      Session: session.optional(),
      ChallengeResponses: challengeResponses.optional(),
      AnalyticsMetadata: analyticsMetadata.optional(),
      UserContextData: userContextData.optional(),
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.respondToAuthChallenge(input)
  ),
  bodyTool(
    "RevokeToken",
    "Revokes all tokens issued from the given refresh token.",
    {
      Token: z.string().min(1).describe("Refresh token to revoke."),
      ClientId: clientId,
      ClientSecret: z.string().optional().describe("Secret of the client ID, if it has one."),
    },
    (client, input) => client.revokeToken(input)
  ),
  bodyTool(
    "SetLogDeliveryConfiguration",
    "Sets the detailed activity logging configuration of a user pool.",
    { UserPoolId: userPoolId, LogConfigurations: logConfigurationList },
    (client, input) => client.setLogDeliveryConfiguration(input)
  ),
  bodyTool(
    "SetRiskConfiguration",
    "Sets the risk configuration of a user pool or app client.",
    {
      UserPoolId: userPoolId,
      ClientId: clientId.optional(),
      CompromisedCredentialsRiskConfiguration:
        compromisedCredentialsRiskConfiguration.optional(),
      AccountTakeoverRiskConfiguration: accountTakeoverRiskConfiguration.optional(),
      RiskExceptionConfiguration: riskExceptionConfiguration.optional(),
    },
    (client, input) => client.setRiskConfiguration(input)
  ),
  bodyTool(
    "SetUICustomization",
    "Sets the hosted UI customization of a user pool or app client.",
    {
      UserPoolId: userPoolId,
      ClientId: clientId.optional(),
      CSS: z.string().max(131_072).optional().describe("CSS values of the customization."),
      ImageFile: z.string().max(131_072).optional().describe("Base64-encoded logo image."),
    },
    (client, input) => client.setUiCustomization(input)
  ),
  bodyTool(
    "SetUserMFAPreference",
    "Sets the MFA preference of the signed-in user.",
    {
      SMSMfaSettings: smsMfaSettings.optional(),
      SoftwareTokenMfaSettings: softwareTokenMfaSettings.optional(),
      AccessToken: accessToken,
    },
    (client, input) => client.setUserMfaPreference(input)
  ),
  bodyTool(
    "SetUserPoolMfaConfig",
    "Sets the MFA configuration of a user pool.",
    {
      UserPoolId: userPoolId,
      SmsMfaConfiguration: z
        .object({ SmsAuthenticationMessage: z.string().optional(), SmsConfiguration: smsConfiguration.optional() })
        .strict()
        .optional(),
      SoftwareTokenMfaConfiguration: z
        .object({ Enabled: z.boolean().optional() })
        .strict()
        .optional(),
      MfaConfiguration: userPoolMfaType.optional(),
    },
    (client, input) => client.setUserPoolMfaConfig(input)
  ),
  bodyTool(
    "SetUserSettings",
    "Sets the SMS MFA settings of the signed-in user.",
    { AccessToken: accessToken, MFAOptions: mfaOptionList },
    (client, input) => client.setUserSettings(input)
  )
);
MCP_TOOLS.push(
  bodyTool(
    "SignUp",
    "Registers a user in a user pool.",
    {
      ClientId: clientId,
      SecretHash: secretHash.optional(),
      Username: username,
      Password: password,
      UserAttributes: attributeList.optional(),
      ValidationData: attributeList.optional(),
      AnalyticsMetadata: analyticsMetadata.optional(),
      UserContextData: userContextData.optional(),
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.signUp(input)
  ),
  bodyTool(
    "StartUserImportJob",
    "Starts a user import job.",
    {
      UserPoolId: userPoolId,
      JobId: z.string().min(1).max(55).describe("ID of the user import job."),
    },
    (client, input) => client.startUserImportJob(input)
  ),
  bodyTool(
    "StopUserImportJob",
    "Stops a user import job.",
    {
      UserPoolId: userPoolId,
      JobId: z.string().min(1).max(55).describe("ID of the user import job."),
    },
    (client, input) => client.stopUserImportJob(input)
  ),
  bodyTool(
    "TagResource",
    "Assigns tags to a user pool.",
    { ResourceArn: resourceArn, Tags: tags },
    (client, input) => client.tagResource(input)
  ),
  bodyTool(
    "UntagResource",
    "Removes tags from a user pool.",
    {
      ResourceArn: resourceArn,
      TagKeys: z.array(z.string().min(1).max(128)).describe("Keys of the tags to remove."),
    },
    (client, input) => client.untagResource(input)
  ),
  bodyTool(
    "UpdateAuthEventFeedback",
    "Provides feedback about an authentication event risk evaluation.",
    {
      UserPoolId: userPoolId,
      Username: username,
      EventId: z.string().min(1).max(50).describe("ID of the authentication event."),
      FeedbackToken: z.string().min(1).describe("Token that identifies the event feedback."),
      FeedbackValue: z.enum(["Valid", "Invalid"]).describe("Trust decision for the event."),
    },
    (client, input) => client.updateAuthEventFeedback(input)
  ),
  bodyTool(
    "UpdateDeviceStatus",
    "Updates the status of a tracked device of the signed-in user.",
    {
      AccessToken: accessToken,
      DeviceKey: deviceKey,
      DeviceRememberedStatus: z.enum(["remembered", "not_remembered"]).optional(),
    },
    (client, input) => client.updateDeviceStatus(input)
  ),
  bodyTool(
    "UpdateGroup",
    "Updates the configuration of a group.",
    {
      GroupName: groupName,
      UserPoolId: userPoolId,
      Description: z.string().max(2048).optional(),
      RoleArn: z.string().optional(),
      Precedence: z.number().int().min(0).optional(),
    },
    (client, input) => client.updateGroup(input)
  ),
  bodyTool(
    "UpdateIdentityProvider",
    "Updates an identity provider of a user pool.",
    {
      UserPoolId: userPoolId,
      ProviderName: providerName,
      ProviderDetails: providerDetails.optional(),
      AttributeMapping: attributeMapping.optional(),
      IdpIdentifiers: idpIdentifiers.optional(),
    },
    (client, input) => client.updateIdentityProvider(input)
  ),
  bodyTool(
    "UpdateResourceServer",
    "Updates a resource server of a user pool.",
    {
      UserPoolId: userPoolId,
      Identifier: z.string().min(1).max(256).describe("Identifier of the resource server."),
      Name: z.string().min(1).max(256).describe("Name of the resource server."),
      Scopes: resourceServerScopes.optional(),
    },
    (client, input) => client.updateResourceServer(input)
  ),
  bodyTool(
    "UpdateUserAttributes",
    "Updates attributes of the signed-in user.",
    {
      UserAttributes: attributeList,
      AccessToken: accessToken,
      ClientMetadata: clientMetadata.optional(),
    },
    (client, input) => client.updateUserAttributes(input)
  ),
  bodyTool(
    "UpdateUserPool",
    "Updates the configuration of a user pool.",
    {
      UserPoolId: userPoolId,
      Policies: userPoolPolicy.optional(),
      DeletionProtection: z.enum(["ACTIVE", "INACTIVE"]).optional(),
      LambdaConfig: lambdaConfig.optional(),
      AutoVerifiedAttributes: verifiedAttributes.optional(),
      SmsVerificationMessage: z.string().min(6).max(140).optional(),
      EmailVerificationMessage: z.string().min(6).max(20000).optional(),
      EmailVerificationSubject: z.string().min(1).max(140).optional(),
      VerificationMessageTemplate: verificationMessageTemplate.optional(),
      SmsAuthenticationMessage: z.string().min(6).max(140).optional(),
      UserAttributeUpdateSettings: userAttributeUpdateSettings.optional(),
      MfaConfiguration: userPoolMfaType.optional(),
      DeviceConfiguration: deviceConfiguration.optional(),
      EmailConfiguration: emailConfiguration.optional(),
      SmsConfiguration: smsConfiguration.optional(),
      UserPoolTags: tags.optional(),
      AdminCreateUserConfig: adminCreateUserConfig.optional(),
      UserPoolAddOns: userPoolAddOns.optional(),
      AccountRecoverySetting: accountRecoverySetting.optional(),
    },
    (client, input) => client.updateUserPool(input)
  ),
  bodyTool(
    "UpdateUserPoolClient",
    "Updates an app client of a user pool.",
    {
      UserPoolId: userPoolId,
      ClientId: clientId,
      ClientName: z.string().min(1).max(128).optional(),
      RefreshTokenValidity: z.number().int().min(0).max(315_360_000).optional(),
      AccessTokenValidity: z.number().int().min(1).max(86400).optional(),
      IdTokenValidity: z.number().int().min(1).max(86400).optional(),
      TokenValidityUnits: tokenValidityUnits.optional(),
      ReadAttributes: z.array(z.string()).optional(),
      WriteAttributes: z.array(z.string()).optional(),
      ExplicitAuthFlows: z
        .array(
          z.enum([
            "ADMIN_NO_SRP_AUTH",
            "CUSTOM_AUTH_FLOW_ONLY",
            "USER_PASSWORD_AUTH",
            "ALLOW_ADMIN_USER_PASSWORD_AUTH",
            "ALLOW_CUSTOM_AUTH",
            "ALLOW_USER_PASSWORD_AUTH",
            "ALLOW_USER_SRP_AUTH",
            "ALLOW_REFRESH_TOKEN_AUTH",
          ])
        )
        .optional(),
      SupportedIdentityProviders: z.array(providerName).optional(),
      CallbackURLs: z.array(z.string().min(1).max(1024)).max(100).optional(),
      LogoutURLs: z.array(z.string().min(1).max(1024)).max(100).optional(),
      DefaultRedirectURI: z.string().min(1).max(1024).optional(),
      AllowedOAuthFlows: z.array(z.enum(["code", "implicit", "client_credentials"])).max(3).optional(),
      AllowedOAuthScopes: z.array(z.string().min(1).max(256)).max(50).optional(),
      AllowedOAuthFlowsUserPoolClient: z.boolean().optional(),
      AnalyticsConfiguration: z
        .object({
          ApplicationId: z.string().optional(),
          ApplicationArn: z.string().optional(),
          RoleArn: z.string().optional(),
          ExternalId: z.string().optional(),
          UserDataShared: z.boolean().optional(),
        })
        .strict()
        .optional(),
      PreventUserExistenceErrors: z.enum(["LEGACY", "ENABLED"]).optional(),
      EnableTokenRevocation: z.boolean().optional(),
      EnablePropagateAdditionalUserContextData: z.boolean().optional(),
      AuthSessionValidity: z.number().int().min(3).max(15).optional(),
    },
    (client, input) => client.updateUserPoolClient(input)
  ),
  bodyTool(
    "UpdateUserPoolDomain",
    "Updates the certificate of a custom domain of a user pool.",
    {
      Domain: z
        .string()
        .min(1)
        .max(63)
        .regex(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/)
        .describe("Custom domain of the hosted UI."),
      UserPoolId: userPoolId,
      CustomDomainConfig: z
        .object({ CertificateArn: z.string().min(20).max(2048) })
        .strict()
        .describe("Certificate used by the custom domain."),
    },
    (client, input) => client.updateUserPoolDomain(input)
  ),
  bodyTool(
    "VerifySoftwareToken",
    "Verifies a TOTP code and marks software token MFA as verified.",
    {
      AccessToken: accessToken.optional(),
      Session: session.optional(),
      UserCode: z
        .string()
        .length(6)
        .regex(/^[0-9]+$/)
        .describe("Six digit one-time password."),
      FriendlyDeviceName: z.string().optional(),
    },
    (client, input) => client.verifySoftwareToken(input)
  ),
  bodyTool(
    "VerifyUserAttribute",
    "Verifies one attribute of the signed-in user with a code.",
    { AccessToken: accessToken, AttributeName: attributeName, Code: confirmationCode },
    (client, input) => client.verifyUserAttribute(input)
  )
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CognitoIdpClient
): Promise<unknown> {
  const entry = findTool(name);
  if (entry === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return entry.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((entry) => ({
    name: entry.name,
    description: entry.description,
    inputSchema: entry.inputSchema,
  }));
}
