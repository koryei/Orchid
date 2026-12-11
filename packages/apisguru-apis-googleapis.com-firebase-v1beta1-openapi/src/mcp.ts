import { z } from "zod";
import {
  ApiError,
  FirebaseClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
} from "./client";
import { MAX_PATH_PARAM_LENGTH, summarizeIssues } from "./guard";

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

/** Semantic MCP server exposing every operation of the Firebase Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-firebase-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Short, bounded free-text input: no unbounded quantifiers, so matching is linear. */
function shortText(label: string): z.ZodString {
  return z.string().min(1).max(MAX_PATH_PARAM_LENGTH).describe(label);
}

/** Common Google API system parameters shared by every method. */
const googleFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).max(8192).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().min(1).max(256).optional().describe("JSONP callback name."),
  fields: z.string().min(1).max(4096).optional().describe("Selector for fields in a partial response."),
  key: z.string().min(1).max(512).optional().describe("API key that identifies the calling project."),
  oauthToken: z.string().min(1).max(8192).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().min(1).max(256).optional().describe("Opaque quota bucket for server-side apps."),
  uploadProtocol: z.string().min(1).max(64).optional().describe("Upload protocol for media requests."),
  uploadType: z.string().min(1).max(64).optional().describe("Legacy upload protocol for media requests."),
};

const pagingFields = {
  pageSize: z
    .number()
    .int()
    .nonnegative()
    .max(1_000_000)
    .optional()
    .describe("Maximum number of entries to return."),
  pageToken: z.string().min(1).max(4096).optional().describe("Token from a previous call to resume listing."),
};

const showDeletedField = z.boolean().optional().describe("Also return resources in the DELETED state.");

const nameField = shortText("Resource name of the target, e.g. projects/PROJECT_ID/webApps/APP_ID.");

const parentField = shortText("Resource name of the parent, e.g. projects/PROJECT_ID.");

const projectField = shortText("Resource name of an existing GCP project, e.g. projects/PROJECT_ID.");

const appStateField = z.enum(["STATE_UNSPECIFIED", "ACTIVE", "DELETED"]);

const webAppBody = z
  .object({
    name: z.string().max(1024).optional(),
    appId: z.string().max(256).optional(),
    displayName: z.string().max(256).optional(),
    appUrls: z.array(z.string().max(2048)).max(100).optional(),
    projectId: z.string().max(256).optional(),
    apiKeyId: z.string().max(256).optional(),
    etag: z.string().max(256).optional(),
    expireTime: z.string().max(64).optional(),
    state: appStateField.optional(),
    webId: z.string().max(256).optional(),
  })
  .strict();

const androidAppBody = z
  .object({
    name: z.string().max(1024).optional(),
    appId: z.string().max(256).optional(),
    displayName: z.string().max(256).optional(),
    packageName: z.string().max(256).optional(),
    projectId: z.string().max(256).optional(),
    apiKeyId: z.string().max(256).optional(),
    etag: z.string().max(256).optional(),
    expireTime: z.string().max(64).optional(),
    sha1Hashes: z.array(z.string().max(256)).max(100).optional(),
    sha256Hashes: z.array(z.string().max(256)).max(100).optional(),
    state: appStateField.optional(),
  })
  .strict();

const iosAppBody = z
  .object({
    name: z.string().max(1024).optional(),
    appId: z.string().max(256).optional(),
    displayName: z.string().max(256).optional(),
    bundleId: z.string().max(256).optional(),
    appStoreId: z.string().max(64).optional(),
    teamId: z.string().max(64).optional(),
    projectId: z.string().max(256).optional(),
    apiKeyId: z.string().max(256).optional(),
    etag: z.string().max(256).optional(),
    expireTime: z.string().max(64).optional(),
    state: appStateField.optional(),
  })
  .strict();

