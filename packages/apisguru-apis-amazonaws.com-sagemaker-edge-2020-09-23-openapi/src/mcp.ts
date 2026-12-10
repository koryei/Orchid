/**
 * Semantic MCP server for Amazon SageMaker Edge Manager (2020-09-23).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SageMakerEdgeClient,
  type GetDeploymentsRequest,
  type GetDeviceRegistrationRequest,
  type JsonObject,
  type SendHeartbeatRequest,
} from "./client";

const deviceNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-zA-Z0-9](-*_*[a-zA-Z0-9])*$/)
  .describe("The unique name of the device.");

const deviceFleetNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-zA-Z0-9](-*_*[a-zA-Z0-9])*$/)
  .describe("The name of the fleet that the device belongs to.");

const agentVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/[a-zA-Z0-9 _\\.]+/)
  .describe("Returns the version of the agent.");

const timestampSchema = z.string().datetime().describe("ISO-8601 timestamp.");

const entityNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-zA-Z0-9](-*[a-zA-Z0-9])*$/)
  .describe("A generic entity name, 1-63 characters.");

const modelNameSchema = z
  .string()
  .min(4)
  .max(255)
  .regex(/^[a-zA-Z0-9](-*[a-zA-Z0-9])*$/)
  .describe("The name of the model.");

const versionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/[a-zA-Z0-9 _\\.]+/)
  .describe("The version of the model.");

const modelStateSchema = z.enum(["DEPLOY", "UNDEPLOY"]).describe("The desired state of the model.");

const edgeMetricSchema = z
  .object({
    Dimension: z.string().min(1).max(1000).optional().describe("The dimension of metrics published."),
    MetricName: z.string().min(4).max(100).optional().describe("Returns the name of the metric."),
    Value: z.number().optional().describe("Returns the value of the metric."),
    Timestamp: timestampSchema.optional().describe("Timestamp of when the metric was requested."),
  })
  .describe("Information required for edge device metrics.");

const modelSchema = z
  .object({
    ModelName: modelNameSchema.optional(),
    ModelVersion: versionSchema.optional(),
    LatestSampleTime: timestampSchema.optional(),
    LatestInference: timestampSchema.optional(),
    ModelMetrics: z.array(edgeMetricSchema).optional(),
  })
  .describe("Information about a model deployed on an edge device.");

const deploymentModelSchema = z
  .object({
    ModelHandle: entityNameSchema.optional(),
    ModelName: modelNameSchema.optional(),
    ModelVersion: versionSchema.optional(),
    DesiredState: modelStateSchema.optional(),
    State: modelStateSchema.optional(),
    Status: z.enum(["SUCCESS", "FAIL"]).optional(),
    StatusReason: z.string().optional(),
    RollbackFailureReason: z.string().optional(),
  })
  .describe("A model that is part of a deployment.");

const deploymentResultSchema = z
  .object({
    DeploymentName: entityNameSchema.optional(),
    DeploymentStatus: entityNameSchema.optional(),
    DeploymentStatusMessage: z.string().optional(),
    DeploymentStartTime: timestampSchema.optional(),
    DeploymentEndTime: timestampSchema.optional(),
    DeploymentModels: z.array(deploymentModelSchema).optional(),
  })
  .describe("Returns the result of a deployment on the device.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SageMakerEdgeClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SageMakerEdgeClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: SageMakerEdgeClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: SageMakerEdgeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SageMakerEdgeClient {
  if (sharedClient === null) {
    sharedClient = new SageMakerEdgeClient();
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
    handler: (input: unknown, client?: SageMakerEdgeClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "GetDeployments",
    description: "Use to get the active deployments from a device.",
    method: "POST",
    path: "/GetDeployments",
    inputSchema: z.object({
      DeviceName: deviceNameSchema,
      DeviceFleetName: deviceFleetNameSchema,
    }),
    handler: (input, client) => client.getDeployments(input as GetDeploymentsRequest),
  }),
  defineTool({
    name: "GetDeviceRegistration",
    description: "Use to check if a device is registered with SageMaker Edge Manager.",
    method: "POST",
    path: "/GetDeviceRegistration",
    inputSchema: z.object({
      DeviceName: deviceNameSchema,
      DeviceFleetName: deviceFleetNameSchema,
    }),
    handler: (input, client) =>
      client.getDeviceRegistration(input as GetDeviceRegistrationRequest),
  }),
  defineTool({
    name: "SendHeartbeat",
    description: "Use to get the current status of devices registered on SageMaker Edge Manager.",
    method: "POST",
    path: "/SendHeartbeat",
    inputSchema: z.object({
      AgentMetrics: z.array(edgeMetricSchema).optional(),
      Models: z.array(modelSchema).optional(),
      AgentVersion: agentVersionSchema,
      DeviceName: deviceNameSchema,
      DeviceFleetName: deviceFleetNameSchema,
      DeploymentResult: deploymentResultSchema.optional(),
    }),
    handler: (input, client) => client.sendHeartbeat(input as SendHeartbeatRequest),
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
  client?: SageMakerEdgeClient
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
