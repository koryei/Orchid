/**
 * Semantic MCP server for the Firebase App Distribution API (v1alpha).
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to
 * {@link FirebaseAppDistributionClient}.
 */
import { z } from "zod";
import {
  FirebaseAppDistributionClient,
  type AppView,
  type ClientConfig,
  type CreateReleaseNotesRequest,
  type EnableAccessOnReleaseRequest,
  type Json,
  type ReleaseTest,
  type TestConfig,
} from "./client.js";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonSchema), z.record(jsonSchema)])
);

const mobilesdkAppId = z
  .string()
  .min(1)
  .describe(
    "Unique id for a Firebase app of the format {version}:{project_number}:{platform}:{hash(bundle_id)}."
  );
const releaseId = z.string().min(1).describe("Release identifier.");
const resourceName = z
  .string()
  .min(1)
  .describe("Fully qualified resource name, e.g. projects/123/apps/1:2:android:abc/releases/r1/tests/t1.");

const appView = z
  .enum(["APP_VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .optional()
  .describe("App view; FULL additionally populates aab_state.");

const testDeviceSchema = z
  .object({
    locale: z.string().optional().describe("Locale of the device during the test, e.g. en_US."),
    model: z.string().min(1).describe("Device model."),
    orientation: z.string().optional().describe("Device orientation during the test."),
    version: z.string().min(1).describe("Device version (API level on Android)."),
  })
  .strict();

const loginCredentialFieldHintsSchema = z
  .object({
    passwordResourceName: z.string().optional().describe("Android resource name of the password field."),
    usernameResourceName: z.string().optional().describe("Android resource name of the username field."),
  })
  .strict();

const loginCredentialSchema = z
  .object({
    fieldHints: loginCredentialFieldHintsSchema.optional(),
    google: z.boolean().optional().describe("Whether the credentials are for Google."),
    password: z.string().optional().describe("Password for automated tests."),
    username: z.string().optional().describe("Username for automated tests."),
  })
  .strict();

const appCrashSchema = z
  .object({
    message: z.string().optional().describe("Message associated with the crash."),
    stackTrace: z.string().optional().describe("Raw stack trace."),
  })
  .strict();

const roboStatsSchema = z
  .object({
    actionsPerformed: z.number().int().optional(),
    crawlDuration: z.string().optional().describe("Duration of the crawl, in protobuf duration form."),
    distinctVisitedScreens: z.number().int().optional(),
    mainActivityCrawlTimedOut: z.boolean().optional(),
  })
  .strict();

const deviceExecutionSchema = z
  .object({
    appCrash: appCrashSchema.optional(),
    crawlGraphUri: z.string().optional(),
    device: testDeviceSchema.optional(),
    failedReason: z.string().optional(),
    inconclusiveReason: z.string().optional(),
    resultsStoragePath: z.string().optional(),
    roboStats: roboStatsSchema.optional(),
    screenshotUris: z.array(z.string()).optional(),
    state: z.enum(["TEST_STATE_UNSPECIFIED", "IN_PROGRESS", "PASSED", "FAILED", "INCONCLUSIVE"]).optional(),
    videoUri: z.string().optional(),
  })
  .strict();

const releaseTestSchema = z
  .object({
    createTime: z.string().optional().describe("Timestamp when the test was run."),
    deviceExecutions: z.array(deviceExecutionSchema).optional().describe("Results of the test per device."),
    loginCredential: loginCredentialSchema.optional(),
    name: resourceName.optional(),
  })
  .strict();

const testConfigSchema = z
  .object({
    name: z.string().optional().describe("Test configuration resource name."),
    roboCrawler: z
      .object({ loginCredential: loginCredentialSchema.optional() })
      .strict()
      .optional()
      .describe("Robo crawler configuration."),
    testDevices: z.array(testDeviceSchema).optional().describe("Devices the tests run on."),
  })
  .strict();

const releaseNotesRequestSchema = z
  .object({ releaseNotes: z.object({ releaseNotes: z.string().optional() }).strict().optional() })
  .strict();

const enableAccessRequestSchema = z
  .object({
    buildVersion: z.string().optional().describe("Deprecated and ignored."),
    displayVersion: z.string().optional().describe("Deprecated and ignored."),
    emails: z.array(z.string()).optional().describe("Email addresses granted access to the release."),
    groupIds: z.array(z.string()).optional().describe("Group aliases granted access to the release."),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: FirebaseAppDistributionClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface EmptyInput {
  readonly [key: string]: never;
}

const emptySchema = z.object({}).strict() as z.ZodType<EmptyInput, z.ZodTypeDef, unknown>;

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "firebaseappdistribution_apps_get",
    description: "Get a Firebase app, if it exists, optionally with the FULL app view.",
    method: "GET",
    path: "/v1alpha/apps/{mobilesdkAppId}",
    operationId: "firebaseappdistribution.apps.get",
    inputSchema: z.object({ mobilesdkAppId, appView }).strict(),
    handler: (input: { mobilesdkAppId: string; appView?: AppView }, { client }) =>
      client.getApp(input.mobilesdkAppId, input.appView),
  }),
  defineTool({
    name: "firebaseappdistribution_apps_provisionApp",
    description: "Provision app distribution for an existing Firebase app.",
    method: "POST",
    path: "/v1alpha/apps/{mobilesdkAppId}",
    operationId: "firebaseappdistribution.apps.provisionApp",
    inputSchema: z.object({ mobilesdkAppId }).strict(),
    handler: (input: { mobilesdkAppId: string }, { client }) => client.provisionApp(input.mobilesdkAppId),
  }),
  defineTool({
    name: "firebaseappdistribution_apps_getJwt",
    description: "Get a JWT token for a Firebase app.",
    method: "GET",
    path: "/v1alpha/apps/{mobilesdkAppId}/jwt",
    operationId: "firebaseappdistribution.apps.getJwt",
    inputSchema: z.object({ mobilesdkAppId }).strict(),
    handler: (input: { mobilesdkAppId: string }, { client }) => client.getJwt(input.mobilesdkAppId),
  }),
  defineTool({
    name: "firebaseappdistribution_apps_release_by_hash_get",
    description: "Get a release by binary upload hash.",
    method: "GET",
    path: "/v1alpha/apps/{mobilesdkAppId}/release_by_hash/{uploadHash}",
    operationId: "firebaseappdistribution.apps.release_by_hash.get",
    inputSchema: z
      .object({
        mobilesdkAppId,
        uploadHash: z.string().min(1).describe("The hash for the upload."),
      })
      .strict(),
    handler: (input: { mobilesdkAppId: string; uploadHash: string }, { client }) =>
      client.getReleaseByUploadHash(input.mobilesdkAppId, input.uploadHash),
  }),
  defineTool({
    name: "firebaseappdistribution_apps_releases_enable_access",
    description: "Enable access on a release for testers, by email address or group alias.",
    method: "POST",
    path: "/v1alpha/apps/{mobilesdkAppId}/releases/{releaseId}/enable_access",
    operationId: "firebaseappdistribution.apps.releases.enable_access",
    inputSchema: z.object({ mobilesdkAppId, releaseId, body: enableAccessRequestSchema.optional() }).strict(),
    handler: (
      input: { mobilesdkAppId: string; releaseId: string; body?: EnableAccessOnReleaseRequest },
      { client }
    ) => client.enableAccessOnRelease(input.mobilesdkAppId, input.releaseId, input.body),
  }),
  defineTool({
    name: "firebaseappdistribution_apps_releases_notes_create",
    description: "Create release notes on a release.",
    method: "POST",
    path: "/v1alpha/apps/{mobilesdkAppId}/releases/{releaseId}/notes",
    operationId: "firebaseappdistribution.apps.releases.notes.create",
    inputSchema: z.object({ mobilesdkAppId, releaseId, body: releaseNotesRequestSchema }).strict(),
    handler: (
      input: { mobilesdkAppId: string; releaseId: string; body: CreateReleaseNotesRequest },
      { client }
    ) => client.createReleaseNotes(input.mobilesdkAppId, input.releaseId, input.body),
  }),
  defineTool({
    name: "firebaseappdistribution_apps_testers_getTesterUdids",
    description: "Get UDIDs of tester iOS devices in a project for a Firebase app.",
    method: "GET",
    path: "/v1alpha/apps/{mobilesdkAppId}/testers:getTesterUdids",
    operationId: "firebaseappdistribution.apps.testers.getTesterUdids",
    inputSchema: z
      .object({
        mobilesdkAppId,
        project: z.string().optional().describe("Project name, format projects/{project_number}."),
      })
      .strict(),
    handler: (input: { mobilesdkAppId: string; project?: string }, { client }) =>
      client.getTesterUdids(input.mobilesdkAppId, input.project),
  }),
  defineTool({
    name: "firebaseappdistribution_apps_upload_status_get",
    description: "Get binary upload status by upload token.",
    method: "GET",
    path: "/v1alpha/apps/{mobilesdkAppId}/upload_status/{uploadToken}",
    operationId: "firebaseappdistribution.apps.upload_status.get",
    inputSchema: z
      .object({
        mobilesdkAppId,
        uploadToken: z.string().min(1).describe("The token for the upload."),
      })
      .strict(),
    handler: (input: { mobilesdkAppId: string; uploadToken: string }, { client }) =>
      client.getUploadStatus(input.mobilesdkAppId, input.uploadToken),
  }),
  defineTool({
    name: "firebaseappdistribution_projects_apps_releases_tests_get",
    description: "Get results for an automated test run on a release.",
    method: "GET",
    path: "/v1alpha/{name}",
    operationId: "firebaseappdistribution.projects.apps.releases.tests.get",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input: { name: string }, { client }) => client.getReleaseTest(input.name),
  }),
  defineTool({
    name: "firebaseappdistribution_projects_apps_updateTestConfig",
    description: "Update the automated test configuration of an app.",
    method: "PATCH",
    path: "/v1alpha/{name}",
    operationId: "firebaseappdistribution.projects.apps.updateTestConfig",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Test configuration resource name."),
        updateMask: z.string().optional().describe("Comma separated list of fields to update."),
        testConfig: testConfigSchema,
      })
      .strict(),
    handler: (input: { name: string; updateMask?: string; testConfig: TestConfig }, { client }) =>
      client.updateTestConfig(input.name, input.testConfig, input.updateMask),
  }),
  defineTool({
    name: "firebaseappdistribution_projects_apps_releases_tests_list",
    description: "List results for automated tests run on a release.",
    method: "GET",
    path: "/v1alpha/{parent}/tests",
    operationId: "firebaseappdistribution.projects.apps.releases.tests.list",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Release resource name, the parent of the tests."),
        pageSize: z.number().int().positive().optional().describe("Maximum number of tests to return."),
        pageToken: z.string().optional().describe("Token from a previous list call."),
      })
      .strict(),
    handler: (input: { parent: string; pageSize?: number; pageToken?: string }, { client }) =>
      client.listReleaseTests(input.parent, input.pageSize, input.pageToken),
  }),
  defineTool({
    name: "firebaseappdistribution_projects_apps_releases_tests_create",
    description: "Run automated tests on a release.",
    method: "POST",
    path: "/v1alpha/{parent}/tests",
    operationId: "firebaseappdistribution.projects.apps.releases.tests.create",
    inputSchema: z
      .object({
        parent: z.string().min(1).describe("Release resource name, the parent of the test."),
        releaseTestId: z
          .string()
          .optional()
          .describe("ID for the test; 4-63 characters of /a-z-/; generated when omitted."),
        releaseTest: releaseTestSchema,
      })
      .strict(),
    handler: (input: { parent: string; releaseTestId?: string; releaseTest: ReleaseTest }, { client }) =>
      client.createReleaseTest(input.parent, input.releaseTest, input.releaseTestId),
  }),
  defineTool({
    name: "firebaseappdistribution_projects_testers_getUdids",
    description: "Get UDIDs of tester iOS devices in a project.",
    method: "GET",
    path: "/v1alpha/{project}/testers:udids",
    operationId: "firebaseappdistribution.projects.testers.getUdids",
    inputSchema: z
      .object({
        project: z.string().min(1).describe("Project name, format projects/{project_number}."),
        mobilesdkAppId: z.string().optional().describe("Optional Firebase app ID filter."),
      })
      .strict(),
    handler: (input: { project: string; mobilesdkAppId?: string }, { client }) =>
      client.getProjectTesterUdids(input.project, input.mobilesdkAppId),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new FirebaseAppDistributionClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
