import { z } from "zod";
import { SimSpaceWeaverClient, type JsonObject, type SimSpaceWeaverConfig } from "./client";

const jsonBodySchema = z
  .record(z.string(), z.unknown())
  .describe("JSON request body for the SimSpace Weaver operation");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("A SimSpace Weaver resource name (letters, digits, underscore, dot or dash)");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1600)
  .describe("The Amazon Resource Name (ARN) of the SimSpace Weaver resource");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Tag keys to remove from the resource");

const paginationFields = {
  maxResults: z.number().int().min(1).optional().describe("The maximum number of items to return"),
  nextToken: z.string().optional().describe("Pagination token returned by a previous call"),
  MaxResults: z.string().optional().describe("Pagination limit"),
  NextToken: z.string().optional().describe("Pagination token"),
};

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<JsonObject>;
  handler: (input: JsonObject, client: SimSpaceWeaverClient) => Promise<JsonObject>;
}

function tool(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: z.ZodType<JsonObject>,
  handler: (input: JsonObject, client: SimSpaceWeaverClient) => Promise<JsonObject>
): McpTool {
  return { name, description, method, path, operationId, inputSchema, handler };
}

function bodyOf(input: JsonObject): JsonObject {
  const body = input.body;
  return body && typeof body === "object" ? (body as JsonObject) : {};
}

function str(input: JsonObject, key: string): string {
  const value = input[key];
  return typeof value === "string" ? value : "";
}

function num(input: JsonObject, key: string): number | undefined {
  const value = input[key];
  return typeof value === "number" ? value : undefined;
}

function optStr(input: JsonObject, key: string): string | undefined {
  const value = input[key];
  return typeof value === "string" ? value : undefined;
}

