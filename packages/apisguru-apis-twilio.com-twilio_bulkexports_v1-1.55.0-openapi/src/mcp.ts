/**
 * Semantic MCP (Model Context Protocol) server surface for the Twilio
 * Bulkexports v1 API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link BulkexportsClient}.
 */
import { z } from "zod";
import { BulkexportsClient } from "./client";

/** A single MCP tool exposing one bulk-export operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: BulkexportsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: BulkexportsClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: BulkexportsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceType = z
  .string()
  .min(1)
  .max(64)
  .describe("The type of communication: Messages, Calls, Conferences or Participants");

const day = z.string().min(1).max(32).describe("The ISO 8601 format date of the resources in the file, for a UTC day");

const jobSid = z
  .string()
  .regex(/^JS[0-9a-fA-F]{32}$/, "JobSid must look like JS followed by 32 hexadecimal characters")
  .describe("The unique string that identifies the Bulk Export job");

const pageQuery = {
  PageSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("How many resources to return in each list page (default 50, maximum 1000)"),
  Page: z.number().int().min(0).optional().describe("The page index, for client state"),
  PageToken: z.string().min(1).optional().describe("The page token provided by the API"),
};

const updateExportConfigurationSchema = z
  .object({
    Enabled: z.boolean().optional().describe("If true, Twilio generates every day's file when the day is over"),
    WebhookMethod: z.string().min(1).optional().describe("GET or POST used to call the webhook URL"),
    WebhookUrl: z.string().url().optional().describe("Destination URL for the completion webhook"),
  })
  .strict();

const createExportCustomJobSchema = z
  .object({
    StartDay: z.string().min(1).describe("Start day for the custom export, format yyyy-mm-dd"),
    EndDay: z.string().min(1).describe("End day (inclusive), format yyyy-mm-dd, at least 2 days in the past"),
    FriendlyName: z.string().min(1).describe("Friendly name for the job"),
    Email: z.string().email().optional().describe("Optional completion notification email"),
    WebhookMethod: z.string().min(1).optional().describe("Method used to call the webhook, requires WebhookUrl"),
    WebhookUrl: z.string().min(1).optional().describe("Webhook URL called on completion, requires WebhookMethod"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "fetch_export",
    description: "Fetch a specific Export resource such as Messages, Calls, Conferences or Participants.",
    method: "GET",
    path: "/v1/Exports/{ResourceType}",
    inputSchema: z.object({ ResourceType: resourceType }).strict(),
    handler: (input, client) => client.fetchExport(input.ResourceType),
  }),
  defineTool({
    name: "fetch_export_configuration",
    description: "Fetch the webhook configuration of a specific Export.",
    method: "GET",
    path: "/v1/Exports/{ResourceType}/Configuration",
    inputSchema: z.object({ ResourceType: resourceType }).strict(),
    handler: (input, client) => client.fetchExportConfiguration(input.ResourceType),
  }),
  defineTool({
    name: "update_export_configuration",
    description: "Update the enabled flag, webhook method and webhook URL of a specific Export.",
    method: "POST",
    path: "/v1/Exports/{ResourceType}/Configuration",
    inputSchema: z.object({ ResourceType: resourceType, body: updateExportConfigurationSchema }).strict(),
    handler: (input, client) => client.updateExportConfiguration(input.ResourceType, input.body),
  }),
  defineTool({
    name: "list_day",
    description: "Retrieve a paginated list of all Days exported for a resource type.",
    method: "GET",
    path: "/v1/Exports/{ResourceType}/Days",
    inputSchema: z.object({ ResourceType: resourceType, ...pageQuery }).strict(),
    handler: (input, client) =>
      client.listDay(input.ResourceType, { PageSize: input.PageSize, Page: input.Page, PageToken: input.PageToken }),
  }),
  defineTool({
    name: "fetch_day",
    description: "Fetch a specific Day, returning the temporary redirect to that day's data file.",
    method: "GET",
    path: "/v1/Exports/{ResourceType}/Days/{Day}",
    inputSchema: z.object({ ResourceType: resourceType, Day: day }).strict(),
    handler: (input, client) => client.fetchDay(input.ResourceType, input.Day),
  }),
  defineTool({
    name: "list_export_custom_job",
    description: "List the custom export jobs created for a resource type.",
    method: "GET",
    path: "/v1/Exports/{ResourceType}/Jobs",
    inputSchema: z.object({ ResourceType: resourceType, ...pageQuery }).strict(),
    handler: (input, client) =>
      client.listExportCustomJob(input.ResourceType, {
        PageSize: input.PageSize,
        Page: input.Page,
        PageToken: input.PageToken,
      }),
  }),
  defineTool({
    name: "create_export_custom_job",
    description: "Create a custom export job for a date range, optionally notifying a webhook or email.",
    method: "POST",
    path: "/v1/Exports/{ResourceType}/Jobs",
    inputSchema: z.object({ ResourceType: resourceType, body: createExportCustomJobSchema }).strict(),
    handler: (input, client) => client.createExportCustomJob(input.ResourceType, input.body),
  }),
  defineTool({
    name: "fetch_job",
    description: "Fetch a single bulk export job by its SID.",
    method: "GET",
    path: "/v1/Exports/Jobs/{JobSid}",
    inputSchema: z.object({ JobSid: jobSid }).strict(),
    handler: (input, client) => client.fetchJob(input.JobSid),
  }),
  defineTool({
    name: "delete_job",
    description: "Delete a bulk export job by its SID.",
    method: "DELETE",
    path: "/v1/Exports/Jobs/{JobSid}",
    inputSchema: z.object({ JobSid: jobSid }).strict(),
    handler: (input, client) => client.deleteJob(input.JobSid),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: BulkexportsClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
