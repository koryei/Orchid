import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Device Advisor API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-iotdeviceadvisor-2020-09-18-openapi";
const SERVER_VERSION = "0.0.1";

const protocolSchema = z.enum(["MqttV3_1_1", "MqttV5", "MqttV3_1_1_OverWebSocket", "MqttV5_OverWebSocket"]);
const authenticationMethodSchema = z.enum(["X509ClientCertificate", "SignatureVersion4"]);
const arnSchema = z.string().min(20).max(2048);
const uuidSchema = z.string().min(12).max(36);
const suiteDefinitionVersionSchema = z.string().min(2).max(255);
const tagMapSchema = z.record(z.string().min(1).max(256));

const deviceUnderTestSchema = z
  .object({
    thingArn: arnSchema.optional(),
    certificateArn: arnSchema.optional(),
    deviceRoleArn: arnSchema.optional(),
  })
  .strict();

const suiteDefinitionConfigurationSchema = z
  .object({
    suiteDefinitionName: z.string().min(1).max(256).optional(),
    devices: z.array(deviceUnderTestSchema).max(2).optional(),
    intendedForQualification: z.boolean().optional(),
    isLongDurationTest: z.boolean().optional(),
    rootGroup: z.string().max(2048).optional(),
    devicePermissionRoleArn: arnSchema.optional(),
    protocol: protocolSchema.optional(),
  })
  .strict();

const suiteRunConfigurationSchema = z
  .object({
    primaryDevice: deviceUnderTestSchema,
    selectedTestList: z.array(uuidSchema).max(100).optional(),
    parallelRun: z.boolean().optional(),
  })
  .strict();

const createSuiteDefinitionSchema = z
  .object({
    suiteDefinitionConfiguration: suiteDefinitionConfigurationSchema,
    tags: tagMapSchema.optional(),
  })
  .strict();

const listSuiteDefinitionsSchema = z
  .object({
    maxResults: z.number().int().min(1).max(50).optional(),
    nextToken: z.string().max(2000).optional(),
  })
  .strict();

const suiteDefinitionIdSchema = z
  .object({ suiteDefinitionId: uuidSchema })
  .strict();

const getSuiteDefinitionSchema = z
  .object({
    suiteDefinitionId: uuidSchema,
    suiteDefinitionVersion: suiteDefinitionVersionSchema.optional(),
  })
  .strict();

const updateSuiteDefinitionSchema = z
  .object({
    suiteDefinitionId: uuidSchema,
    suiteDefinitionConfiguration: suiteDefinitionConfigurationSchema,
  })
  .strict();

const getEndpointSchema = z
  .object({
    thingArn: arnSchema.optional(),
    certificateArn: arnSchema.optional(),
    deviceRoleArn: arnSchema.optional(),
    authenticationMethod: authenticationMethodSchema.optional(),
  })
  .strict();

const suiteRunIdsSchema = z
  .object({ suiteDefinitionId: uuidSchema, suiteRunId: uuidSchema })
  .strict();

const listSuiteRunsSchema = z
  .object({
    suiteDefinitionId: uuidSchema.optional(),
    suiteDefinitionVersion: suiteDefinitionVersionSchema.optional(),
    maxResults: z.number().int().min(1).max(50).optional(),
    nextToken: z.string().max(2000).optional(),
  })
  .strict();

const resourceArnSchema = z.object({ resourceArn: arnSchema }).strict();

const tagResourceSchema = z
  .object({ resourceArn: arnSchema, tags: tagMapSchema })
  .strict();

const startSuiteRunSchema = z
  .object({
    suiteDefinitionId: uuidSchema,
    suiteDefinitionVersion: suiteDefinitionVersionSchema.optional(),
    suiteRunConfiguration: suiteRunConfigurationSchema,
    tags: tagMapSchema.optional(),
  })
  .strict();

