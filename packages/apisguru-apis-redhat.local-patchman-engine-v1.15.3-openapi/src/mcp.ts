import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AdvisoryDetailResponse,
  type AdvisoryInlineItem,
  type AdvisoriesResponse,
  type AdvisorySystemsResponse,
  type ListParams,
  type PackageDetailResponse,
  type PackageItem,
  type PackageSystemItem,
  type PackageSystemsResponse,
  type PackageVersionsResponse,
  type PackagesResponse,
  type SystemAdvisoriesDBLookup,
  type SystemAdvisoriesResponse,
  type SystemDetailResponse,
  type SystemInlineItem,
  type SystemPackageInline,
  type SystemPackageResponse,
  type SystemsAdvisoriesResponse,
  type SystemsResponse,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Patchman-engine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-redhat.local-patchman-engine-v1.15.3-openapi";
const SERVER_VERSION = "1.15.3";

const limitSchema = z.number().int().optional().describe("Limit for paging; set -1 to return all rows");

const offsetSchema = z.number().int().min(0).optional().describe("Offset for paging");

const searchSchema = z.string().min(1).optional().describe("Find matching text across searchable columns");

const tagsSchema = z
  .array(z.string().min(1))
  .optional()
  .describe("Tag filter entries, e.g. env:prod (sent as a repeated `tags` parameter)");

const filterSchema = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe('Field filters keyed by field name; keys may be bare ("id") or fully qualified ("filter[id]").');

const advisoryIdSchema = z.string().min(1).describe("Advisory identifier, e.g. RHSA-2023:1234");

const packageNameSchema = z
  .string()
  .min(1)
  .describe("Package name; for the detail operation `latest` or a nevra gives an exact version");

const inventoryIdSchema = z.string().min(1).describe("Host inventory identifier (UUID)");

const systemsAdvisoriesBodySchema = z
  .object({
    advisories: z.array(z.string().min(1)).optional().describe("Advisory identifiers to include"),
    systems: z.array(z.string().min(1)).optional().describe("System inventory identifiers to include"),
  })
  .strict()
  .describe("Request body listing the systems and advisories to pair");

const baseListShape = {
  limit: limitSchema,
  offset: offsetSchema,
  search: searchSchema,
  tags: tagsSchema,
  filter: filterSchema,
};

function listShape<Sort extends z.ZodTypeAny>(sort: Sort): typeof baseListShape & { sort: z.ZodOptional<Sort> } {
  return { ...baseListShape, sort: sort.optional() };
}

/** Shape of a parsed list input, narrowed to the SDK's {@link ListParams}. */
interface ParsedList {
  limit?: number;
  offset?: number;
  sort?: string;
  search?: string;
  tags?: string[];
  filter?: Record<string, string | number | boolean>;
}

function toListParams(input: ParsedList): ListParams {
  return {
    limit: input.limit,
    offset: input.offset,
    sort: input.sort,
    search: input.search,
    tags: input.tags,
    filter: input.filter,
  };
}

const advisorySortSchema = z
  .enum(["id", "name", "advisory_type", "synopsis", "public_date", "applicable_systems"])
  .describe("Sort field for advisory lists");

const advisorySystemSortSchema = z
  .enum([
    "id",
    "display_name",
    "last_evaluation",
    "last_upload",
    "rhsa_count",
    "rhba_count",
    "rhea_count",
    "other_count",
    "stale",
  ])
  .describe("Sort field for advisory system lists");

const systemSortSchema = z
  .enum([
    "id",
    "display_name",
    "last_evaluation",
    "last_upload",
    "rhsa_count",
    "rhba_count",
    "rhea_count",
    "other_count",
    "stale",
    "packages_installed",
    "packages_updatable",
  ])
  .describe("Sort field for system lists");

const packageSortSchema = z
  .enum(["id", "name", "systems_installed", "systems_updatable"])
  .describe("Sort field for package lists");

const systemAdvisorySortSchema = z
  .enum(["id", "name", "type", "synopsis", "public_date"])
  .describe("Sort field for a system advisory list");

const advisoriesInputSchema = z.object(listShape(advisorySortSchema)).strict();
const advisoryIdInputSchema = z.object({ advisory_id: advisoryIdSchema }).strict();
const advisorySystemsInputSchema = z
  .object({ advisory_id: advisoryIdSchema, ...listShape(advisorySystemSortSchema) })
  .strict();
const exportAdvisoriesInputSchema = z.object({ search: searchSchema, filter: filterSchema }).strict();
const exportAdvisorySystemsInputSchema = z
  .object({ advisory_id: advisoryIdSchema, search: searchSchema, filter: filterSchema, tags: tagsSchema })
  .strict();
