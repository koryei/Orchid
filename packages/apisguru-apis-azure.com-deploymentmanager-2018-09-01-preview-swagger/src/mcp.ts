import { z } from "zod";
import {
  API_PATHS,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeploymentManagerResource,
  type OperationSummary,
  type ResourceBody,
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

const SERVER_NAME = "apisguru-apis-azure.com-deploymentmanager-2018-09-01-preview-swagger";
const SERVER_VERSION = "2018-09-01-preview";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use, defaults to 2018-09-01-preview.");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group. The name is case insensitive.");
const location = z.string().min(1).describe("The geo-location where the resource lives.");
const tags = z.record(z.string()).optional().describe("Resource tags.");
const identity = z
  .object({
    type: z.string().min(1).describe("The identity type, e.g. userAssigned."),
    identityIds: z.array(z.string().min(1)).min(1).describe("The list of identity resource ids."),
  })
  .strict()
  .describe("Identity for the resource.");

function resourceBody(properties: z.ZodTypeAny): z.ZodTypeAny {
  return z
    .object({
      location,
      tags,
      identity: identity.optional(),
      properties,
    })
    .strict();
}

const artifactSourceName = z.string().min(1).describe("The name of the artifact source.");
const rolloutName = z.string().min(1).describe("The rollout name.");
const serviceTopologyName = z.string().min(1).describe("The name of the service topology.");
const serviceName = z.string().min(1).describe("The name of the service resource.");
const serviceUnitName = z.string().min(1).describe("The name of the service unit resource.");
const stepName = z.string().min(1).describe("The name of the deployment step.");

const commonShape = { subscriptionId, apiVersion };
const groupShape = { ...commonShape, resourceGroupName };

const operationsSchema = z.object({ ...commonShape }).strict();

const artifactSourceSchema = z
  .object({ ...groupShape, artifactSourceName })
  .strict();

const artifactSourceBodySchema = z
  .object({
    ...groupShape,
    artifactSourceName,
    body: resourceBody(
      z
        .object({
          sourceType: z.string().min(1).describe("The type of artifact source used, e.g. AzureStorage."),
          authentication: z
            .object({
              type: z.string().min(1).describe("The authentication type, e.g. Sas."),
              properties: z.record(z.unknown()).optional().describe("Authentication properties."),
            })
            .describe("Defines the authentication method used to access the artifacts."),
          artifactRoot: z.string().optional().describe("Path from the container root to the artifacts."),
        })
        .describe("The properties that define the artifact source.")
    ),
  })
  .strict();

const rolloutSchema = z.object({ ...groupShape, rolloutName }).strict();

const rolloutGetSchema = z
  .object({
    ...groupShape,
    rolloutName,
    retryAttempt: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Rollout retry attempt ordinal to get the result of."),
  })
  .strict();

const rolloutBodySchema = z
  .object({
    ...groupShape,
    rolloutName,
    body: resourceBody(
      z
        .object({
          artifactSourceId: z.string().optional().describe("Artifact source resource id of the payload."),
          buildVersion: z.string().min(1).describe("The version of the build being deployed."),
          targetServiceTopologyId: z
            .string()
            .min(1)
            .describe("The service topology resource id referenced by the step groups."),
          stepGroups: z
            .array(
              z
                .object({
                  name: z.string().min(1).describe("The name of the step group."),
                  deploymentTargetId: z.string().min(1).describe("The service unit resource id to deploy."),
                  preDeploymentSteps: z
                    .array(z.object({ stepId: z.string().min(1) }).strict())
                    .optional()
                    .describe("Steps run before deploying the target."),
                  postDeploymentSteps: z
                    .array(z.object({ stepId: z.string().min(1) }).strict())
                    .optional()
                    .describe("Steps run after deploying the target."),
                  dependsOnStepGroups: z
                    .array(z.string().min(1))
                    .optional()
                    .describe("Step group names this group depends on."),
                })
                .describe("One orchestration step group.")
            )
            .min(1)
            .describe("The list of step groups that define the orchestration."),
        })
        .describe("The properties for defining a rollout.")
    ),
  })
  .strict();

const rolloutRestartSchema = z
  .object({
    ...groupShape,
    rolloutName,
    skipSucceeded: z
      .boolean()
      .optional()
      .describe("If true, skips all succeeded steps so far. Defaults to false."),
  })
  .strict();

const serviceTopologySchema = z.object({ ...groupShape, serviceTopologyName }).strict();

