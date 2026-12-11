import { z } from "zod";
import { ApiError, ChimeVoiceClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Chime SDK Voice API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-chime-sdk-voice-2022-08-03-openapi";
const SERVER_VERSION = "2022-08-03";

const idSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/\S/)
  .describe("Amazon Chime SDK resource identifier");

const e164Schema = z
  .string()
  .regex(/^\+?[1-9]\d{1,14}$/)
  .describe("Phone number in E.164 format");

const arnSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^arn[/:\-_.a-zA-Z0-9]+$/)
  .describe("Amazon Resource Name of the target resource");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key"),
    Value: z.string().min(1).max(256).describe("Tag value"),
  })
  .strict();

const tagsSchema = z.array(tagSchema).min(1).max(50).describe("Tags assigned to the resource");

const nameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/[a-zA-Z0-9 _.-]+/)
  .describe("Resource name");

const metadataSchema = z.string().min(0).max(1024).describe("Metadata, at most 1KB of UTF-8");

const productTypeSchema = z
  .enum(["VoiceConnector", "SipMediaApplicationDialIn"])
  .describe("The phone number product type");

const capabilitySchema = z.enum(["Voice", "SMS"]).describe("Capability of a proxy session");

const paginationShape = {
  maxResults: z.number().int().min(1).max(100).optional().describe("Maximum number of items to return"),
  nextToken: z.string().max(65535).optional().describe("Token from a previous response"),
  MaxResults: z.string().optional().describe("Pagination limit"),
  NextToken: z.string().optional().describe("Pagination token"),
};

const geoMatchParamsSchema = z
  .object({
    Country: z.string().regex(/^$|^[A-Z]{2,2}$/).describe("The country"),
    AreaCode: z.string().regex(/^$|^[0-9]{3,3}$/).describe("The area code"),
  })
  .strict();

const sipMediaApplicationEndpointSchema = z
  .object({ LambdaArn: arnSchema.optional() })
  .strict()
  .describe("An endpoint assigned to a SIP media application");

const sipRuleTargetApplicationSchema = z
  .object({
    SipMediaApplicationId: idSchema.optional(),
    Priority: z.number().int().min(1).optional(),
    AwsRegion: z.string().optional(),
  })
  .strict();

const voiceConnectorItemSchema = z
  .object({ VoiceConnectorId: idSchema, Priority: z.number().int().min(1).max(99) })
  .strict();

