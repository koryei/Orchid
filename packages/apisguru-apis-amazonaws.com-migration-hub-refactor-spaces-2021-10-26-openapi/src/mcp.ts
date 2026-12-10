/**
 * Semantic MCP server for AWS Migration Hub Refactor Spaces.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RefactorSpacesClient,
  type CreateApplicationRequest,
  type CreateEnvironmentRequest,
  type CreateRouteRequest,
  type CreateServiceRequest,
  type JsonObject,
  type PutResourcePolicyRequest,
  type TagResourceRequest,
  type UpdateRouteRequest,
} from "./client";

const environmentIdSchema = z
  .string()
  .regex(/^env-[0-9A-Za-z]{10}$/)
  .describe("Environment identifier such as env-1234567890.");

const applicationIdSchema = z
  .string()
  .regex(/^app-[0-9A-Za-z]{10}$/)
  .describe("Application identifier such as app-1234567890.");

const serviceIdSchema = z
  .string()
  .regex(/^svc-[0-9A-Za-z]{10}$/)
  .describe("Service identifier such as svc-1234567890.");

const routeIdSchema = z
  .string()
  .regex(/^rte-[0-9A-Za-z]{10}$/)
  .describe("Route identifier such as rte-1234567890.");

const resourceArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name (ARN) of the target resource.");

const tagMapSchema = z
  .record(z.string())
  .describe("Map of tag key to tag value; at most 50 entries.")
  .refine((tags): boolean => Object.keys(tags).length <= 50, {
    message: "A resource accepts at most 50 tags",
  });

const paginationShape = {
  maxResults: z.number().int().min(1).max(100).optional().describe("Page size, 1 to 100."),
  nextToken: z.string().min(1).max(2048).optional().describe("Token for the next page."),
  MaxResults: z.string().optional().describe("Alias page-size parameter sent as a string."),
  NextToken: z.string().optional().describe("Alias pagination token."),
};

const apiGatewayProxyInputSchema = z.object({
  EndpointType: z.enum(["REGIONAL", "PRIVATE"]).optional(),
  StageName: z.string().min(1).max(128).optional(),
});

const lambdaEndpointInputSchema = z.object({
  Arn: z.string().min(1).max(2048).describe("ARN of the Lambda function or alias."),
});

const urlEndpointInputSchema = z.object({
  HealthUrl: z.string().min(1).max(2048).optional(),
  Url: z.string().min(1).max(2048),
});

const defaultRouteInputSchema = z.object({
  ActivationState: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

const uriPathRouteInputSchema = z.object({
  ActivationState: z.enum(["ACTIVE", "INACTIVE"]),
  AppendSourcePath: z.boolean().optional(),
  IncludeChildPaths: z.boolean().optional(),
  Methods: z
    .array(z.enum(["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]))
    .optional(),
  SourcePath: z.string().min(1).max(2048).describe("Source path such as /orders/{id}."),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RefactorSpacesClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RefactorSpacesClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: RefactorSpacesClient) => Promise<unknown>;
}

let sharedClient: RefactorSpacesClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RefactorSpacesClient {
  if (sharedClient === null) {
    sharedClient = new RefactorSpacesClient();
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
    handler: (input: unknown, client?: RefactorSpacesClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateApplication",
    description: "Creates a Refactor Spaces application inside an environment.",
    method: "POST",
    path: "/environments/{EnvironmentIdentifier}/applications",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApiGatewayProxy: apiGatewayProxyInputSchema.optional(),
      ClientToken: z.string().min(1).max(64).optional(),
      Name: z.string().min(3).max(63),
      ProxyType: z.enum(["API_GATEWAY"]),
      Tags: tagMapSchema.optional(),
      VpcId: z.string().min(12).max(21),
    }),
    handler: (input, client) =>
      client.createApplication(input.EnvironmentIdentifier, input as CreateApplicationRequest),
  }),
  defineTool({
    name: "ListApplications",
    description: "Lists the Refactor Spaces applications within an environment.",
    method: "GET",
    path: "/environments/{EnvironmentIdentifier}/applications",
    inputSchema: z.object({ EnvironmentIdentifier: environmentIdSchema, ...paginationShape }),
    handler: (input, client) => client.listApplications(input),
  }),
  defineTool({
    name: "CreateEnvironment",
    description: "Creates a Refactor Spaces environment owned by the caller.",
    method: "POST",
    path: "/environments",
    inputSchema: z.object({
      ClientToken: z.string().min(1).max(64).optional(),
      Description: z.string().min(1).max(256).optional(),
      Name: z.string().min(3).max(63),
      NetworkFabricType: z.enum(["TRANSIT_GATEWAY", "NONE"]),
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createEnvironment(input as CreateEnvironmentRequest),
  }),
  defineTool({
    name: "ListEnvironments",
    description: "Lists environments owned by or shared with the caller account.",
    method: "GET",
    path: "/environments",
    inputSchema: z.object(paginationShape),
    handler: (input, client) => client.listEnvironments(input),
  }),
  defineTool({
    name: "CreateRoute",
    description: "Creates a route in an application that targets a service.",
    method: "POST",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
      ClientToken: z.string().min(1).max(64).optional(),
      DefaultRoute: defaultRouteInputSchema.optional(),
      RouteType: z.enum(["DEFAULT", "URI_PATH"]),
      ServiceIdentifier: serviceIdSchema,
      Tags: tagMapSchema.optional(),
      UriPathRoute: uriPathRouteInputSchema.optional(),
    }),
    handler: (input, client) =>
      client.createRoute(
        input.EnvironmentIdentifier,
        input.ApplicationIdentifier,
        input as CreateRouteRequest
      ),
  }),
  defineTool({
    name: "ListRoutes",
    description: "Lists the routes within an application.",
    method: "GET",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
      ...paginationShape,
    }),
    handler: (input, client) => client.listRoutes(input),
  }),
  defineTool({
    name: "CreateService",
    description: "Creates a service with a URL or Lambda endpoint in an application.",
    method: "POST",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
      ClientToken: z.string().min(1).max(64).optional(),
      Description: z.string().min(1).max(256).optional(),
      EndpointType: z.enum(["LAMBDA", "URL"]),
      LambdaEndpoint: lambdaEndpointInputSchema.optional(),
      Name: z.string().min(3).max(63),
      Tags: tagMapSchema.optional(),
      UrlEndpoint: urlEndpointInputSchema.optional(),
      VpcId: z.string().min(12).max(21).optional(),
    }),
    handler: (input, client) =>
      client.createService(
        input.EnvironmentIdentifier,
        input.ApplicationIdentifier,
        input as CreateServiceRequest
      ),
  }),
  defineTool({
    name: "ListServices",
    description: "Lists the services within an application.",
    method: "GET",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
      ...paginationShape,
    }),
    handler: (input, client) => client.listServices(input),
  }),
  defineTool({
    name: "DeleteApplication",
    description: "Deletes an application once its services and routes are gone.",
    method: "DELETE",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
    }),
    handler: (input, client) =>
      client.deleteApplication(input.EnvironmentIdentifier, input.ApplicationIdentifier),
  }),
  defineTool({
    name: "GetApplication",
    description: "Gets an application by identifier.",
    method: "GET",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
    }),
    handler: (input, client) =>
      client.getApplication(input.EnvironmentIdentifier, input.ApplicationIdentifier),
  }),
  defineTool({
    name: "DeleteEnvironment",
    description: "Deletes an environment once its applications and services are gone.",
    method: "DELETE",
    path: "/environments/{EnvironmentIdentifier}",
    inputSchema: z.object({ EnvironmentIdentifier: environmentIdSchema }),
    handler: (input, client) => client.deleteEnvironment(input.EnvironmentIdentifier),
  }),
  defineTool({
    name: "GetEnvironment",
    description: "Gets an environment by identifier.",
    method: "GET",
    path: "/environments/{EnvironmentIdentifier}",
    inputSchema: z.object({ EnvironmentIdentifier: environmentIdSchema }),
    handler: (input, client) => client.getEnvironment(input.EnvironmentIdentifier),
  }),
  defineTool({
    name: "DeleteResourcePolicy",
    description: "Deletes the resource policy attached to an environment.",
    method: "DELETE",
    path: "/resourcepolicy/{Identifier}",
    inputSchema: z.object({ Identifier: resourceArnSchema }),
    handler: (input, client) => client.deleteResourcePolicy(input.Identifier),
  }),
  defineTool({
    name: "GetResourcePolicy",
    description: "Gets the resource-based policy attached to an environment.",
    method: "GET",
    path: "/resourcepolicy/{Identifier}",
    inputSchema: z.object({ Identifier: resourceArnSchema }),
    handler: (input, client) => client.getResourcePolicy(input.Identifier),
  }),
  defineTool({
    name: "DeleteRoute",
    description: "Deletes a route from an application.",
    method: "DELETE",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
      RouteIdentifier: routeIdSchema,
    }),
    handler: (input, client) =>
      client.deleteRoute(
        input.EnvironmentIdentifier,
        input.ApplicationIdentifier,
        input.RouteIdentifier
      ),
  }),
  defineTool({
    name: "GetRoute",
    description: "Gets a route by identifier.",
    method: "GET",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
      RouteIdentifier: routeIdSchema,
    }),
    handler: (input, client) =>
      client.getRoute(
        input.EnvironmentIdentifier,
        input.ApplicationIdentifier,
        input.RouteIdentifier
      ),
  }),
  defineTool({
    name: "UpdateRoute",
    description: "Activates or deactivates an existing route.",
    method: "PATCH",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/routes/{RouteIdentifier}",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
      RouteIdentifier: routeIdSchema,
      ActivationState: z.enum(["ACTIVE", "INACTIVE"]),
    }),
    handler: (input, client) =>
      client.updateRoute(
        input.EnvironmentIdentifier,
        input.ApplicationIdentifier,
        input.RouteIdentifier,
        { ActivationState: input.ActivationState } satisfies UpdateRouteRequest
      ),
  }),
  defineTool({
    name: "DeleteService",
    description: "Deletes a service from an application.",
    method: "DELETE",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services/{ServiceIdentifier}",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
      ServiceIdentifier: serviceIdSchema,
    }),
    handler: (input, client) =>
      client.deleteService(
        input.EnvironmentIdentifier,
        input.ApplicationIdentifier,
        input.ServiceIdentifier
      ),
  }),
  defineTool({
    name: "GetService",
    description: "Gets a service by identifier.",
    method: "GET",
    path: "/environments/{EnvironmentIdentifier}/applications/{ApplicationIdentifier}/services/{ServiceIdentifier}",
    inputSchema: z.object({
      EnvironmentIdentifier: environmentIdSchema,
      ApplicationIdentifier: applicationIdSchema,
      ServiceIdentifier: serviceIdSchema,
    }),
    handler: (input, client) =>
      client.getService(
        input.EnvironmentIdentifier,
        input.ApplicationIdentifier,
        input.ServiceIdentifier
      ),
  }),
  defineTool({
    name: "ListEnvironmentVpcs",
    description: "Lists the service VPCs that belong to an environment.",
    method: "GET",
    path: "/environments/{EnvironmentIdentifier}/vpcs",
    inputSchema: z.object({ EnvironmentIdentifier: environmentIdSchema, ...paginationShape }),
    handler: (input, client) => client.listEnvironmentVpcs(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags assigned to a resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.ResourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or overwrites tags on a resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema, Tags: tagMapSchema }),
    handler: (input, client) =>
      client.tagResource(input.ResourceArn, { Tags: input.Tags } satisfies TagResourceRequest),
  }),
  defineTool({
    name: "PutResourcePolicy",
    description: "Attaches a resource-based permission policy to an environment.",
    method: "PUT",
    path: "/resourcepolicy",
    inputSchema: z.object({
      Policy: z.string().min(1).max(300000),
      ResourceArn: resourceArnSchema,
    }),
    handler: (input, client) => client.putResourcePolicy(input as PutResourcePolicyRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the listed tag keys from a resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      tagKeys: z.array(z.string()).min(1).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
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
  client?: RefactorSpacesClient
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
