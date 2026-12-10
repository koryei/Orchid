/**
 * Semantic MCP server for the Groundwater Wells, Aquifers and Registry API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link GwellsClient}.
 */
import { z } from "zod";
import {
  GwellsClient,
  type ClientConfig,
  type AquiferQuery,
  type PageQuery,
  type SearchQuery,
  type DrillerQuery,
  type WellTagQuery,
} from "./client.js";

const pageShape = {
  limit: z.number().int().positive().describe("Number of results to return per page.").optional(),
  offset: z.number().int().nonnegative().describe("The initial index from which to return the results.").optional(),
};

const searchField = z.string().describe("A search term.").optional();
const orderingField = z.string().describe("Which field to use when ordering the results.").optional();

const pageSchema = z.object(pageShape).strict();

const emptySchema = z.object({}).strict();

const searchSchema = z.object({ search: searchField }).strict();

const aquiferIdPath = z
  .number()
  .int()
  .positive()
  .describe("A unique integer value identifying this aquifer.");

const aquiferIdStringPath = z.string().min(1).describe("Aquifer ID number as found in the URI.");

const personGuidPath = z.string().min(1).describe("The unique GUID of the registered person.");

const wellTagPath = z.string().min(1).describe("The well tag number as found in the URI.");

const wellTagNumberPath = z
  .number()
  .int()
  .positive()
  .describe("A unique integer value identifying this well.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: GwellsClient;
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

type PageInput = PageQuery;
type SearchInput = SearchQuery;
type AquiferListInput = AquiferQuery;
type DrillerListInput = DrillerQuery;
type WellTagInput = WellTagQuery;
type AquiferPathInput = { readonly aquiferId: number };
type AquiferFileInput = { readonly aquiferId: string };
type PersonGuidInput = { readonly personGuid: string };
type WellFileInput = { readonly tag: string };
type WellReadInput = { readonly wellTagNumber: number };

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "gwells_aquifer-codes_demand_list",
    description: "Return a list of aquifer demand codes.",
    method: "GET",
    path: "/aquifer-codes/demand/",
    operationId: "aquifer-codes_demand_list",
    inputSchema: pageSchema,
    handler: (input: PageInput, { client }) => client.listAquiferDemandCodes(input),
  }),
  defineTool({
    name: "gwells_aquifer-codes_materials_list",
    description: "Return a list of aquifer material codes.",
    method: "GET",
    path: "/aquifer-codes/materials/",
    operationId: "aquifer-codes_materials_list",
    inputSchema: pageSchema,
    handler: (input: PageInput, { client }) => client.listAquiferMaterialCodes(input),
  }),
  defineTool({
    name: "gwells_aquifer-codes_productivity_list",
    description: "Return a list of aquifer productivity codes.",
    method: "GET",
    path: "/aquifer-codes/productivity/",
    operationId: "aquifer-codes_productivity_list",
    inputSchema: pageSchema,
    handler: (input: PageInput, { client }) => client.listAquiferProductivityCodes(input),
  }),
  defineTool({
    name: "gwells_aquifer-codes_quality-concerns_list",
    description: "Return a list of quality concern codes.",
    method: "GET",
    path: "/aquifer-codes/quality-concerns/",
    operationId: "aquifer-codes_quality-concerns_list",
    inputSchema: pageSchema,
    handler: (input: PageInput, { client }) => client.listAquiferQualityConcernCodes(input),
  }),
  defineTool({
    name: "gwells_aquifer-codes_subtypes_list",
    description: "Return a list of aquifer subtype codes.",
    method: "GET",
    path: "/aquifer-codes/subtypes/",
    operationId: "aquifer-codes_subtypes_list",
    inputSchema: pageSchema,
    handler: (input: PageInput, { client }) => client.listAquiferSubtypeCodes(input),
  }),
  defineTool({
    name: "gwells_aquifer-codes_vulnerability_list",
    description: "Return a list of aquifer vulnerability codes.",
    method: "GET",
    path: "/aquifer-codes/vulnerability/",
    operationId: "aquifer-codes_vulnerability_list",
    inputSchema: pageSchema,
    handler: (input: PageInput, { client }) => client.listAquiferVulnerabilityCodes(input),
  }),
  defineTool({
    name: "gwells_aquifer-codes_water-use_list",
    description: "Return a list of water use codes.",
    method: "GET",
    path: "/aquifer-codes/water-use/",
    operationId: "aquifer-codes_water-use_list",
    inputSchema: pageSchema,
    handler: (input: PageInput, { client }) => client.listAquiferWaterUseCodes(input),
  }),
  defineTool({
    name: "gwells_aquifers_list",
    description: "Return a list of aquifers, filterable by aquifer ID, search term and ordering.",
    method: "GET",
    path: "/aquifers/",
    operationId: "aquifers_list",
    inputSchema: z
      .object({
        aquifer_id: z.number().describe("Filter by aquifer ID number.").optional(),
        ordering: orderingField,
        search: searchField,
        ...pageShape,
      })
      .strict(),
    handler: (input: AquiferListInput, { client }) => client.listAquifers(input),
  }),
  defineTool({
    name: "gwells_aquifers_names_list",
    description: "List all aquifers in a simplified format.",
    method: "GET",
    path: "/aquifers/names/",
    operationId: "aquifers_names_list",
    inputSchema: searchSchema,
    handler: (input: SearchInput, { client }) => client.listAquiferNames(input),
  }),
  defineTool({
    name: "gwells_aquifers_read",
    description: "Return details of a single aquifer.",
    method: "GET",
    path: "/aquifers/{aquifer_id}/",
    operationId: "aquifers_read",
    inputSchema: z.object({ aquiferId: aquiferIdPath }).strict(),
    handler: (input: AquiferPathInput, { client }) => client.getAquifer(input.aquiferId),
  }),
  defineTool({
    name: "gwells_aquifers_files_list",
    description: "List files found for the aquifer identified in the URI.",
    method: "GET",
    path: "/aquifers/{aquifer_id}/files",
    operationId: "aquifers_files_list",
    inputSchema: z.object({ aquiferId: aquiferIdStringPath }).strict(),
    handler: (input: AquiferFileInput, { client }) => client.listAquiferFiles(input.aquiferId),
  }),
  defineTool({
    name: "gwells_cities_drillers_list",
    description: "Return a list of cities with a qualified, registered driller.",
    method: "GET",
    path: "/cities/drillers/",
    operationId: "cities_drillers_list",
    inputSchema: emptySchema,
    handler: (_input: unknown, { client }) => client.listDrillerCities(),
  }),
  defineTool({
    name: "gwells_cities_installers_list",
    description: "Return a list of cities with a qualified, registered pump installer.",
    method: "GET",
    path: "/cities/installers/",
    operationId: "cities_installers_list",
    inputSchema: emptySchema,
    handler: (_input: unknown, { client }) => client.listInstallerCities(),
  }),
  defineTool({
    name: "gwells_config_list",
    description: "Serve the general configuration of the registry application.",
    method: "GET",
    path: "/config",
    operationId: "config_list",
    inputSchema: emptySchema,
    handler: (_input: unknown, { client }) => client.getConfig(),
  }),
  defineTool({
    name: "gwells_drillers_list",
    description: "Return a list of all person records in the Register.",
    method: "GET",
    path: "/drillers/",
    operationId: "drillers_list",
    inputSchema: z
      .object({
        search: searchField,
        ordering: orderingField,
        ...pageShape,
      })
      .strict(),
    handler: (input: DrillerListInput, { client }) => client.listDrillers(input),
  }),
  defineTool({
    name: "gwells_drillers_names_list",
    description: "Search for a person in the Register.",
    method: "GET",
    path: "/drillers/names/",
    operationId: "drillers_names_list",
    inputSchema: searchSchema,
    handler: (input: SearchInput, { client }) => client.listDrillerNames(input),
  }),
  defineTool({
    name: "gwells_drillers_files_list",
    description: "List files found for the person identified in the URI.",
    method: "GET",
    path: "/drillers/{person_guid}/files/",
    operationId: "drillers_files_list",
    inputSchema: z.object({ personGuid: personGuidPath }).strict(),
    handler: (input: PersonGuidInput, { client }) => client.listDrillerFiles(input.personGuid),
  }),
  defineTool({
    name: "gwells_keycloak_list",
    description: "Serve the Keycloak client configuration used by the registry.",
    method: "GET",
    path: "/keycloak",
    operationId: "keycloak_list",
    inputSchema: emptySchema,
    handler: (_input: unknown, { client }) => client.getKeycloakConfig(),
  }),
  defineTool({
    name: "gwells_submissions_options_list",
    description: "Options required for submitting activity report forms.",
    method: "GET",
    path: "/submissions/options/",
    operationId: "submissions_options_list",
    inputSchema: emptySchema,
    handler: (_input: unknown, { client }) => client.listSubmissionOptions(),
  }),
  defineTool({
    name: "gwells_surveys_list",
    description: "Return a list of active surveys.",
    method: "GET",
    path: "/surveys/",
    operationId: "surveys_list",
    inputSchema: emptySchema,
    handler: (_input: unknown, { client }) => client.listSurveys(),
  }),
  defineTool({
    name: "gwells_wells_list",
    description: "Return a list of wells.",
    method: "GET",
    path: "/wells/",
    operationId: "wells_list",
    inputSchema: pageSchema,
    handler: (input: PageInput, { client }) => client.listWells(input),
  }),
  defineTool({
    name: "gwells_wells_tags_list",
    description: "Search for wells by tag number or owner name.",
    method: "GET",
    path: "/wells/tags/",
    operationId: "wells_tags_list",
    inputSchema: z.object({ search: searchField, ordering: orderingField }).strict(),
    handler: (input: WellTagInput, { client }) => client.searchWellTags(input),
  }),
  defineTool({
    name: "gwells_wells_files_list",
    description: "List files found for the well identified in the URI.",
    method: "GET",
    path: "/wells/{tag}/files",
    operationId: "wells_files_list",
    inputSchema: z.object({ tag: wellTagPath }).strict(),
    handler: (input: WellFileInput, { client }) => client.listWellFiles(input.tag),
  }),
  defineTool({
    name: "gwells_wells_read",
    description: "Return well detail. This operation is open to all and has no permissions.",
    method: "GET",
    path: "/wells/{well_tag_number}",
    operationId: "wells_read",
    inputSchema: z.object({ wellTagNumber: wellTagNumberPath }).strict(),
    handler: (input: WellReadInput, { client }) => client.getWell(input.wellTagNumber),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new GwellsClient(config) };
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
