/**
 * Semantic MCP server for the Google Cloud Sensitive Data Protection (DLP)
 * v2 REST API.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link DlpClient}.
 */
import { z } from "zod";
import {
  DlpClient,
  type ClientConfig,
  type ColumnDataProfileQuery,
  type DiscoveryConfigQuery,
  type DlpJobQuery,
  type JobTriggerQuery,
  type Json,
  type LocationInfoTypesQuery,
  type ListInfoTypesQuery,
  type PatchStoredInfoTypeBody,
  type ProjectDataProfileQuery,
  type StoredInfoTypeQuery,
  type SystemParams,
  type TableDataProfileQuery,
  type TemplateQuery,
} from "./client.js";

const jsonValue: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

const systemShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string for server-side quota accounting."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  upload_protocol: z.string().optional().describe("Upload protocol for media."),
};

const pageShape = {
  pageSize: z.number().int().nonnegative().optional().describe("Maximum number of results to return."),
  pageToken: z.string().optional().describe("Token continuing a previous listing."),
  orderBy: z.string().optional().describe("Comma separated list of fields to order by."),
};

const parentParam = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. 'projects/my-project/locations/europe-west3'.");

const nameParam = z
  .string()
  .min(1)
  .describe("Resource name, e.g. 'projects/p/storedInfoTypes/123' or 'projects/p/locations/l/jobTriggers/1'.");

const jsonBody = z
  .record(jsonValue)
  .optional()
  .describe("JSON request body matching the OpenAPI request schema for this operation.");

const jobType = z
  .enum(["DLP_JOB_TYPE_UNSPECIFIED", "INSPECT_JOB", "RISK_ANALYSIS_JOB"])
  .optional()
  .describe("The type of job.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DlpClient;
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

interface ToolDefinition<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<unknown>;
}