const serviceTopologyBodySchema = z
  .object({
    ...groupShape,
    serviceTopologyName,
    body: resourceBody(
      z
        .object({
          artifactSourceId: z
            .string()
            .optional()
            .describe("Artifact source resource id holding the service unit artifacts."),
        })
        .describe("The properties of a service topology.")
    ),
  })
  .strict();

const serviceSchema = z.object({ ...groupShape, serviceTopologyName, serviceName }).strict();

const serviceBodySchema = z
  .object({
    ...groupShape,
    serviceTopologyName,
    serviceName,
    body: resourceBody(
      z
        .object({
          targetLocation: z.string().min(1).describe("Azure location the service resources deploy to."),
          targetSubscriptionId: z
            .string()
            .min(1)
            .describe("Subscription the service resources deploy to."),
        })
        .describe("The properties of a service.")
    ),
  })
  .strict();

const serviceUnitSchema = z
  .object({ ...groupShape, serviceTopologyName, serviceName, serviceUnitName })
  .strict();

const serviceUnitBodySchema = z
  .object({
    ...groupShape,
    serviceTopologyName,
    serviceName,
    serviceUnitName,
    body: resourceBody(
      z
        .object({
          targetResourceGroup: z
            .string()
            .min(1)
            .describe("The Azure resource group the service unit resources deploy to."),
          deploymentMode: z
            .enum(["Incremental", "Complete"])
            .describe("The type of ARM deployment performed on the resource."),
          artifacts: z
            .object({
              templateUri: z.string().min(1).optional().describe("ARM template URI with SAS token."),
              parametersUri: z.string().min(1).optional().describe("ARM parameters URI with SAS token."),
              templateArtifactSourceRelativePath: z
                .string()
                .min(1)
                .optional()
                .describe("ARM template path relative to the artifact source."),
              parametersArtifactSourceRelativePath: z
                .string()
                .min(1)
                .optional()
                .describe("ARM parameters path relative to the artifact source."),
            })
            .optional()
            .describe("The artifacts of a service unit."),
        })
        .describe("The properties of a service unit.")
    ),
  })
  .strict();

const stepSchema = z.object({ ...groupShape, stepName }).strict();

