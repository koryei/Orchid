import { z } from "zod";
import {
  ApiError,
  ProximityBeaconClient,
  type Beacon,
  type BeaconAttachment,
  type ClientOptions,
  type Namespace,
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

/** Semantic MCP server exposing every operation of the Proximity Beacon API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-proximitybeacon-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key identifying the project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations"),
  quotaUser: z.string().min(1).optional().describe("Opaque quota identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media uploads"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
};

const projectIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Google Developers Console project id; defaults to the calling project");

const beaconNameField = z
  .string()
  .min(1)
  .describe('Beacon resource name, e.g. "beacons/3!893737abc9"');

const advertisedIdSchema = z
  .object({
    id: z.string().min(1).optional().describe("Base64 encoded beacon identifier"),
    type: z
      .enum(["TYPE_UNSPECIFIED", "EDDYSTONE", "IBEACON", "ALTBEACON", "EDDYSTONE_EID"])
      .optional()
      .describe("Identifier type"),
  })
  .strict();

const ephemeralIdRegistrationSchema = z
  .object({
    beaconEcdhPublicKey: z.string().min(1).optional(),
    beaconIdentityKey: z.string().min(1).optional(),
    initialClockValue: z.string().min(1).optional(),
    initialEid: z.string().min(1).optional(),
    rotationPeriodExponent: z.number().int().min(0).optional(),
    serviceEcdhPublicKey: z.string().min(1).optional(),
  })
  .strict();

const beaconSchema = z
  .object({
    advertisedId: advertisedIdSchema.optional(),
    beaconName: z.string().min(1).optional(),
    description: z.string().max(140).optional(),
    ephemeralIdRegistration: ephemeralIdRegistrationSchema.optional(),
    expectedStability: z
      .enum(["STABILITY_UNSPECIFIED", "STABLE", "PORTABLE", "MOBILE", "ROVING"])
      .optional(),
    indoorLevel: z.object({ name: z.string().min(1).optional() }).strict().optional(),
    latLng: z
      .object({ latitude: z.number().min(-90).max(90).optional(), longitude: z.number().min(-180).max(180).optional() })
      .strict()
      .optional(),
    placeId: z.string().min(1).optional(),
    properties: z.record(z.string(), z.string()).optional(),
    provisioningKey: z.string().min(1).optional(),
    status: z.enum(["STATUS_UNSPECIFIED", "ACTIVE", "DECOMMISSIONED", "INACTIVE"]).optional(),
  })
  .strict();

const attachmentSchema = z
  .object({
    attachmentName: z.string().min(1).optional(),
    creationTimeMs: z.string().min(1).optional(),
    data: z.string().min(1).optional().describe("Base64 encoded attachment payload"),
    maxDistanceMeters: z.number().nonnegative().optional(),
    namespacedType: z.string().min(1).optional().describe("namespace/type of the attachment"),
  })
  .strict();

const namespaceSchema = z
  .object({
    namespaceName: z.string().min(1).optional(),
    servingVisibility: z.enum(["VISIBILITY_UNSPECIFIED", "UNLISTED", "PUBLIC"]).optional(),
  })
  .strict();

const observationSchema = z
  .object({
    advertisedId: advertisedIdSchema.optional(),
    telemetry: z.string().min(1).optional(),
    timestampMs: z.string().min(1).optional(),
  })
  .strict();

const getForObservedSchema = z
  .object({
    ...commonShape,
    body: z
      .object({
        namespacedTypes: z.array(z.string().min(1)).optional(),
        observations: z.array(observationSchema).min(1).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const beaconsListSchema = z
  .object({
    ...commonShape,
    pageSize: z.number().int().positive().optional().describe("Maximum number of records to return"),
    pageToken: z.string().min(1).optional().describe("Pagination token from a previous request"),
    projectId: projectIdField,
    q: z.string().min(1).optional().describe("Filter query string"),
  })
  .strict();

const beaconsRegisterSchema = z
  .object({ ...commonShape, projectId: projectIdField, body: beaconSchema.optional() })
  .strict();

const commonOnlySchema = z.object({ ...commonShape }).strict();

const namespacesListSchema = z.object({ ...commonShape, projectId: projectIdField }).strict();

const attachmentDeleteSchema = z
  .object({
    ...commonShape,
    attachmentName: z.string().min(1).describe("Attachment resource name"),
    projectId: projectIdField,
  })
  .strict();

const beaconNameSchema = z
  .object({ ...commonShape, beaconName: beaconNameField, projectId: projectIdField })
  .strict();

const beaconUpdateSchema = z
  .object({ ...commonShape, beaconName: beaconNameField, projectId: projectIdField, body: beaconSchema.optional() })
  .strict();

const attachmentsListSchema = z
  .object({
    ...commonShape,
    beaconName: beaconNameField,
    namespacedType: z.string().min(1).optional().describe("namespace/type filter, or */*"),
    projectId: projectIdField,
  })
  .strict();