function defineTool<TInput>(definition: ToolDefinition<TInput>): McpTool {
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

interface ParentInput extends SystemParams {
  readonly parent: string;
}

interface NamedInput extends SystemParams {
  readonly name: string;
}

interface ParentBodyInput extends ParentInput {
  readonly body?: Json;
}

interface NamedBodyInput extends NamedInput {
  readonly body?: Json;
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "dlp_infoTypes_list",
    description: "Returns a list of the sensitive information types that the DLP API supports.",
    method: "GET",
    path: "/v2/infoTypes",
    operationId: "dlp.infoTypes.list",
    inputSchema: z
      .object({
        filter: z.string().optional().describe("Filter to only return infoTypes supported by certain parts of the API."),
        languageCode: z.string().optional().describe("BCP-47 language code for localized friendly names."),
        locationId: z.string().optional().describe("Deprecated. This field has no effect."),
        parent: z.string().optional().describe("The parent resource name, e.g. 'locations/europe-west3'."),
        ...systemShape,
      })
      .strict(),
    handler: (input: ListInfoTypesQuery, { client }) => client.listInfoTypes(input),
  }),
  defineTool({
    name: "dlp_projects_storedInfoTypes_delete",
    description: "Deletes a stored infoType.",
    method: "DELETE",
    path: "/v2/{name}",
    operationId: "dlp.projects.storedInfoTypes.delete",
    inputSchema: z.object({ name: nameParam, ...systemShape }).strict(),
    handler: (input: NamedInput, { client }) => client.deleteStoredInfoType(input.name, input),
  }),
  defineTool({
    name: "dlp_projects_storedInfoTypes_get",
    description: "Gets a stored infoType.",
    method: "GET",
    path: "/v2/{name}",
    operationId: "dlp.projects.storedInfoTypes.get",
    inputSchema: z.object({ name: nameParam, ...systemShape }).strict(),
    handler: (input: NamedInput, { client }) => client.getStoredInfoType(input.name, input),
  }),
  defineTool({
    name: "dlp_projects_storedInfoTypes_patch",
    description: "Updates the stored infoType by creating a new version.",
    method: "PATCH",
    path: "/v2/{name}",
    operationId: "dlp.projects.storedInfoTypes.patch",
    inputSchema: z
      .object({
        name: nameParam,
        body: z
          .object({
            config: z.record(jsonValue).optional().describe("Updated configuration for the storedInfoType."),
            updateMask: z.string().optional().describe("Mask to control which fields get updated."),
          })
          .strict()
          .optional(),
        ...systemShape,
      })
      .strict(),
    handler: (input: NamedBodyInput, { client }) =>
      client.patchStoredInfoType(input.name, input.body as PatchStoredInfoTypeBody | undefined, input),
  }),
  defineTool({
    name: "dlp_projects_locations_jobTriggers_activate",
    description: "Activate a job trigger, immediately executing it instead of waiting on its event.",
    method: "POST",
    path: "/v2/{name}:activate",
    operationId: "dlp.projects.locations.jobTriggers.activate",
    inputSchema: z.object({ name: nameParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: NamedBodyInput, { client }) => client.activateJobTrigger(input.name, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_dlpJobs_cancel",
    description: "Starts asynchronous cancellation on a long-running DlpJob.",
    method: "POST",
    path: "/v2/{name}:cancel",
    operationId: "dlp.projects.locations.dlpJobs.cancel",
    inputSchema: z.object({ name: nameParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: NamedBodyInput, { client }) => client.cancelDlpJob(input.name, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_dlpJobs_finish",
    description: "Finishes a running hybrid DlpJob, triggering finalization steps and pending actions.",
    method: "POST",
    path: "/v2/{name}:finish",
    operationId: "dlp.projects.locations.dlpJobs.finish",
    inputSchema: z.object({ name: nameParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: NamedBodyInput, { client }) => client.finishDlpJob(input.name, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_jobTriggers_hybridInspect",
    description: "Inspects hybrid content and stores findings to a trigger.",
    method: "POST",
    path: "/v2/{name}:hybridInspect",
    operationId: "dlp.projects.locations.jobTriggers.hybridInspect",
    inputSchema: z.object({ name: nameParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: NamedBodyInput, { client }) => client.hybridInspectJobTrigger(input.name, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_columnDataProfiles_list",
    description: "Lists column data profiles for an organization or project.",
    method: "GET",
    path: "/v2/{parent}/columnDataProfiles",
    operationId: "dlp.projects.locations.columnDataProfiles.list",
    inputSchema: z
      .object({
        parent: parentParam,
        filter: z.string().max(500).optional().describe("Allows filtering the returned profiles."),
        ...pageShape,
        ...systemShape,
      })
      .strict(),
    handler: (input: ParentInput & ColumnDataProfileQuery, { client }) =>
      client.listColumnDataProfiles(input.parent, input),
  }),
  defineTool({
    name: "dlp_projects_locations_content_deidentify",
    description: "De-identifies potentially sensitive info from a ContentItem.",
    method: "POST",
    path: "/v2/{parent}/content:deidentify",
    operationId: "dlp.projects.locations.content.deidentify",
    inputSchema: z.object({ parent: parentParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.deidentifyContent(input.parent, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_content_inspect",
    description: "Finds potentially sensitive info in content.",
    method: "POST",
    path: "/v2/{parent}/content:inspect",
    operationId: "dlp.projects.locations.content.inspect",
    inputSchema: z.object({ parent: parentParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.inspectContent(input.parent, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_content_reidentify",
    description: "Re-identifies content that has been de-identified.",
    method: "POST",
    path: "/v2/{parent}/content:reidentify",
    operationId: "dlp.projects.locations.content.reidentify",
    inputSchema: z.object({ parent: parentParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.reidentifyContent(input.parent, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_deidentifyTemplates_list",
    description: "Lists DeidentifyTemplates.",
    method: "GET",
    path: "/v2/{parent}/deidentifyTemplates",
    operationId: "dlp.projects.locations.deidentifyTemplates.list",
    inputSchema: z
      .object({
        parent: parentParam,
        locationId: z.string().optional().describe("Deprecated. This field has no effect."),
        ...pageShape,
        ...systemShape,
      })
      .strict(),
    handler: (input: ParentInput & TemplateQuery, { client }) =>
      client.listDeidentifyTemplates(input.parent, input),
  }),
  defineTool({
    name: "dlp_projects_locations_deidentifyTemplates_create",
    description: "Creates a DeidentifyTemplate for reusing de-identification configuration.",
    method: "POST",
    path: "/v2/{parent}/deidentifyTemplates",
    operationId: "dlp.projects.locations.deidentifyTemplates.create",
    inputSchema: z.object({ parent: parentParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.createDeidentifyTemplate(input.parent, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_discoveryConfigs_list",
    description: "Lists discovery configurations.",
    method: "GET",
    path: "/v2/{parent}/discoveryConfigs",
    operationId: "dlp.projects.locations.discoveryConfigs.list",
    inputSchema: z.object({ parent: parentParam, ...pageShape, ...systemShape }).strict(),
    handler: (input: ParentInput & DiscoveryConfigQuery, { client }) =>
      client.listDiscoveryConfigs(input.parent, input),
  }),
  defineTool({
    name: "dlp_projects_locations_discoveryConfigs_create",
    description: "Creates a config for discovery to scan and profile storage.",
    method: "POST",
    path: "/v2/{parent}/discoveryConfigs",
    operationId: "dlp.projects.locations.discoveryConfigs.create",
    inputSchema: z.object({ parent: parentParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.createDiscoveryConfig(input.parent, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_dlpJobs_list",
    description: "Lists DlpJobs that match the specified filter in the request.",
    method: "GET",
    path: "/v2/{parent}/dlpJobs",
    operationId: "dlp.projects.locations.dlpJobs.list",
    inputSchema: z
      .object({
        parent: parentParam,
        filter: z.string().max(500).optional().describe("Allows filtering the returned jobs."),
        locationId: z.string().optional().describe("Deprecated. This field has no effect."),
        type: jobType,
        ...pageShape,
        ...systemShape,
      })
      .strict(),
    handler: (input: ParentInput & DlpJobQuery, { client }) => client.listDlpJobs(input.parent, input),
  }),
  defineTool({
    name: "dlp_projects_locations_dlpJobs_create",
    description: "Creates a new job to inspect storage or calculate risk metrics.",
    method: "POST",
    path: "/v2/{parent}/dlpJobs",
    operationId: "dlp.projects.locations.dlpJobs.create",
    inputSchema: z.object({ parent: parentParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.createDlpJob(input.parent, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_image_redact",
    description: "Redacts potentially sensitive info from an image.",
    method: "POST",
    path: "/v2/{parent}/image:redact",
    operationId: "dlp.projects.locations.image.redact",
    inputSchema: z.object({ parent: parentParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.redactImage(input.parent, input.body, input),
  }),
  defineTool({
    name: "dlp_locations_infoTypes_list",
    description: "Returns a list of sensitive information types supported by the DLP API.",
    method: "GET",
    path: "/v2/{parent}/infoTypes",
    operationId: "dlp.locations.infoTypes.list",
    inputSchema: z
      .object({
        parent: parentParam,
        filter: z.string().optional().describe("Filter to only return infoTypes supported by certain parts of the API."),
        languageCode: z.string().optional().describe("BCP-47 language code for localized friendly names."),
        locationId: z.string().optional().describe("Deprecated. This field has no effect."),
        ...systemShape,
      })
      .strict(),
    handler: (input: ParentInput & LocationInfoTypesQuery, { client }) =>
      client.listLocationInfoTypes(input.parent, input),
  }),
  defineTool({
    name: "dlp_projects_locations_inspectTemplates_list",
    description: "Lists InspectTemplates.",
    method: "GET",
    path: "/v2/{parent}/inspectTemplates",
    operationId: "dlp.projects.locations.inspectTemplates.list",
    inputSchema: z
      .object({
        parent: parentParam,
        locationId: z.string().optional().describe("Deprecated. This field has no effect."),
        ...pageShape,
        ...systemShape,
      })
      .strict(),
    handler: (input: ParentInput & TemplateQuery, { client }) => client.listInspectTemplates(input.parent, input),
  }),
  defineTool({
    name: "dlp_projects_locations_inspectTemplates_create",
    description: "Creates an InspectTemplate for reusing frequently used inspection configuration.",
    method: "POST",
    path: "/v2/{parent}/inspectTemplates",
    operationId: "dlp.projects.locations.inspectTemplates.create",
    inputSchema: z.object({ parent: parentParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.createInspectTemplate(input.parent, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_jobTriggers_list",
    description: "Lists job triggers.",
    method: "GET",
    path: "/v2/{parent}/jobTriggers",
    operationId: "dlp.projects.locations.jobTriggers.list",
    inputSchema: z
      .object({
        parent: parentParam,
        filter: z.string().max(500).optional().describe("Allows filtering the returned job triggers."),
        locationId: z.string().optional().describe("Deprecated. This field has no effect."),
        type: jobType,
        ...pageShape,
        ...systemShape,
      })
      .strict(),
    handler: (input: ParentInput & JobTriggerQuery, { client }) => client.listJobTriggers(input.parent, input),
  }),
  defineTool({
    name: "dlp_projects_locations_jobTriggers_create",
    description: "Creates a job trigger to run DLP actions on a schedule.",
    method: "POST",
    path: "/v2/{parent}/jobTriggers",
    operationId: "dlp.projects.locations.jobTriggers.create",
    inputSchema: z.object({ parent: parentParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.createJobTrigger(input.parent, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_projectDataProfiles_list",
    description: "Lists project data profiles for an organization.",
    method: "GET",
    path: "/v2/{parent}/projectDataProfiles",
    operationId: "dlp.projects.locations.projectDataProfiles.list",
    inputSchema: z
      .object({
        parent: parentParam,
        filter: z.string().max(500).optional().describe("Allows filtering the returned profiles."),
        ...pageShape,
        ...systemShape,
      })
      .strict(),
    handler: (input: ParentInput & ProjectDataProfileQuery, { client }) =>
      client.listProjectDataProfiles(input.parent, input),
  }),
  defineTool({
    name: "dlp_projects_storedInfoTypes_list",
    description: "Lists stored infoTypes.",
    method: "GET",
    path: "/v2/{parent}/storedInfoTypes",
    operationId: "dlp.projects.storedInfoTypes.list",
    inputSchema: z
      .object({
        parent: parentParam,
        locationId: z.string().optional().describe("Deprecated. This field has no effect."),
        ...pageShape,
        ...systemShape,
      })
      .strict(),
    handler: (input: ParentInput & StoredInfoTypeQuery, { client }) =>
      client.listStoredInfoTypes(input.parent, input),
  }),
  defineTool({
    name: "dlp_projects_storedInfoTypes_create",
    description: "Creates a pre-built stored infoType to be used for inspection.",
    method: "POST",
    path: "/v2/{parent}/storedInfoTypes",
    operationId: "dlp.projects.storedInfoTypes.create",
    inputSchema: z.object({ parent: parentParam, body: jsonBody, ...systemShape }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.createStoredInfoType(input.parent, input.body, input),
  }),
  defineTool({
    name: "dlp_projects_locations_tableDataProfiles_list",
    description: "Lists table data profiles for an organization or project.",
    method: "GET",
    path: "/v2/{parent}/tableDataProfiles",
    operationId: "dlp.projects.locations.tableDataProfiles.list",
    inputSchema: z
      .object({
        parent: parentParam,
        filter: z.string().max(500).optional().describe("Allows filtering the returned profiles."),
        ...pageShape,
        ...systemShape,
      })
      .strict(),
    handler: (input: ParentInput & TableDataProfileQuery, { client }) =>
      client.listTableDataProfiles(input.parent, input),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new DlpClient(config) };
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
