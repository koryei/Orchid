import { z } from "zod";
import {
  ApiError,
  ServiceBrokerClient,
  type CallOptions,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Service Broker API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-servicebroker-v1alpha1-openapi";
const SERVER_VERSION = "1.0.0";

const jsonObjectSchema = z.record(z.string(), z.unknown()).describe("JSON request body");

const callOptionsShape = {
  signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  query: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
};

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

function toCallOptions(parsed: { signal?: AbortSignal; query?: Record<string, string | number | boolean> }): CallOptions {
  return { signal: parsed.signal, query: parsed.query };
}

const nameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Resource name of the instance, e.g. projects/p/brokers/b/service_instances/i"),
    ...callOptionsShape,
  })
  .strict();

const parentListSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Parent resource, e.g. projects/[PROJECT_ID]/brokers/[BROKER_ID]"),
    pageSize: z.number().int().positive().optional().describe("Number of results per page"),
    pageToken: z.string().min(1).optional().describe("Token for the next page of results"),
    ...callOptionsShape,
  })
  .strict();

const deleteInstanceSchema = z
  .object({
    parent: z.string().min(1).describe("Parent broker resource"),
    instanceId: z.string().min(1).describe("The instance id to deprovision"),
    acceptsIncomplete: z.boolean().optional().describe("Accept asynchronous completion"),
    planId: z.string().min(1).optional().describe("The plan id of the service instance"),
    serviceId: z.string().min(1).optional().describe("The service id of the service instance"),
    ...callOptionsShape,
  })
  .strict();

const lastOperationSchema = z
  .object({
    parent: z.string().min(1).describe("Parent broker resource"),
    instanceId: z.string().min(1).describe("The service instance id"),
    bindingId: z.string().min(1).optional().describe("The binding id, for binding operations"),
    operation: z.string().min(1).optional().describe("Operation id returned by a mutation"),
    planId: z.string().min(1).optional().describe("Plan id"),
    serviceId: z.string().min(1).optional().describe("Service id"),
    ...callOptionsShape,
  })
  .strict();

const getBindingSchema = z
  .object({
    parent: z.string().min(1).describe("Parent broker resource"),
    instanceId: z.string().min(1).describe("Instance id the binding belongs to"),
    bindingId: z.string().min(1).describe("The binding id"),
    planId: z.string().min(1).optional().describe("Plan id"),
    serviceId: z.string().min(1).optional().describe("Service id"),
    ...callOptionsShape,
  })
  .strict();

const createBindingSchema = z
  .object({
    parent: z.string().min(1).describe("The GCP container, e.g. projects/[PROJECT_ID]/brokers/[BROKER_ID]"),
    instanceId: z.string().min(1).describe("The service instance to bind"),
    bindingId: z.string().min(1).max(64).describe("Unique binding id, maximum length 64"),
    body: jsonObjectSchema,
    acceptsIncomplete: z.boolean().optional().describe("Accept asynchronous completion"),
    ...callOptionsShape,
  })
  .strict();

const instanceWriteSchema = z
  .object({
    parent: z.string().min(1).describe("Parent broker resource"),
    instanceId: z.string().min(1).max(64).describe("Unique service instance id"),
    body: jsonObjectSchema,
    acceptsIncomplete: z.boolean().optional().describe("Accept asynchronous completion"),
    ...callOptionsShape,
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: z.string().min(1).describe("The resource whose policy is requested"),
    requestedPolicyVersion: z.number().int().min(0).optional().describe("Policy format version (0, 1 or 3)"),
    ...callOptionsShape,
  })
  .strict();