const exportPackagesInputSchema = z
  .object({ sort: packageSortSchema.optional(), search: searchSchema, filter: filterSchema })
  .strict();
const exportPackageSystemsInputSchema = z
  .object({ package_name: packageNameSchema, tags: tagsSchema, filter: filterSchema })
  .strict();
const exportSystemsInputSchema = z.object({ search: searchSchema, filter: filterSchema, tags: tagsSchema }).strict();
const exportSystemAdvisoriesInputSchema = z
  .object({ inventory_id: inventoryIdSchema, search: searchSchema, filter: filterSchema })
  .strict();
const exportSystemPackagesInputSchema = z
  .object({ inventory_id: inventoryIdSchema, search: searchSchema, filter: filterSchema })
  .strict();
const packagesInputSchema = z.object(listShape(packageSortSchema)).strict();
const packageNameInputSchema = z.object({ package_name: packageNameSchema }).strict();
const packageSystemsInputSchema = z
  .object({ package_name: packageNameSchema, limit: limitSchema, offset: offsetSchema, tags: tagsSchema })
  .strict();
const packageVersionsInputSchema = z
  .object({ package_name: packageNameSchema, limit: limitSchema, offset: offsetSchema })
  .strict();
const systemsInputSchema = z.object(listShape(systemSortSchema)).strict();
const inventoryIdInputSchema = z.object({ inventory_id: inventoryIdSchema }).strict();
const systemAdvisoriesInputSchema = z
  .object({ inventory_id: inventoryIdSchema, ...listShape(systemAdvisorySortSchema) })
  .strict();
