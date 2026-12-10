import { z } from "zod";
import {
  API_PATHS,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonList,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Azure Deployment Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-deploymentmanager-2019-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group. The name is case insensitive.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation. Defaults to 2019-11-01-preview.");
const body = z
  .record(z.unknown())
  .describe("The JSON request body of the resource to create or update.");

function scope<Extra extends z.ZodRawShape>(extra: Extra) {
  return z
    .object({ subscriptionId, resourceGroupName, apiVersion })
    .extend(extra)
    .strict();
}

const operationsSchema = z.object({ apiVersion }).strict();
const rgSchema = scope({});

const topologyName = z.string().min(1).describe("The name of the service topology.");
const serviceName = z.string().min(1).describe("The name of the service resource.");
const unitName = z.string().min(1).describe("The name of the service unit resource.");
const rolloutName = z.string().min(1).describe("The rollout name.");
const stepName = z.string().min(1).describe("The name of the deployment step.");

const artifactSourceSchema = scope({
  artifactSourceName: z.string().min(1).describe("The name of the artifact source."),
});
const artifactSourceBodySchema = scope({
  artifactSourceName: z.string().min(1).describe("The name of the artifact source."),
  body,
});

const rolloutSchema = scope({ rolloutName });
const rolloutGetSchema = scope({
  rolloutName,
  retryAttempt: z
    .number()
    .int()
    .optional()
    .describe("Rollout retry attempt ordinal. Defaults to the latest attempt."),
});
const rolloutBodySchema = scope({ rolloutName, body });
const rolloutRestartSchema = scope({
  rolloutName,
  skipSucceeded: z
    .boolean()
    .optional()
    .describe("If true, skips every already succeeded step of the rollout."),
});

const topologySchema = scope({ serviceTopologyName: topologyName });
const topologyBodySchema = scope({ serviceTopologyName: topologyName, body });

const serviceSchema = scope({ serviceTopologyName: topologyName, serviceName });
const serviceListSchema = scope({ serviceTopologyName: topologyName });
const serviceBodySchema = scope({ serviceTopologyName: topologyName, serviceName, body });

const unitSchema = scope({
  serviceTopologyName: topologyName,
  serviceName,
  serviceUnitName: unitName,
});
const unitListSchema = scope({ serviceTopologyName: topologyName, serviceName });
const unitBodySchema = scope({
  serviceTopologyName: topologyName,
  serviceName,
  serviceUnitName: unitName,
  body,
});

const stepSchema = scope({ stepName });
const stepBodySchema = scope({ stepName, body });

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "operations_list",
      description: "Lists the supported Azure Deployment Manager operations.",
      method: "GET",
      path: API_PATHS.operations,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (p): Promise<JsonObject> => client.operationsList(p)),
    },
    {
      name: "artifact_sources_list",
      description: "Lists the artifact sources in a resource group.",
      method: "GET",
      path: API_PATHS.artifactSources,
      operationId: "ArtifactSources_List",
      inputSchema: rgSchema,
      handler: (input) =>
        run(rgSchema, input, async (p): Promise<JsonList> => client.artifactSourcesList(p)),
    },
    {
      name: "artifact_sources_get",
      description: "Gets an artifact source.",
      method: "GET",
      path: API_PATHS.artifactSource,
      operationId: "ArtifactSources_Get",
      inputSchema: artifactSourceSchema,
      handler: (input) =>
        run(artifactSourceSchema, input, async (p): Promise<JsonObject> =>
          client.artifactSourcesGet(p)
        ),
    },
    {
      name: "artifact_sources_create_or_update",
      description: "Synchronously creates a new artifact source or updates an existing one.",
      method: "PUT",
      path: API_PATHS.artifactSource,
      operationId: "ArtifactSources_CreateOrUpdate",
      inputSchema: artifactSourceBodySchema,
      handler: (input) =>
        run(artifactSourceBodySchema, input, async (p): Promise<JsonObject> =>
          client.artifactSourcesCreateOrUpdate(p)
        ),
    },
    {
      name: "artifact_sources_delete",
      description: "Deletes an artifact source.",
      method: "DELETE",
      path: API_PATHS.artifactSource,
      operationId: "ArtifactSources_Delete",
      inputSchema: artifactSourceSchema,
      handler: (input) =>
        run(artifactSourceSchema, input, async (p): Promise<void> =>
          client.artifactSourcesDelete(p)
        ),
    },
    {
      name: "rollouts_list",
      description: "Lists the rollouts in a resource group.",
      method: "GET",
      path: API_PATHS.rollouts,
      operationId: "Rollouts_List",
      inputSchema: rgSchema,
      handler: (input) => run(rgSchema, input, async (p): Promise<JsonList> => client.rolloutsList(p)),
    },
    {
      name: "rollouts_get",
      description: "Gets detailed information of a rollout.",
      method: "GET",
      path: API_PATHS.rollout,
      operationId: "Rollouts_Get",
      inputSchema: rolloutGetSchema,
      handler: (input) =>
        run(rolloutGetSchema, input, async (p): Promise<JsonObject> => client.rolloutsGet(p)),
    },
    {
      name: "rollouts_create_or_update",
      description:
        "Creates or updates a rollout. Asynchronous: poll the Azure-AsyncOperation location header.",
      method: "PUT",
      path: API_PATHS.rollout,
      operationId: "Rollouts_CreateOrUpdate",
      inputSchema: rolloutBodySchema,
      handler: (input) =>
        run(rolloutBodySchema, input, async (p): Promise<JsonObject> =>
          client.rolloutsCreateOrUpdate(p)
        ),
    },
    {
      name: "rollouts_delete",
      description: "Deletes a rollout resource. Only rollouts in a terminal state can be deleted.",
      method: "DELETE",
      path: API_PATHS.rollout,
      operationId: "Rollouts_Delete",
      inputSchema: rolloutSchema,
      handler: (input) =>
        run(rolloutSchema, input, async (p): Promise<void> => client.rolloutsDelete(p)),
    },
    {
      name: "rollouts_cancel",
      description: "Stops a running rollout.",
      method: "POST",
      path: `${API_PATHS.rollout}/cancel`,
      operationId: "Rollouts_Cancel",
      inputSchema: rolloutSchema,
      handler: (input) =>
        run(rolloutSchema, input, async (p): Promise<JsonObject> => client.rolloutsCancel(p)),
    },
    {
      name: "rollouts_restart",
      description: "Restarts a failed rollout and optionally skips all succeeded steps.",
      method: "POST",
      path: `${API_PATHS.rollout}/restart`,
      operationId: "Rollouts_Restart",
      inputSchema: rolloutRestartSchema,
      handler: (input) =>
        run(rolloutRestartSchema, input, async (p): Promise<JsonObject> =>
          client.rolloutsRestart(p)
        ),
    },
    {
      name: "service_topologies_list",
      description: "Lists the service topologies in the resource group.",
      method: "GET",
      path: API_PATHS.serviceTopologies,
      operationId: "ServiceTopologies_List",
      inputSchema: rgSchema,
      handler: (input) =>
        run(rgSchema, input, async (p): Promise<JsonList> => client.serviceTopologiesList(p)),
    },
    {
      name: "service_topologies_get",
      description: "Gets the service topology.",
      method: "GET",
      path: API_PATHS.serviceTopology,
      operationId: "ServiceTopologies_Get",
      inputSchema: topologySchema,
      handler: (input) =>
        run(topologySchema, input, async (p): Promise<JsonObject> =>
          client.serviceTopologiesGet(p)
        ),
    },
    {
      name: "service_topologies_create_or_update",
      description: "Synchronously creates a new service topology or updates an existing one.",
      method: "PUT",
      path: API_PATHS.serviceTopology,
      operationId: "ServiceTopologies_CreateOrUpdate",
      inputSchema: topologyBodySchema,
      handler: (input) =>
        run(topologyBodySchema, input, async (p): Promise<JsonObject> =>
          client.serviceTopologiesCreateOrUpdate(p)
        ),
    },
    {
      name: "service_topologies_delete",
      description: "Deletes the service topology.",
      method: "DELETE",
      path: API_PATHS.serviceTopology,
      operationId: "ServiceTopologies_Delete",
      inputSchema: topologySchema,
      handler: (input) =>
        run(topologySchema, input, async (p): Promise<void> => client.serviceTopologiesDelete(p)),
    },
    {
      name: "services_list",
      description: "Lists the services in the service topology.",
      method: "GET",
      path: API_PATHS.services,
      operationId: "Services_List",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (p): Promise<JsonList> => client.servicesList(p)),
    },
    {
      name: "services_get",
      description: "Gets the service.",
      method: "GET",
      path: API_PATHS.service,
      operationId: "Services_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (p): Promise<JsonObject> => client.servicesGet(p)),
    },
    {
      name: "services_create_or_update",
      description: "Synchronously creates a new service or updates an existing service.",
      method: "PUT",
      path: API_PATHS.service,
      operationId: "Services_CreateOrUpdate",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (p): Promise<JsonObject> =>
          client.servicesCreateOrUpdate(p)
        ),
    },
    {
      name: "services_delete",
      description: "Deletes the service.",
      method: "DELETE",
      path: API_PATHS.service,
      operationId: "Services_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (p): Promise<void> => client.servicesDelete(p)),
    },
    {
      name: "service_units_list",
      description: "Lists the service units under a service in the service topology.",
      method: "GET",
      path: API_PATHS.serviceUnits,
      operationId: "ServiceUnits_List",
      inputSchema: unitListSchema,
      handler: (input) =>
        run(unitListSchema, input, async (p): Promise<JsonList> => client.serviceUnitsList(p)),
    },
    {
      name: "service_units_get",
      description: "Gets the service unit.",
      method: "GET",
      path: API_PATHS.serviceUnit,
      operationId: "ServiceUnits_Get",
      inputSchema: unitSchema,
      handler: (input) =>
        run(unitSchema, input, async (p): Promise<JsonObject> => client.serviceUnitsGet(p)),
    },
    {
      name: "service_units_create_or_update",
      description:
        "Creates or updates a service unit under the service. Asynchronous: poll the returned operation resource.",
      method: "PUT",
      path: API_PATHS.serviceUnit,
      operationId: "ServiceUnits_CreateOrUpdate",
      inputSchema: unitBodySchema,
      handler: (input) =>
        run(unitBodySchema, input, async (p): Promise<JsonObject> =>
          client.serviceUnitsCreateOrUpdate(p)
        ),
    },
    {
      name: "service_units_delete",
      description: "Deletes the service unit.",
      method: "DELETE",
      path: API_PATHS.serviceUnit,
      operationId: "ServiceUnits_Delete",
      inputSchema: unitSchema,
      handler: (input) =>
        run(unitSchema, input, async (p): Promise<void> => client.serviceUnitsDelete(p)),
    },
    {
      name: "steps_list",
      description: "Lists the steps in a resource group.",
      method: "GET",
      path: API_PATHS.steps,
      operationId: "Steps_List",
      inputSchema: rgSchema,
      handler: (input) => run(rgSchema, input, async (p): Promise<JsonList> => client.stepsList(p)),
    },
    {
      name: "steps_get",
      description: "Gets the step.",
      method: "GET",
      path: API_PATHS.step,
      operationId: "Steps_Get",
      inputSchema: stepSchema,
      handler: (input) =>
        run(stepSchema, input, async (p): Promise<JsonObject> => client.stepsGet(p)),
    },
    {
      name: "steps_create_or_update",
      description: "Creates or updates a rollout step with the given step properties.",
      method: "PUT",
      path: API_PATHS.step,
      operationId: "Steps_CreateOrUpdate",
      inputSchema: stepBodySchema,
      handler: (input) =>
        run(stepBodySchema, input, async (p): Promise<JsonObject> =>
          client.stepsCreateOrUpdate(p)
        ),
    },
    {
      name: "steps_delete",
      description: "Deletes the step.",
      method: "DELETE",
      path: API_PATHS.step,
      operationId: "Steps_Delete",
      inputSchema: stepSchema,
      handler: (input) =>
        run(stepSchema, input, async (p): Promise<void> => client.stepsDelete(p)),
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