const policyBodySchema = z
  .object({
    resource: z.string().min(1).describe("The resource the policy applies to"),
    body: jsonObjectSchema,
    ...callOptionsShape,
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ServiceBrokerClient): readonly McpTool[] {
  return [
    {
      name: "service_instances_get",
      description:
        "Gets the given service instance from the system (GET /v1alpha1/{name}). This API is an extension and not part of the OSB spec.",
      method: "GET",
      path: "/v1alpha1/{name}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<JsonObject> =>
          client.getServiceInstance(parsed.name, toCallOptions(parsed))
        ),
    },
    {
      name: "service_bindings_list",
      description: "Lists all the bindings in the instance (GET /v1alpha1/{parent}/service_bindings).",
      method: "GET",
      path: "/v1alpha1/{parent}/service_bindings",
      operationId: "servicebroker.projects.brokers.instances.service_bindings.list",
      inputSchema: parentListSchema,
      handler: (input) =>
        run(parentListSchema, input, async (parsed): Promise<JsonObject> =>
          client.listServiceBindings(
            parsed.parent,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            toCallOptions(parsed)
          )
        ),
    },
    {
      name: "service_instances_list",
      description: "Lists all the instances in the broker (GET /v1alpha1/{parent}/service_instances).",
      method: "GET",
      path: "/v1alpha1/{parent}/service_instances",
      operationId: "servicebroker.projects.brokers.service_instances.list",
      inputSchema: parentListSchema,
      handler: (input) =>
        run(parentListSchema, input, async (parsed): Promise<JsonObject> =>
          client.listServiceInstances(
            parsed.parent,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            toCallOptions(parsed)
          )
        ),
    },
    {
      name: "catalog_list",
      description:
        "Lists all services registered with this broker for consumption (GET /v1alpha1/{parent}/v2/catalog).",
      method: "GET",
      path: "/v1alpha1/{parent}/v2/catalog",
      operationId: "servicebroker.projects.brokers.v2.catalog.list",
      inputSchema: parentListSchema,
      handler: (input) =>
        run(parentListSchema, input, async (parsed): Promise<JsonObject> =>
          client.listCatalog(
            parsed.parent,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            toCallOptions(parsed)
          )
        ),
    },
    {
      name: "service_instances_delete",
      description:
        "Deprovisions a service instance (DELETE /v1alpha1/{parent}/v2/service_instances/{instanceId}). Returns HTTP 410 if the instance does not exist.",
      method: "DELETE",
      path: "/v1alpha1/{parent}/v2/service_instances/{instanceId}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.delete",
      inputSchema: deleteInstanceSchema,
      handler: (input) =>
        run(deleteInstanceSchema, input, async (parsed): Promise<JsonObject> =>
          client.deleteServiceInstance(
            parsed.parent,
            parsed.instanceId,
            {
              acceptsIncomplete: parsed.acceptsIncomplete,
              planId: parsed.planId,
              serviceId: parsed.serviceId,
            },
            toCallOptions(parsed)
          )
        ),
    },
    {
      name: "service_instances_last_operation",
      description:
        "Returns the state of the last operation for the service instance (GET /v1alpha1/{parent}/v2/service_instances/{instanceId}/last_operation).",
      method: "GET",
      path: "/v1alpha1/{parent}/v2/service_instances/{instanceId}/last_operation",
      operationId: "servicebroker.projects.brokers.v2.service_instances.getLast_operation",
      inputSchema: lastOperationSchema,
      handler: (input) =>
        run(lastOperationSchema, input, async (parsed): Promise<JsonObject> =>
          client.getServiceInstanceLastOperation(
            parsed.parent,
            parsed.instanceId,
            { operation: parsed.operation, planId: parsed.planId, serviceId: parsed.serviceId },
            toCallOptions(parsed)
          )
        ),
    },
    {
      name: "service_bindings_get",
      description:
        "GetBinding returns the binding information (GET /v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}).",
      method: "GET",
      path: "/v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.get",
      inputSchema: getBindingSchema,
      handler: (input) =>
        run(getBindingSchema, input, async (parsed): Promise<JsonObject> =>
          client.getServiceBinding(
            parsed.parent,
            parsed.instanceId,
            parsed.bindingId,
            { planId: parsed.planId, serviceId: parsed.serviceId },
            toCallOptions(parsed)
          )
        ),
    },
    {
      name: "service_bindings_last_operation",
      description:
        "Returns the state of the last operation for the binding (GET /v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}/last_operation).",
      method: "GET",
      path: "/v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{bindingId}/last_operation",
      operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.getLast_operation",
      inputSchema: lastOperationSchema,
      handler: (input) =>
        run(lastOperationSchema, input, async (parsed): Promise<JsonObject> => {
          if (parsed.bindingId === undefined) {
            throw new Error("bindingId is required for binding last operation");
          }
          return client.getServiceBindingLastOperation(
            parsed.parent,
            parsed.instanceId,
            parsed.bindingId,
            { operation: parsed.operation, planId: parsed.planId, serviceId: parsed.serviceId },
            toCallOptions(parsed)
          );
        }),
    },
    {
      name: "service_bindings_create",
      description:
        "CreateBinding generates a service binding to an existing service instance (PUT /v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{binding_id}).",
      method: "PUT",
      path: "/v1alpha1/{parent}/v2/service_instances/{instanceId}/service_bindings/{binding_id}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.create",
      inputSchema: createBindingSchema,
      handler: (input) =>
        run(createBindingSchema, input, async (parsed): Promise<JsonObject> =>
          client.createServiceBinding(
            parsed.parent,
            parsed.instanceId,
            parsed.bindingId,
            parsed.body,
            { acceptsIncomplete: parsed.acceptsIncomplete },
            toCallOptions(parsed)
          )
        ),
    },
    {
      name: "service_instances_patch",
      description:
        "Updates an existing service instance (PATCH /v1alpha1/{parent}/v2/service_instances/{instance_id}).",
      method: "PATCH",
      path: "/v1alpha1/{parent}/v2/service_instances/{instance_id}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.patch",
      inputSchema: instanceWriteSchema,
      handler: (input) =>
        run(instanceWriteSchema, input, async (parsed): Promise<JsonObject> =>
          client.patchServiceInstance(
            parsed.parent,
            parsed.instanceId,
            parsed.body,
            { acceptsIncomplete: parsed.acceptsIncomplete },
            toCallOptions(parsed)
          )
        ),
    },
    {
      name: "service_instances_create",
      description:
        "Provisions a service instance (PUT /v1alpha1/{parent}/v2/service_instances/{instance_id}). Returns 202 for asynchronous execution.",
      method: "PUT",
      path: "/v1alpha1/{parent}/v2/service_instances/{instance_id}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.create",
      inputSchema: instanceWriteSchema,
      handler: (input) =>
        run(instanceWriteSchema, input, async (parsed): Promise<JsonObject> =>
          client.createServiceInstance(
            parsed.parent,
            parsed.instanceId,
            parsed.body,
            { acceptsIncomplete: parsed.acceptsIncomplete },
            toCallOptions(parsed)
          )
        ),
    },
    {
      name: "iam_policy_get",
      description:
        "Gets the access control policy for a resource (GET /v1alpha1/{resource}:getIamPolicy). Returns an empty policy if the resource has none.",
      method: "GET",
      path: "/v1alpha1/{resource}:getIamPolicy",
      operationId: "servicebroker.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<JsonObject> =>
          client.getIamPolicy(
            parsed.resource,
            { requestedPolicyVersion: parsed.requestedPolicyVersion },
            toCallOptions(parsed)
          )
        ),
    },
    {
      name: "iam_policy_set",
      description:
        "Sets the access control policy on the specified resource, replacing any existing policy (POST /v1alpha1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1alpha1/{resource}:setIamPolicy",
      operationId: "servicebroker.setIamPolicy",
      inputSchema: policyBodySchema,
      handler: (input) =>
        run(policyBodySchema, input, async (parsed): Promise<JsonObject> =>
          client.setIamPolicy(parsed.resource, parsed.body, toCallOptions(parsed))
        ),
    },
    {
      name: "iam_permissions_test",
      description:
        "Returns permissions that a caller has on the specified resource (POST /v1alpha1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1alpha1/{resource}:testIamPermissions",
      operationId: "servicebroker.testIamPermissions",
      inputSchema: policyBodySchema,
      handler: (input) =>
        run(policyBodySchema, input, async (parsed): Promise<JsonObject> =>
          client.testIamPermissions(parsed.resource, parsed.body, toCallOptions(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceBrokerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServiceBrokerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceBrokerClient());

export type { ClientOptions };
