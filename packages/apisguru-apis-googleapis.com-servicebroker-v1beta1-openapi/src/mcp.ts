import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Broker,
  type ClientOptions,
  type CreateBindingResponse,
  type CreateServiceInstanceResponse,
  type DeleteBindingResponse,
  type GetBindingResponse,
  type ListBindingsResponse,
  type ListBrokersResponse,
  type ListCatalogResponse,
  type ListServiceInstancesResponse,
  type Policy,
  type ServiceBrokerOperation,
  type TestIamPermissionsResponse,
  type UpdateServiceInstanceResponse,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-servicebroker-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const jsonObject = z.record(z.unknown());

const globalShape = {
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (media, multipart)"),
  callback: z.string().optional().describe("JSONP callback name"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  accessToken: z.string().optional().describe("OAuth access token"),
  key: z.string().optional().describe("API key identifying the calling project"),
  uploadProtocol: z.string().optional().describe("Upload protocol for media (raw, multipart)"),
  quotaUser: z.string().optional().describe("Opaque quota bucket for server-side applications"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
};

const nameField = z
  .string()
  .min(1)
  .describe(
    "Resource name, e.g. projects/[PROJECT_ID]/brokers/[BROKER_ID]/v2/service_instances/[INSTANCE_ID]/service_bindings/[BINDING_ID]"
  );

const parentField = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. projects/[PROJECT_ID]/brokers/[BROKER_ID]");

const resourceField = z.string().min(1).describe("Resource name whose IAM policy is addressed");

const pageSizeField = z
  .number()
  .int()
  .min(0)
  .max(200)
  .optional()
  .describe("Number of results per page (0 to 200, default 100)");

const pageTokenField = z
  .string()
  .optional()
  .describe("Token from a previous nextPageToken to fetch the next page");

const serviceInstanceBody = z
  .object({
    context: jsonObject.optional().describe("Platform specific contextual information"),
    createTime: z.string().optional().describe("Output only creation timestamp"),
    deploymentName: z.string().optional().describe("Output only Deployment Manager deployment name"),
    description: z.string().optional().describe("Error description returned by GetInstance over HTTP"),
    instance_id: z.string().optional().describe("Unique id of the service instance"),
    organization_guid: z.string().optional().describe("Platform GUID of the organization"),
    parameters: jsonObject.optional().describe("Configuration options for the service instance"),
    plan_id: z.string().optional().describe("Id of the plan"),
    previous_values: jsonObject.optional().describe("Previous field values used on update"),
    resourceName: z.string().optional().describe("Output only resource name of the instance"),
    service_id: z.string().optional().describe("Id of the service"),
    space_guid: z.string().optional().describe("Identifier of the project space"),
  })
  .strict();

const brokerBody = z
  .object({
    createTime: z.string().optional().describe("Output only creation timestamp"),
    name: z.string().optional().describe("Broker name in the form projects/<project-id>/brokers/<broker>"),
    title: z.string().optional().describe("User friendly broker title, at most 1024 characters"),
    url: z.string().optional().describe("Output only OSB-compliant broker endpoint URL"),
  })
  .strict();

const bindingBody = z
  .object({
    bind_resource: jsonObject.optional().describe("Platform resources associated with the binding"),
    binding_id: z.string().optional().describe("Unique id of the binding"),
    createTime: z.string().optional().describe("Output only creation timestamp"),
    deploymentName: z.string().optional().describe("Output only Deployment Manager deployment name"),
    parameters: jsonObject.optional().describe("Configuration options for the binding"),
    plan_id: z.string().optional().describe("Id of the plan"),
    resourceName: z.string().optional().describe("Output only resource name of the binding"),
    service_id: z.string().optional().describe("Id of the service"),
  })
  .strict();

const exprSchema = z
  .object({
    description: z.string().optional().describe("Longer description of the expression"),
    expression: z.string().optional().describe("Expression in Common Expression Language syntax"),
    location: z.string().optional().describe("Location of the expression for error reporting"),
    title: z.string().optional().describe("Short title describing the purpose of the expression"),
  })
  .strict();

const policySchema = z
  .object({
    bindings: z
      .array(
        z
          .object({
            condition: exprSchema.optional().describe("Condition associated with this binding"),
            members: z.array(z.string()).optional().describe("Identities requesting access"),
            role: z.string().optional().describe("Role assigned to the members"),
          })
          .strict()
      )
      .optional()
      .describe("List of members bound to roles"),
    etag: z.string().optional().describe("Opaque optimistic concurrency token"),
    version: z.number().int().optional().describe("Policy format version (0, 1 or 3)"),
  })
  .strict();

const deleteBindingSchema = z
  .object({
    name: nameField,
    acceptsIncomplete: z.boolean().optional().describe("Whether asynchronous operations are supported"),
    planId: z.string().optional().describe("The plan id of the service instance"),
    serviceId: z.string().optional().describe("The service id of the service instance"),
    ...globalShape,
  })
  .strict();

const getBindingSchema = z
  .object({
    name: nameField,
    planId: z.string().optional().describe("Plan id"),
    serviceId: z.string().optional().describe("Service id"),
    ...globalShape,
  })
  .strict();

const patchServiceInstanceSchema = z
  .object({
    name: nameField,
    acceptsIncomplete: z.boolean().optional().describe("Whether asynchronous operations are supported"),
    body: serviceInstanceBody.optional().describe("Service instance fields to update"),
    ...globalShape,
  })
  .strict();

const getLastOperationSchema = z
  .object({
    name: nameField,
    operation: z.string().optional().describe("Operation id returned by a previous mutation"),
    planId: z.string().optional().describe("Plan id"),
    serviceId: z.string().optional().describe("Service id"),
    ...globalShape,
  })
  .strict();

const pagedParentSchema = z
  .object({
    parent: parentField,
    pageSize: pageSizeField,
    pageToken: pageTokenField,
    ...globalShape,
  })
  .strict();

const createBrokerSchema = z
  .object({
    parent: parentField,
    body: brokerBody.optional().describe("Broker to create"),
    ...globalShape,
  })
  .strict();

const createBindingSchema = z
  .object({
    parent: parentField,
    bindingId: z.string().min(1).max(64).describe("Binding id, unique within the project (GUID recommended)"),
    acceptsIncomplete: z.boolean().optional().describe("Whether asynchronous operations are supported"),
    body: bindingBody.optional().describe("Binding to create"),
    ...globalShape,
  })
  .strict();

const createServiceInstanceSchema = z
  .object({
    parent: parentField,
    instanceId: z.string().min(1).max(64).describe("Service instance id, unique within the project"),
    acceptsIncomplete: z.boolean().optional().describe("Whether asynchronous operations are supported"),
    body: serviceInstanceBody.optional().describe("Service instance to provision"),
    ...globalShape,
  })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: resourceField,
    requestedPolicyVersion: z.number().int().optional().describe("Policy format version to return (0, 1 or 3)"),
    ...globalShape,
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: resourceField,
    body: z
      .object({ policy: policySchema.optional().describe("Complete policy to apply") })
      .strict()
      .optional()
      .describe("SetIamPolicy request body"),
    ...globalShape,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: resourceField,
    body: z
      .object({ permissions: z.array(z.string()).optional().describe("Permissions to check") })
      .strict()
      .optional()
      .describe("TestIamPermissions request body"),
    ...globalShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text = "";
  if (typeof data === "string") {
    text = data;
  } else if (data !== undefined) {
    text = JSON.stringify(data);
  }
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
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input (${detail})`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_binding",
      description: "Unbind from a service instance. Returns HTTP 410 when the binding does not exist.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.delete",
      inputSchema: deleteBindingSchema,
      handler: (input): Promise<McpToolResult> =>
        run(deleteBindingSchema, input, (parsed): Promise<DeleteBindingResponse> => client.deleteBinding(parsed)),
    },
    {
      name: "get_binding",
      description: "GetBinding returns the binding information for a service binding.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.get",
      inputSchema: getBindingSchema,
      handler: (input): Promise<McpToolResult> =>
        run(getBindingSchema, input, (parsed): Promise<GetBindingResponse> => client.getBinding(parsed)),
    },
    {
      name: "patch_service_instance",
      description: "Updates an existing service instance. See CreateServiceInstance for possible response codes.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.patch",
      inputSchema: patchServiceInstanceSchema,
      handler: (input): Promise<McpToolResult> =>
        run(
          patchServiceInstanceSchema,
          input,
          (parsed): Promise<UpdateServiceInstanceResponse> => client.patchServiceInstance(parsed)
        ),
    },
    {
      name: "get_last_operation",
      description:
        "Returns the state of the last operation for the binding. Only the last (or current) operation can be polled.",
      method: "GET",
      path: "/v1beta1/{name}/last_operation",
      operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.getLast_operation",
      inputSchema: getLastOperationSchema,
      handler: (input): Promise<McpToolResult> =>
        run(
          getLastOperationSchema,
          input,
          (parsed): Promise<ServiceBrokerOperation> => client.getLastOperation(parsed)
        ),
    },
    {
      name: "list_bindings",
      description: "Lists all the bindings in the instance.",
      method: "GET",
      path: "/v1beta1/{parent}/bindings",
      operationId: "servicebroker.projects.brokers.instances.bindings.list",
      inputSchema: pagedParentSchema,
      handler: (input): Promise<McpToolResult> =>
        run(pagedParentSchema, input, (parsed): Promise<ListBindingsResponse> => client.listBindings(parsed)),
    },
    {
      name: "list_brokers",
      description: "ListBrokers lists brokers registered in a project.",
      method: "GET",
      path: "/v1beta1/{parent}/brokers",
      operationId: "servicebroker.projects.brokers.list",
      inputSchema: pagedParentSchema,
      handler: (input): Promise<McpToolResult> =>
        run(pagedParentSchema, input, (parsed): Promise<ListBrokersResponse> => client.listBrokers(parsed)),
    },
    {
      name: "create_broker",
      description: "CreateBroker creates a Broker in the given project.",
      method: "POST",
      path: "/v1beta1/{parent}/brokers",
      operationId: "servicebroker.projects.brokers.create",
      inputSchema: createBrokerSchema,
      handler: (input): Promise<McpToolResult> =>
        run(createBrokerSchema, input, (parsed): Promise<Broker> => client.createBroker(parsed)),
    },
    {
      name: "list_service_instances",
      description:
        "Lists all the instances in the broker. This API is a Google extension and not part of the OSB spec.",
      method: "GET",
      path: "/v1beta1/{parent}/instances",
      operationId: "servicebroker.projects.brokers.instances.list",
      inputSchema: pagedParentSchema,
      handler: (input): Promise<McpToolResult> =>
        run(
          pagedParentSchema,
          input,
          (parsed): Promise<ListServiceInstancesResponse> => client.listServiceInstances(parsed)
        ),
    },
    {
      name: "create_binding",
      description: "CreateBinding generates a service binding to an existing service instance.",
      method: "PUT",
      path: "/v1beta1/{parent}/service_bindings/{binding_id}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.service_bindings.create",
      inputSchema: createBindingSchema,
      handler: (input): Promise<McpToolResult> =>
        run(
          createBindingSchema,
          input,
          (parsed): Promise<CreateBindingResponse> => client.createBinding(parsed)
        ),
    },
    {
      name: "list_catalog",
      description: "Lists all the services registered with this broker for consumption.",
      method: "GET",
      path: "/v1beta1/{parent}/v2/catalog",
      operationId: "servicebroker.projects.brokers.v2.catalog.list",
      inputSchema: pagedParentSchema,
      handler: (input): Promise<McpToolResult> =>
        run(pagedParentSchema, input, (parsed): Promise<ListCatalogResponse> => client.listCatalog(parsed)),
    },
    {
      name: "create_service_instance",
      description:
        "Provisions a service instance. Requires acceptsIncomplete because all mutator operations of this broker are asynchronous.",
      method: "PUT",
      path: "/v1beta1/{parent}/v2/service_instances/{instance_id}",
      operationId: "servicebroker.projects.brokers.v2.service_instances.create",
      inputSchema: createServiceInstanceSchema,
      handler: (input): Promise<McpToolResult> =>
        run(
          createServiceInstanceSchema,
          input,
          (parsed): Promise<CreateServiceInstanceResponse> => client.createServiceInstance(parsed)
        ),
    },
    {
      name: "get_iam_policy",
      description: "Gets the access control policy for a resource. Returns an empty policy when none is set.",
      method: "GET",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "servicebroker.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input): Promise<McpToolResult> =>
        run(getIamPolicySchema, input, (parsed): Promise<Policy> => client.getIamPolicy(parsed)),
    },
    {
      name: "set_iam_policy",
      description: "Sets the access control policy on the specified resource, replacing any existing policy.",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "servicebroker.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input): Promise<McpToolResult> =>
        run(setIamPolicySchema, input, (parsed): Promise<Policy> => client.setIamPolicy(parsed)),
    },
    {
      name: "test_iam_permissions",
      description: "Returns permissions that a caller has on the specified resource.",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "servicebroker.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input): Promise<McpToolResult> =>
        run(
          testIamPermissionsSchema,
          input,
          (parsed): Promise<TestIamPermissionsResponse> => client.testIamPermissions(parsed)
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input): Promise<McpToolResult> => {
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