const phoneNumberId = { phoneNumberId: idSchema };
const voiceConnectorId = { voiceConnectorId: idSchema };
const voiceConnectorGroupId = { voiceConnectorGroupId: idSchema };
const sipMediaApplicationId = { sipMediaApplicationId: idSchema };
const sipRuleId = { sipRuleId: idSchema };
const proxySessionPath = { ...voiceConnectorId, proxySessionId: idSchema };
const voiceProfileId = { VoiceProfileId: idSchema };
const voiceProfileDomainId = { VoiceProfileDomainId: idSchema };
const terminationCredentialsPath = { ...voiceConnectorId, operation: z.literal("delete").optional() };

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function define<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
        );
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ChimeVoiceClient): readonly McpTool[] {
  return [
    define({
      name: "associate_phone_numbers_with_voice_connector",
      description: "Associate phone numbers with a Voice Connector (POST /voice-connectors/{voiceConnectorId}).",
      method: "POST",
      path: "/voice-connectors/{voiceConnectorId}#operation=associate-phone-numbers",
      operationId: "AssociatePhoneNumbersWithVoiceConnector",
      schema: z
        .object({
          ...voiceConnectorId,
          E164PhoneNumbers: z.array(e164Schema),
          ForceAssociate: z.boolean().optional(),
        })
        .strict(),
      execute: (p) => client.associatePhoneNumbersWithVoiceConnector(p),
    }),
    define({
      name: "associate_phone_numbers_with_voice_connector_group",
      description: "Associate phone numbers with a Voice Connector group (POST /voice-connector-groups/{voiceConnectorGroupId}).",
      method: "POST",
      path: "/voice-connector-groups/{voiceConnectorGroupId}#operation=associate-phone-numbers",
      operationId: "AssociatePhoneNumbersWithVoiceConnectorGroup",
      schema: z
        .object({
          ...voiceConnectorGroupId,
          E164PhoneNumbers: z.array(e164Schema),
          ForceAssociate: z.boolean().optional(),
        })
        .strict(),
      execute: (p) => client.associatePhoneNumbersWithVoiceConnectorGroup(p),
    }),
    define({
      name: "batch_delete_phone_number",
      description: "Move phone numbers into the deletion queue (POST /phone-numbers?operation=batch-delete).",
      method: "POST",
      path: "/phone-numbers#operation=batch-delete",
      operationId: "BatchDeletePhoneNumber",
      schema: z.object({ PhoneNumberIds: z.array(idSchema).min(1) }).strict(),
      execute: (p) => client.batchDeletePhoneNumber(p),
    }),
    define({
      name: "batch_update_phone_number",
      description: "Update one or more phone numbers (POST /phone-numbers?operation=batch-update).",
      method: "POST",
      path: "/phone-numbers#operation=batch-update",
      operationId: "BatchUpdatePhoneNumber",
      schema: z
        .object({
          UpdatePhoneNumberRequestItems: z
            .array(
              z
                .object({
                  PhoneNumberId: idSchema,
                  ProductType: productTypeSchema.optional(),
                  CallingName: z.string().regex(/^$|^[a-zA-Z0-9 ]{2,15}$/).optional(),
                })
                .strict()
            )
            .min(1),
        })
        .strict(),
      execute: (p) => client.batchUpdatePhoneNumber(p),
    }),
    define({
      name: "create_phone_number_order",
      description: "Order phone numbers to be provisioned (POST /phone-number-orders).",
      method: "POST",
      path: "/phone-number-orders",
      operationId: "CreatePhoneNumberOrder",
      schema: z.object({ ProductType: productTypeSchema, E164PhoneNumbers: z.array(e164Schema) }).strict(),
      execute: (p) => client.createPhoneNumberOrder(p),
    }),
    define({
      name: "list_phone_number_orders",
      description: "List phone number orders of the account (GET /phone-number-orders).",
      method: "GET",
      path: "/phone-number-orders",
      operationId: "ListPhoneNumberOrders",
      schema: z.object(paginationShape).strict(),
      execute: (p) => client.listPhoneNumberOrders(p),
    }),
    define({
      name: "create_proxy_session",
      description: "Create a proxy session for a Voice Connector (POST /voice-connectors/{voiceConnectorId}/proxy-sessions).",
      method: "POST",
      path: "/voice-connectors/{voiceConnectorId}/proxy-sessions",
      operationId: "CreateProxySession",
      schema: z
        .object({
          ...voiceConnectorId,
          ParticipantPhoneNumbers: z.array(e164Schema).length(2),
          Capabilities: z.array(capabilitySchema),
          Name: z.string().regex(/^$|^[a-zA-Z0-9 ]{0,30}$/).optional(),
          ExpiryMinutes: z.number().int().min(1).optional(),
          NumberSelectionBehavior: z.enum(["PreferSticky", "AvoidSticky"]).optional(),
          GeoMatchLevel: z.enum(["Country", "AreaCode"]).optional(),
          GeoMatchParams: geoMatchParamsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.createProxySession(p),
    }),
    define({
      name: "list_proxy_sessions",
      description: "List proxy sessions of a Voice Connector (GET /voice-connectors/{voiceConnectorId}/proxy-sessions).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}/proxy-sessions",
      operationId: "ListProxySessions",
      schema: z
        .object({
          ...voiceConnectorId,
          status: z.enum(["Open", "InProgress", "Closed"]).optional(),
          ...paginationShape,
        })
        .strict(),
      execute: (p) => client.listProxySessions(p),
    }),
    define({
      name: "create_sip_media_application",
      description: "Create a SIP media application (POST /sip-media-applications).",
      method: "POST",
      path: "/sip-media-applications",
      operationId: "CreateSipMediaApplication",
      schema: z
        .object({
          AwsRegion: z.string().min(1),
          Name: nameSchema,
          Endpoints: z.array(sipMediaApplicationEndpointSchema).length(1),
          Tags: tagsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.createSipMediaApplication(p),
    }),
    define({
      name: "list_sip_media_applications",
      description: "List SIP media applications (GET /sip-media-applications).",
      method: "GET",
      path: "/sip-media-applications",
      operationId: "ListSipMediaApplications",
      schema: z.object(paginationShape).strict(),
      execute: (p) => client.listSipMediaApplications(p),
    }),
    define({
      name: "create_sip_media_application_call",
      description: "Place an outbound call via a SIP media application (POST /sip-media-applications/{sipMediaApplicationId}/calls).",
      method: "POST",
      path: "/sip-media-applications/{sipMediaApplicationId}/calls",
      operationId: "CreateSipMediaApplicationCall",
      schema: z
        .object({
          ...sipMediaApplicationId,
          FromPhoneNumber: e164Schema,
          ToPhoneNumber: e164Schema,
          SipHeaders: z.record(z.string()).optional(),
          ArgumentsMap: z.record(z.string()).optional(),
        })
        .strict(),
      execute: (p) => client.createSipMediaApplicationCall(p),
    }),
    define({
      name: "create_sip_rule",
      description: "Create a SIP rule (POST /sip-rules).",
      method: "POST",
      path: "/sip-rules",
      operationId: "CreateSipRule",
      schema: z
        .object({
          Name: nameSchema,
          TriggerType: z.enum(["ToPhoneNumber", "RequestUriHostname"]),
          TriggerValue: z.string().regex(/\S/),
          Disabled: z.boolean().optional(),
          TargetApplications: z.array(sipRuleTargetApplicationSchema).min(1).max(25).optional(),
        })
        .strict(),
      execute: (p) => client.createSipRule(p),
    }),
    define({
      name: "list_sip_rules",
      description: "List SIP rules (GET /sip-rules).",
      method: "GET",
      path: "/sip-rules",
      operationId: "ListSipRules",
      schema: z.object({ sipMediaApplication: idSchema.optional(), ...paginationShape }).strict(),
      execute: (p) => client.listSipRules(p),
    }),
    define({
      name: "create_voice_connector",
      description: "Create a Voice Connector (POST /voice-connectors).",
      method: "POST",
      path: "/voice-connectors",
      operationId: "CreateVoiceConnector",
      schema: z
        .object({
          Name: nameSchema,
          RequireEncryption: z.boolean(),
          AwsRegion: z
            .enum([
              "us-east-1",
              "us-west-2",
              "ca-central-1",
              "eu-central-1",
              "eu-west-1",
              "eu-west-2",
              "ap-northeast-2",
              "ap-northeast-1",
              "ap-southeast-1",
              "ap-southeast-2",
            ])
            .optional(),
          Tags: tagsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.createVoiceConnector(p),
    }),
    define({
      name: "list_voice_connectors",
      description: "List Voice Connectors (GET /voice-connectors).",
      method: "GET",
      path: "/voice-connectors",
      operationId: "ListVoiceConnectors",
      schema: z.object(paginationShape).strict(),
      execute: (p) => client.listVoiceConnectors(p),
    }),
    define({
      name: "create_voice_connector_group",
      description: "Create a Voice Connector group (POST /voice-connector-groups).",
      method: "POST",
      path: "/voice-connector-groups",
      operationId: "CreateVoiceConnectorGroup",
      schema: z
        .object({ Name: nameSchema, VoiceConnectorItems: z.array(voiceConnectorItemSchema).optional() })
        .strict(),
      execute: (p) => client.createVoiceConnectorGroup(p),
    }),
    define({
      name: "list_voice_connector_groups",
      description: "List Voice Connector groups (GET /voice-connector-groups).",
      method: "GET",
      path: "/voice-connector-groups",
      operationId: "ListVoiceConnectorGroups",
      schema: z.object(paginationShape).strict(),
      execute: (p) => client.listVoiceConnectorGroups(p),
    }),
    define({
      name: "create_voice_profile",
      description: "Create a voice profile from a speaker search task (POST /voice-profiles).",
      method: "POST",
      path: "/voice-profiles",
      operationId: "CreateVoiceProfile",
      schema: z.object({ SpeakerSearchTaskId: idSchema }).strict(),
      execute: (p) => client.createVoiceProfile(p),
    }),
    define({
      name: "create_voice_profile_domain",
      description: "Create a voice profile domain (POST /voice-profile-domains).",
      method: "POST",
      path: "/voice-profile-domains",
      operationId: "CreateVoiceProfileDomain",
      schema: z
        .object({
          Name: nameSchema,
          ServerSideEncryptionConfiguration: z.object({ KmsKeyArn: arnSchema.optional() }).strict(),
          Description: metadataSchema.optional(),
          ClientRequestToken: z.string().regex(/^[-_a-zA-Z0-9]*$/).optional(),
          Tags: tagsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.createVoiceProfileDomain(p),
    }),
    define({
      name: "list_voice_profile_domains",
      description: "List voice profile domains (GET /voice-profile-domains).",
      method: "GET",
      path: "/voice-profile-domains",
      operationId: "ListVoiceProfileDomains",
      schema: z.object(paginationShape).strict(),
      execute: (p) => client.listVoiceProfileDomains(p),
    }),
    define({
      name: "delete_phone_number",
      description: "Move a phone number into the deletion queue (DELETE /phone-numbers/{phoneNumberId}).",
      method: "DELETE",
      path: "/phone-numbers/{phoneNumberId}",
      operationId: "DeletePhoneNumber",
      schema: z.object(phoneNumberId).strict(),
      execute: (p) => client.deletePhoneNumber(p),
    }),
    define({
      name: "get_phone_number",
      description: "Retrieve details of a phone number (GET /phone-numbers/{phoneNumberId}).",
      method: "GET",
      path: "/phone-numbers/{phoneNumberId}",
      operationId: "GetPhoneNumber",
      schema: z.object(phoneNumberId).strict(),
      execute: (p) => client.getPhoneNumber(p),
    }),
    define({
      name: "update_phone_number",
      description: "Update phone number details (POST /phone-numbers/{phoneNumberId}).",
      method: "POST",
      path: "/phone-numbers/{phoneNumberId}",
      operationId: "UpdatePhoneNumber",
      schema: z
        .object({
          ...phoneNumberId,
          ProductType: productTypeSchema.optional(),
          CallingName: z.string().regex(/^$|^[a-zA-Z0-9 ]{2,15}$/).optional(),
        })
        .strict(),
      execute: (p) => client.updatePhoneNumber(p),
    }),
    define({
      name: "delete_proxy_session",
      description: "Delete a proxy session (DELETE /voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}).",
      method: "DELETE",
      path: "/voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}",
      operationId: "DeleteProxySession",
      schema: z.object(proxySessionPath).strict(),
      execute: (p) => client.deleteProxySession(p),
    }),
    define({
      name: "get_proxy_session",
      description: "Retrieve a proxy session (GET /voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}",
      operationId: "GetProxySession",
      schema: z.object(proxySessionPath).strict(),
      execute: (p) => client.getProxySession(p),
    }),
    define({
      name: "update_proxy_session",
      description: "Update a proxy session (POST /voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}).",
      method: "POST",
      path: "/voice-connectors/{voiceConnectorId}/proxy-sessions/{proxySessionId}",
      operationId: "UpdateProxySession",
      schema: z
        .object({ ...proxySessionPath, Capabilities: z.array(capabilitySchema), ExpiryMinutes: z.number().int().min(1).optional() })
        .strict(),
      execute: (p) => client.updateProxySession(p),
    }),
    define({
      name: "delete_sip_media_application",
      description: "Delete a SIP media application (DELETE /sip-media-applications/{sipMediaApplicationId}).",
      method: "DELETE",
      path: "/sip-media-applications/{sipMediaApplicationId}",
      operationId: "DeleteSipMediaApplication",
      schema: z.object(sipMediaApplicationId).strict(),
      execute: (p) => client.deleteSipMediaApplication(p),
    }),
    define({
      name: "get_sip_media_application",
      description: "Retrieve a SIP media application (GET /sip-media-applications/{sipMediaApplicationId}).",
      method: "GET",
      path: "/sip-media-applications/{sipMediaApplicationId}",
      operationId: "GetSipMediaApplication",
      schema: z.object(sipMediaApplicationId).strict(),
      execute: (p) => client.getSipMediaApplication(p),
    }),
    define({
      name: "update_sip_media_application",
      description: "Update a SIP media application (PUT /sip-media-applications/{sipMediaApplicationId}).",
      method: "PUT",
      path: "/sip-media-applications/{sipMediaApplicationId}",
      operationId: "UpdateSipMediaApplication",
      schema: z
        .object({
          ...sipMediaApplicationId,
          Name: nameSchema.optional(),
          Endpoints: z.array(sipMediaApplicationEndpointSchema).length(1).optional(),
        })
        .strict(),
      execute: (p) => client.updateSipMediaApplication(p),
    }),
    define({
      name: "delete_sip_rule",
      description: "Delete a SIP rule (DELETE /sip-rules/{sipRuleId}).",
      method: "DELETE",
      path: "/sip-rules/{sipRuleId}",
      operationId: "DeleteSipRule",
      schema: z.object(sipRuleId).strict(),
      execute: (p) => client.deleteSipRule(p),
    }),
    define({
      name: "get_sip_rule",
      description: "Retrieve a SIP rule (GET /sip-rules/{sipRuleId}).",
      method: "GET",
      path: "/sip-rules/{sipRuleId}",
      operationId: "GetSipRule",
      schema: z.object(sipRuleId).strict(),
      execute: (p) => client.getSipRule(p),
    }),
    define({
      name: "update_sip_rule",
      description: "Update a SIP rule (PUT /sip-rules/{sipRuleId}).",
      method: "PUT",
      path: "/sip-rules/{sipRuleId}",
      operationId: "UpdateSipRule",
      schema: z
        .object({
          ...sipRuleId,
          Name: nameSchema,
          Disabled: z.boolean().optional(),
          TargetApplications: z.array(sipRuleTargetApplicationSchema).min(1).max(25).optional(),
        })
        .strict(),
      execute: (p) => client.updateSipRule(p),
    }),
    define({
      name: "delete_voice_connector",
      description: "Delete a Voice Connector (DELETE /voice-connectors/{voiceConnectorId}).",
      method: "DELETE",
      path: "/voice-connectors/{voiceConnectorId}",
      operationId: "DeleteVoiceConnector",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.deleteVoiceConnector(p),
    }),
    define({
      name: "get_voice_connector",
      description: "Retrieve a Voice Connector (GET /voice-connectors/{voiceConnectorId}).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}",
      operationId: "GetVoiceConnector",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.getVoiceConnector(p),
    }),
    define({
      name: "update_voice_connector",
      description: "Update a Voice Connector (PUT /voice-connectors/{voiceConnectorId}).",
      method: "PUT",
      path: "/voice-connectors/{voiceConnectorId}",
      operationId: "UpdateVoiceConnector",
      schema: z.object({ ...voiceConnectorId, Name: nameSchema, RequireEncryption: z.boolean() }).strict(),
      execute: (p) => client.updateVoiceConnector(p),
    }),
    define({
      name: "delete_voice_connector_emergency_calling_configuration",
      description:
        "Delete emergency calling configuration (DELETE /voice-connectors/{voiceConnectorId}/emergency-calling-configuration).",
      method: "DELETE",
      path: "/voice-connectors/{voiceConnectorId}/emergency-calling-configuration",
      operationId: "DeleteVoiceConnectorEmergencyCallingConfiguration",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.deleteVoiceConnectorEmergencyCallingConfiguration(p),
    }),
    define({
      name: "get_voice_connector_emergency_calling_configuration",
      description:
        "Retrieve emergency calling configuration (GET /voice-connectors/{voiceConnectorId}/emergency-calling-configuration).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}/emergency-calling-configuration",
      operationId: "GetVoiceConnectorEmergencyCallingConfiguration",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.getVoiceConnectorEmergencyCallingConfiguration(p),
    }),
    define({
      name: "put_voice_connector_emergency_calling_configuration",
      description:
        "Update emergency calling configuration (PUT /voice-connectors/{voiceConnectorId}/emergency-calling-configuration).",
      method: "PUT",
      path: "/voice-connectors/{voiceConnectorId}/emergency-calling-configuration",
      operationId: "PutVoiceConnectorEmergencyCallingConfiguration",
      schema: z
        .object({
          ...voiceConnectorId,
          EmergencyCallingConfiguration: z
            .object({
              DNIS: z
                .array(
                  z
                    .object({
                      PhoneNumber: e164Schema.optional(),
                      CallingCountry: z.string().optional(),
                      TestPhoneNumber: e164Schema.optional(),
                    })
                    .strict()
                )
                .optional(),
            })
            .strict(),
        })
        .strict(),
      execute: (p) => client.putVoiceConnectorEmergencyCallingConfiguration(p),
    }),
    define({
      name: "delete_voice_connector_group",
      description: "Delete a Voice Connector group (DELETE /voice-connector-groups/{voiceConnectorGroupId}).",
      method: "DELETE",
      path: "/voice-connector-groups/{voiceConnectorGroupId}",
      operationId: "DeleteVoiceConnectorGroup",
      schema: z.object(voiceConnectorGroupId).strict(),
      execute: (p) => client.deleteVoiceConnectorGroup(p),
    }),
    define({
      name: "get_voice_connector_group",
      description: "Retrieve a Voice Connector group (GET /voice-connector-groups/{voiceConnectorGroupId}).",
      method: "GET",
      path: "/voice-connector-groups/{voiceConnectorGroupId}",
      operationId: "GetVoiceConnectorGroup",
      schema: z.object(voiceConnectorGroupId).strict(),
      execute: (p) => client.getVoiceConnectorGroup(p),
    }),
    define({
      name: "update_voice_connector_group",
      description: "Update a Voice Connector group (PUT /voice-connector-groups/{voiceConnectorGroupId}).",
      method: "PUT",
      path: "/voice-connector-groups/{voiceConnectorGroupId}",
      operationId: "UpdateVoiceConnectorGroup",
      schema: z
        .object({
          ...voiceConnectorGroupId,
          Name: nameSchema,
          VoiceConnectorItems: z.array(voiceConnectorItemSchema),
        })
        .strict(),
      execute: (p) => client.updateVoiceConnectorGroup(p),
    }),
    define({
      name: "delete_voice_connector_origination",
      description: "Delete origination settings (DELETE /voice-connectors/{voiceConnectorId}/origination).",
      method: "DELETE",
      path: "/voice-connectors/{voiceConnectorId}/origination",
      operationId: "DeleteVoiceConnectorOrigination",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.deleteVoiceConnectorOrigination(p),
    }),
    define({
      name: "get_voice_connector_origination",
      description: "Retrieve origination settings (GET /voice-connectors/{voiceConnectorId}/origination).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}/origination",
      operationId: "GetVoiceConnectorOrigination",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.getVoiceConnectorOrigination(p),
    }),
    define({
      name: "put_voice_connector_origination",
      description: "Update origination settings (PUT /voice-connectors/{voiceConnectorId}/origination).",
      method: "PUT",
      path: "/voice-connectors/{voiceConnectorId}/origination",
      operationId: "PutVoiceConnectorOrigination",
      schema: z
        .object({
          ...voiceConnectorId,
          Origination: z
            .object({
              Routes: z
                .array(
                  z
                    .object({
                      Host: z.string().optional(),
                      Port: z.number().int().min(0).max(65535).optional(),
                      Protocol: z.enum(["TCP", "UDP"]).optional(),
                      Priority: z.number().int().min(1).max(100).optional(),
                      Weight: z.number().int().min(1).max(100).optional(),
                    })
                    .strict()
                )
                .optional(),
              Disabled: z.boolean().optional(),
            })
            .strict(),
        })
        .strict(),
      execute: (p) => client.putVoiceConnectorOrigination(p),
    }),
    define({
      name: "delete_voice_connector_proxy",
      description: "Delete the proxy configuration (DELETE /voice-connectors/{voiceConnectorId}/programmable-numbers/proxy).",
      method: "DELETE",
      path: "/voice-connectors/{voiceConnectorId}/programmable-numbers/proxy",
      operationId: "DeleteVoiceConnectorProxy",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.deleteVoiceConnectorProxy(p),
    }),
    define({
      name: "get_voice_connector_proxy",
      description: "Retrieve the proxy configuration (GET /voice-connectors/{voiceConnectorId}/programmable-numbers/proxy).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}/programmable-numbers/proxy",
      operationId: "GetVoiceConnectorProxy",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.getVoiceConnectorProxy(p),
    }),
    define({
      name: "put_voice_connector_proxy",
      description: "Set the proxy configuration (PUT /voice-connectors/{voiceConnectorId}/programmable-numbers/proxy).",
      method: "PUT",
      path: "/voice-connectors/{voiceConnectorId}/programmable-numbers/proxy",
      operationId: "PutVoiceConnectorProxy",
      schema: z
        .object({
          ...voiceConnectorId,
          DefaultSessionExpiryMinutes: z.number().int(),
          PhoneNumberPoolCountries: z.array(z.string().regex(/^$|^[A-Z]{2,2}$/)).min(1).max(100),
          FallBackPhoneNumber: e164Schema.optional(),
          Disabled: z.boolean().optional(),
        })
        .strict(),
      execute: (p) => client.putVoiceConnectorProxy(p),
    }),
    define({
      name: "delete_voice_connector_streaming_configuration",
      description:
        "Delete streaming configuration (DELETE /voice-connectors/{voiceConnectorId}/streaming-configuration).",
      method: "DELETE",
      path: "/voice-connectors/{voiceConnectorId}/streaming-configuration",
      operationId: "DeleteVoiceConnectorStreamingConfiguration",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.deleteVoiceConnectorStreamingConfiguration(p),
    }),
    define({
      name: "get_voice_connector_streaming_configuration",
      description: "Retrieve streaming configuration (GET /voice-connectors/{voiceConnectorId}/streaming-configuration).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}/streaming-configuration",
      operationId: "GetVoiceConnectorStreamingConfiguration",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.getVoiceConnectorStreamingConfiguration(p),
    }),
    define({
      name: "put_voice_connector_streaming_configuration",
      description: "Update streaming configuration (PUT /voice-connectors/{voiceConnectorId}/streaming-configuration).",
      method: "PUT",
      path: "/voice-connectors/{voiceConnectorId}/streaming-configuration",
      operationId: "PutVoiceConnectorStreamingConfiguration",
      schema: z
        .object({
          ...voiceConnectorId,
          StreamingConfiguration: z
            .object({
              DataRetentionInHours: z.number().int().min(0).optional(),
              Disabled: z.boolean().optional(),
              StreamingNotificationTargets: z
                .array(z.object({ NotificationTarget: z.enum(["EventBridge", "SNS", "SQS"]) }).strict())
                .min(1)
                .max(3)
                .optional(),
              MediaInsightsConfiguration: z
                .object({ Disabled: z.boolean().optional(), ConfigurationArn: arnSchema.optional() })
                .strict()
                .optional(),
            })
            .strict(),
        })
        .strict(),
      execute: (p) => client.putVoiceConnectorStreamingConfiguration(p),
    }),
    define({
      name: "delete_voice_connector_termination",
      description: "Delete termination settings (DELETE /voice-connectors/{voiceConnectorId}/termination).",
      method: "DELETE",
      path: "/voice-connectors/{voiceConnectorId}/termination",
      operationId: "DeleteVoiceConnectorTermination",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.deleteVoiceConnectorTermination(p),
    }),
    define({
      name: "get_voice_connector_termination",
      description: "Retrieve termination settings (GET /voice-connectors/{voiceConnectorId}/termination).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}/termination",
      operationId: "GetVoiceConnectorTermination",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.getVoiceConnectorTermination(p),
    }),
    define({
      name: "put_voice_connector_termination",
      description: "Update termination settings (PUT /voice-connectors/{voiceConnectorId}/termination).",
      method: "PUT",
      path: "/voice-connectors/{voiceConnectorId}/termination",
      operationId: "PutVoiceConnectorTermination",
      schema: z
        .object({
          ...voiceConnectorId,
          Termination: z
            .object({
              CpsLimit: z.number().int().min(1).optional(),
              DefaultPhoneNumber: e164Schema.optional(),
              CallingRegions: z.array(z.string()).optional(),
              CidrAllowedList: z.array(z.string()).optional(),
              Disabled: z.boolean().optional(),
            })
            .strict(),
        })
        .strict(),
      execute: (p) => client.putVoiceConnectorTermination(p),
    }),
    define({
      name: "delete_voice_connector_termination_credentials",
      description:
        "Delete SIP credentials (POST /voice-connectors/{voiceConnectorId}/termination/credentials?operation=delete).",
      method: "POST",
      path: "/voice-connectors/{voiceConnectorId}/termination/credentials#operation=delete",
      operationId: "DeleteVoiceConnectorTerminationCredentials",
      schema: z.object({ ...terminationCredentialsPath, Usernames: z.array(z.string()) }).strict(),
      execute: (p) => client.deleteVoiceConnectorTerminationCredentials(p),
    }),
    define({
      name: "delete_voice_profile",
      description: "Delete a voice profile (DELETE /voice-profiles/{VoiceProfileId}).",
      method: "DELETE",
      path: "/voice-profiles/{VoiceProfileId}",
      operationId: "DeleteVoiceProfile",
      schema: z.object(voiceProfileId).strict(),
      execute: (p) => client.deleteVoiceProfile(p),
    }),
    define({
      name: "get_voice_profile",
      description: "Retrieve a voice profile (GET /voice-profiles/{VoiceProfileId}).",
      method: "GET",
      path: "/voice-profiles/{VoiceProfileId}",
      operationId: "GetVoiceProfile",
      schema: z.object(voiceProfileId).strict(),
      execute: (p) => client.getVoiceProfile(p),
    }),
    define({
      name: "update_voice_profile",
      description: "Update a voice profile's voice print (PUT /voice-profiles/{VoiceProfileId}).",
      method: "PUT",
      path: "/voice-profiles/{VoiceProfileId}",
      operationId: "UpdateVoiceProfile",
      schema: z.object({ ...voiceProfileId, SpeakerSearchTaskId: idSchema }).strict(),
      execute: (p) => client.updateVoiceProfile(p),
    }),
    define({
      name: "delete_voice_profile_domain",
      description: "Delete a voice profile domain (DELETE /voice-profile-domains/{VoiceProfileDomainId}).",
      method: "DELETE",
      path: "/voice-profile-domains/{VoiceProfileDomainId}",
      operationId: "DeleteVoiceProfileDomain",
      schema: z.object(voiceProfileDomainId).strict(),
      execute: (p) => client.deleteVoiceProfileDomain(p),
    }),
    define({
      name: "get_voice_profile_domain",
      description: "Retrieve a voice profile domain (GET /voice-profile-domains/{VoiceProfileDomainId}).",
      method: "GET",
      path: "/voice-profile-domains/{VoiceProfileDomainId}",
      operationId: "GetVoiceProfileDomain",
      schema: z.object(voiceProfileDomainId).strict(),
      execute: (p) => client.getVoiceProfileDomain(p),
    }),
    define({
      name: "update_voice_profile_domain",
      description: "Update a voice profile domain (PUT /voice-profile-domains/{VoiceProfileDomainId}).",
      method: "PUT",
      path: "/voice-profile-domains/{VoiceProfileDomainId}",
      operationId: "UpdateVoiceProfileDomain",
      schema: z
        .object({ ...voiceProfileDomainId, Name: nameSchema.optional(), Description: metadataSchema.optional() })
        .strict(),
      execute: (p) => client.updateVoiceProfileDomain(p),
    }),
    define({
      name: "disassociate_phone_numbers_from_voice_connector",
      description:
        "Disassociate phone numbers from a Voice Connector (POST /voice-connectors/{voiceConnectorId}?operation=disassociate-phone-numbers).",
      method: "POST",
      path: "/voice-connectors/{voiceConnectorId}#operation=disassociate-phone-numbers",
      operationId: "DisassociatePhoneNumbersFromVoiceConnector",
      schema: z.object({ ...voiceConnectorId, E164PhoneNumbers: z.array(e164Schema) }).strict(),
      execute: (p) => client.disassociatePhoneNumbersFromVoiceConnector(p),
    }),
    define({
      name: "disassociate_phone_numbers_from_voice_connector_group",
      description:
        "Disassociate phone numbers from a Voice Connector group (POST /voice-connector-groups/{voiceConnectorGroupId}?operation=disassociate-phone-numbers).",
      method: "POST",
      path: "/voice-connector-groups/{voiceConnectorGroupId}#operation=disassociate-phone-numbers",
      operationId: "DisassociatePhoneNumbersFromVoiceConnectorGroup",
      schema: z.object({ ...voiceConnectorGroupId, E164PhoneNumbers: z.array(e164Schema) }).strict(),
      execute: (p) => client.disassociatePhoneNumbersFromVoiceConnectorGroup(p),
    }),
    define({
      name: "get_global_settings",
      description: "Retrieve global Voice Connector settings (GET /settings).",
      method: "GET",
      path: "/settings",
      operationId: "GetGlobalSettings",
      schema: z.object({}).strict(),
      execute: () => client.getGlobalSettings(),
    }),
    define({
      name: "update_global_settings",
      description: "Update global Voice Connector settings (PUT /settings).",
      method: "PUT",
      path: "/settings",
      operationId: "UpdateGlobalSettings",
      schema: z
        .object({ VoiceConnector: z.object({ CdrBucket: z.string().optional() }).strict().optional() })
        .strict(),
      execute: (p) => client.updateGlobalSettings(p),
    }),
    define({
      name: "get_phone_number_order",
      description: "Retrieve a phone number order (GET /phone-number-orders/{phoneNumberOrderId}).",
      method: "GET",
      path: "/phone-number-orders/{phoneNumberOrderId}",
      operationId: "GetPhoneNumberOrder",
      schema: z.object({ phoneNumberOrderId: z.string().regex(/^[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$/) }).strict(),
      execute: (p) => client.getPhoneNumberOrder(p),
    }),
    define({
      name: "get_phone_number_settings",
      description: "Retrieve phone number settings (GET /settings/phone-number).",
      method: "GET",
      path: "/settings/phone-number",
      operationId: "GetPhoneNumberSettings",
      schema: z.object({}).strict(),
      execute: () => client.getPhoneNumberSettings(),
    }),
    define({
      name: "update_phone_number_settings",
      description: "Update phone number settings (PUT /settings/phone-number).",
      method: "PUT",
      path: "/settings/phone-number",
      operationId: "UpdatePhoneNumberSettings",
      schema: z.object({ CallingName: z.string().regex(/^$|^[a-zA-Z0-9 ]{2,15}$/) }).strict(),
      execute: (p) => client.updatePhoneNumberSettings(p),
    }),
    define({
      name: "get_sip_media_application_alexa_skill_configuration",
      description:
        "Retrieve the Alexa Skill configuration (GET /sip-media-applications/{sipMediaApplicationId}/alexa-skill-configuration).",
      method: "GET",
      path: "/sip-media-applications/{sipMediaApplicationId}/alexa-skill-configuration",
      operationId: "GetSipMediaApplicationAlexaSkillConfiguration",
      schema: z.object(sipMediaApplicationId).strict(),
      execute: (p) => client.getSipMediaApplicationAlexaSkillConfiguration(p),
    }),
    define({
      name: "put_sip_media_application_alexa_skill_configuration",
      description:
        "Update the Alexa Skill configuration (PUT /sip-media-applications/{sipMediaApplicationId}/alexa-skill-configuration).",
      method: "PUT",
      path: "/sip-media-applications/{sipMediaApplicationId}/alexa-skill-configuration",
      operationId: "PutSipMediaApplicationAlexaSkillConfiguration",
      schema: z
        .object({
          ...sipMediaApplicationId,
          SipMediaApplicationAlexaSkillConfiguration: z
            .object({
              AlexaSkillStatus: z.enum(["ACTIVE", "INACTIVE"]),
              AlexaSkillIds: z.array(z.string()).length(1),
            })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (p) => client.putSipMediaApplicationAlexaSkillConfiguration(p),
    }),
    define({
      name: "get_sip_media_application_logging_configuration",
      description:
        "Retrieve the logging configuration (GET /sip-media-applications/{sipMediaApplicationId}/logging-configuration).",
      method: "GET",
      path: "/sip-media-applications/{sipMediaApplicationId}/logging-configuration",
      operationId: "GetSipMediaApplicationLoggingConfiguration",
      schema: z.object(sipMediaApplicationId).strict(),
      execute: (p) => client.getSipMediaApplicationLoggingConfiguration(p),
    }),
    define({
      name: "put_sip_media_application_logging_configuration",
      description:
        "Update the logging configuration (PUT /sip-media-applications/{sipMediaApplicationId}/logging-configuration).",
      method: "PUT",
      path: "/sip-media-applications/{sipMediaApplicationId}/logging-configuration",
      operationId: "PutSipMediaApplicationLoggingConfiguration",
      schema: z
        .object({
          ...sipMediaApplicationId,
          SipMediaApplicationLoggingConfiguration: z
            .object({ EnableSipMediaApplicationMessageLogs: z.boolean().optional() })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (p) => client.putSipMediaApplicationLoggingConfiguration(p),
    }),
    define({
      name: "get_speaker_search_task",
      description:
        "Retrieve a speaker search task (GET /voice-connectors/{VoiceConnectorId}/speaker-search-tasks/{SpeakerSearchTaskId}).",
      method: "GET",
      path: "/voice-connectors/{VoiceConnectorId}/speaker-search-tasks/{SpeakerSearchTaskId}",
      operationId: "GetSpeakerSearchTask",
      schema: z.object({ VoiceConnectorId: idSchema, SpeakerSearchTaskId: idSchema }).strict(),
      execute: (p) => client.getSpeakerSearchTask(p),
    }),
    define({
      name: "get_voice_connector_logging_configuration",
      description: "Retrieve Voice Connector logging configuration (GET /voice-connectors/{voiceConnectorId}/logging-configuration).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}/logging-configuration",
      operationId: "GetVoiceConnectorLoggingConfiguration",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.getVoiceConnectorLoggingConfiguration(p),
    }),
    define({
      name: "put_voice_connector_logging_configuration",
      description: "Update Voice Connector logging configuration (PUT /voice-connectors/{voiceConnectorId}/logging-configuration).",
      method: "PUT",
      path: "/voice-connectors/{voiceConnectorId}/logging-configuration",
      operationId: "PutVoiceConnectorLoggingConfiguration",
      schema: z
        .object({
          ...voiceConnectorId,
          LoggingConfiguration: z
            .object({ EnableSIPLogs: z.boolean().optional(), EnableMediaMetricLogs: z.boolean().optional() })
            .strict(),
        })
        .strict(),
      execute: (p) => client.putVoiceConnectorLoggingConfiguration(p),
    }),
    define({
      name: "get_voice_connector_termination_health",
      description: "Retrieve termination health (GET /voice-connectors/{voiceConnectorId}/termination/health).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}/termination/health",
      operationId: "GetVoiceConnectorTerminationHealth",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.getVoiceConnectorTerminationHealth(p),
    }),
    define({
      name: "get_voice_tone_analysis_task",
      description:
        "Retrieve a voice tone analysis task (GET /voice-connectors/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}).",
      method: "GET",
      path: "/voice-connectors/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}#isCaller",
      operationId: "GetVoiceToneAnalysisTask",
      schema: z
        .object({
          VoiceConnectorId: idSchema,
          VoiceToneAnalysisTaskId: idSchema,
          isCaller: z.boolean().describe("Whether the analyzed voice is the caller or the callee"),
        })
        .strict(),
      execute: (p) => client.getVoiceToneAnalysisTask(p),
    }),
    define({
      name: "list_available_voice_connector_regions",
      description: "List the AWS Regions where Voice Connectors can be created (GET /voice-connector-regions).",
      method: "GET",
      path: "/voice-connector-regions",
      operationId: "ListAvailableVoiceConnectorRegions",
      schema: z.object({}).strict(),
      execute: () => client.listAvailableVoiceConnectorRegions(),
    }),
    define({
      name: "list_phone_numbers",
      description: "List phone numbers (GET /phone-numbers).",
      method: "GET",
      path: "/phone-numbers",
      operationId: "ListPhoneNumbers",
      schema: z
        .object({
          status: z.string().optional(),
          productType: productTypeSchema.optional(),
          filterName: z.enum(["VoiceConnectorId", "VoiceConnectorGroupId", "SipRuleId"]).optional(),
          filterValue: z.string().optional(),
          ...paginationShape,
        })
        .strict(),
      execute: (p) => client.listPhoneNumbers(p),
    }),
    define({
      name: "list_supported_phone_number_countries",
      description: "List countries phone numbers can be ordered from (GET /phone-number-countries).",
      method: "GET",
      path: "/phone-number-countries#product-type",
      operationId: "ListSupportedPhoneNumberCountries",
      schema: z.object({ productType: productTypeSchema }).strict(),
      execute: (p) => client.listSupportedPhoneNumberCountries(p),
    }),
    define({
      name: "list_tags_for_resource",
      description: "List the tags of a resource (GET /tags).",
      method: "GET",
      path: "/tags#arn",
      operationId: "ListTagsForResource",
      schema: z.object({ arn: arnSchema }).strict(),
      execute: (p) => client.listTagsForResource(p),
    }),
    define({
      name: "list_voice_connector_termination_credentials",
      description: "List the SIP credentials of a Voice Connector (GET /voice-connectors/{voiceConnectorId}/termination/credentials).",
      method: "GET",
      path: "/voice-connectors/{voiceConnectorId}/termination/credentials",
      operationId: "ListVoiceConnectorTerminationCredentials",
      schema: z.object(voiceConnectorId).strict(),
      execute: (p) => client.listVoiceConnectorTerminationCredentials(p),
    }),
    define({
      name: "list_voice_profiles",
      description: "List the voice profiles of a voice profile domain (GET /voice-profiles).",
      method: "GET",
      path: "/voice-profiles#voice-profile-domain-id",
      operationId: "ListVoiceProfiles",
      schema: z.object({ voiceProfileDomainId: idSchema, ...paginationShape }).strict(),
      execute: (p) => client.listVoiceProfiles(p),
    }),
    define({
      name: "put_voice_connector_termination_credentials",
      description:
        "Update SIP credentials (POST /voice-connectors/{voiceConnectorId}/termination/credentials?operation=put).",
      method: "POST",
      path: "/voice-connectors/{voiceConnectorId}/termination/credentials#operation=put",
      operationId: "PutVoiceConnectorTerminationCredentials",
      schema: z
        .object({
          ...voiceConnectorId,
          Credentials: z.array(z.object({ Username: z.string().optional(), Password: z.string().optional() }).strict()).optional(),
        })
        .strict(),
      execute: (p) => client.putVoiceConnectorTerminationCredentials(p),
    }),
    define({
      name: "restore_phone_number",
      description: "Restore a deleted phone number (POST /phone-numbers/{phoneNumberId}?operation=restore).",
      method: "POST",
      path: "/phone-numbers/{phoneNumberId}#operation=restore",
      operationId: "RestorePhoneNumber",
      schema: z.object(phoneNumberId).strict(),
      execute: (p) => client.restorePhoneNumber(p),
    }),
    define({
      name: "search_available_phone_numbers",
      description: "Search provisioned phone numbers (GET /search?type=phone-numbers).",
      method: "GET",
      path: "/search#type=phone-numbers",
      operationId: "SearchAvailablePhoneNumbers",
      schema: z
        .object({
          areaCode: z.string().optional(),
          city: z.string().optional(),
          country: z.string().regex(/[A-Z]{2}/).optional(),
          state: z.string().optional(),
          tollFreePrefix: z.string().regex(/^8(00|33|44|55|66|77|88)$/).optional(),
          phoneNumberType: z.enum(["Local", "TollFree"]).optional(),
          ...paginationShape,
        })
        .strict(),
      execute: (p) => client.searchAvailablePhoneNumbers(p),
    }),
    define({
      name: "start_speaker_search_task",
      description: "Start a speaker search task (POST /voice-connectors/{VoiceConnectorId}/speaker-search-tasks).",
      method: "POST",
      path: "/voice-connectors/{VoiceConnectorId}/speaker-search-tasks",
      operationId: "StartSpeakerSearchTask",
      schema: z
        .object({
          VoiceConnectorId: idSchema,
          TransactionId: idSchema,
          VoiceProfileDomainId: idSchema,
          ClientRequestToken: z.string().regex(/^[-_a-zA-Z0-9]*$/).optional(),
          CallLeg: z.enum(["Caller", "Callee"]).optional(),
        })
        .strict(),
      execute: (p) => client.startSpeakerSearchTask(p),
    }),
    define({
      name: "start_voice_tone_analysis_task",
      description: "Start a voice tone analysis task (POST /voice-connectors/{VoiceConnectorId}/voice-tone-analysis-tasks).",
      method: "POST",
      path: "/voice-connectors/{VoiceConnectorId}/voice-tone-analysis-tasks",
      operationId: "StartVoiceToneAnalysisTask",
      schema: z
        .object({
          VoiceConnectorId: idSchema,
          TransactionId: idSchema,
          LanguageCode: z.literal("en-US"),
          ClientRequestToken: z.string().regex(/^[-_a-zA-Z0-9]*$/).optional(),
        })
        .strict(),
      execute: (p) => client.startVoiceToneAnalysisTask(p),
    }),
    define({
      name: "stop_speaker_search_task",
      description:
        "Stop a speaker search task (POST /voice-connectors/{VoiceConnectorId}/speaker-search-tasks/{SpeakerSearchTaskId}?operation=stop).",
      method: "POST",
      path: "/voice-connectors/{VoiceConnectorId}/speaker-search-tasks/{SpeakerSearchTaskId}#operation=stop",
      operationId: "StopSpeakerSearchTask",
      schema: z.object({ VoiceConnectorId: idSchema, SpeakerSearchTaskId: idSchema }).strict(),
      execute: (p) => client.stopSpeakerSearchTask(p),
    }),
    define({
      name: "stop_voice_tone_analysis_task",
      description:
        "Stop a voice tone analysis task (POST /voice-connectors/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}?operation=stop).",
      method: "POST",
      path: "/voice-connectors/{VoiceConnectorId}/voice-tone-analysis-tasks/{VoiceToneAnalysisTaskId}#operation=stop",
      operationId: "StopVoiceToneAnalysisTask",
      schema: z.object({ VoiceConnectorId: idSchema, VoiceToneAnalysisTaskId: idSchema }).strict(),
      execute: (p) => client.stopVoiceToneAnalysisTask(p),
    }),
    define({
      name: "tag_resource",
      description: "Add tags to a resource (POST /tags?operation=tag-resource).",
      method: "POST",
      path: "/tags#operation=tag-resource",
      operationId: "TagResource",
      schema: z.object({ ResourceARN: arnSchema, Tags: tagsSchema }).strict(),
      execute: (p) => client.tagResource(p),
    }),
    define({
      name: "untag_resource",
      description: "Remove tags from a resource (POST /tags?operation=untag-resource).",
      method: "POST",
      path: "/tags#operation=untag-resource",
      operationId: "UntagResource",
      schema: z
        .object({ ResourceARN: arnSchema, TagKeys: z.array(z.string().min(1).max(128)).min(1).max(50) })
        .strict(),
      execute: (p) => client.untagResource(p),
    }),
    define({
      name: "update_sip_media_application_call",
      description:
        "Invoke the Lambda of a call (POST /sip-media-applications/{sipMediaApplicationId}/calls/{transactionId}).",
      method: "POST",
      path: "/sip-media-applications/{sipMediaApplicationId}/calls/{transactionId}",
      operationId: "UpdateSipMediaApplicationCall",
      schema: z
        .object({ ...sipMediaApplicationId, transactionId: idSchema, Arguments: z.record(z.string()) })
        .strict(),
      execute: (p) => client.updateSipMediaApplicationCall(p),
    }),
    define({
      name: "validate_e911_address",
      description: "Validate an address for E911 calling (POST /emergency-calling/address).",
      method: "POST",
      path: "/emergency-calling/address",
      operationId: "ValidateE911Address",
      schema: z
        .object({
          AwsAccountId: z.string().regex(/\S/),
          StreetNumber: z.string().regex(/\S/),
          StreetInfo: z.string().regex(/\S/),
          City: z.string().regex(/\S/),
          State: z.string().regex(/\S/),
          Country: z.string().regex(/\S/),
          PostalCode: z.string().regex(/\S/),
        })
        .strict(),
      execute: (p) => client.validateE911Address(p),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ChimeVoiceClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ChimeVoiceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ChimeVoiceClient());

export type { ClientOptions };
