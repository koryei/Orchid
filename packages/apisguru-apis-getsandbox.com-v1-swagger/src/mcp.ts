import { z } from "zod";
import {
  SandboxClient,
  type ActivityMessage,
  type ClientOptions,
  type CreateSandbox,
  type RawResponse,
  type Sandbox,
} from "./client.js";

/** Semantic MCP tool descriptor: strict Zod input schema plus an executable handler. */
export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const SandboxNameInput = z
  .object({
    sandboxName: z
      .string()
      .min(1)
      .max(128)
      .describe("Name of the Sandbox, for example testbox."),
  })
  .strict();

export const SearchActivityInput = z
  .object({
    fromTimestamp: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Timestamp to start search from, epoch time in milliseconds."),
    sourceSandboxes: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated list of Sandbox names to search."),
    keyword: z
      .string()
      .min(1)
      .optional()
      .describe("Keyword matched against any part of the ActivityMessage."),
    allTypes: z
      .boolean()
      .optional()
      .describe("Return all activity types instead of only requests."),
    maxResults: z
      .number()
      .int()
      .positive()
      .max(10000)
      .optional()
      .describe("Maximum number of results to return."),
  })
  .strict();

export const ListSandboxesInput = z
  .object({
    filterType: z.string().min(1).optional().describe("Optional filter applied to Sandbox names."),
  })
  .strict();

export const CreateSandboxInput = z
  .object({
    name: z
      .string()
      .regex(/^[A-Za-z-_ 0-9]*$/)
      .optional()
      .describe("Optional name to give the Sandbox, generated when omitted."),
    description: z
      .string()
      .max(255)
      .regex(/^[A-Za-z-_ 0-9]*$/)
      .optional()
      .describe("Text describing this Sandbox."),
    ownerOrganisationName: z
      .string()
      .min(2)
      .max(36)
      .regex(/^[a-zA-Z-_0-9]*$/)
      .optional()
      .describe("Name of the team this Sandbox is created under."),
    parentSandboxName: z
      .string()
      .regex(/^[A-Za-z-_ 0-9]*$/)
      .optional()
      .describe("Name of the Sandbox to clone this Sandbox from."),
    transportType: z.literal("HTTP").optional().describe("Listener transport, only HTTP is supported."),
    commitBaseTemplate: z
      .boolean()
      .optional()
      .describe("Commit the example Sandbox definition upon creation."),
  })
  .strict();

const ConfiguredRouteDetailsInput = z
  .object({
    activeErrorOverride: z.boolean().optional(),
    activeLatency: z.boolean().optional(),
    defaultLatency: z.number().int().min(0).max(30000).optional(),
    errorOverrideType: z.enum(["NONE", "TIMEOUT", "SERVICE_DOWN"]),
    loadLatency: z.number().int().min(0).max(30000).optional(),
    loadThreshold: z.number().int().min(0).max(100).optional(),
    method: z.string().optional(),
    path: z.string().optional(),
    properties: z.record(z.string()).optional(),
    routeConfig: z
      .object({
        errorStrategy: z.enum(["NONE", "TIMEOUT", "SERVICE_DOWN"]).optional(),
        latencyMs: z.number().int().optional(),
        latencyMultiplier: z.number().int().optional(),
        latencyType: z.enum(["NONE", "CONSTANT", "LINEAR"]).optional(),
        method: z.string().optional(),
        path: z.string().optional(),
      })
      .strict()
      .optional(),
    transport: z.string().optional(),
  })
  .strict();

export const SandboxInput: z.ZodType<Sandbox> = z.lazy(() =>
  z
    .object({
      name: z.string().regex(/^[a-z0-9-]*$/).describe("Sandbox name."),
      id: z.string().optional(),
      description: z
        .string()
        .max(255)
        .regex(/^[A-Za-z0-9 _-]*$/)
        .optional(),
      apiDefinition: z.enum(["None", "Apiary", "Swagger_V2_Json", "RAML_V08", "WSDL"]).optional(),
      childSandboxes: z.array(SandboxInput).optional(),
      configuredRoutes: z.array(ConfiguredRouteDetailsInput).optional(),
      gitAccessToken: z.string().optional(),
      gitUrl: z.string().optional(),
      hasRepository: z.boolean().optional(),
      ipWhitelist: z.array(z.string()).optional(),
      parentSandbox: SandboxInput.optional(),
      properties: z.record(z.record(z.unknown())).optional(),
      proxyStatus: z.enum(["STARTED", "STOPPED"]).optional(),
      runtimeVersion: z.enum(["VERSION_1", "VERSION_2"]).optional(),
      sandboxUrl: z.string().optional(),
      stackType: z.literal("JavaScript").optional(),
      transportType: z.literal("HTTP").optional(),
    })
    .strict(),
);

export type SearchActivityInput = z.infer<typeof SearchActivityInput>;
export type ListSandboxesInput = z.infer<typeof ListSandboxesInput>;
export type CreateSandboxInput = z.infer<typeof CreateSandboxInput>;
export type SandboxNameInput = z.infer<typeof SandboxNameInput>;

export function createSearchActivityTool(
  options: ClientOptions = {},
): McpTool<SearchActivityInput, ActivityMessage[]> {
  return {
    name: "search_activity",
    description:
      "Search Sandbox activity messages by time window, sandbox names, keyword or message type.",
    method: "GET",
    path: "/1/activity/search",
    operationId: "getSandboxesActivity",
    inputSchema: SearchActivityInput,
    handler: async (input) => {
      const parsed = SearchActivityInput.parse(input);
      return new SandboxClient(options).getSandboxesActivity(parsed);
    },
  };
}