function tagKeysOf(input: JsonObject): string[] {
  const value = input.tagKeys;
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

const bodyOnly = z.object({ body: jsonBodySchema.optional().default({}) }).strict();

const appQuery = z
  .object({
    app: resourceNameSchema,
    domain: resourceNameSchema,
    simulation: resourceNameSchema,
  })
  .strict();

const simulationQuery = z.object({ simulation: resourceNameSchema }).strict();

export const MCP_TOOLS: McpTool[] = [
  tool(
    "createSnapshot",
    "Creates a snapshot of the specified simulation and stores it in an Amazon S3 destination.",
    "POST",
    "/createsnapshot",
    "CreateSnapshot",
    bodyOnly,
    async (input, client) => client.createSnapshot(bodyOf(input))
  ),
  tool(
    "deleteApp",
    "Deletes the instance of the given custom app.",
    "DELETE",
    "/deleteapp#app&domain&simulation",
    "DeleteApp",
    appQuery,
    async (input, client) =>
      client.deleteApp({
        app: str(input, "app"),
        domain: str(input, "domain"),
        simulation: str(input, "simulation"),
      })
  ),
  tool(
    "deleteSimulation",
    "Deletes all SimSpace Weaver resources assigned to the given simulation.",
    "DELETE",
    "/deletesimulation#simulation",
    "DeleteSimulation",
    simulationQuery,
    async (input, client) => client.deleteSimulation({ simulation: str(input, "simulation") })
  ),
  tool(
    "describeApp",
    "Returns the state of the given custom app.",
    "GET",
    "/describeapp#app&domain&simulation",
    "DescribeApp",
    appQuery,
    async (input, client) =>
      client.describeApp({
        app: str(input, "app"),
        domain: str(input, "domain"),
        simulation: str(input, "simulation"),
      })
  ),
  tool(
    "describeSimulation",
    "Returns the current state of the given simulation.",
    "GET",
    "/describesimulation#simulation",
    "DescribeSimulation",
    simulationQuery,
    async (input, client) => client.describeSimulation({ simulation: str(input, "simulation") })
  ),
  tool(
    "listApps",
    "Lists all custom apps or service apps for the given simulation and domain.",
    "GET",
    "/listapps#simulation",
    "ListApps",
    z
      .object({
        simulation: resourceNameSchema,
        domain: resourceNameSchema.optional(),
        ...paginationFields,
      })
      .strict(),
    async (input, client) =>
      client.listApps({
        simulation: str(input, "simulation"),
        domain: optStr(input, "domain"),
        maxResults: num(input, "maxResults"),
        nextToken: optStr(input, "nextToken"),
        MaxResults: optStr(input, "MaxResults"),
        NextToken: optStr(input, "NextToken"),
      })
  ),
  tool(
    "listSimulations",
    "Lists the SimSpace Weaver simulations in the Amazon Web Services account used to make the API call.",
    "GET",
    "/listsimulations",
    "ListSimulations",
    z.object({ ...paginationFields }).strict(),
    async (input, client) =>
      client.listSimulations({
        maxResults: num(input, "maxResults"),
        nextToken: optStr(input, "nextToken"),
        MaxResults: optStr(input, "MaxResults"),
        NextToken: optStr(input, "NextToken"),
      })
  ),
  tool(
    "listTagsForResource",
    "Lists all tags on a SimSpace Weaver resource.",
    "GET",
    "/tags/{ResourceArn}",
    "ListTagsForResource",
    z.object({ ResourceArn: resourceArnSchema }).strict(),
    async (input, client) => client.listTagsForResource(str(input, "ResourceArn"))
  ),
  tool(
    "tagResource",
    "Adds tags to a SimSpace Weaver resource.",
    "POST",
    "/tags/{ResourceArn}",
    "TagResource",
    z.object({ ResourceArn: resourceArnSchema, body: jsonBodySchema.optional().default({}) }).strict(),
    async (input, client) => client.tagResource(str(input, "ResourceArn"), bodyOf(input))
  ),
  tool(
    "startApp",
    "Starts a custom app with the configuration specified in the simulation schema.",
    "POST",
    "/startapp",
    "StartApp",
    bodyOnly,
    async (input, client) => client.startApp(bodyOf(input))
  ),
  tool(
    "startClock",
    "Starts the simulation clock.",
    "POST",
    "/startclock",
    "StartClock",
    bodyOnly,
    async (input, client) => client.startClock(bodyOf(input))
  ),
  tool(
    "startSimulation",
    "Starts a simulation with the given name, from a schema or from a snapshot.",
    "POST",
    "/startsimulation",
    "StartSimulation",
    bodyOnly,
    async (input, client) => client.startSimulation(bodyOf(input))
  ),
  tool(
    "stopApp",
    "Stops the given custom app and shuts down all of its allocated compute resources.",
    "POST",
    "/stopapp",
    "StopApp",
    bodyOnly,
    async (input, client) => client.stopApp(bodyOf(input))
  ),
  tool(
    "stopClock",
    "Stops the simulation clock.",
    "POST",
    "/stopclock",
    "StopClock",
    bodyOnly,
    async (input, client) => client.stopClock(bodyOf(input))
  ),
  tool(
    "stopSimulation",
    "Stops the given simulation.",
    "POST",
    "/stopsimulation",
    "StopSimulation",
    bodyOnly,
    async (input, client) => client.stopSimulation(bodyOf(input))
  ),
  tool(
    "untagResource",
    "Removes tags from a SimSpace Weaver resource.",
    "DELETE",
    "/tags/{ResourceArn}#tagKeys",
    "UntagResource",
    z.object({ ResourceArn: resourceArnSchema, tagKeys: tagKeysSchema }).strict(),
    async (input, client) => client.untagResource(str(input, "ResourceArn"), tagKeysOf(input))
  ),
];

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

export async function callTool(name: string, input: JsonObject, client: SimSpaceWeaverClient): Promise<JsonObject> {
  const found = findTool(name);
  if (!found) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = found.inputSchema.parse(input) as JsonObject;
  return found.handler(parsed, client);
}

export function createMcpServer(config: SimSpaceWeaverConfig = {}): {
  tools: McpTool[];
  call: (name: string, input: JsonObject) => Promise<JsonObject>;
} {
  const client = new SimSpaceWeaverClient(config);
  return {
    tools: MCP_TOOLS,
    call: (name, input) => callTool(name, input, client),
  };
}