const stepBodySchema = z
  .object({
    ...groupShape,
    stepName,
    body: resourceBody(
      z
        .object({
          stepType: z.string().min(1).describe("The type of step, e.g. Wait."),
          attributes: z.record(z.unknown()).optional().describe("Step specific attributes."),
        })
        .describe("The properties of a step resource.")
    ),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function groupOf(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}): { subscriptionId: string; resourceGroupName: string; apiVersion?: string } {
  const out: { subscriptionId: string; resourceGroupName: string; apiVersion?: string } = {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
  };
  if (parsed.apiVersion !== undefined) {
    out.apiVersion = parsed.apiVersion;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_get",
      description: "Gets the list of operations supported by Microsoft.DeploymentManager.",
      method: "GET",
      path: API_PATHS.operations,
      operationId: "Operations_Get",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<OperationSummary[]> =>
          client.operationsGet({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "artifact_sources_delete",
      description: "Deletes an artifact source from the resource group.",
      method: "DELETE",
      path: API_PATHS.artifactSources,
      operationId: "ArtifactSources_Delete",
      inputSchema: artifactSourceSchema,
      handler: (input) =>
        run(artifactSourceSchema, input, async (parsed) => {
          await client.artifactSourcesDelete({
            ...groupOf(parsed),
            artifactSourceName: parsed.artifactSourceName,
          });
          return { deleted: true, artifactSourceName: parsed.artifactSourceName };
        }),
    },
    {
      name: "artifact_sources_get",
      description: "Gets an artifact source definition.",
      method: "GET",
      path: API_PATHS.artifactSources,
      operationId: "ArtifactSources_Get",
      inputSchema: artifactSourceSchema,
      handler: (input) =>
        run(artifactSourceSchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.artifactSourcesGet({
            ...groupOf(parsed),
            artifactSourceName: parsed.artifactSourceName,
          })
        ),
    },
    {
      name: "artifact_sources_create_or_update",
      description: "Synchronously creates a new artifact source or updates an existing one.",
      method: "PUT",
      path: API_PATHS.artifactSources,
      operationId: "ArtifactSources_CreateOrUpdate",
      inputSchema: artifactSourceBodySchema,
      handler: (input) =>
        run(artifactSourceBodySchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.artifactSourcesCreateOrUpdate(
            { ...groupOf(parsed), artifactSourceName: parsed.artifactSourceName },
            parsed.body as ResourceBody
          )
        ),
    },
    {
      name: "rollouts_delete",
      description: "Deletes a rollout. Only rollouts in terminal state can be deleted.",
      method: "DELETE",
      path: API_PATHS.rollouts,
      operationId: "Rollouts_Delete",
      inputSchema: rolloutSchema,
      handler: (input) =>
        run(rolloutSchema, input, async (parsed) => {
          await client.rolloutsDelete({ ...groupOf(parsed), rolloutName: parsed.rolloutName });
          return { deleted: true, rolloutName: parsed.rolloutName };
        }),
    },
    {
      name: "rollouts_get",
      description: "Gets detailed information about a rollout, optionally for a retry attempt.",
      method: "GET",
      path: API_PATHS.rollouts,
      operationId: "Rollouts_Get",
      inputSchema: rolloutGetSchema,
      handler: (input) =>
        run(rolloutGetSchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.rolloutsGet({
            ...groupOf(parsed),
            rolloutName: parsed.rolloutName,
            retryAttempt: parsed.retryAttempt,
          })
        ),
    },
    {
      name: "rollouts_create_or_update",
      description: "Creates or updates a rollout. Long running: poll the Azure-AsyncOperation URL.",
      method: "PUT",
      path: API_PATHS.rollouts,
      operationId: "Rollouts_CreateOrUpdate",
      inputSchema: rolloutBodySchema,
      handler: (input) =>
        run(rolloutBodySchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.rolloutsCreateOrUpdate(
            { ...groupOf(parsed), rolloutName: parsed.rolloutName },
            parsed.body as ResourceBody
          )
        ),
    },
    {
      name: "rollouts_cancel",
      description: "Stops a running rollout.",
      method: "POST",
      path: `${API_PATHS.rollouts}/cancel`,
      operationId: "Rollouts_Cancel",
      inputSchema: rolloutSchema,
      handler: (input) =>
        run(rolloutSchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.rolloutsCancel({ ...groupOf(parsed), rolloutName: parsed.rolloutName })
        ),
    },
    {
      name: "rollouts_restart",
      description: "Restarts a failed rollout and optionally skips all succeeded steps.",
      method: "POST",
      path: `${API_PATHS.rollouts}/restart`,
      operationId: "Rollouts_Restart",
      inputSchema: rolloutRestartSchema,
      handler: (input) =>
        run(rolloutRestartSchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.rolloutsRestart({
            ...groupOf(parsed),
            rolloutName: parsed.rolloutName,
            skipSucceeded: parsed.skipSucceeded,
          })
        ),
    },
    {
      name: "service_topologies_delete",
      description: "Deletes a service topology.",
      method: "DELETE",
      path: API_PATHS.serviceTopologies,
      operationId: "ServiceTopologies_Delete",
      inputSchema: serviceTopologySchema,
      handler: (input) =>
        run(serviceTopologySchema, input, async (parsed) => {
          await client.serviceTopologiesDelete({
            ...groupOf(parsed),
            serviceTopologyName: parsed.serviceTopologyName,
          });
          return { deleted: true, serviceTopologyName: parsed.serviceTopologyName };
        }),
    },
    {
      name: "service_topologies_get",
      description: "Gets a service topology resource.",
      method: "GET",
      path: API_PATHS.serviceTopologies,
      operationId: "ServiceTopologies_Get",
      inputSchema: serviceTopologySchema,
      handler: (input) =>
        run(serviceTopologySchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.serviceTopologiesGet({
            ...groupOf(parsed),
            serviceTopologyName: parsed.serviceTopologyName,
          })
        ),
    },
    {
      name: "service_topologies_create_or_update",
      description: "Synchronously creates a new service topology or updates an existing one.",
      method: "PUT",
      path: API_PATHS.serviceTopologies,
      operationId: "ServiceTopologies_CreateOrUpdate",
      inputSchema: serviceTopologyBodySchema,
      handler: (input) =>
        run(serviceTopologyBodySchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.serviceTopologiesCreateOrUpdate(
            { ...groupOf(parsed), serviceTopologyName: parsed.serviceTopologyName },
            parsed.body as ResourceBody
          )
        ),
    },
    {
      name: "services_delete",
      description: "Deletes a service from a service topology.",
      method: "DELETE",
      path: API_PATHS.services,
      operationId: "Services_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed) => {
          await client.servicesDelete({
            ...groupOf(parsed),
            serviceTopologyName: parsed.serviceTopologyName,
            serviceName: parsed.serviceName,
          });
          return { deleted: true, serviceName: parsed.serviceName };
        }),
    },
    {
      name: "services_get",
      description: "Gets a service in a service topology.",
      method: "GET",
      path: API_PATHS.services,
      operationId: "Services_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.servicesGet({
            ...groupOf(parsed),
            serviceTopologyName: parsed.serviceTopologyName,
            serviceName: parsed.serviceName,
          })
        ),
    },
    {
      name: "services_create_or_update",
      description: "Synchronously creates a new service or updates an existing service.",
      method: "PUT",
      path: API_PATHS.services,
      operationId: "Services_CreateOrUpdate",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.servicesCreateOrUpdate(
            {
              ...groupOf(parsed),
              serviceTopologyName: parsed.serviceTopologyName,
              serviceName: parsed.serviceName,
            },
            parsed.body as ResourceBody
          )
        ),
    },
    {
      name: "service_units_delete",
      description: "Deletes a service unit under a service in a service topology.",
      method: "DELETE",
      path: API_PATHS.serviceUnits,
      operationId: "ServiceUnits_Delete",
      inputSchema: serviceUnitSchema,
      handler: (input) =>
        run(serviceUnitSchema, input, async (parsed) => {
          await client.serviceUnitsDelete({
            ...groupOf(parsed),
            serviceTopologyName: parsed.serviceTopologyName,
            serviceName: parsed.serviceName,
            serviceUnitName: parsed.serviceUnitName,
          });
          return { deleted: true, serviceUnitName: parsed.serviceUnitName };
        }),
    },
    {
      name: "service_units_get",
      description: "Gets a service unit resource.",
      method: "GET",
      path: API_PATHS.serviceUnits,
      operationId: "ServiceUnits_Get",
      inputSchema: serviceUnitSchema,
      handler: (input) =>
        run(serviceUnitSchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.serviceUnitsGet({
            ...groupOf(parsed),
            serviceTopologyName: parsed.serviceTopologyName,
            serviceName: parsed.serviceName,
            serviceUnitName: parsed.serviceUnitName,
          })
        ),
    },
    {
      name: "service_units_create_or_update",
      description:
        "Creates or updates a service unit. Long running: poll the Azure-AsyncOperation URL.",
      method: "PUT",
      path: API_PATHS.serviceUnits,
      operationId: "ServiceUnits_CreateOrUpdate",
      inputSchema: serviceUnitBodySchema,
      handler: (input) =>
        run(serviceUnitBodySchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.serviceUnitsCreateOrUpdate(
            {
              ...groupOf(parsed),
              serviceTopologyName: parsed.serviceTopologyName,
              serviceName: parsed.serviceName,
              serviceUnitName: parsed.serviceUnitName,
            },
            parsed.body as ResourceBody
          )
        ),
    },
    {
      name: "steps_delete",
      description: "Deletes a deployment step.",
      method: "DELETE",
      path: API_PATHS.steps,
      operationId: "Steps_Delete",
      inputSchema: stepSchema,
      handler: (input) =>
        run(stepSchema, input, async (parsed) => {
          await client.stepsDelete({ ...groupOf(parsed), stepName: parsed.stepName });
          return { deleted: true, stepName: parsed.stepName };
        }),
    },
    {
      name: "steps_get",
      description: "Gets a deployment step.",
      method: "GET",
      path: API_PATHS.steps,
      operationId: "Steps_Get",
      inputSchema: stepSchema,
      handler: (input) =>
        run(stepSchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.stepsGet({ ...groupOf(parsed), stepName: parsed.stepName })
        ),
    },
    {
      name: "steps_create_or_update",
      description: "Creates or updates a rollout step with the given step properties.",
      method: "PUT",
      path: API_PATHS.steps,
      operationId: "Steps_CreateOrUpdate",
      inputSchema: stepBodySchema,
      handler: (input) =>
        run(stepBodySchema, input, async (parsed): Promise<DeploymentManagerResource> =>
          client.stepsCreateOrUpdate(
            { ...groupOf(parsed), stepName: parsed.stepName },
            parsed.body as ResourceBody
          )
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
