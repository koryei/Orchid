import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type ListOperationsResponse,
  type ListTenancyUnitsResponse,
  type Operation,
  type SearchTenancyUnitsResponse,
  type TenancyUnit,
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

/** Semantic MCP server exposing every operation of the Service Consumer Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-serviceconsumermanagement-v1-openapi";
const SERVER_VERSION = "0.0.1";

const systemShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key identifying the calling project."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().min(1).optional().describe("Arbitrary string used for quota purposes."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
};

const pageShape = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of results to return."),
  pageToken: z.string().min(1).optional().describe("Continuation token from a previous response."),
};

const billingConfigSchema = z
  .object({
    billingAccount: z.string().min(1).optional().describe("Billing account, e.g. billingAccounts/012345-567890-ABCDEF."),
  })
  .strict();

const serviceAccountConfigSchema = z
  .object({
    accountId: z.string().min(1).optional().describe("IAM service account ID created in the tenant project."),
    tenantProjectRoles: z.array(z.string().min(1)).optional().describe("Roles granted to the tenant project service account."),
  })
  .strict();

const policyBindingSchema = z
  .object({
    members: z.array(z.string().min(1)).optional().describe("IAM members, e.g. user:someone@example.com."),
    role: z.string().min(1).optional().describe("IAM role, e.g. roles/owner."),
  })
  .strict();

const tenantProjectPolicySchema = z
  .object({
    policyBindings: z.array(policyBindingSchema).optional().describe("Policy bindings applied to the tenant project."),
  })
  .strict();

const tenantProjectConfigSchema = z
  .object({
    billingConfig: billingConfigSchema.optional().describe("Billing account properties."),
    folder: z.string().min(1).optional().describe("Folder resource name such as folders/123456."),
    labels: z.record(z.string(), z.string()).optional().describe("Labels applied to the tenant project."),
    serviceAccountConfig: serviceAccountConfigSchema.optional().describe("IAM service account configuration."),
    services: z.array(z.string().min(1)).optional().describe("Google Cloud API names activated on the project."),
    tenantProjectPolicy: tenantProjectPolicySchema.optional().describe("Ownership and policy settings."),
  })
  .strict();

const tagSchema = z.string().min(1).max(128).optional().describe("Tenant resource tag, less than 128 characters.");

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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool<Schema> {
  const { run, ...meta } = spec;
  return {
    ...meta,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = spec.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
      }
      try {
        return textResult(await run(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "tenancy_units_delete",
      description: "Delete a tenancy unit once it holds no tenant resources outside the DELETED state. Operation.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "serviceconsumermanagement.services.tenancyUnits.delete",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Required. Name of the tenancy unit to delete."),
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<Operation> => client.deleteTenancyUnit(input),
    }),
    makeTool({
      name: "operations_list",
      description: "List operations matching a filter under a given parent resource.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "serviceconsumermanagement.operations.list",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("The name of the operation's parent resource."),
          filter: z.string().optional().describe("The standard list filter."),
          ...pageShape,
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<ListOperationsResponse> => client.listOperations(input),
    }),
    makeTool({
      name: "tenancy_units_apply_project_config",
      description: "Apply a configuration to an existing tenant project, activating services and policy bindings. Operation.",
      method: "POST",
      path: "/v1/{name}:applyProjectConfig",
      operationId: "serviceconsumermanagement.services.tenancyUnits.applyProjectConfig",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Required. Tenancy unit name."),
          body: z
            .object({
              projectConfig: tenantProjectConfigSchema.optional(),
              tag: tagSchema,
            })
            .strict()
            .optional()
            .describe("ApplyTenantProjectConfigRequest payload."),
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<Operation> => client.applyProjectConfig(input),
    }),
    makeTool({
      name: "tenancy_units_attach_project",
      description: "Attach an existing project to a tenancy unit as a new tenant resource. Operation.",
      method: "POST",
      path: "/v1/{name}:attachProject",
      operationId: "serviceconsumermanagement.services.tenancyUnits.attachProject",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Required. Tenancy unit name."),
          body: z
            .object({
              externalResource: z.string().min(1).optional().describe("External project in projects/{project_number} form."),
              reservedResource: z.string().min(1).optional().describe("Tag of a reserved tenant resource."),
              tag: tagSchema,
            })
            .strict()
            .optional()
            .describe("AttachTenantProjectRequest payload."),
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<Operation> => client.attachProject(input),
    }),
    makeTool({
      name: "operations_cancel",
      description: "Start asynchronous cancellation of a long-running operation.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "serviceconsumermanagement.operations.cancel",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("The name of the operation resource to cancel."),
          body: z.record(z.string(), z.unknown()).optional().describe("CancelOperationRequest payload."),
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<JsonObject> => client.cancelOperation(input),
    }),
    makeTool({
      name: "tenancy_units_delete_project",
      description: "Delete the specified tenant project resource identified by a tenant resource tag. Operation.",
      method: "POST",
      path: "/v1/{name}:deleteProject",
      operationId: "serviceconsumermanagement.services.tenancyUnits.deleteProject",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Required. Tenancy unit name."),
          body: z
            .object({ tag: tagSchema })
            .strict()
            .optional()
            .describe("DeleteTenantProjectRequest payload."),
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<Operation> => client.deleteProject(input),
    }),
    makeTool({
      name: "tenancy_units_remove_project",
      description: "Remove tenant project metadata permanently from the tenancy unit. Operation.",
      method: "POST",
      path: "/v1/{name}:removeProject",
      operationId: "serviceconsumermanagement.services.tenancyUnits.removeProject",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Required. Tenancy unit name."),
          body: z
            .object({ tag: tagSchema })
            .strict()
            .optional()
            .describe("RemoveTenantProjectRequest payload."),
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<Operation> => client.removeProject(input),
    }),
    makeTool({
      name: "tenancy_units_undelete_project",
      description: "Attempt to undelete a previously deleted tenant project. Operation.",
      method: "POST",
      path: "/v1/{name}:undeleteProject",
      operationId: "serviceconsumermanagement.services.tenancyUnits.undeleteProject",
      inputSchema: z
        .object({
          name: z.string().min(1).describe("Required. Tenancy unit name."),
          body: z
            .object({ tag: tagSchema })
            .strict()
            .optional()
            .describe("UndeleteTenantProjectRequest payload."),
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<Operation> => client.undeleteProject(input),
    }),
    makeTool({
      name: "tenancy_units_list",
      description: "Find tenancy units for a managed service and service consumer.",
      method: "GET",
      path: "/v1/{parent}/tenancyUnits",
      operationId: "serviceconsumermanagement.services.tenancyUnits.list",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Required. services/{service}/{collection id}/{resource id}."),
          filter: z.string().optional().describe("Filter expression over tenancy resources fields."),
          ...pageShape,
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<ListTenancyUnitsResponse> => client.listTenancyUnits(input),
    }),
    makeTool({
      name: "tenancy_units_create",
      description: "Create a tenancy unit with no tenant resources.",
      method: "POST",
      path: "/v1/{parent}/tenancyUnits",
      operationId: "serviceconsumermanagement.services.tenancyUnits.create",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Required. services/{service}/{collection id}/{resource id}."),
          body: z
            .object({
              tenancyUnitId: z.string().min(1).max(40).optional().describe("Optional producer-provided tenancy unit identifier."),
            })
            .strict()
            .optional()
            .describe("CreateTenancyUnitRequest payload."),
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<TenancyUnit> => client.createTenancyUnit(input),
    }),
    makeTool({
      name: "tenancy_units_add_project",
      description: "Add a new tenant project to the tenancy unit, up to 1024 per unit. Operation.",
      method: "POST",
      path: "/v1/{parent}:addProject",
      operationId: "serviceconsumermanagement.services.tenancyUnits.addProject",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Required. Tenancy unit name."),
          body: z
            .object({
              projectConfig: tenantProjectConfigSchema.optional(),
              tag: tagSchema,
            })
            .strict()
            .optional()
            .describe("AddTenantProjectRequest payload."),
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<Operation> => client.addProject(input),
    }),
    makeTool({
      name: "services_search",
      description: "Search tenancy units for a managed service.",
      method: "GET",
      path: "/v1/{parent}:search",
      operationId: "serviceconsumermanagement.services.search",
      inputSchema: z
        .object({
          parent: z.string().min(1).describe("Required. services/{service}, e.g. services/service.googleapis.com."),
          ...pageShape,
          query: z.string().optional().describe("Query expression such as tenant_resources.tag=xyz."),
          ...systemShape,
        })
        .strict(),
      run: (input): Promise<SearchTenancyUnitsResponse> => client.search(input),
    }),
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