const untagResourceSchema = z
  .object({
    resourceArn: arnSchema,
    tagKeys: z.array(z.string().min(1).max(128)).min(0).max(50),
  })
  .strict();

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
      name: "create_suite_definition",
      description:
        "Create a Device Advisor test suite definition from a suite definition configuration via POST /suiteDefinitions.",
      method: "POST",
      path: "/suiteDefinitions",
      operationId: "CreateSuiteDefinition",
      inputSchema: createSuiteDefinitionSchema,
      handler: (input) =>
        run(createSuiteDefinitionSchema, input, (parsed) =>
          client.createSuiteDefinition({
            suiteDefinitionConfiguration: parsed.suiteDefinitionConfiguration,
            tags: parsed.tags,
          })
        ),
    },
    {
      name: "list_suite_definitions",
      description: "List Device Advisor test suites you have created via GET /suiteDefinitions.",
      method: "GET",
      path: "/suiteDefinitions",
      operationId: "ListSuiteDefinitions",
      inputSchema: listSuiteDefinitionsSchema,
      handler: (input) =>
        run(listSuiteDefinitionsSchema, input, (parsed) =>
          client.listSuiteDefinitions({ maxResults: parsed.maxResults, nextToken: parsed.nextToken })
        ),
    },
    {
      name: "delete_suite_definition",
      description: "Delete a Device Advisor test suite via DELETE /suiteDefinitions/{suiteDefinitionId}.",
      method: "DELETE",
      path: "/suiteDefinitions/{suiteDefinitionId}",
      operationId: "DeleteSuiteDefinition",
      inputSchema: suiteDefinitionIdSchema,
      handler: (input) =>
        run(suiteDefinitionIdSchema, input, (parsed) =>
          client.deleteSuiteDefinition({ suiteDefinitionId: parsed.suiteDefinitionId })
        ),
    },
    {
      name: "get_suite_definition",
      description: "Get information about a Device Advisor test suite via GET /suiteDefinitions/{suiteDefinitionId}.",
      method: "GET",
      path: "/suiteDefinitions/{suiteDefinitionId}",
      operationId: "GetSuiteDefinition",
      inputSchema: getSuiteDefinitionSchema,
      handler: (input) =>
        run(getSuiteDefinitionSchema, input, (parsed) =>
          client.getSuiteDefinition({
            suiteDefinitionId: parsed.suiteDefinitionId,
            suiteDefinitionVersion: parsed.suiteDefinitionVersion,
          })
        ),
    },
    {
      name: "update_suite_definition",
      description: "Update a Device Advisor test suite via PATCH /suiteDefinitions/{suiteDefinitionId}.",
      method: "PATCH",
      path: "/suiteDefinitions/{suiteDefinitionId}",
      operationId: "UpdateSuiteDefinition",
      inputSchema: updateSuiteDefinitionSchema,
      handler: (input) =>
        run(updateSuiteDefinitionSchema, input, (parsed) =>
          client.updateSuiteDefinition({
            suiteDefinitionId: parsed.suiteDefinitionId,
            suiteDefinitionConfiguration: parsed.suiteDefinitionConfiguration,
          })
        ),
    },
    {
      name: "get_endpoint",
      description: "Get the Device Advisor test endpoint for a device via GET /endpoint.",
      method: "GET",
      path: "/endpoint",
      operationId: "GetEndpoint",
      inputSchema: getEndpointSchema,
      handler: (input) =>
        run(getEndpointSchema, input, (parsed) =>
          client.getEndpoint({
            thingArn: parsed.thingArn,
            certificateArn: parsed.certificateArn,
            deviceRoleArn: parsed.deviceRoleArn,
            authenticationMethod: parsed.authenticationMethod,
          })
        ),
    },
    {
      name: "get_suite_run",
      description:
        "Get information about a suite run via GET /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}.",
      method: "GET",
      path: "/suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}",
      operationId: "GetSuiteRun",
      inputSchema: suiteRunIdsSchema,
      handler: (input) =>
        run(suiteRunIdsSchema, input, (parsed) =>
          client.getSuiteRun({ suiteDefinitionId: parsed.suiteDefinitionId, suiteRunId: parsed.suiteRunId })
        ),
    },
    {
      name: "get_suite_run_report",
      description:
        "Get the qualification report download link of a suite run via GET /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/report.",
      method: "GET",
      path: "/suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/report",
      operationId: "GetSuiteRunReport",
      inputSchema: suiteRunIdsSchema,
      handler: (input) =>
        run(suiteRunIdsSchema, input, (parsed) =>
          client.getSuiteRunReport({ suiteDefinitionId: parsed.suiteDefinitionId, suiteRunId: parsed.suiteRunId })
        ),
    },
    {
      name: "list_suite_runs",
      description: "List runs of a Device Advisor test suite via GET /suiteRuns.",
      method: "GET",
      path: "/suiteRuns",
      operationId: "ListSuiteRuns",
      inputSchema: listSuiteRunsSchema,
      handler: (input) =>
        run(listSuiteRunsSchema, input, (parsed) =>
          client.listSuiteRuns({
            suiteDefinitionId: parsed.suiteDefinitionId,
            suiteDefinitionVersion: parsed.suiteDefinitionVersion,
            maxResults: parsed.maxResults,
            nextToken: parsed.nextToken,
          })
        ),
    },
    {
      name: "list_tags_for_resource",
      description: "List the tags attached to an IoT Device Advisor resource via GET /tags/{resourceArn}.",
      method: "GET",
      path: "/tags/{resourceArn}",
      operationId: "ListTagsForResource",
      inputSchema: resourceArnSchema,
      handler: (input) =>
        run(resourceArnSchema, input, (parsed) => client.listTagsForResource({ resourceArn: parsed.resourceArn })),
    },
    {
      name: "tag_resource",
      description: "Add to and modify existing tags of an IoT Device Advisor resource via POST /tags/{resourceArn}.",
      method: "POST",
      path: "/tags/{resourceArn}",
      operationId: "TagResource",
      inputSchema: tagResourceSchema,
      handler: (input) =>
        run(tagResourceSchema, input, (parsed) =>
          client.tagResource({ resourceArn: parsed.resourceArn, tags: parsed.tags })
        ),
    },
    {
      name: "start_suite_run",
      description:
        "Start a Device Advisor suite run via POST /suiteDefinitions/{suiteDefinitionId}/suiteRuns.",
      method: "POST",
      path: "/suiteDefinitions/{suiteDefinitionId}/suiteRuns",
      operationId: "StartSuiteRun",
      inputSchema: startSuiteRunSchema,
      handler: (input) =>
        run(startSuiteRunSchema, input, (parsed) =>
          client.startSuiteRun({
            suiteDefinitionId: parsed.suiteDefinitionId,
            suiteDefinitionVersion: parsed.suiteDefinitionVersion,
            suiteRunConfiguration: parsed.suiteRunConfiguration,
            tags: parsed.tags,
          })
        ),
    },
    {
      name: "stop_suite_run",
      description:
        "Stop a running Device Advisor suite run via POST /suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/stop.",
      method: "POST",
      path: "/suiteDefinitions/{suiteDefinitionId}/suiteRuns/{suiteRunId}/stop",
      operationId: "StopSuiteRun",
      inputSchema: suiteRunIdsSchema,
      handler: (input) =>
        run(suiteRunIdsSchema, input, (parsed) =>
          client.stopSuiteRun({ suiteDefinitionId: parsed.suiteDefinitionId, suiteRunId: parsed.suiteRunId })
        ),
    },
    {
      name: "untag_resource",
      description: "Remove tags from an IoT Device Advisor resource via DELETE /tags/{resourceArn}#tagKeys.",
      method: "DELETE",
      path: "/tags/{resourceArn}#tagKeys",
      operationId: "UntagResource",
      inputSchema: untagResourceSchema,
      handler: (input) =>
        run(untagResourceSchema, input, (parsed) =>
          client.untagResource({ resourceArn: parsed.resourceArn, tagKeys: parsed.tagKeys })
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

export type { ClientOptions };
