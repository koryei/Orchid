/**
 * Semantic MCP (Model Context Protocol) server surface for the Stoplight API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link StoplightClient}.
 */
import { z } from "zod";
import { StoplightClient } from "./client";

/** A single MCP tool exposing one Stoplight operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: StoplightClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: StoplightClient) => Promise<unknown>;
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
    handler: (args: unknown, client: StoplightClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const versionId = z.string().min(1).max(128).describe("Unique identifier of the API version");

const exportFormat = z
  .enum(["oas.json", "oas.yaml", "raml08.yaml", "raml10.yaml", "stoplight.json", "stoplight.yaml"])
  .describe("Specification format to export");

const specData = z
  .union([z.record(z.string(), z.unknown()), z.string()])
  .describe("Inline specification: a parsed JSON object or a raw YAML/JSON string");

const specUrl = z.string().min(1).describe("Remote URL of a Swagger or RAML specification");

const importOptions = z
  .object({
    removeExtraEndpoints: z.boolean().optional().describe("Delete endpoints absent from the imported specification"),
    removeExtraSchemas: z.boolean().optional().describe("Delete schemas absent from the imported specification"),
    removeExtraTextSections: z.boolean().optional().describe("Delete text sections absent from the imported specification"),
    removeExtraTraits: z.boolean().optional().describe("Delete traits absent from the imported specification"),
  })
  .strict()
  .describe("Destructive-merge controls for the import");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "publish_anonymous",
    description:
      "Anonymously publishes a specification to API Docs and returns the public documentation URL. " +
      "Anonymous publications cannot be updated, removed, themed or given a custom subdomain.",
    method: "POST",
    path: "/versions/publish/anon",
    inputSchema: z.object({ specData: specData.optional(), url: specUrl.optional() }).strict(),
    handler: (input, client) =>
      client.publishAnonymous({
        ...(input.specData === undefined ? {} : { specData: input.specData }),
        ...(input.url === undefined ? {} : { url: input.url }),
      }),
  }),
  defineTool({
    name: "export_version",
    description:
      "Exports an API version to the requested specification format " +
      "(oas.json, oas.yaml, raml08.yaml, raml10.yaml, stoplight.json, stoplight.yaml). " +
      "The stoplight format returns OAS with x-stoplight annotations and preserves the most information.",
    method: "GET",
    path: "/versions/{versionId}/export/{format}",
    inputSchema: z.object({ versionId, format: exportFormat }).strict(),
    handler: (input, client) => client.exportVersion(input.versionId, input.format),
  }),
  defineTool({
    name: "import_version",
    description:
      "Imports a specification into an existing version. Destructive: resources present in both the existing " +
      "version and the imported specification are overwritten. A merge is performed by default; pass options " +
      "such as removeExtraEndpoints to delete resources that are missing from the imported specification.",
    method: "PUT",
    path: "/versions/{versionId}/import",
    inputSchema: z
      .object({ versionId, specData: specData.optional(), url: specUrl.optional(), options: importOptions.optional() })
      .strict(),
    handler: (input, client) =>
      client.importVersion(input.versionId, {
        ...(input.specData === undefined ? {} : { specData: input.specData }),
        ...(input.url === undefined ? {} : { url: input.url }),
        ...(input.options === undefined ? {} : { options: input.options }),
      }),
  }),
  defineTool({
    name: "publish_version",
    description:
      "Re-publishes an API version with the publish settings already stored in the app. " +
      "Only works for versions that have been published at least once.",
    method: "POST",
    path: "/versions/{versionId}/publish",
    inputSchema: z.object({ versionId }).strict(),
    handler: (input, client) => client.publishVersion(input.versionId),
  }),
  defineTool({
    name: "unpublish_version",
    description: "Unpublishes the documentation associated with an API version.",
    method: "PUT",
    path: "/versions/{versionId}/unpublish",
    inputSchema: z.object({ versionId }).strict(),
    handler: (input, client) => client.unpublishVersion(input.versionId),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: StoplightClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
