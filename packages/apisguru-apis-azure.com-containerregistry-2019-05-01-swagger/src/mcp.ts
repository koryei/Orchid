import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallbackConfig,
  type ClientOptions,
  type EventInfo,
  type EventListResult,
  type OperationListResult,
  type Registry,
  type RegistryListCredentialsResult,
  type RegistryListResult,
  type RegistryNameStatus,
  type RegistryUsageListResult,
  type Replication,
  type ReplicationListResult,
  type Webhook,
  type WebhookListResult,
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

/** Semantic MCP server exposing every operation of the Container Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-2019-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const REGISTRIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries";
const REGISTRY = `${REGISTRIES}/{registryName}`;
const REPLICATION = `${REGISTRY}/replications/{replicationName}`;
const WEBHOOK = `${REGISTRY}/webhooks/{webhookName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-05-01");
const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Microsoft Azure subscription ID");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group to which the container registry belongs");
const registryNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/, "must contain only alphanumeric characters")
  .describe("The name of the container registry");
const replicationNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/, "must contain only alphanumeric characters")
  .describe("The name of the replication");
const webhookNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/, "must contain only alphanumeric characters")
  .describe("The name of the webhook");

const skuSchema = z
  .object({
    name: z.enum(["Classic", "Basic", "Standard", "Premium"]).describe("The SKU name"),
    tier: z.enum(["Classic", "Basic", "Standard", "Premium"]).optional().describe("The SKU tier"),
  })
  .describe("The SKU of a container registry");

const ipRuleSchema = z.object({
  action: z.enum(["Allow"]).optional(),
  value: z.string().min(1).describe("IP or IP range in CIDR format"),
});

const virtualNetworkRuleSchema = z.object({
  action: z.enum(["Allow"]).optional(),
  id: z.string().min(1).describe("Resource ID of a subnet"),
});

const networkRuleSetSchema = z.object({
  defaultAction: z.enum(["Allow", "Deny"]),
  ipRules: z.array(ipRuleSchema).optional(),
  virtualNetworkRules: z.array(virtualNetworkRuleSchema).optional(),
});

const policyStatusSchema = z.enum(["enabled", "disabled"]);

const policiesSchema = z.object({
  quarantinePolicy: z.object({ status: policyStatusSchema.optional() }).optional(),
  retentionPolicy: z
    .object({
      days: z.number().int().optional(),
      lastUpdatedTime: z.string().optional(),
      status: policyStatusSchema.optional(),
    })
    .optional(),
  trustPolicy: z.object({ status: policyStatusSchema.optional(), type: z.enum(["Notary"]).optional() }).optional(),
});

const statusSchema = z.object({
  displayStatus: z.string().optional(),
  message: z.string().optional(),
  timestamp: z.string().optional(),
});

const registryPropertiesSchema = z.object({
  adminUserEnabled: z.boolean().optional(),
  creationDate: z.string().optional(),
  loginServer: z.string().optional(),
  networkRuleSet: networkRuleSetSchema.optional(),
  policies: policiesSchema.optional(),
  provisioningState: z
    .enum(["Creating", "Updating", "Deleting", "Succeeded", "Failed", "Canceled"])
    .optional(),
  status: statusSchema.optional(),
  storageAccount: z.object({ id: z.string().min(1) }).optional(),
});

const registrySchema = z.object({
  id: z.string().optional(),
  location: z.string().min(1).describe("The location of the resource"),
  name: z.string().optional(),
  type: z.string().optional(),
  tags: z.record(z.string()).optional(),
  sku: skuSchema,
  properties: registryPropertiesSchema.optional(),
});

const registryUpdateParametersSchema = z.object({
  properties: z
    .object({
      adminUserEnabled: z.boolean().optional(),
      networkRuleSet: networkRuleSetSchema.optional(),
      policies: policiesSchema.optional(),
    })
    .optional(),
  sku: skuSchema.optional(),
  tags: z.record(z.string()).optional(),
});

const registryNameCheckRequestSchema = z.object({
  name: registryNameSchema,
  type: z.literal("Microsoft.ContainerRegistry/registries"),
});

const regenerateCredentialParametersSchema = z.object({
  name: z.enum(["password", "password2"]).describe("The password to regenerate"),
});

const importImageParametersSchema = z.object({
  mode: z.enum(["NoForce", "Force"]).optional(),
  source: z.object({
    credentials: z
      .object({ password: z.string().min(1), username: z.string().optional() })
      .optional(),
    registryUri: z.string().optional(),
    resourceId: z.string().optional(),
    sourceImage: z.string().min(1),
  }),
  targetTags: z.array(z.string()).optional(),
  untaggedTargetRepositories: z.array(z.string()).optional(),
});

const replicationSchema = z.object({
  id: z.string().optional(),
  location: z.string().min(1),
  name: z.string().optional(),
  type: z.string().optional(),
  tags: z.record(z.string()).optional(),
  properties: z
    .object({
      provisioningState: z
        .enum(["Creating", "Updating", "Deleting", "Succeeded", "Failed", "Canceled"])
        .optional(),
      status: statusSchema.optional(),
    })
    .optional(),
});

const replicationUpdateParametersSchema = z.object({
  tags: z.record(z.string()).optional(),
});

const webhookActionSchema = z.enum(["push", "delete", "quarantine", "chart_push", "chart_delete"]);

const webhookCreateParametersSchema = z.object({
  location: z.string().min(1),
  properties: z
    .object({
      actions: z.array(webhookActionSchema),
      customHeaders: z.record(z.string()).optional(),
      scope: z.string().optional(),
      serviceUri: z.string().min(1),
      status: policyStatusSchema.optional(),
    })
    .optional(),
  tags: z.record(z.string()).optional(),
});

const webhookUpdateParametersSchema = z.object({
  properties: z
    .object({
      actions: z.array(webhookActionSchema).optional(),
      customHeaders: z.record(z.string()).optional(),
      scope: z.string().optional(),
      serviceUri: z.string().optional(),
      status: policyStatusSchema.optional(),
    })
    .optional(),
  tags: z.record(z.string()).optional(),
});

const apiVersionOnlySchema = z.object({ apiVersion: apiVersionSchema }).strict();
const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();
const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const registrySchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const replicationSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
    replicationName: replicationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const webhookSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    registryName: registryNameSchema,
    webhookName: webhookNameSchema,
    apiVersion: apiVersionSchema,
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
  const registryPathParams = (parsed: z.infer<typeof registrySchemaInput>) => ({
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    registryName: parsed.registryName,
    apiVersion: parsed.apiVersion,
  });
  const replicationPathParams = (parsed: z.infer<typeof replicationSchemaInput>) => ({
    ...registryPathParams(parsed),
    replicationName: parsed.replicationName,
  });
  const webhookPathParams = (parsed: z.infer<typeof webhookSchemaInput>) => ({
    ...registryPathParams(parsed),
    webhookName: parsed.webhookName,
  });

  return [
    {
      name: "operations_list",
      description:
        "Lists all of the available Azure Container Registry REST API operations from GET /providers/Microsoft.ContainerRegistry/operations.",
      method: "GET",
      path: "/providers/Microsoft.ContainerRegistry/operations",
      operationId: "Operations_List",
      inputSchema: apiVersionOnlySchema,
      handler: (input) =>
        run(
          apiVersionOnlySchema,
          input,
          async (parsed): Promise<OperationListResult> => client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registries_check_name_availability",
      description:
        "Checks whether a container registry name is available for use from POST /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability",
      operationId: "Registries_CheckNameAvailability",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          body: registryNameCheckRequestSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              body: registryNameCheckRequestSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<RegistryNameStatus> =>
            client.registriesCheckNameAvailability({
              subscriptionId: parsed.subscriptionId,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "registries_list",
      description:
        "Lists all the container registries under the specified subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries",
      operationId: "Registries_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<RegistryListResult> =>
            client.registriesList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "registries_list_by_resource_group",
      description: `Lists all the container registries under the specified resource group from GET ${REGISTRIES}.`,
      method: "GET",
      path: REGISTRIES,
      operationId: "Registries_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<RegistryListResult> =>
            client.registriesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "registries_delete",
      description: `Deletes a container registry from DELETE ${REGISTRY}.`,
      method: "DELETE",
      path: REGISTRY,
      operationId: "Registries_Delete",
      inputSchema: registrySchemaInput,
      handler: (input) =>
        run(registrySchemaInput, input, async (parsed): Promise<void> => client.registriesDelete(registryPathParams(parsed))),
    },
    {
      name: "registries_get",
      description: `Gets the properties of the specified container registry from GET ${REGISTRY}.`,
      method: "GET",
      path: REGISTRY,
      operationId: "Registries_Get",
      inputSchema: registrySchemaInput,
      handler: (input) =>
        run(
          registrySchemaInput,
          input,
          async (parsed): Promise<Registry> => client.registriesGet(registryPathParams(parsed))
        ),
    },
    {
      name: "registries_update",
      description: `Updates a container registry with the specified parameters from PATCH ${REGISTRY}.`,
      method: "PATCH",
      path: REGISTRY,
      operationId: "Registries_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          registryName: registryNameSchema,
          body: registryUpdateParametersSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              registryName: registryNameSchema,
              body: registryUpdateParametersSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Registry> =>
            client.registriesUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "registries_create",
      description: `Creates a container registry with the specified parameters from PUT ${REGISTRY}.`,
      method: "PUT",
      path: REGISTRY,
      operationId: "Registries_Create",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          registryName: registryNameSchema,
          body: registrySchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              registryName: registryNameSchema,
              body: registrySchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Registry> =>
            client.registriesCreate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "registries_import_image",
      description: `Copies an image to this container registry from the specified container registry from POST ${REGISTRY}/importImage.`,
      method: "POST",
      path: `${REGISTRY}/importImage`,
      operationId: "Registries_ImportImage",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          registryName: registryNameSchema,
          body: importImageParametersSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              registryName: registryNameSchema,
              body: importImageParametersSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<void> =>
            client.registriesImportImage({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "registries_list_credentials",
      description: `Lists the login credentials for the specified container registry from POST ${REGISTRY}/listCredentials.`,
      method: "POST",
      path: `${REGISTRY}/listCredentials`,
      operationId: "Registries_ListCredentials",
      inputSchema: registrySchemaInput,
      handler: (input) =>
        run(
          registrySchemaInput,
          input,
          async (parsed): Promise<RegistryListCredentialsResult> =>
            client.registriesListCredentials(registryPathParams(parsed))
        ),
    },
    {
      name: "registries_list_usages",
      description: `Gets the quota usages for the specified container registry from GET ${REGISTRY}/listUsages.`,
      method: "GET",
      path: `${REGISTRY}/listUsages`,
      operationId: "Registries_ListUsages",
      inputSchema: registrySchemaInput,
      handler: (input) =>
        run(
          registrySchemaInput,
          input,
          async (parsed): Promise<RegistryUsageListResult> => client.registriesListUsages(registryPathParams(parsed))
        ),
    },
    {
      name: "registries_regenerate_credential",
      description: `Regenerates one of the login credentials for the specified container registry from POST ${REGISTRY}/regenerateCredential.`,
      method: "POST",
      path: `${REGISTRY}/regenerateCredential`,
      operationId: "Registries_RegenerateCredential",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          registryName: registryNameSchema,
          body: regenerateCredentialParametersSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              registryName: registryNameSchema,
              body: regenerateCredentialParametersSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<RegistryListCredentialsResult> =>
            client.registriesRegenerateCredential({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "replications_list",
      description: `Lists all the replications for the specified container registry from GET ${REGISTRY}/replications.`,
      method: "GET",
      path: `${REGISTRY}/replications`,
      operationId: "Replications_List",
      inputSchema: registrySchemaInput,
      handler: (input) =>
        run(
          registrySchemaInput,
          input,
          async (parsed): Promise<ReplicationListResult> => client.replicationsList(registryPathParams(parsed))
        ),
    },
    {
      name: "replications_delete",
      description: `Deletes a replication from a container registry from DELETE ${REPLICATION}.`,
      method: "DELETE",
      path: REPLICATION,
      operationId: "Replications_Delete",
      inputSchema: replicationSchemaInput,
      handler: (input) =>
        run(
          replicationSchemaInput,
          input,
          async (parsed): Promise<void> => client.replicationsDelete(replicationPathParams(parsed))
        ),
    },
    {
      name: "replications_get",
      description: `Gets the properties of the specified replication from GET ${REPLICATION}.`,
      method: "GET",
      path: REPLICATION,
      operationId: "Replications_Get",
      inputSchema: replicationSchemaInput,
      handler: (input) =>
        run(
          replicationSchemaInput,
          input,
          async (parsed): Promise<Replication> => client.replicationsGet(replicationPathParams(parsed))
        ),
    },
    {
      name: "replications_update",
      description: `Updates a replication for a container registry with the specified parameters from PATCH ${REPLICATION}.`,
      method: "PATCH",
      path: REPLICATION,
      operationId: "Replications_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          registryName: registryNameSchema,
          replicationName: replicationNameSchema,
          body: replicationUpdateParametersSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              registryName: registryNameSchema,
              replicationName: replicationNameSchema,
              body: replicationUpdateParametersSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Replication> =>
            client.replicationsUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              replicationName: parsed.replicationName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "replications_create",
      description: `Creates a replication for a container registry with the specified parameters from PUT ${REPLICATION}.`,
      method: "PUT",
      path: REPLICATION,
      operationId: "Replications_Create",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          registryName: registryNameSchema,
          replicationName: replicationNameSchema,
          body: replicationSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              registryName: registryNameSchema,
              replicationName: replicationNameSchema,
              body: replicationSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Replication> =>
            client.replicationsCreate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              replicationName: parsed.replicationName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "webhooks_list",
      description: `Lists all the webhooks for the specified container registry from GET ${REGISTRY}/webhooks.`,
      method: "GET",
      path: `${REGISTRY}/webhooks`,
      operationId: "Webhooks_List",
      inputSchema: registrySchemaInput,
      handler: (input) =>
        run(
          registrySchemaInput,
          input,
          async (parsed): Promise<WebhookListResult> => client.webhooksList(registryPathParams(parsed))
        ),
    },
    {
      name: "webhooks_delete",
      description: `Deletes a webhook from a container registry from DELETE ${WEBHOOK}.`,
      method: "DELETE",
      path: WEBHOOK,
      operationId: "Webhooks_Delete",
      inputSchema: webhookSchemaInput,
      handler: (input) =>
        run(webhookSchemaInput, input, async (parsed): Promise<void> => client.webhooksDelete(webhookPathParams(parsed))),
    },
    {
      name: "webhooks_get",
      description: `Gets the properties of the specified webhook from GET ${WEBHOOK}.`,
      method: "GET",
      path: WEBHOOK,
      operationId: "Webhooks_Get",
      inputSchema: webhookSchemaInput,
      handler: (input) =>
        run(
          webhookSchemaInput,
          input,
          async (parsed): Promise<Webhook> => client.webhooksGet(webhookPathParams(parsed))
        ),
    },
    {
      name: "webhooks_update",
      description: `Updates a webhook with the specified parameters from PATCH ${WEBHOOK}.`,
      method: "PATCH",
      path: WEBHOOK,
      operationId: "Webhooks_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          registryName: registryNameSchema,
          webhookName: webhookNameSchema,
          body: webhookUpdateParametersSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              registryName: registryNameSchema,
              webhookName: webhookNameSchema,
              body: webhookUpdateParametersSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Webhook> =>
            client.webhooksUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              webhookName: parsed.webhookName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "webhooks_create",
      description: `Creates a webhook for a container registry with the specified parameters from PUT ${WEBHOOK}.`,
      method: "PUT",
      path: WEBHOOK,
      operationId: "Webhooks_Create",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          registryName: registryNameSchema,
          webhookName: webhookNameSchema,
          body: webhookCreateParametersSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              registryName: registryNameSchema,
              webhookName: webhookNameSchema,
              body: webhookCreateParametersSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Webhook> =>
            client.webhooksCreate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              registryName: parsed.registryName,
              webhookName: parsed.webhookName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "webhooks_get_callback_config",
      description: `Gets the configuration of service URI and custom headers for the webhook from POST ${WEBHOOK}/getCallbackConfig.`,
      method: "POST",
      path: `${WEBHOOK}/getCallbackConfig`,
      operationId: "Webhooks_GetCallbackConfig",
      inputSchema: webhookSchemaInput,
      handler: (input) =>
        run(
          webhookSchemaInput,
          input,
          async (parsed): Promise<CallbackConfig> => client.webhooksGetCallbackConfig(webhookPathParams(parsed))
        ),
    },
    {
      name: "webhooks_list_events",
      description: `Lists recent events for the specified webhook from POST ${WEBHOOK}/listEvents.`,
      method: "POST",
      path: `${WEBHOOK}/listEvents`,
      operationId: "Webhooks_ListEvents",
      inputSchema: webhookSchemaInput,
      handler: (input) =>
        run(
          webhookSchemaInput,
          input,
          async (parsed): Promise<EventListResult> => client.webhooksListEvents(webhookPathParams(parsed))
        ),
    },
    {
      name: "webhooks_ping",
      description: `Triggers a ping event to be sent to the webhook from POST ${WEBHOOK}/ping.`,
      method: "POST",
      path: `${WEBHOOK}/ping`,
      operationId: "Webhooks_Ping",
      inputSchema: webhookSchemaInput,
      handler: (input) =>
        run(
          webhookSchemaInput,
          input,
          async (parsed): Promise<EventInfo> => client.webhooksPing(webhookPathParams(parsed))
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
