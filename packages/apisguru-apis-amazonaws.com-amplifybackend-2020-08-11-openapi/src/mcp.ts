/**
 * Semantic MCP server for the Amazon Web Services AmplifyBackend API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AmplifyBackendClient,
  type BackendAPIResourceConfig,
  type BackendAPIResourceRequest,
  type CloneBackendRequest,
  type CreateBackendAPIRequest,
  type CreateBackendAuthRequest,
  type CreateBackendConfigRequest,
  type CreateBackendRequest,
  type CreateBackendStorageRequest,
  type DeleteBackendAPIRequest,
  type DeleteBackendAuthRequest,
  type DeleteBackendStorageRequest,
  type GetBackendRequest,
  type GetBackendStorageRequest,
  type ImportBackendAuthRequest,
  type ImportBackendStorageRequest,
  type JsonObject,
  type ListBackendJobsRequest,
  type ListS3BucketsRequest,
  type RemoveAllBackendsRequest,
  type ResourceNameRequest,
  type UpdateBackendAuthRequest,
  type UpdateBackendConfigRequest,
  type UpdateBackendJobRequest,
  type UpdateBackendStorageRequest,
} from "./client";

const appIdSchema = z.string().min(1).max(255).describe("The app ID of the Amplify app.");

const environmentNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("The name of the backend environment.");

const resourceNameSchema = z.string().min(1).max(255).describe("The name of this resource.");

const sessionIdSchema = z.string().min(1).max(255).describe("The session ID of the challenge token.");

const jobIdSchema = z.string().min(1).max(255).describe("The ID for the job.");

const storageServiceSchema = z.enum(["S3"]).describe("The name of the storage service.");

const backendEnvironmentNameField = environmentNameSchema.describe("The name of the backend environment.");

const authModeSchema = z
  .enum(["API_KEY", "AWS_IAM", "AMAZON_COGNITO_USER_POOLS", "OPENID_CONNECT"])
  .describe("Describes the authentication mode.");

const settingsSchema = z
  .object({
    CognitoUserPoolId: z.string().optional().describe("The Amazon Cognito user pool ID."),
    Description: z.string().optional().describe("The API key description for API_KEY."),
    ExpirationTime: z.number().optional().describe("The API key expiration time for API_KEY."),
    OpenIDAuthTTL: z.string().optional().describe("The expiry time for the OpenID authentication mechanism."),
    OpenIDClientId: z.string().optional().describe("The clientID for openID."),
    OpenIDIatTTL: z.string().optional().describe("The expiry time for the OpenID authentication mechanism."),
    OpenIDIssueURL: z.string().optional().describe("The openID issuer URL."),
    OpenIDProviderName: z.string().optional().describe("The OpenID provider name."),
  })
  .describe("The authentication settings for accessing provisioned data models.");

const backendAPIAuthTypeSchema = z
  .object({ Mode: authModeSchema.optional(), Settings: settingsSchema.optional() })
  .describe("Describes the auth types for your configured data models.");

const backendAPIResourceConfigSchema = z
  .object({
    AdditionalAuthTypes: z.array(backendAPIAuthTypeSchema).optional(),
    ApiName: z.string().optional().describe("The API name used to interact with the data model."),
    ConflictResolution: z
      .object({
        ResolutionStrategy: z
          .enum(["OPTIMISTIC_CONCURRENCY", "LAMBDA", "AUTOMERGE", "NONE"])
          .optional()
          .describe("The strategy for conflict resolution."),
      })
      .optional()
      .describe("The conflict resolution configuration for your data model."),
    DefaultAuthType: backendAPIAuthTypeSchema.optional(),
    Service: z.string().optional().describe("The service used to provision and interact with the data model."),
    TransformSchema: z.string().optional().describe("The definition of the data model in the annotated transform."),
  })
  .describe("The resource config for the data model, configured as a part of the Amplify project.");

const authenticationResourcesSchema = z
  .enum(["USER_POOL_ONLY", "IDENTITY_POOL_AND_USER_POOL"])
  .describe("Whether to configure only authentication or authentication and authorization.");

const authServiceSchema = z.enum(["COGNITO"]).describe("The service name for the auth resource.");

const deliveryMethodSchema = z.enum(["EMAIL", "SMS"]).describe("The type of verification message to send.");

const emailSettingsSchema = z
  .object({ EmailMessage: z.string().optional(), EmailSubject: z.string().optional() })
  .describe("The configuration for the email sent when an app user forgets their password.");

const smsSettingsSchema = z
  .object({ SmsMessage: z.string().optional() })
  .describe("SMS settings for authentication.");

const identityPoolConfigSchema = z
  .object({
    IdentityPoolName: z.string().min(1).describe("Name of the Amazon Cognito identity pool."),
    UnauthenticatedLogin: z.boolean().describe("Whether guest authorization is enabled."),
  })
  .describe("Describes authorization configurations for the auth resources.");

const mfaSettingsSchema = z
  .object({
    MfaTypes: z.array(z.enum(["SMS", "TOTP"])).optional().describe("The supported MFA types."),
    SmsMessage: z.string().optional().describe("The body of the SMS message."),
  })
  .describe("The settings of your MFA configuration.");

const oAuthScopesSchema = z
  .array(z.enum(["PHONE", "EMAIL", "OPENID", "PROFILE", "AWS_COGNITO_SIGNIN_USER_ADMIN"]))
  .describe("List of OAuth-related flows.");

const socialProviderSettingsSchema = z
  .object({
    Facebook: z.object({ ClientId: z.string().optional(), ClientSecret: z.string().optional() }).optional(),
    Google: z.object({ ClientId: z.string().optional(), ClientSecret: z.string().optional() }).optional(),
    LoginWithAmazon: z.object({ ClientId: z.string().optional(), ClientSecret: z.string().optional() }).optional(),
    SignInWithApple: z
      .object({
        ClientId: z.string().optional(),
        KeyId: z.string().optional(),
        PrivateKey: z.string().optional(),
        TeamId: z.string().optional(),
      })
      .optional(),
  })
  .describe("The settings for using the social identity providers.");

const userPoolConfigSchema = z
  .object({
    ForgotPassword: z
      .object({
        DeliveryMethod: deliveryMethodSchema,
        EmailSettings: emailSettingsSchema.optional(),
        SmsSettings: smsSettingsSchema.optional(),
      })
      .optional(),
    Mfa: z
      .object({ MFAMode: z.enum(["ON", "OFF", "OPTIONAL"]), Settings: mfaSettingsSchema.optional() })
      .optional(),
    OAuth: z
      .object({
        DomainPrefix: z.string().optional(),
        OAuthGrantType: z.enum(["CODE", "IMPLICIT"]),
        OAuthScopes: oAuthScopesSchema,
        RedirectSignInURIs: z.array(z.string()),
        RedirectSignOutURIs: z.array(z.string()),
        SocialProviderSettings: socialProviderSettingsSchema.optional(),
      })
      .optional(),
    PasswordPolicy: z
      .object({
        AdditionalConstraints: z
          .array(z.enum(["REQUIRE_DIGIT", "REQUIRE_LOWERCASE", "REQUIRE_SYMBOL", "REQUIRE_UPPERCASE"]))
          .optional(),
        MinimumLength: z.number().describe("The minimum password length."),
      })
      .optional(),
    RequiredSignUpAttributes: z
      .array(
        z.enum([
          "ADDRESS",
          "BIRTHDATE",
          "EMAIL",
          "FAMILY_NAME",
          "GENDER",
          "GIVEN_NAME",
          "LOCALE",
          "MIDDLE_NAME",
          "NAME",
          "NICKNAME",
          "PHONE_NUMBER",
          "PICTURE",
          "PREFERRED_USERNAME",
          "PROFILE",
          "UPDATED_AT",
          "WEBSITE",
          "ZONE_INFO",
        ])
      )
      .describe("The required attributes to sign up new users in the user pool."),
    SignInMethod: z.enum(["EMAIL", "EMAIL_AND_PHONE_NUMBER", "PHONE_NUMBER", "USERNAME"]),
    UserPoolName: z.string().min(1).describe("The Amazon Cognito user pool name."),
    VerificationMessage: z
      .object({
        DeliveryMethod: deliveryMethodSchema,
        EmailSettings: emailSettingsSchema.optional(),
        SmsSettings: smsSettingsSchema.optional(),
      })
      .optional(),
  })
  .describe("Describes the Amazon Cognito user pool configuration.");

const storagePermissionsSchema = z
  .object({
    Authenticated: z
      .array(z.enum(["READ", "CREATE_AND_UPDATE", "DELETE"]))
      .describe("Authenticated user permissions for the S3 bucket."),
    UnAuthenticated: z
      .array(z.enum(["READ", "CREATE_AND_UPDATE", "DELETE"]))
      .optional()
      .describe("Unauthenticated user permissions for the S3 bucket."),
  })
  .describe("Describes the read, write, and delete permissions against your storage S3 bucket.");

const loginAuthConfigSchema = z
  .object({
    AwsCognitoIdentityPoolId: z.string().optional(),
    AwsCognitoRegion: z.string().optional(),
    AwsUserPoolsId: z.string().optional(),
    AwsUserPoolsWebClientId: z.string().optional(),
  })
  .describe("Describes the Amazon Cognito configuration for Admin UI access.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AmplifyBackendClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AmplifyBackendClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AmplifyBackendClient) => Promise<unknown>;
}

let sharedClient: AmplifyBackendClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AmplifyBackendClient {
  if (sharedClient === null) {
    sharedClient = new AmplifyBackendClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: AmplifyBackendClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "cloneBackend",
    description: "This operation clones an existing backend.",
    method: "POST",
    path: "/backend/{appId}/environments/{backendEnvironmentName}/clone",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      targetEnvironmentName: z
        .string()
        .min(1)
        .max(255)
        .describe("The name of the destination backend environment to be created."),
    }),
    handler: (input, client) =>
      client.cloneBackend(input.appId, input.backendEnvironmentName, {
        targetEnvironmentName: input.targetEnvironmentName,
      } as CloneBackendRequest),
  }),
  defineTool({
    name: "createBackend",
    description: "This operation creates a backend for an Amplify app.",
    method: "POST",
    path: "/backend",
    inputSchema: z.object({
      appId: appIdSchema,
      appName: z.string().min(1).max(255).describe("The name of the app."),
      backendEnvironmentName: backendEnvironmentNameField,
      resourceConfig: z
        .record(z.string(), z.unknown())
        .optional()
        .describe("Defines the resource configuration for the data model in your Amplify project."),
      resourceName: resourceNameSchema.optional(),
    }),
    handler: (input, client) =>
      client.createBackend({
        appId: input.appId,
        appName: input.appName,
        backendEnvironmentName: input.backendEnvironmentName,
        resourceConfig: input.resourceConfig,
        resourceName: input.resourceName,
      } as CreateBackendRequest),
  }),
  defineTool({
    name: "createBackendAPI",
    description: "Creates a new backend API resource.",
    method: "POST",
    path: "/backend/{appId}/api",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceConfig: backendAPIResourceConfigSchema,
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.createBackendAPI(input.appId, {
        backendEnvironmentName: input.backendEnvironmentName,
        resourceConfig: input.resourceConfig as BackendAPIResourceConfig,
        resourceName: input.resourceName,
      } as CreateBackendAPIRequest),
  }),
  defineTool({
    name: "createBackendAuth",
    description: "Creates a new backend authentication resource.",
    method: "POST",
    path: "/backend/{appId}/auth",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceConfig: z.object({
        AuthResources: authenticationResourcesSchema,
        IdentityPoolConfigs: identityPoolConfigSchema.optional(),
        Service: authServiceSchema,
        UserPoolConfigs: userPoolConfigSchema,
      }),
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.createBackendAuth(input.appId, {
        backendEnvironmentName: input.backendEnvironmentName,
        resourceConfig: input.resourceConfig,
        resourceName: input.resourceName,
      } as CreateBackendAuthRequest),
  }),
  defineTool({
    name: "createBackendConfig",
    description: "Creates a config object for a backend.",
    method: "POST",
    path: "/backend/{appId}/config",
    inputSchema: z.object({
      appId: appIdSchema,
      backendManagerAppId: z.string().optional().describe("The app ID for the backend manager."),
    }),
    handler: (input, client) =>
      client.createBackendConfig(input.appId, {
        backendManagerAppId: input.backendManagerAppId,
      } as CreateBackendConfigRequest),
  }),
  defineTool({
    name: "createBackendStorage",
    description: "Creates a backend storage resource.",
    method: "POST",
    path: "/backend/{appId}/storage",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceConfig: z.object({
        BucketName: z.string().optional().describe("The name of the S3 bucket."),
        Permissions: storagePermissionsSchema,
        ServiceName: storageServiceSchema,
      }),
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.createBackendStorage(input.appId, {
        backendEnvironmentName: input.backendEnvironmentName,
        resourceConfig: input.resourceConfig,
        resourceName: input.resourceName,
      } as CreateBackendStorageRequest),
  }),
  defineTool({
    name: "createToken",
    description: "Generates a one-time challenge code to authenticate a user into your Amplify Admin UI.",
    method: "POST",
    path: "/backend/{appId}/challenge",
    inputSchema: z.object({ appId: appIdSchema }),
    handler: (input, client) => client.createToken(input.appId),
  }),
  defineTool({
    name: "deleteBackend",
    description: "Removes an existing environment from your Amplify project.",
    method: "POST",
    path: "/backend/{appId}/environments/{backendEnvironmentName}/remove",
    inputSchema: z.object({ appId: appIdSchema, backendEnvironmentName: backendEnvironmentNameField }),
    handler: (input, client) => client.deleteBackend(input.appId, input.backendEnvironmentName),
  }),
  defineTool({
    name: "deleteBackendAPI",
    description: "Deletes an existing backend API resource.",
    method: "POST",
    path: "/backend/{appId}/api/{backendEnvironmentName}/remove",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceConfig: backendAPIResourceConfigSchema.optional(),
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.deleteBackendAPI(input.appId, input.backendEnvironmentName, {
        resourceConfig: input.resourceConfig as BackendAPIResourceConfig | undefined,
        resourceName: input.resourceName,
      } as DeleteBackendAPIRequest),
  }),
  defineTool({
    name: "deleteBackendAuth",
    description: "Deletes an existing backend authentication resource.",
    method: "POST",
    path: "/backend/{appId}/auth/{backendEnvironmentName}/remove",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.deleteBackendAuth(input.appId, input.backendEnvironmentName, {
        resourceName: input.resourceName,
      } as DeleteBackendAuthRequest),
  }),
  defineTool({
    name: "deleteBackendStorage",
    description: "Removes the specified backend storage resource.",
    method: "POST",
    path: "/backend/{appId}/storage/{backendEnvironmentName}/remove",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceName: resourceNameSchema,
      serviceName: storageServiceSchema,
    }),
    handler: (input, client) =>
      client.deleteBackendStorage(input.appId, input.backendEnvironmentName, {
        resourceName: input.resourceName,
        serviceName: input.serviceName,
      } as DeleteBackendStorageRequest),
  }),
  defineTool({
    name: "deleteToken",
    description: "Deletes the challenge token based on the given appId and sessionId.",
    method: "POST",
    path: "/backend/{appId}/challenge/{sessionId}/remove",
    inputSchema: z.object({ appId: appIdSchema, sessionId: sessionIdSchema }),
    handler: (input, client) => client.deleteToken(input.appId, input.sessionId),
  }),
  defineTool({
    name: "generateBackendAPIModels",
    description: "Generates a model schema for an existing backend API resource.",
    method: "POST",
    path: "/backend/{appId}/api/{backendEnvironmentName}/generateModels",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.generateBackendAPIModels(input.appId, input.backendEnvironmentName, {
        resourceName: input.resourceName,
      } as ResourceNameRequest),
  }),
  defineTool({
    name: "getBackend",
    description: "Provides project-level details for your Amplify UI project.",
    method: "POST",
    path: "/backend/{appId}/details",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField.optional(),
    }),
    handler: (input, client) =>
      client.getBackend(input.appId, { backendEnvironmentName: input.backendEnvironmentName } as GetBackendRequest),
  }),
  defineTool({
    name: "getBackendAPI",
    description: "Gets the details for a backend API.",
    method: "POST",
    path: "/backend/{appId}/api/{backendEnvironmentName}/details",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceConfig: backendAPIResourceConfigSchema.optional(),
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.getBackendAPI(input.appId, input.backendEnvironmentName, {
        resourceConfig: input.resourceConfig as BackendAPIResourceConfig | undefined,
        resourceName: input.resourceName,
      } as BackendAPIResourceRequest),
  }),
  defineTool({
    name: "getBackendAPIModels",
    description: "Gets a model introspection schema for an existing backend API resource.",
    method: "POST",
    path: "/backend/{appId}/api/{backendEnvironmentName}/getModels",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.getBackendAPIModels(input.appId, input.backendEnvironmentName, {
        resourceName: input.resourceName,
      } as ResourceNameRequest),
  }),
  defineTool({
    name: "getBackendAuth",
    description: "Gets a backend auth details.",
    method: "POST",
    path: "/backend/{appId}/auth/{backendEnvironmentName}/details",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.getBackendAuth(input.appId, input.backendEnvironmentName, {
        resourceName: input.resourceName,
      } as ResourceNameRequest),
  }),
  defineTool({
    name: "getBackendJob",
    description: "Returns information about a specific job.",
    method: "GET",
    path: "/backend/{appId}/job/{backendEnvironmentName}/{jobId}",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      jobId: jobIdSchema,
    }),
    handler: (input, client) => client.getBackendJob(input.appId, input.backendEnvironmentName, input.jobId),
  }),
  defineTool({
    name: "updateBackendJob",
    description: "Updates a specific job.",
    method: "POST",
    path: "/backend/{appId}/job/{backendEnvironmentName}/{jobId}",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      jobId: jobIdSchema,
      operation: z.string().optional().describe("Filters response objects by operation name."),
      status: z.string().optional().describe("Filters response objects by status."),
    }),
    handler: (input, client) =>
      client.updateBackendJob(input.appId, input.backendEnvironmentName, input.jobId, {
        operation: input.operation,
        status: input.status,
      } as UpdateBackendJobRequest),
  }),
  defineTool({
    name: "getBackendStorage",
    description: "Gets details for a backend storage resource.",
    method: "POST",
    path: "/backend/{appId}/storage/{backendEnvironmentName}/details",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.getBackendStorage(input.appId, input.backendEnvironmentName, {
        resourceName: input.resourceName,
      } as GetBackendStorageRequest),
  }),
  defineTool({
    name: "getToken",
    description: "Gets the challenge token based on the given appId and sessionId.",
    method: "GET",
    path: "/backend/{appId}/challenge/{sessionId}",
    inputSchema: z.object({ appId: appIdSchema, sessionId: sessionIdSchema }),
    handler: (input, client) => client.getToken(input.appId, input.sessionId),
  }),
  defineTool({
    name: "importBackendAuth",
    description: "Imports an existing backend authentication resource.",
    method: "POST",
    path: "/backend/{appId}/auth/{backendEnvironmentName}/import",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      identityPoolId: z.string().optional().describe("The ID of the Amazon Cognito identity pool."),
      nativeClientId: z.string().min(1).describe("The ID of the Amazon Cognito native client."),
      userPoolId: z.string().min(1).describe("The ID of the Amazon Cognito user pool."),
      webClientId: z.string().min(1).describe("The ID of the Amazon Cognito web client."),
    }),
    handler: (input, client) =>
      client.importBackendAuth(input.appId, input.backendEnvironmentName, {
        identityPoolId: input.identityPoolId,
        nativeClientId: input.nativeClientId,
        userPoolId: input.userPoolId,
        webClientId: input.webClientId,
      } as ImportBackendAuthRequest),
  }),
  defineTool({
    name: "importBackendStorage",
    description: "Imports an existing backend storage resource.",
    method: "POST",
    path: "/backend/{appId}/storage/{backendEnvironmentName}/import",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      bucketName: z.string().optional().describe("The name of the S3 bucket."),
      serviceName: storageServiceSchema,
    }),
    handler: (input, client) =>
      client.importBackendStorage(input.appId, input.backendEnvironmentName, {
        bucketName: input.bucketName,
        serviceName: input.serviceName,
      } as ImportBackendStorageRequest),
  }),
  defineTool({
    name: "listBackendJobs",
    description: "Lists the jobs for the backend of an Amplify app.",
    method: "POST",
    path: "/backend/{appId}/job/{backendEnvironmentName}",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
      jobId: jobIdSchema.optional(),
      maxResults: z.number().int().min(1).max(25).optional().describe("The maximum number of results in the response."),
      nextToken: z.string().optional().describe("The token for the next set of results."),
      operation: z.string().optional().describe("Filters response objects by operation name."),
      status: z.string().optional().describe("Filters response objects by status."),
    }),
    handler: (input, client) =>
      client.listBackendJobs(
        input.appId,
        input.backendEnvironmentName,
        {
          jobId: input.jobId,
          maxResults: input.maxResults,
          nextToken: input.nextToken,
          operation: input.operation,
          status: input.status,
        } as ListBackendJobsRequest,
        { MaxResults: input.MaxResults, NextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "listS3Buckets",
    description: "The list of S3 buckets in your account.",
    method: "POST",
    path: "/s3Buckets",
    inputSchema: z.object({
      nextToken: z.string().optional().describe("Reserved for future use."),
    }),
    handler: (input, client) =>
      client.listS3Buckets({ nextToken: input.nextToken } as ListS3BucketsRequest),
  }),
  defineTool({
    name: "removeAllBackends",
    description: "Removes all backend environments from your Amplify project.",
    method: "POST",
    path: "/backend/{appId}/remove",
    inputSchema: z.object({
      appId: appIdSchema,
      cleanAmplifyApp: z.boolean().optional().describe("Cleans up the Amplify Console app if true."),
    }),
    handler: (input, client) =>
      client.removeAllBackends(input.appId, {
        cleanAmplifyApp: input.cleanAmplifyApp,
      } as RemoveAllBackendsRequest),
  }),
  defineTool({
    name: "removeBackendConfig",
    description: "Removes the AWS resources required to access the Amplify Admin UI.",
    method: "POST",
    path: "/backend/{appId}/config/remove",
    inputSchema: z.object({ appId: appIdSchema }),
    handler: (input, client) => client.removeBackendConfig(input.appId),
  }),
  defineTool({
    name: "updateBackendAPI",
    description: "Updates an existing backend API resource.",
    method: "POST",
    path: "/backend/{appId}/api/{backendEnvironmentName}",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceConfig: backendAPIResourceConfigSchema.optional(),
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.updateBackendAPI(input.appId, input.backendEnvironmentName, {
        resourceConfig: input.resourceConfig as BackendAPIResourceConfig | undefined,
        resourceName: input.resourceName,
      } as BackendAPIResourceRequest),
  }),
  defineTool({
    name: "updateBackendAuth",
    description: "Updates an existing backend authentication resource.",
    method: "POST",
    path: "/backend/{appId}/auth/{backendEnvironmentName}",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceConfig: z.object({
        AuthResources: authenticationResourcesSchema,
        IdentityPoolConfigs: z
          .object({ UnauthenticatedLogin: z.boolean().optional() })
          .optional()
          .describe("Describes the authorization configuration for the Amazon Cognito identity pool."),
        Service: authServiceSchema,
        UserPoolConfigs: z
          .object({
            ForgotPassword: z
              .object({
                DeliveryMethod: deliveryMethodSchema.optional(),
                EmailSettings: emailSettingsSchema.optional(),
                SmsSettings: smsSettingsSchema.optional(),
              })
              .optional(),
            Mfa: z
              .object({
                MFAMode: z.enum(["ON", "OFF", "OPTIONAL"]).optional(),
                Settings: mfaSettingsSchema.optional(),
              })
              .optional(),
            OAuth: z
              .object({
                DomainPrefix: z.string().optional(),
                OAuthGrantType: z.enum(["CODE", "IMPLICIT"]).optional(),
                OAuthScopes: oAuthScopesSchema.optional(),
                RedirectSignInURIs: z.array(z.string()).optional(),
                RedirectSignOutURIs: z.array(z.string()).optional(),
                SocialProviderSettings: socialProviderSettingsSchema.optional(),
              })
              .optional(),
            PasswordPolicy: z
              .object({
                AdditionalConstraints: z
                  .array(z.enum(["REQUIRE_DIGIT", "REQUIRE_LOWERCASE", "REQUIRE_SYMBOL", "REQUIRE_UPPERCASE"]))
                  .optional(),
                MinimumLength: z.number().optional(),
              })
              .optional(),
            VerificationMessage: z
              .object({
                DeliveryMethod: deliveryMethodSchema,
                EmailSettings: emailSettingsSchema.optional(),
                SmsSettings: smsSettingsSchema.optional(),
              })
              .optional(),
          })
          .optional(),
      }),
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.updateBackendAuth(input.appId, input.backendEnvironmentName, {
        resourceConfig: input.resourceConfig,
        resourceName: input.resourceName,
      } as UpdateBackendAuthRequest),
  }),
  defineTool({
    name: "updateBackendConfig",
    description: "Updates the AWS resources required to access the Amplify Admin UI.",
    method: "POST",
    path: "/backend/{appId}/config/update",
    inputSchema: z.object({ appId: appIdSchema, loginAuthConfig: loginAuthConfigSchema.optional() }),
    handler: (input, client) =>
      client.updateBackendConfig(input.appId, {
        loginAuthConfig: input.loginAuthConfig,
      } as UpdateBackendConfigRequest),
  }),
  defineTool({
    name: "updateBackendStorage",
    description: "Updates an existing backend storage resource.",
    method: "POST",
    path: "/backend/{appId}/storage/{backendEnvironmentName}",
    inputSchema: z.object({
      appId: appIdSchema,
      backendEnvironmentName: backendEnvironmentNameField,
      resourceConfig: z.object({
        Permissions: storagePermissionsSchema,
        ServiceName: storageServiceSchema,
      }),
      resourceName: resourceNameSchema,
    }),
    handler: (input, client) =>
      client.updateBackendStorage(input.appId, input.backendEnvironmentName, {
        resourceConfig: input.resourceConfig,
        resourceName: input.resourceName,
      } as UpdateBackendStorageRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AmplifyBackendClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