const systemPackagesInputSchema = z.object({ inventory_id: inventoryIdSchema, ...baseListShape }).strict();
const viewsInputSchema = z.object({ body: systemsAdvisoriesBodySchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_advisories",
      description:
        "List every advisory applicable to the account's systems, with paging, sorting, search, tag and field filters (GET /api/patch/v1/advisories).",
      method: "GET",
      path: "/api/patch/v1/advisories",
      operationId: "listAdvisories",
      inputSchema: advisoriesInputSchema,
      handler: (input) =>
        run(
          advisoriesInputSchema,
          input,
          async (parsed): Promise<AdvisoriesResponse> => client.listAdvisories(toListParams(parsed))
        ),
    },
    {
      name: "detail_advisory",
      description:
        "Show the details of one advisory (CVEs, packages, severity, solution) by advisory id (GET /api/patch/v1/advisories/{advisory_id}).",
      method: "GET",
      path: "/api/patch/v1/advisories/{advisory_id}",
      operationId: "detailAdvisory",
      inputSchema: advisoryIdInputSchema,
      handler: (input) =>
        run(
          advisoryIdInputSchema,
          input,
          async (parsed): Promise<AdvisoryDetailResponse> => client.detailAdvisory(parsed.advisory_id)
        ),
    },
    {
      name: "list_advisory_systems",
      description:
        "List the systems on which a given advisory is applicable (GET /api/patch/v1/advisories/{advisory_id}/systems).",
      method: "GET",
      path: "/api/patch/v1/advisories/{advisory_id}/systems",
      operationId: "listAdvisorySystems",
      inputSchema: advisorySystemsInputSchema,
      handler: (input) =>
        run(
          advisorySystemsInputSchema,
          input,
          async (parsed): Promise<AdvisorySystemsResponse> =>
            client.listAdvisorySystems(parsed.advisory_id, toListParams(parsed))
        ),
    },
    {
      name: "export_advisories",
      description:
        "Export applicable advisories for all systems as a flat array suitable for CSV-style reporting (GET /api/patch/v1/export/advisories).",
      method: "GET",
      path: "/api/patch/v1/export/advisories",
      operationId: "exportAdvisories",
      inputSchema: exportAdvisoriesInputSchema,
      handler: (input) =>
        run(
          exportAdvisoriesInputSchema,
          input,
          async (parsed): Promise<AdvisoryInlineItem[]> =>
            client.exportAdvisories({ search: parsed.search, filter: parsed.filter })
        ),
    },
    {
      name: "export_advisory_systems",
      description:
        "Export the systems on which an advisory is applicable (GET /api/patch/v1/export/advisories/{advisory_id}/systems).",
      method: "GET",
      path: "/api/patch/v1/export/advisories/{advisory_id}/systems",
      operationId: "exportAdvisorySystems",
      inputSchema: exportAdvisorySystemsInputSchema,
      handler: (input) =>
        run(
          exportAdvisorySystemsInputSchema,
          input,
          async (parsed): Promise<SystemInlineItem[]> =>
            client.exportAdvisorySystems(parsed.advisory_id, {
              search: parsed.search,
              filter: parsed.filter,
              tags: parsed.tags,
            })
        ),
    },
    {
      name: "export_packages",
      description:
        "Export every installed package across the account's systems with install/update counters (GET /api/patch/v1/export/packages).",
      method: "GET",
      path: "/api/patch/v1/export/packages",
      operationId: "exportPackages",
      inputSchema: exportPackagesInputSchema,
      handler: (input) =>
        run(
          exportPackagesInputSchema,
          input,
          async (parsed): Promise<PackageItem[]> =>
            client.exportPackages({ sort: parsed.sort, search: parsed.search, filter: parsed.filter })
        ),
    },
    {
      name: "export_package_systems",
      description:
        "Export the systems that have a given package installed (GET /api/patch/v1/export/packages/{package_name}/systems).",
      method: "GET",
      path: "/api/patch/v1/export/packages/{package_name}/systems",
      operationId: "exportPackageSystems",
      inputSchema: exportPackageSystemsInputSchema,
      handler: (input) =>
        run(
          exportPackageSystemsInputSchema,
          input,
          async (parsed): Promise<PackageSystemItem[]> =>
            client.exportPackageSystems(parsed.package_name, { tags: parsed.tags, filter: parsed.filter })
        ),
    },
    {
      name: "export_systems",
      description:
        "Export every registered system with OS, RHSM and package counters (GET /api/patch/v1/export/systems).",
      method: "GET",
      path: "/api/patch/v1/export/systems",
      operationId: "exportSystems",
      inputSchema: exportSystemsInputSchema,
      handler: (input) =>
        run(
          exportSystemsInputSchema,
          input,
          async (parsed): Promise<SystemInlineItem[]> =>
            client.exportSystems({ search: parsed.search, filter: parsed.filter, tags: parsed.tags })
        ),
    },
    {
      name: "export_system_advisories",
      description:
        "Export the advisories applicable to one system (GET /api/patch/v1/export/systems/{inventory_id}/advisories).",
      method: "GET",
      path: "/api/patch/v1/export/systems/{inventory_id}/advisories",
      operationId: "exportSystemAdvisories",
      inputSchema: exportSystemAdvisoriesInputSchema,
      handler: (input) =>
        run(
          exportSystemAdvisoriesInputSchema,
          input,
          async (parsed): Promise<SystemAdvisoriesDBLookup[]> =>
            client.exportSystemAdvisories(parsed.inventory_id, {
              search: parsed.search,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "export_system_packages",
      description:
        "Export the packages installed on one system (GET /api/patch/v1/export/systems/{inventory_id}/packages).",
      method: "GET",
      path: "/api/patch/v1/export/systems/{inventory_id}/packages",
      operationId: "exportSystemPackages",
      inputSchema: exportSystemPackagesInputSchema,
      handler: (input) =>
        run(
          exportSystemPackagesInputSchema,
          input,
          async (parsed): Promise<SystemPackageInline[]> =>
            client.exportSystemPackages(parsed.inventory_id, {
              search: parsed.search,
              filter: parsed.filter,
            })
        ),
    },
    {
      name: "list_packages",
      description:
        "List installed packages across all systems with paging, sorting and filters (GET /api/patch/v1/packages/).",
      method: "GET",
      path: "/api/patch/v1/packages/",
      operationId: "listPackages",
      inputSchema: packagesInputSchema,
      handler: (input) =>
        run(
          packagesInputSchema,
          input,
          async (parsed): Promise<PackagesResponse> => client.listPackages(toListParams(parsed))
        ),
    },
    {
      name: "latest_package",
      description:
        "Show metadata of a selected package; pass `latest` or a nevra for an exact version (GET /api/patch/v1/packages/{package_name}).",
      method: "GET",
      path: "/api/patch/v1/packages/{package_name}",
      operationId: "LatestPackage",
      inputSchema: packageNameInputSchema,
      handler: (input) =>
        run(
          packageNameInputSchema,
          input,
          async (parsed): Promise<PackageDetailResponse> => client.latestPackage(parsed.package_name)
        ),
    },
    {
      name: "package_systems",
      description:
        "List the systems that have a given package installed (GET /api/patch/v1/packages/{package_name}/systems).",
      method: "GET",
      path: "/api/patch/v1/packages/{package_name}/systems",
      operationId: "packageSystems",
      inputSchema: packageSystemsInputSchema,
      handler: (input) =>
        run(
          packageSystemsInputSchema,
          input,
          async (parsed): Promise<PackageSystemsResponse> =>
            client.packageSystems(parsed.package_name, {
              limit: parsed.limit,
              offset: parsed.offset,
              tags: parsed.tags,
            })
        ),
    },
    {
      name: "package_versions",
      description:
        "List every installed version (evra) of a package across systems (GET /api/patch/v1/packages/{package_name}/versions).",
      method: "GET",
      path: "/api/patch/v1/packages/{package_name}/versions",
      operationId: "packageVersions",
      inputSchema: packageVersionsInputSchema,
      handler: (input) =>
        run(
          packageVersionsInputSchema,
          input,
          async (parsed): Promise<PackageVersionsResponse> =>
            client.packageVersions(parsed.package_name, { limit: parsed.limit, offset: parsed.offset })
        ),
    },
    {
      name: "list_systems",
      description:
        "List all systems of the account with paging, sorting, search and field filters (GET /api/patch/v1/systems).",
      method: "GET",
      path: "/api/patch/v1/systems",
      operationId: "listSystems",
      inputSchema: systemsInputSchema,
      handler: (input) =>
        run(
          systemsInputSchema,
          input,
          async (parsed): Promise<SystemsResponse> => client.listSystems(toListParams(parsed))
        ),
    },
    {
      name: "delete_system",
      description: "Delete a system from the account by inventory id (DELETE /api/patch/v1/systems/{inventory_id}).",
      method: "DELETE",
      path: "/api/patch/v1/systems/{inventory_id}",
      operationId: "deletesystem",
      inputSchema: inventoryIdInputSchema,
      handler: (input) =>
        run(inventoryIdInputSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteSystem(parsed.inventory_id);
          return { deleted: true };
        }),
    },
    {
      name: "detail_system",
      description: "Show details of one system by inventory id (GET /api/patch/v1/systems/{inventory_id}).",
      method: "GET",
      path: "/api/patch/v1/systems/{inventory_id}",
      operationId: "detailSystem",
      inputSchema: inventoryIdInputSchema,
      handler: (input) =>
        run(
          inventoryIdInputSchema,
          input,
          async (parsed): Promise<SystemDetailResponse> => client.detailSystem(parsed.inventory_id)
        ),
    },
    {
      name: "list_system_advisories",
      description:
        "List the advisories that apply to one system (GET /api/patch/v1/systems/{inventory_id}/advisories).",
      method: "GET",
      path: "/api/patch/v1/systems/{inventory_id}/advisories",
      operationId: "listSystemAdvisories",
      inputSchema: systemAdvisoriesInputSchema,
      handler: (input) =>
        run(
          systemAdvisoriesInputSchema,
          input,
          async (parsed): Promise<SystemAdvisoriesResponse> =>
            client.listSystemAdvisories(parsed.inventory_id, toListParams(parsed))
        ),
    },
    {
      name: "system_packages",
      description:
        "List the packages installed on one system, with updatable filters (GET /api/patch/v1/systems/{inventory_id}/packages).",
      method: "GET",
      path: "/api/patch/v1/systems/{inventory_id}/packages",
      operationId: "systemPackages",
      inputSchema: systemPackagesInputSchema,
      handler: (input) =>
        run(
          systemPackagesInputSchema,
          input,
          async (parsed): Promise<SystemPackageResponse> =>
            client.systemPackages(parsed.inventory_id, toListParams(parsed))
        ),
    },
    {
      name: "view_advisories_systems",
      description:
        "Map the given advisories to the given systems and return the matching pairs (POST /api/patch/v1/views/advisories/systems).",
      method: "POST",
      path: "/api/patch/v1/views/advisories/systems",
      operationId: "viewAdvisoriesSystems",
      inputSchema: viewsInputSchema,
      handler: (input) =>
        run(
          viewsInputSchema,
          input,
          async (parsed): Promise<SystemsAdvisoriesResponse> => client.viewAdvisoriesSystems(parsed.body)
        ),
    },
    {
      name: "view_systems_advisories",
      description:
        "Map the given systems to the given advisories and return the matching pairs (POST /api/patch/v1/views/systems/advisories).",
      method: "POST",
      path: "/api/patch/v1/views/systems/advisories",
      operationId: "viewSystemsAdvisories",
      inputSchema: viewsInputSchema,
      handler: (input) =>
        run(
          viewsInputSchema,
          input,
          async (parsed): Promise<SystemsAdvisoriesResponse> => client.viewSystemsAdvisories(parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