const shaCertificateBody = z
  .object({
    name: z.string().max(1024).optional(),
    shaHash: z.string().max(256).optional(),
    certType: z.enum(["SHA_CERTIFICATE_TYPE_UNSPECIFIED", "SHA_1", "SHA_256"]).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Turn any failure into a bounded, credential-free tool error. */
function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = message.slice(0, 300);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

function defineTool<Schema extends z.ZodTypeAny>(config: {
  name: string;
  description: string;
  operationId: string;
  inputSchema: Schema;
  execute: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool {
  const endpoint = ENDPOINTS_BY_ID.get(config.operationId);
  if (!endpoint) {
    throw new Error(`Unknown operationId: ${config.operationId}`);
  }
  return {
    name: config.name,
    description: config.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        const messages = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
        return errorResult(new Error(summarizeIssues(messages)));
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FirebaseClient): readonly McpTool[] {
  return [
    defineTool({
      name: "firebase_availableProjects_list",
      description:
        "Lists each GCP Project that can have Firebase resources added to it (GET /v1beta1/availableProjects).",
      operationId: "firebase.availableProjects.list",
      inputSchema: z.object({ ...googleFields, ...pagingFields }).strict(),
      execute: (input) => client.listAvailableProjects(input),
    }),
    defineTool({
      name: "firebase_projects_list",
      description: "Lists each FirebaseProject accessible to the caller (GET /v1beta1/projects).",
      operationId: "firebase.projects.list",
      inputSchema: z.object({ ...googleFields, ...pagingFields, showDeleted: showDeletedField }).strict(),
      execute: (input) => client.listProjects(input),
    }),
    defineTool({
      name: "firebase_projects_androidApps_sha_delete",
      description: "Removes a ShaCertificate from the specified AndroidApp (DELETE /v1beta1/{name}).",
      operationId: "firebase.projects.androidApps.sha.delete",
      inputSchema: z.object({ ...googleFields, name: nameField }).strict(),
      execute: (input) => client.deleteShaCertificate(input),
    }),
    defineTool({
      name: "firebase_projects_webApps_getConfig",
      description: "Gets the configuration artifact of the specified WebApp (GET /v1beta1/{name}).",
      operationId: "firebase.projects.webApps.getConfig",
      inputSchema: z.object({ ...googleFields, name: nameField }).strict(),
      execute: (input) => client.getWebAppConfig(input),
    }),
    defineTool({
      name: "firebase_projects_webApps_patch",
      description: "Updates the attributes of the specified WebApp (PATCH /v1beta1/{name}).",
      operationId: "firebase.projects.webApps.patch",
      inputSchema: z
        .object({
          ...googleFields,
          name: nameField,
          updateMask: z
            .string()
            .min(1)
            .max(4096)
            .optional()
            .describe("Comma-separated list of fields of the WebApp to update."),
          body: webAppBody.optional().describe("WebApp fields to apply."),
        })
        .strict(),
      execute: (input) => client.patchWebApp(input),
    }),
    defineTool({
      name: "firebase_projects_webApps_remove",
      description: "Removes the specified WebApp from the FirebaseProject (POST /v1beta1/{name}:remove).",
      operationId: "firebase.projects.webApps.remove",
      inputSchema: z
        .object({
          ...googleFields,
          name: nameField,
          body: z
            .object({
              allowMissing: z.boolean().optional(),
              etag: z.string().max(256).optional(),
              immediate: z.boolean().optional(),
              validateOnly: z.boolean().optional(),
            })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (input) => client.removeWebApp(input),
    }),
    defineTool({
      name: "firebase_projects_webApps_undelete",
      description: "Restores the specified WebApp to the FirebaseProject (POST /v1beta1/{name}:undelete).",
      operationId: "firebase.projects.webApps.undelete",
      inputSchema: z
        .object({
          ...googleFields,
          name: nameField,
          body: z
            .object({ etag: z.string().max(256).optional(), validateOnly: z.boolean().optional() })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (input) => client.undeleteWebApp(input),
    }),
    defineTool({
      name: "firebase_projects_androidApps_list",
      description: "Lists each AndroidApp of a FirebaseProject (GET /v1beta1/{parent}/androidApps).",
      operationId: "firebase.projects.androidApps.list",
      inputSchema: z
        .object({ ...googleFields, ...pagingFields, parent: parentField, showDeleted: showDeletedField })
        .strict(),
      execute: (input) => client.listAndroidApps(input),
    }),
    defineTool({
      name: "firebase_projects_androidApps_create",
      description: "Creates a new AndroidApp in a FirebaseProject (POST /v1beta1/{parent}/androidApps).",
      operationId: "firebase.projects.androidApps.create",
      inputSchema: z.object({ ...googleFields, parent: parentField, body: androidAppBody.optional() }).strict(),
      execute: (input) => client.createAndroidApp(input),
    }),
    defineTool({
      name: "firebase_projects_availableLocations_list",
      description:
        "Lists valid GCP resource locations for a project (GET /v1beta1/{parent}/availableLocations).",
      operationId: "firebase.projects.availableLocations.list",
      inputSchema: z.object({ ...googleFields, ...pagingFields, parent: parentField }).strict(),
      execute: (input) => client.listAvailableLocations(input),
    }),
    defineTool({
      name: "firebase_projects_defaultLocation_finalize",
      description:
        "Sets the default GCP resource location of a project (POST /v1beta1/{parent}/defaultLocation:finalize).",
      operationId: "firebase.projects.defaultLocation.finalize",
      inputSchema: z
        .object({
          ...googleFields,
          parent: parentField,
          body: z.object({ locationId: z.string().min(1).max(256).optional() }).strict().optional(),
        })
        .strict(),
      execute: (input) => client.finalizeDefaultLocation(input),
    }),
    defineTool({
      name: "firebase_projects_iosApps_list",
      description: "Lists each IosApp of a FirebaseProject (GET /v1beta1/{parent}/iosApps).",
      operationId: "firebase.projects.iosApps.list",
      inputSchema: z
        .object({ ...googleFields, ...pagingFields, parent: parentField, showDeleted: showDeletedField })
        .strict(),
      execute: (input) => client.listIosApps(input),
    }),
    defineTool({
      name: "firebase_projects_iosApps_create",
      description: "Creates a new IosApp in a FirebaseProject (POST /v1beta1/{parent}/iosApps).",
      operationId: "firebase.projects.iosApps.create",
      inputSchema: z.object({ ...googleFields, parent: parentField, body: iosAppBody.optional() }).strict(),
      execute: (input) => client.createIosApp(input),
    }),
    defineTool({
      name: "firebase_projects_androidApps_sha_list",
      description: "Lists SHA certificates of an AndroidApp (GET /v1beta1/{parent}/sha).",
      operationId: "firebase.projects.androidApps.sha.list",
      inputSchema: z.object({ ...googleFields, parent: parentField }).strict(),
      execute: (input) => client.listShaCertificates(input),
    }),
    defineTool({
      name: "firebase_projects_androidApps_sha_create",
      description: "Adds a ShaCertificate to an AndroidApp (POST /v1beta1/{parent}/sha).",
      operationId: "firebase.projects.androidApps.sha.create",
      inputSchema: z.object({ ...googleFields, parent: parentField, body: shaCertificateBody.optional() }).strict(),
      execute: (input) => client.createShaCertificate(input),
    }),
    defineTool({
      name: "firebase_projects_webApps_list",
      description: "Lists each WebApp of a FirebaseProject (GET /v1beta1/{parent}/webApps).",
      operationId: "firebase.projects.webApps.list",
      inputSchema: z
        .object({ ...googleFields, ...pagingFields, parent: parentField, showDeleted: showDeletedField })
        .strict(),
      execute: (input) => client.listWebApps(input),
    }),
    defineTool({
      name: "firebase_projects_webApps_create",
      description: "Creates a new WebApp in a FirebaseProject (POST /v1beta1/{parent}/webApps).",
      operationId: "firebase.projects.webApps.create",
      inputSchema: z.object({ ...googleFields, parent: parentField, body: webAppBody.optional() }).strict(),
      execute: (input) => client.createWebApp(input),
    }),
    defineTool({
      name: "firebase_projects_addGoogleAnalytics",
      description:
        "Links a FirebaseProject with an existing Google Analytics account (POST /v1beta1/{parent}:addGoogleAnalytics).",
      operationId: "firebase.projects.addGoogleAnalytics",
      inputSchema: z
        .object({
          ...googleFields,
          parent: parentField,
          body: z
            .object({
              analyticsAccountId: z.string().min(1).max(256).optional(),
              analyticsPropertyId: z.string().min(1).max(256).optional(),
            })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (input) => client.addGoogleAnalytics(input),
    }),
    defineTool({
      name: "firebase_projects_removeAnalytics",
      description:
        "Unlinks a FirebaseProject from its Google Analytics account (POST /v1beta1/{parent}:removeAnalytics).",
      operationId: "firebase.projects.removeAnalytics",
      inputSchema: z
        .object({
          ...googleFields,
          parent: parentField,
          body: z.object({ analyticsPropertyId: z.string().min(1).max(256).optional() }).strict().optional(),
        })
        .strict(),
      execute: (input) => client.removeAnalytics(input),
    }),
    defineTool({
      name: "firebase_projects_searchApps",
      description: "Lists all available Apps for a FirebaseProject (GET /v1beta1/{parent}:searchApps).",
      operationId: "firebase.projects.searchApps",
      inputSchema: z
        .object({
          ...googleFields,
          ...pagingFields,
          parent: parentField,
          filter: z.string().min(1).max(4096).optional().describe("AIP-160 compatible query string."),
          showDeleted: showDeletedField,
        })
        .strict(),
      execute: (input) => client.searchApps(input),
    }),
    defineTool({
      name: "firebase_projects_addFirebase",
      description: "Adds Firebase resources to an existing GCP Project (POST /v1beta1/{project}:addFirebase).",
      operationId: "firebase.projects.addFirebase",
      inputSchema: z
        .object({
          ...googleFields,
          project: projectField,
          body: z.object({ locationId: z.string().min(1).max(256).optional() }).strict().optional(),
        })
        .strict(),
      execute: (input) => client.addFirebase(input),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FirebaseClient): McpServer {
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FirebaseClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FirebaseClient());

export type { ClientOptions };