const attachmentsCreateSchema = z
  .object({
    ...commonShape,
    beaconName: beaconNameField,
    projectId: projectIdField,
    body: attachmentSchema.optional(),
  })
  .strict();

const attachmentsBatchDeleteSchema = z
  .object({
    ...commonShape,
    beaconName: beaconNameField,
    namespacedType: z.string().min(1).optional(),
    projectId: projectIdField,
  })
  .strict();

const diagnosticsListSchema = z
  .object({
    ...commonShape,
    beaconName: beaconNameField,
    alertFilter: z.enum(["ALERT_UNSPECIFIED", "WRONG_LOCATION", "LOW_BATTERY", "LOW_ACTIVITY"]).optional(),
    pageSize: z.number().int().positive().optional(),
    pageToken: z.string().min(1).optional(),
    projectId: projectIdField,
  })
  .strict();

const namespaceUpdateSchema = z
  .object({
    ...commonShape,
    namespaceName: z.string().min(1).describe('Namespace resource name, e.g. "namespaces/abc"'),
    projectId: projectIdField,
    body: namespaceSchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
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
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ProximityBeaconClient): readonly McpTool[] {
  return [
    {
      name: "beaconinfo_getforobserved",
      description: "Given one or more beacon observations, returns beacon information and attachments accessible to your application.",
      method: "POST",
      path: "/v1beta1/beaconinfo:getforobserved",
      operationId: "proximitybeacon.beaconinfo.getforobserved",
      inputSchema: getForObservedSchema,
      handler: (input) =>
        run(getForObservedSchema, input, async (parsed) =>
          client.beaconinfoGetforobserved({ ...parsed, body: parsed.body })
        ),
    },
    {
      name: "beacons_list",
      description: "Searches the beacon registry for beacons matching the given search criteria.",
      method: "GET",
      path: "/v1beta1/beacons",
      operationId: "proximitybeacon.beacons.list",
      inputSchema: beaconsListSchema,
      handler: (input) => run(beaconsListSchema, input, async (parsed) => client.beaconsList(parsed)),
    },
    {
      name: "beacons_register",
      description: "Registers a previously unregistered beacon given its advertisedId.",
      method: "POST",
      path: "/v1beta1/beacons:register",
      operationId: "proximitybeacon.beacons.register",
      inputSchema: beaconsRegisterSchema,
      handler: (input) =>
        run(beaconsRegisterSchema, input, async (parsed) =>
          client.beaconsRegister({ ...parsed, body: parsed.body as Beacon | undefined })
        ),
    },
    {
      name: "get_eidparams",
      description: "Gets the current public key and parameters used for Eddystone-EID registration.",
      method: "GET",
      path: "/v1beta1/eidparams",
      operationId: "proximitybeacon.getEidparams",
      inputSchema: commonOnlySchema,
      handler: (input) => run(commonOnlySchema, input, async (parsed) => client.getEidparams(parsed)),
    },
    {
      name: "namespaces_list",
      description: "Lists all attachment namespaces owned by your Google Developers Console project.",
      method: "GET",
      path: "/v1beta1/namespaces",
      operationId: "proximitybeacon.namespaces.list",
      inputSchema: namespacesListSchema,
      handler: (input) => run(namespacesListSchema, input, async (parsed) => client.namespacesList(parsed)),
    },
    {
      name: "attachments_delete",
      description: "Deletes the specified attachment for the given beacon.",
      method: "DELETE",
      path: "/v1beta1/{attachmentName}",
      operationId: "proximitybeacon.beacons.attachments.delete",
      inputSchema: attachmentDeleteSchema,
      handler: (input) => run(attachmentDeleteSchema, input, async (parsed) => client.attachmentsDelete(parsed)),
    },
    {
      name: "beacons_delete",
      description: "Deletes the specified beacon including all diagnostics data and attachments.",
      method: "DELETE",
      path: "/v1beta1/{beaconName}",
      operationId: "proximitybeacon.beacons.delete",
      inputSchema: beaconNameSchema,
      handler: (input) => run(beaconNameSchema, input, async (parsed) => client.beaconsDelete(parsed)),
    },
    {
      name: "beacons_get",
      description: "Returns detailed information about the specified beacon.",
      method: "GET",
      path: "/v1beta1/{beaconName}",
      operationId: "proximitybeacon.beacons.get",
      inputSchema: beaconNameSchema,
      handler: (input) => run(beaconNameSchema, input, async (parsed) => client.beaconsGet(parsed)),
    },
    {
      name: "beacons_update",
      description: "Updates the information about the specified beacon (read, modify, write).",
      method: "PUT",
      path: "/v1beta1/{beaconName}",
      operationId: "proximitybeacon.beacons.update",
      inputSchema: beaconUpdateSchema,
      handler: (input) =>
        run(beaconUpdateSchema, input, async (parsed) =>
          client.beaconsUpdate({ ...parsed, body: parsed.body as Beacon | undefined })
        ),
    },
    {
      name: "attachments_list",
      description: "Returns the attachments for the specified beacon matching a namespaced-type pattern.",
      method: "GET",
      path: "/v1beta1/{beaconName}/attachments",
      operationId: "proximitybeacon.beacons.attachments.list",
      inputSchema: attachmentsListSchema,
      handler: (input) => run(attachmentsListSchema, input, async (parsed) => client.attachmentsList(parsed)),
    },
    {
      name: "attachments_create",
      description: "Associates the given attachment data with the specified beacon.",
      method: "POST",
      path: "/v1beta1/{beaconName}/attachments",
      operationId: "proximitybeacon.beacons.attachments.create",
      inputSchema: attachmentsCreateSchema,
      handler: (input) =>
        run(attachmentsCreateSchema, input, async (parsed) =>
          client.attachmentsCreate({ ...parsed, body: parsed.body as BeaconAttachment | undefined })
        ),
    },
    {
      name: "attachments_batchDelete",
      description: "Deletes multiple attachments on a given beacon permanently.",
      method: "POST",
      path: "/v1beta1/{beaconName}/attachments:batchDelete",
      operationId: "proximitybeacon.beacons.attachments.batchDelete",
      inputSchema: attachmentsBatchDeleteSchema,
      handler: (input) =>
        run(attachmentsBatchDeleteSchema, input, async (parsed) => client.attachmentsBatchDelete(parsed)),
    },
    {
      name: "diagnostics_list",
      description: "Lists the diagnostics for a single beacon, or for all project beacons using `beacons/-`.",
      method: "GET",
      path: "/v1beta1/{beaconName}/diagnostics",
      operationId: "proximitybeacon.beacons.diagnostics.list",
      inputSchema: diagnosticsListSchema,
      handler: (input) => run(diagnosticsListSchema, input, async (parsed) => client.diagnosticsList(parsed)),
    },
    {
      name: "beacons_activate",
      description: "Activates a beacon so it returns information via beaconinfo.getforobserved.",
      method: "POST",
      path: "/v1beta1/{beaconName}:activate",
      operationId: "proximitybeacon.beacons.activate",
      inputSchema: beaconNameSchema,
      handler: (input) => run(beaconNameSchema, input, async (parsed) => client.beaconsActivate(parsed)),
    },
    {
      name: "beacons_deactivate",
      description: "Deactivates a beacon so it stops returning information.",
      method: "POST",
      path: "/v1beta1/{beaconName}:deactivate",
      operationId: "proximitybeacon.beacons.deactivate",
      inputSchema: beaconNameSchema,
      handler: (input) => run(beaconNameSchema, input, async (parsed) => client.beaconsDeactivate(parsed)),
    },
    {
      name: "beacons_decommission",
      description: "Permanently decommissions the specified beacon.",
      method: "POST",
      path: "/v1beta1/{beaconName}:decommission",
      operationId: "proximitybeacon.beacons.decommission",
      inputSchema: beaconNameSchema,
      handler: (input) => run(beaconNameSchema, input, async (parsed) => client.beaconsDecommission(parsed)),
    },
    {
      name: "namespaces_update",
      description: "Updates the information about the specified namespace (visibility only).",
      method: "PUT",
      path: "/v1beta1/{namespaceName}",
      operationId: "proximitybeacon.namespaces.update",
      inputSchema: namespaceUpdateSchema,
      handler: (input) =>
        run(namespaceUpdateSchema, input, async (parsed) =>
          client.namespacesUpdate({ ...parsed, body: parsed.body as Namespace | undefined })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ProximityBeaconClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ProximityBeaconClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ProximityBeaconClient());

export type { ClientOptions };
