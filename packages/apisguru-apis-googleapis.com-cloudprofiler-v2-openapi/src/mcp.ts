import { z } from "zod";
import {
  CloudProfilerClient,
  type ClientOptions,
  type CreateProfileRequest,
  type ListProfilesResponse,
  type Profile,
} from "./client.js";

export const DeploymentSchema = z
  .object({
    labels: z
      .record(z.string())
      .optional()
      .describe("Deployment labels, e.g. language, zone or region, within the user universe."),
    projectId: z.string().optional().describe("Cloud project ID owning the deployment."),
    target: z.string().optional().describe("Service, cluster or job name grouping related deployments."),
  })
  .strict();

export const ProfileSchema = z
  .object({
    deployment: DeploymentSchema.optional().describe("Deployment this profile corresponds to."),
    duration: z.string().optional().describe("Profiling session duration in google-duration form."),
    labels: z.record(z.string()).optional().describe("Input only. Labels for this specific profile."),
    name: z.string().optional().describe("Output only. Opaque, server-assigned unique profile ID."),
    profileBytes: z
      .string()
      .optional()
      .describe("Input only. gzip compressed serialized pprof profile, base64 encoded."),
    profileType: z
      .enum([
        "PROFILE_TYPE_UNSPECIFIED",
        "CPU",
        "WALL",
        "HEAP",
        "THREADS",
        "CONTENTION",
        "PEAK_HEAP",
        "HEAP_ALLOC",
      ])
      .optional()
      .describe("Profile type collected by the agent."),
    startTime: z.string().optional().describe("Output only. Profile start time, RFC 3339."),
  })
  .strict();

export const CommonQuerySchema = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector for a partial response."),
  key: z.string().optional().describe("API key for the project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return an indented response."),
  quotaUser: z.string().max(40).optional().describe("Quota identity for server-side applications."),
  uploadProtocol: z.string().optional().describe("Upload protocol, e.g. raw or multipart."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
} as const;

export const PatchProfileInput = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Output only. Opaque, server-assigned, unique ID for this profile."),
    updateMask: z
      .string()
      .optional()
      .describe("Field mask limiting the update to profile_bytes and labels."),
    profile: ProfileSchema.optional().describe("Profile resource carrying the new bytes and labels."),
    ...CommonQuerySchema,
  })
  .strict();

export const ListProfilesInput = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Required. Parent owning this collection of profiles, format projects/{project_id}."),
    pageSize: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Maximum number of items to return. Default and max are 1000."),
    pageToken: z
      .string()
      .optional()
      .describe("Continuation token from a previous ListProfiles call."),
    ...CommonQuerySchema,
  })
  .strict();

export const CreateProfileInput = z
  .object({
    parent: z.string().min(1).describe("Parent project to create the profile in."),
    request: z
      .object({
        deployment: DeploymentSchema.optional().describe("Deployment details. Must be populated."),
        profileType: z
          .array(
            z.enum([
              "PROFILE_TYPE_UNSPECIFIED",
              "CPU",
              "WALL",
              "HEAP",
              "THREADS",
              "CONTENTION",
              "PEAK_HEAP",
              "HEAP_ALLOC",
            ])
          )
          .optional()
          .describe("One or more profile types the agent can provide."),
      })
      .strict()
      .describe("CreateProfileRequest describing the online profile creation."),
    ...CommonQuerySchema,
  })
  .strict();

export const CreateOfflineProfileInput = z
  .object({
    parent: z.string().min(1).describe("Parent project to create the profile in."),
    profile: ProfileSchema.describe("Finished profile, including gzip compressed profile bytes."),
    ...CommonQuerySchema,
  })
  .strict();

export type PatchProfileInput = z.infer<typeof PatchProfileInput>;
export type ListProfilesInput = z.infer<typeof ListProfilesInput>;
export type CreateProfileInput = z.infer<typeof CreateProfileInput>;
export type CreateOfflineProfileInput = z.infer<typeof CreateOfflineProfileInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createPatchProfileTool(
  options: ClientOptions = {}
): McpTool<PatchProfileInput, Profile> {
  return {
    name: "patch_profile",
    description:
      "UpdateProfile updates the profile bytes and labels on an online profile. Only profile_bytes and labels can be overwritten.",
    method: "PATCH",
    path: "/v2/{name}",
    operationId: "cloudprofiler.projects.profiles.patch",
    inputSchema: PatchProfileInput,
    handler: async (input: PatchProfileInput): Promise<Profile> => {
      const parsed = PatchProfileInput.parse(input);
      return new CloudProfilerClient(options).patchProfile(parsed);
    },
  };
}

export function createListProfilesTool(
  options: ClientOptions = {}
): McpTool<ListProfilesInput, ListProfilesResponse> {
  return {
    name: "list_profiles",
    description:
      "Lists profiles collected so far for deployments in a project the caller can view, with cursor pagination.",
    method: "GET",
    path: "/v2/{parent}/profiles",
    operationId: "cloudprofiler.projects.profiles.list",
    inputSchema: ListProfilesInput,
    handler: async (input: ListProfilesInput): Promise<ListProfilesResponse> => {
      const parsed = ListProfilesInput.parse(input);
      return new CloudProfilerClient(options).listProfiles(parsed);
    },
  };
}

export function createProfileTool(options: ClientOptions = {}): McpTool<CreateProfileInput, Profile> {
  return {
    name: "create_profile",
    description:
      "CreateProfile creates a new online profile resource. The call may block until a profile session is available.",
    method: "POST",
    path: "/v2/{parent}/profiles",
    operationId: "cloudprofiler.projects.profiles.create",
    inputSchema: CreateProfileInput,
    handler: async (input: CreateProfileInput): Promise<Profile> => {
      const parsed = CreateProfileInput.parse(input);
      const request: CreateProfileRequest = {
        deployment: parsed.request.deployment,
        profileType: parsed.request.profileType,
      };
      return new CloudProfilerClient(options).createProfile({ ...parsed, request });
    },
  };
}

export function createOfflineProfileTool(
  options: ClientOptions = {}
): McpTool<CreateOfflineProfileInput, Profile> {
  return {
    name: "create_offline_profile",
    description:
      "CreateOfflineProfile creates a profile resource in offline mode: the client supplies the finished profile bytes.",
    method: "POST",
    path: "/v2/{parent}/profiles:createOffline",
    operationId: "cloudprofiler.projects.profiles.createOffline",
    inputSchema: CreateOfflineProfileInput,
    handler: async (input: CreateOfflineProfileInput): Promise<Profile> => {
      const parsed = CreateOfflineProfileInput.parse(input);
      return new CloudProfilerClient(options).createOfflineProfile(parsed);
    },
  };
}

export const MCP_TOOLS: readonly [
  McpTool<PatchProfileInput, Profile>,
  McpTool<ListProfilesInput, ListProfilesResponse>,
  McpTool<CreateProfileInput, Profile>,
  McpTool<CreateOfflineProfileInput, Profile>,
] = [
  createPatchProfileTool(),
  createListProfilesTool(),
  createProfileTool(),
  createOfflineProfileTool(),
];

export function findTool(
  name: string
):
  | McpTool<PatchProfileInput, Profile>
  | McpTool<ListProfilesInput, ListProfilesResponse>
  | McpTool<CreateProfileInput, Profile>
  | McpTool<CreateOfflineProfileInput, Profile>
  | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