export function createListSandboxesTool(
  options: ClientOptions = {},
): McpTool<ListSandboxesInput, Sandbox[]> {
  return {
    name: "list_sandboxes",
    description: "List every Sandbox visible to the authenticated caller, optionally filtered.",
    method: "GET",
    path: "/1/sandboxes",
    operationId: "getSandboxes",
    inputSchema: ListSandboxesInput,
    handler: async (input) => {
      const parsed = ListSandboxesInput.parse(input);
      return new SandboxClient(options).getSandboxes(parsed);
    },
  };
}

export function createCreateSandboxTool(
  options: ClientOptions = {},
): McpTool<CreateSandboxInput, Sandbox> {
  return {
    name: "create_sandbox",
    description: "Create a new Sandbox, optionally cloned from a parent Sandbox.",
    method: "POST",
    path: "/1/sandboxes",
    operationId: "createSandbox",
    inputSchema: CreateSandboxInput,
    handler: async (input) => {
      const parsed = CreateSandboxInput.parse(input);
      const body: CreateSandbox = {
        commitBaseTemplate: parsed.commitBaseTemplate,
        description: parsed.description,
        name: parsed.name,
        ownerOrganisationName: parsed.ownerOrganisationName,
        parentSandboxName: parsed.parentSandboxName,
        transportType: parsed.transportType,
      };
      return new SandboxClient(options).createSandbox(body);
    },
  };
}

export function createDeleteSandboxTool(
  options: ClientOptions = {},
): McpTool<SandboxNameInput, RawResponse> {
  return {
    name: "delete_sandbox",
    description: "Delete the Sandbox with the given name.",
    method: "DELETE",
    path: "/1/sandboxes/{sandboxName}",
    operationId: "deleteSandbox",
    inputSchema: SandboxNameInput,
    handler: async (input) => {
      const parsed = SandboxNameInput.parse(input);
      return new SandboxClient(options).deleteSandbox(parsed);
    },
  };
}

export function createGetSandboxTool(
  options: ClientOptions = {},
): McpTool<SandboxNameInput, Sandbox> {
  return {
    name: "get_sandbox",
    description: "Read one Sandbox by name, including its routes, repository and listener status.",
    method: "GET",
    path: "/1/sandboxes/{sandboxName}",
    operationId: "getSandbox",
    inputSchema: SandboxNameInput,
    handler: async (input) => {
      const parsed = SandboxNameInput.parse(input);
      return new SandboxClient(options).getSandbox(parsed);
    },
  };
}

export function createUpdateSandboxTool(
  options: ClientOptions = {},
): McpTool<Sandbox, Sandbox> {
  return {
    name: "update_sandbox",
    description: "Update fields on an existing Sandbox identified by its name.",
    method: "PUT",
    path: "/1/sandboxes/{sandboxName}",
    operationId: "updateSandbox",
    inputSchema: SandboxInput,
    handler: async (input) => {
      const parsed = SandboxInput.parse(input);
      return new SandboxClient(options).updateSandbox({ sandboxName: parsed.name }, parsed);
    },
  };
}

export function createForkSandboxTool(
  options: ClientOptions = {},
): McpTool<SandboxNameInput, Sandbox> {
  return {
    name: "fork_sandbox",
    description: "Fork an existing Sandbox into a new clone owned by the caller.",
    method: "GET",
    path: "/1/sandboxes/{sandboxName}/fork",
    operationId: "forkSandbox",
    inputSchema: SandboxNameInput,
    handler: async (input) => {
      const parsed = SandboxNameInput.parse(input);
      return new SandboxClient(options).forkSandbox(parsed);
    },
  };
}

export function createDeleteSandboxStateTool(
  options: ClientOptions = {},
): McpTool<SandboxNameInput, RawResponse> {
  return {
    name: "delete_sandbox_state",
    description: "Clear the stored state of the Sandbox with the given name.",
    method: "DELETE",
    path: "/1/sandboxes/{sandboxName}/state",
    operationId: "deleteSandboxState",
    inputSchema: SandboxNameInput,
    handler: async (input) => {
      const parsed = SandboxNameInput.parse(input);
      return new SandboxClient(options).deleteSandboxState(parsed);
    },
  };
}

export function createGetSandboxStateTool(
  options: ClientOptions = {},
): McpTool<SandboxNameInput, RawResponse> {
  return {
    name: "get_sandbox_state",
    description: "Read the stored state of the Sandbox with the given name.",
    method: "GET",
    path: "/1/sandboxes/{sandboxName}/state",
    operationId: "getSandboxState",
    inputSchema: SandboxNameInput,
    handler: async (input) => {
      const parsed = SandboxNameInput.parse(input);
      return new SandboxClient(options).getSandboxState(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createSearchActivityTool(),
  createListSandboxesTool(),
  createCreateSandboxTool(),
  createDeleteSandboxTool(),
  createGetSandboxTool(),
  createUpdateSandboxTool(),
  createForkSandboxTool(),
  createDeleteSandboxStateTool(),
  createGetSandboxStateTool(),
] as readonly McpTool<unknown, unknown>[];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
