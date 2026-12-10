/**
 * Semantic MCP server for the AWS IoT RoboRunner API (iot-roborunner, 2018-05-10).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RoboRunnerClient,
  type CreateDestinationRequest,
  type CreateSiteRequest,
  type CreateWorkerFleetRequest,
  type CreateWorkerRequest,
  type JsonObject,
  type ListBySiteQuery,
  type ListDestinationsQuery,
  type ListSitesQuery,
  type ListWorkersQuery,
  type UpdateDestinationRequest,
  type UpdateSiteRequest,
  type UpdateWorkerFleetRequest,
  type UpdateWorkerRequest,
} from "./client";

const idSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Full ARN of the resource, 1-1011 characters.");

const nameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Human friendly name of the resource, 1-255 characters.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[!-~]+$/)
  .describe("Optional idempotency token so a replayed request is not performed twice.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of results to retrieve in a single call.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Pagination token from a previous truncated list response.");

const countryCodeSchema = z
  .string()
  .length(2)
  .regex(/^[a-zA-Z]{2}$/)
  .describe("ISO 3166-1 alpha-2 country code, e.g. US.");

const siteDescriptionSchema = z
  .string()
  .max(140)
  .describe("A high-level description of the site, at most 140 characters.");

const propertiesSchema = z
  .string()
  .min(1)
  .max(131072)
  .describe("JSON document holding additional fixed or transient properties.");

const destinationStateSchema = z
  .enum(["ENABLED", "DISABLED", "DECOMMISSIONED"])
  .describe("State of the destination.");

const cartesianCoordinatesSchema = z
  .object({
    x: z.number().describe("X coordinate."),
    y: z.number().describe("Y coordinate."),
    z: z.number().describe("Z coordinate.").optional(),
  })
  .describe("Cartesian coordinates in 3D space relative to the RoboRunner origin.");

const positionSchema = z
  .object({ cartesianCoordinates: cartesianCoordinatesSchema.optional() })
  .describe("Supported coordinates for worker position.");

const orientationSchema = z
  .object({
    degrees: z.number().min(0).max(360).describe("Degrees, limited on [0, 360).").optional(),
  })
  .describe("Worker orientation measured in units clockwise from north.");

const vendorPropertiesSchema = z
  .object({
    vendorWorkerId: z
      .string()
      .min(1)
      .max(255)
      .describe("The worker ID defined by the vendor FMS."),
    vendorWorkerIpAddress: z
      .string()
      .min(1)
      .max(45)
      .describe("The worker IP address defined by the vendor FMS.")
      .optional(),
    vendorAdditionalTransientProperties: propertiesSchema.optional(),
    vendorAdditionalFixedProperties: propertiesSchema.optional(),
  })
  .describe("Properties of the worker that are provided by the vendor FMS.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RoboRunnerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RoboRunnerClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: RoboRunnerClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: RoboRunnerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RoboRunnerClient {
  if (sharedClient === null) {
    sharedClient = new RoboRunnerClient();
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
    handler: (input: unknown, client?: RoboRunnerClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateDestination",
    description: "Grants permission to create a destination inside a site.",
    method: "POST",
    path: "/createDestination",
    inputSchema: z.object({
      name: nameSchema,
      site: idSchema.describe("Site ARN."),
      clientToken: clientTokenSchema.optional(),
      state: destinationStateSchema.optional(),
      additionalFixedProperties: propertiesSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateDestinationRequest = { name: input.name, site: input.site };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      if (input.state !== undefined) {
        body.state = input.state;
      }
      if (input.additionalFixedProperties !== undefined) {
        body.additionalFixedProperties = input.additionalFixedProperties;
      }
      return client.createDestination(body);
    },
  }),
  defineTool({
    name: "CreateSite",
    description: "Grants permission to create a site.",
    method: "POST",
    path: "/createSite",
    inputSchema: z.object({
      name: nameSchema,
      countryCode: countryCodeSchema,
      clientToken: clientTokenSchema.optional(),
      description: siteDescriptionSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateSiteRequest = { name: input.name, countryCode: input.countryCode };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      if (input.description !== undefined) {
        body.description = input.description;
      }
      return client.createSite(body);
    },
  }),
  defineTool({
    name: "CreateWorker",
    description: "Grants permission to create a worker inside a worker fleet.",
    method: "POST",
    path: "/createWorker",
    inputSchema: z.object({
      name: nameSchema,
      fleet: idSchema.describe("Full ARN of the worker fleet."),
      clientToken: clientTokenSchema.optional(),
      additionalTransientProperties: propertiesSchema.optional(),
      additionalFixedProperties: propertiesSchema.optional(),
      vendorProperties: vendorPropertiesSchema.optional(),
      position: positionSchema.optional(),
      orientation: orientationSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateWorkerRequest = { name: input.name, fleet: input.fleet };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      if (input.additionalTransientProperties !== undefined) {
        body.additionalTransientProperties = input.additionalTransientProperties;
      }
      if (input.additionalFixedProperties !== undefined) {
        body.additionalFixedProperties = input.additionalFixedProperties;
      }
      if (input.vendorProperties !== undefined) {
        body.vendorProperties = input.vendorProperties;
      }
      if (input.position !== undefined) {
        body.position = input.position;
      }
      if (input.orientation !== undefined) {
        body.orientation = input.orientation;
      }
      return client.createWorker(body);
    },
  }),
  defineTool({
    name: "CreateWorkerFleet",
    description: "Grants permission to create a worker fleet inside a site.",
    method: "POST",
    path: "/createWorkerFleet",
    inputSchema: z.object({
      name: nameSchema,
      site: idSchema.describe("Site ARN."),
      clientToken: clientTokenSchema.optional(),
      additionalFixedProperties: propertiesSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateWorkerFleetRequest = { name: input.name, site: input.site };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      if (input.additionalFixedProperties !== undefined) {
        body.additionalFixedProperties = input.additionalFixedProperties;
      }
      return client.createWorkerFleet(body);
    },
  }),
  defineTool({
    name: "DeleteDestination",
    description: "Grants permission to delete a destination.",
    method: "POST",
    path: "/deleteDestination",
    inputSchema: z.object({ id: idSchema.describe("Destination ARN.") }),
    handler: (input, client) => client.deleteDestination({ id: input.id }),
  }),
  defineTool({
    name: "DeleteSite",
    description: "Grants permission to delete a site.",
    method: "POST",
    path: "/deleteSite",
    inputSchema: z.object({ id: idSchema.describe("Site ARN.") }),
    handler: (input, client) => client.deleteSite({ id: input.id }),
  }),
  defineTool({
    name: "DeleteWorker",
    description: "Grants permission to delete a worker.",
    method: "POST",
    path: "/deleteWorker",
    inputSchema: z.object({ id: idSchema.describe("Full ARN of the worker.") }),
    handler: (input, client) => client.deleteWorker({ id: input.id }),
  }),
  defineTool({
    name: "DeleteWorkerFleet",
    description: "Grants permission to delete a worker fleet.",
    method: "POST",
    path: "/deleteWorkerFleet",
    inputSchema: z.object({ id: idSchema.describe("Full ARN of the worker fleet.") }),
    handler: (input, client) => client.deleteWorkerFleet({ id: input.id }),
  }),
  defineTool({
    name: "GetDestination",
    description: "Grants permission to get a destination.",
    method: "GET",
    path: "/getDestination#id",
    inputSchema: z.object({ id: idSchema.describe("Destination ARN.") }),
    handler: (input, client) => client.getDestination(input.id),
  }),
  defineTool({
    name: "GetSite",
    description: "Grants permission to get a site.",
    method: "GET",
    path: "/getSite#id",
    inputSchema: z.object({ id: idSchema.describe("Site ARN.") }),
    handler: (input, client) => client.getSite(input.id),
  }),
  defineTool({
    name: "GetWorker",
    description: "Grants permission to get a worker.",
    method: "GET",
    path: "/getWorker#id",
    inputSchema: z.object({ id: idSchema.describe("Full ARN of the worker.") }),
    handler: (input, client) => client.getWorker(input.id),
  }),
  defineTool({
    name: "GetWorkerFleet",
    description: "Grants permission to get a worker fleet.",
    method: "GET",
    path: "/getWorkerFleet#id",
    inputSchema: z.object({ id: idSchema.describe("Full ARN of the worker fleet.") }),
    handler: (input, client) => client.getWorkerFleet(input.id),
  }),
  defineTool({
    name: "ListDestinations",
    description: "Grants permission to list destinations of a site.",
    method: "GET",
    path: "/listDestinations#site",
    inputSchema: z.object({
      site: idSchema.describe("Site ARN."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      state: destinationStateSchema.optional(),
    }),
    handler: (input, client) => {
      const query: ListDestinationsQuery = { site: input.site };
      if (input.maxResults !== undefined) {
        query.maxResults = input.maxResults;
      }
      if (input.nextToken !== undefined) {
        query.nextToken = input.nextToken;
      }
      if (input.state !== undefined) {
        query.state = input.state;
      }
      return client.listDestinations(query);
    },
  }),
  defineTool({
    name: "ListSites",
    description: "Grants permission to list sites.",
    method: "GET",
    path: "/listSites",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const query: ListSitesQuery = {};
      if (input.maxResults !== undefined) {
        query.maxResults = input.maxResults;
      }
      if (input.nextToken !== undefined) {
        query.nextToken = input.nextToken;
      }
      return client.listSites(query);
    },
  }),
  defineTool({
    name: "ListWorkerFleets",
    description: "Grants permission to list worker fleets of a site.",
    method: "GET",
    path: "/listWorkerFleets#site",
    inputSchema: z.object({
      site: idSchema.describe("Site ARN."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const query: ListBySiteQuery = { site: input.site };
      if (input.maxResults !== undefined) {
        query.maxResults = input.maxResults;
      }
      if (input.nextToken !== undefined) {
        query.nextToken = input.nextToken;
      }
      return client.listWorkerFleets(query);
    },
  }),
  defineTool({
    name: "ListWorkers",
    description: "Grants permission to list workers of a site, optionally by fleet.",
    method: "GET",
    path: "/listWorkers#site",
    inputSchema: z.object({
      site: idSchema.describe("Site ARN."),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      fleet: idSchema.describe("Full ARN of the worker fleet.").optional(),
    }),
    handler: (input, client) => {
      const query: ListWorkersQuery = { site: input.site };
      if (input.maxResults !== undefined) {
        query.maxResults = input.maxResults;
      }
      if (input.nextToken !== undefined) {
        query.nextToken = input.nextToken;
      }
      if (input.fleet !== undefined) {
        query.fleet = input.fleet;
      }
      return client.listWorkers(query);
    },
  }),
  defineTool({
    name: "UpdateDestination",
    description: "Grants permission to update a destination.",
    method: "POST",
    path: "/updateDestination",
    inputSchema: z.object({
      id: idSchema.describe("Destination ARN."),
      name: nameSchema.optional(),
      state: destinationStateSchema.optional(),
      additionalFixedProperties: propertiesSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateDestinationRequest = { id: input.id };
      if (input.name !== undefined) {
        body.name = input.name;
      }
      if (input.state !== undefined) {
        body.state = input.state;
      }
      if (input.additionalFixedProperties !== undefined) {
        body.additionalFixedProperties = input.additionalFixedProperties;
      }
      return client.updateDestination(body);
    },
  }),
  defineTool({
    name: "UpdateSite",
    description: "Grants permission to update a site.",
    method: "POST",
    path: "/updateSite",
    inputSchema: z.object({
      id: idSchema.describe("Site ARN."),
      name: nameSchema.optional(),
      countryCode: countryCodeSchema.optional(),
      description: siteDescriptionSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateSiteRequest = { id: input.id };
      if (input.name !== undefined) {
        body.name = input.name;
      }
      if (input.countryCode !== undefined) {
        body.countryCode = input.countryCode;
      }
      if (input.description !== undefined) {
        body.description = input.description;
      }
      return client.updateSite(body);
    },
  }),
  defineTool({
    name: "UpdateWorker",
    description: "Grants permission to update a worker.",
    method: "POST",
    path: "/updateWorker",
    inputSchema: z.object({
      id: idSchema.describe("Full ARN of the worker."),
      name: nameSchema.optional(),
      additionalTransientProperties: propertiesSchema.optional(),
      additionalFixedProperties: propertiesSchema.optional(),
      vendorProperties: vendorPropertiesSchema.optional(),
      position: positionSchema.optional(),
      orientation: orientationSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateWorkerRequest = { id: input.id };
      if (input.name !== undefined) {
        body.name = input.name;
      }
      if (input.additionalTransientProperties !== undefined) {
        body.additionalTransientProperties = input.additionalTransientProperties;
      }
      if (input.additionalFixedProperties !== undefined) {
        body.additionalFixedProperties = input.additionalFixedProperties;
      }
      if (input.vendorProperties !== undefined) {
        body.vendorProperties = input.vendorProperties;
      }
      if (input.position !== undefined) {
        body.position = input.position;
      }
      if (input.orientation !== undefined) {
        body.orientation = input.orientation;
      }
      return client.updateWorker(body);
    },
  }),
  defineTool({
    name: "UpdateWorkerFleet",
    description: "Grants permission to update a worker fleet.",
    method: "POST",
    path: "/updateWorkerFleet",
    inputSchema: z.object({
      id: idSchema.describe("Full ARN of the worker fleet."),
      name: nameSchema.optional(),
      additionalFixedProperties: propertiesSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateWorkerFleetRequest = { id: input.id };
      if (input.name !== undefined) {
        body.name = input.name;
      }
      if (input.additionalFixedProperties !== undefined) {
        body.additionalFixedProperties = input.additionalFixedProperties;
      }
      return client.updateWorkerFleet(body);
    },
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
  client?: RoboRunnerClient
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
