/**
 * Semantic MCP server for AWS Systems Manager for SAP (API version 2018-05-10).
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SsmSapClient,
  type ApplicationCredential,
  type BackintConfig,
  type Filter,
  type JsonObject,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:(.+:){1,4}.+$/)
  .describe(
    "An Amazon Resource Name (ARN), for example arn:aws:ssm-sap:us-east-1:123456789012:HANA/DB-abc."
  );

const applicationIdSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/[\w\d]+/)
  .describe("The ID of the SAP application registered with AWS Systems Manager for SAP.");

const componentIdSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/[\w\d-]+/)
  .describe("The ID of the SAP component of an application.");

const databaseIdSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/.*[\w\d]+/)
  .describe("The ID of the SAP HANA database.");

const operationIdSchema = z
  .string()
  .regex(/^[{]?[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}[}]?$/)
  .describe("The UUID of an operation, with or without surrounding braces.");

const permissionActionSchema = z
  .enum(["RESTORE"])
  .describe("The permission action applied to the target database: RESTORE.");

const nextTokenSchema = z
  .string()
  .min(16)
  .max(1024)
  .describe("The token for the next page of results returned by a previous call.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("The maximum number of results to return with a single call, 1-50.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z+\-=._:/]+$/)
  .describe("A tag key. Keys starting with aws: are reserved.");

const tagValueSchema = z.string().min(1).max(256).describe("A tag value, 1-256 characters.");

const tagMapSchema = z
  .record(tagValueSchema)
  .refine((tags) => Object.keys(tags).every((key) => tagKeySchema.safeParse(key).success), {
    message: "Every tag key must be 1-128 valid tag characters",
  })
  .describe("A map of tag keys to tag values attached to a resource.");

const tagKeysSchema = z
  .array(tagKeySchema)
  .min(1)
  .describe("The tag keys to delete from the resource.");

const filterSchema = z
  .object({
    Name: z.string().min(1).max(32).describe("The name of the filter, case-sensitive."),
    Value: z.string().min(1).max(64).describe("The filter value, case-sensitive."),
    Operator: z
      .enum(["Equals", "GreaterThanOrEquals", "LessThanOrEquals"])
      .describe("The comparison operator applied to the filter."),
  })
  .describe("A specific result obtained by specifying the name, value, and operator.");

const filterListSchema = z
  .array(filterSchema)
  .min(1)
  .max(10)
  .describe("Up to 10 filters applied to a list operation.");

const instanceIdSchema = z
  .string()
  .regex(/^i-[\w\d]{8}$|^i-[\w\d]{17}$/)
  .describe("The Amazon EC2 instance ID, for example i-0123456789abcdef0.");

const credentialSchema = z
  .object({
    DatabaseName: z
      .string()
      .min(1)
      .max(100)
      .describe("The name of the SAP HANA database the credentials belong to."),
    CredentialType: z.enum(["ADMIN"]).describe("The type of the application credentials."),
    SecretId: z
      .string()
      .min(1)
      .max(100)
      .describe("The secret ID in AWS Secrets Manager holding the credentials."),
  })
  .describe("The credentials of your SAP application.");

const credentialListSchema = z
  .array(credentialSchema)
  .min(1)
  .max(20)
  .describe("Between 1 and 20 application credentials.");

const backintSchema = z
  .object({
    BackintMode: z.enum(["AWSBackup"]).describe("AWS service used for your database backup."),
    EnsureNoBackupInProcess: z
      .boolean()
      .describe("When true, the update waits until no backup is running."),
  })
  .describe("Configuration parameters for AWS Backint Agent for SAP HANA.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SsmSapClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SsmSapClient) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly invoke: (client: SsmSapClient, input: JsonObject) => Promise<unknown>;
}

let sharedClient: SsmSapClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SsmSapClient {
  if (sharedClient === null) {
    sharedClient = new SsmSapClient();
  }
  return sharedClient;
}

function asString(input: JsonObject, key: string): string | undefined {
  const value = input[key];
  return typeof value === "string" ? value : undefined;
}

function asNumber(input: JsonObject, key: string): number | undefined {
  const value = input[key];
  return typeof value === "number" ? value : undefined;
}

function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SsmSapClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as JsonObject;
      return spec.invoke(client ?? getSharedClient(), parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DeleteResourcePermission",
    description: "Removes permissions associated with the target database.",
    method: "POST",
    path: "/delete-resource-permission",
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("The ARN of the resource."),
      ActionType: permissionActionSchema
        .describe("Delete or restore the permissions on the target database.")
        .optional(),
      SourceResourceArn: arnSchema.describe("The ARN of the source resource.").optional(),
    }),
    invoke: (client, input) =>
      client.deleteResourcePermission({
        ResourceArn: String(input["ResourceArn"]),
        ActionType: input["ActionType"] as "RESTORE" | undefined,
        SourceResourceArn: asString(input, "SourceResourceArn"),
      }),
  }),
  defineTool({
    name: "DeregisterApplication",
    description:
      "Deregisters an SAP application with AWS Systems Manager for SAP without affecting the SAP workload on Amazon EC2.",
    method: "POST",
    path: "/deregister-application",
    inputSchema: z.object({ ApplicationId: applicationIdSchema }),
    invoke: (client, input) =>
      client.deregisterApplication({ ApplicationId: String(input["ApplicationId"]) }),
  }),
  defineTool({
    name: "GetApplication",
    description:
      "Gets an application registered with AWS Systems Manager for SAP together with its components.",
    method: "POST",
    path: "/get-application",
    inputSchema: z
      .object({
        ApplicationId: applicationIdSchema.optional(),
        ApplicationArn: arnSchema.describe("The ARN of the application.").optional(),
        AppRegistryArn: arnSchema.describe("The ARN of the application registry.").optional(),
      })
      .describe("Identify the application by ID, ARN or application registry ARN."),
    invoke: (client, input) =>
      client.getApplication({
        ApplicationId: asString(input, "ApplicationId"),
        ApplicationArn: asString(input, "ApplicationArn"),
        AppRegistryArn: asString(input, "AppRegistryArn"),
      }),
  }),
  defineTool({
    name: "GetComponent",
    description:
      "Gets the component of an application registered with AWS Systems Manager for SAP.",
    method: "POST",
    path: "/get-component",
    inputSchema: z.object({ ApplicationId: applicationIdSchema, ComponentId: componentIdSchema }),
    invoke: (client, input) =>
      client.getComponent({
        ApplicationId: String(input["ApplicationId"]),
        ComponentId: String(input["ComponentId"]),
      }),
  }),
  defineTool({
    name: "GetDatabase",
    description:
      "Gets the SAP HANA database of an application registered with AWS Systems Manager for SAP.",
    method: "POST",
    path: "/get-database",
    inputSchema: z
      .object({
        ApplicationId: applicationIdSchema.optional(),
        ComponentId: componentIdSchema.optional(),
        DatabaseId: databaseIdSchema.optional(),
        DatabaseArn: arnSchema.describe("The ARN of the database.").optional(),
      })
      .describe("Identify the database by application, component, database ID or ARN."),
    invoke: (client, input) =>
      client.getDatabase({
        ApplicationId: asString(input, "ApplicationId"),
        ComponentId: asString(input, "ComponentId"),
        DatabaseId: asString(input, "DatabaseId"),
        DatabaseArn: asString(input, "DatabaseArn"),
      }),
  }),
  defineTool({
    name: "GetOperation",
    description: "Gets the details of an operation by specifying the operation ID.",
    method: "POST",
    path: "/get-operation",
    inputSchema: z.object({ OperationId: operationIdSchema }),
    invoke: (client, input) =>
      client.getOperation({ OperationId: String(input["OperationId"]) }),
  }),
  defineTool({
    name: "GetResourcePermission",
    description: "Gets permissions associated with the target database.",
    method: "POST",
    path: "/get-resource-permission",
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("The ARN of the resource."),
      ActionType: permissionActionSchema.optional(),
    }),
    invoke: (client, input) =>
      client.getResourcePermission({
        ResourceArn: String(input["ResourceArn"]),
        ActionType: input["ActionType"] as "RESTORE" | undefined,
      }),
  }),
  defineTool({
    name: "ListApplications",
    description: "Lists all the applications registered with AWS Systems Manager for SAP.",
    method: "POST",
    path: "/list-applications",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    invoke: (client, input) =>
      client.listApplications({
        NextToken: asString(input, "NextToken"),
        MaxResults: asNumber(input, "MaxResults"),
      }),
  }),
  defineTool({
    name: "ListComponents",
    description: "Lists all the components registered with AWS Systems Manager for SAP.",
    method: "POST",
    path: "/list-components",
    inputSchema: z.object({
      ApplicationId: applicationIdSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    invoke: (client, input) =>
      client.listComponents({
        ApplicationId: asString(input, "ApplicationId"),
        NextToken: asString(input, "NextToken"),
        MaxResults: asNumber(input, "MaxResults"),
      }),
  }),
  defineTool({
    name: "ListDatabases",
    description:
      "Lists the SAP HANA databases of an application registered with AWS Systems Manager for SAP.",
    method: "POST",
    path: "/list-databases",
    inputSchema: z.object({
      ApplicationId: applicationIdSchema.optional(),
      ComponentId: componentIdSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    invoke: (client, input) =>
      client.listDatabases({
        ApplicationId: asString(input, "ApplicationId"),
        ComponentId: asString(input, "ComponentId"),
        NextToken: asString(input, "NextToken"),
        MaxResults: asNumber(input, "MaxResults"),
      }),
  }),
  defineTool({
    name: "ListOperations",
    description: "Lists the operations performed by AWS Systems Manager for SAP.",
    method: "POST",
    path: "/list-operations",
    inputSchema: z.object({
      ApplicationId: applicationIdSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Filters: filterListSchema.optional(),
    }),
    invoke: (client, input) =>
      client.listOperations({
        ApplicationId: String(input["ApplicationId"]),
        MaxResults: asNumber(input, "MaxResults"),
        NextToken: asString(input, "NextToken"),
        Filters: Array.isArray(input["Filters"]) ? (input["Filters"] as Filter[]) : undefined,
      }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description:
      "Lists all tags on an SAP HANA application and/or database registered with AWS Systems Manager for SAP.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema.describe("The ARN of the resource.") }),
    invoke: (client, input) => client.listTagsForResource(String(input["resourceArn"])),
  }),
  defineTool({
    name: "TagResource",
    description: "Creates a tag for a resource by specifying the ARN.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("The ARN of the resource."),
      tags: tagMapSchema,
    }),
    invoke: (client, input) =>
      client.tagResource(String(input["resourceArn"]), {
        tags: input["tags"] as Record<string, string>,
      }),
  }),
  defineTool({
    name: "PutResourcePermission",
    description: "Adds permissions to the target database.",
    method: "POST",
    path: "/put-resource-permission",
    inputSchema: z.object({
      ActionType: permissionActionSchema,
      SourceResourceArn: arnSchema.describe("The ARN of the source resource."),
      ResourceArn: arnSchema.describe("The ARN of the resource."),
    }),
    invoke: (client, input) =>
      client.putResourcePermission({
        ActionType: input["ActionType"] as "RESTORE",
        SourceResourceArn: String(input["SourceResourceArn"]),
        ResourceArn: String(input["ResourceArn"]),
      }),
  }),
  defineTool({
    name: "RegisterApplication",
    description:
      "Registers an SAP application running on Amazon EC2 with AWS Systems Manager for SAP.",
    method: "POST",
    path: "/register-application",
    inputSchema: z.object({
      ApplicationId: applicationIdSchema,
      ApplicationType: z.enum(["HANA"]).describe("The type of the application."),
      Instances: z
        .array(instanceIdSchema)
        .min(1)
        .max(1)
        .describe("The Amazon EC2 instance on which your SAP application is running."),
      SapInstanceNumber: z
        .string()
        .regex(/^[0-9]{2}$/)
        .describe("The two-digit SAP instance number.")
        .optional(),
      Sid: z
        .string()
        .regex(/^[A-Z][A-Z0-9]{2}$/)
        .describe("The three-character System ID of the application.")
        .optional(),
      Tags: tagMapSchema.optional(),
      Credentials: credentialListSchema,
    }),
    invoke: (client, input) =>
      client.registerApplication({
        ApplicationId: String(input["ApplicationId"]),
        ApplicationType: "HANA",
        Instances: input["Instances"] as string[],
        SapInstanceNumber: asString(input, "SapInstanceNumber"),
        Sid: asString(input, "Sid"),
        Tags:
          input["Tags"] !== null && typeof input["Tags"] === "object"
            ? (input["Tags"] as Record<string, string>)
            : undefined,
        Credentials: input["Credentials"] as ApplicationCredential[],
      }),
  }),
  defineTool({
    name: "StartApplicationRefresh",
    description: "Refreshes a registered application.",
    method: "POST",
    path: "/start-application-refresh",
    inputSchema: z.object({ ApplicationId: applicationIdSchema }),
    invoke: (client, input) =>
      client.startApplicationRefresh({ ApplicationId: String(input["ApplicationId"]) }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes the tags for a resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("The ARN of the resource."),
      tagKeys: tagKeysSchema,
    }),
    invoke: (client, input) =>
      client.untagResource(String(input["resourceArn"]), input["tagKeys"] as string[]),
  }),
  defineTool({
    name: "UpdateApplicationSettings",
    description:
      "Updates the settings of an application registered with AWS Systems Manager for SAP.",
    method: "POST",
    path: "/update-application-settings",
    inputSchema: z.object({
      ApplicationId: applicationIdSchema,
      CredentialsToAddOrUpdate: credentialListSchema.optional(),
      CredentialsToRemove: credentialListSchema.optional(),
      Backint: backintSchema.optional(),
    }),
    invoke: (client, input) =>
      client.updateApplicationSettings({
        ApplicationId: String(input["ApplicationId"]),
        CredentialsToAddOrUpdate:
          input["CredentialsToAddOrUpdate"] === undefined
            ? undefined
            : (input["CredentialsToAddOrUpdate"] as ApplicationCredential[]),
        CredentialsToRemove:
          input["CredentialsToRemove"] === undefined
            ? undefined
            : (input["CredentialsToRemove"] as ApplicationCredential[]),
        Backint:
          input["Backint"] === undefined ? undefined : (input["Backint"] as BackintConfig),
      }),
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
  client?: SsmSapClient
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
