import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Application,
  type ApplicationListResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the HDInsight Applications API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-applications-2015-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const APPLICATIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.HDInsight/clusters/{clusterName}/applications";
const APPLICATION_PATH = `${APPLICATIONS_PATH}/{applicationName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The HDInsight client API Version query parameter, e.g. 2015-03-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "The subscription credentials which uniquely identify Microsoft Azure subscription. " +
      "The subscription ID forms part of the URI for every service call."
  );

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");

const clusterNameSchema = z.string().min(1).describe("The name of the cluster.");

const applicationNameSchema = z
  .string()
  .min(1)
  .describe("The constant value for the application name.");

const clusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const applicationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    applicationName: applicationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const scriptActionSchema = z
  .object({
    name: z.string(),
    parameters: z.string(),
    uri: z.string(),
  })
  .describe("Describes a script action on a role of the cluster.");

const runtimeScriptActionSchema = z
  .object({
    applicationName: z.string().optional(),
    name: z.string(),
    parameters: z.string().optional(),
    roles: z.array(z.string()),
    uri: z.string(),
  })
  .describe("Describes a script action on a running cluster.");

const sshPublicKeySchema = z.object({
  certificateData: z.string().optional(),
});

const roleSchema = z
  .object({
    name: z.string().optional(),
    minInstanceCount: z.number().int().optional(),
    targetInstanceCount: z.number().int().optional(),
    hardwareProfile: z.object({ vmSize: z.string().optional() }).optional(),
    osProfile: z
      .object({
        linuxOperatingSystemProfile: z
          .object({
            password: z.string().optional(),
            username: z.string().optional(),
            sshProfile: z
              .object({ publicKeys: z.array(sshPublicKeySchema).optional() })
              .optional(),
          })
          .optional(),
      })
      .optional(),
    scriptActions: z.array(scriptActionSchema).optional(),
    virtualNetworkProfile: z
      .object({ id: z.string().optional(), subnet: z.string().optional() })
      .optional(),
  })
  .describe("Describes a role on the cluster.");

const applicationBodySchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: z
      .object({
        applicationType: z.string().optional(),
        computeProfile: z.object({ roles: z.array(roleSchema).optional() }).optional(),
        httpsEndpoints: z
          .array(
            z.object({
              accessModes: z.array(z.string()).optional(),
              destinationPort: z.number().int().optional(),
              disableGatewayAuth: z.boolean().optional(),
              location: z.string().optional(),
              publicPort: z.number().int().optional(),
              subDomainSuffix: z.string().optional(),
            })
          )
          .optional(),
        installScriptActions: z.array(runtimeScriptActionSchema).optional(),
        sshEndpoints: z
          .array(
            z.object({
              destinationPort: z.number().int().optional(),
              location: z.string().optional(),
              publicPort: z.number().int().optional(),
            })
          )
          .optional(),
        uninstallScriptActions: z.array(runtimeScriptActionSchema).optional(),
      })
      .optional(),
  })
  .describe("The HDInsight cluster application create request.");

const applicationCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    applicationName: applicationNameSchema,
    apiVersion: apiVersionSchema,
    application: applicationBodySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "applications_list",
      description:
        `Lists all of the applications for the HDInsight cluster from GET ${APPLICATIONS_PATH}.`,
      method: "GET",
      path: APPLICATIONS_PATH,
      operationId: "Applications_List",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<ApplicationListResult> =>
          client.applicationsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_get",
      description:
        `Lists properties of the specified application from GET ${APPLICATION_PATH}.`,
      method: "GET",
      path: APPLICATION_PATH,
      operationId: "Applications_Get",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<Application> =>
          client.applicationsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            applicationName: parsed.applicationName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "applications_create",
      description:
        `Creates an application for the HDInsight cluster from PUT ${APPLICATION_PATH}.`,
      method: "PUT",
      path: APPLICATION_PATH,
      operationId: "Applications_Create",
      inputSchema: applicationCreateSchema,
      handler: (input) =>
        run(applicationCreateSchema, input, async (parsed): Promise<Application> =>
          client.applicationsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            applicationName: parsed.applicationName,
            apiVersion: parsed.apiVersion,
            application: parsed.application,
          })
        ),
    },
    {
      name: "applications_delete",
      description:
        `Deletes the specified application on the HDInsight cluster from DELETE ${APPLICATION_PATH}.`,
      method: "DELETE",
      path: APPLICATION_PATH,
      operationId: "Applications_Delete",
      inputSchema: applicationSchema,
      handler: (input) =>
        run(applicationSchema, input, async (parsed): Promise<Application | undefined> =>
          client.applicationsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            applicationName: parsed.applicationName,
            apiVersion: parsed.apiVersion,
          })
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
