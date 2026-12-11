/**
 * Semantic MCP server for the Amazon Lex Model Building Service, API version
 * 2017-04-19.
 *
 * Every operation of the OpenAPI document is exposed as exactly one MCP tool
 * with a strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import {
  LexClient,
  SDK_ENDPOINTS,
  type JsonObject,
  type QueryParams,
  type QueryValue,
} from "./client";

const localeSchema = z
  .enum([
    "de-DE",
    "en-AU",
    "en-GB",
    "en-IN",
    "en-US",
    "es-419",
    "es-ES",
    "es-US",
    "fr-FR",
    "fr-CA",
    "it-IT",
    "ja-JP",
    "ko-KR",
  ])
  .describe("Locale supported by the bot, intent or slot type.");

const botNameSchema = z
  .string()
  .min(2)
  .max(50)
  .regex(/^([A-Za-z]_?)+$/)
  .describe("Name of an Amazon Lex bot; case sensitive, 2-50 characters.");

const intentNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^([A-Za-z]_?)+$/)
  .describe("Name of an intent; case sensitive, 1-100 characters.");

const slotTypeNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^([A-Za-z]_?)+$/)
  .describe("Name of a slot type; case sensitive, 1-100 characters.");

const aliasNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^([A-Za-z]_?)+$/)
  .describe("Name of a bot alias; case sensitive, 1-100 characters.");

const versionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^\$LATEST|[0-9]+$/)
  .describe("Version of a resource: either $LATEST or a number.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name (ARN) of a bot, bot alias or bot channel.");

const nextTokenSchema = z
  .string()
  .describe("Pagination token returned by a truncated previous response.")
  .optional();

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("Maximum number of items to return, 1-50.")
  .optional();

const nameContainsSchema = z
  .string()
  .describe("Substring that a resource name must contain.")
  .optional();

const checksumSchema = z
  .string()
  .describe("Checksum of the $LATEST version used for optimistic locking.")
  .optional();

const tagListSchema = z
  .array(
    z.object({
      key: z.string().min(1).max(128).describe("Tag key."),
      value: z.string().max(256).describe("Tag value."),
    })
  )
  .max(200)
  .describe("List of key/value tags.");

const resourceTypeSchema = z
  .enum(["BOT", "INTENT", "SLOT_TYPE"])
  .describe("Type of resource to export or import.");

const statusSchema = z
  .enum(["BUILDING", "READY", "READY_BASIC_TESTING", "FAILED", "NOT_BUILT"])
  .describe("Status of a bot.")
  .optional();

const messageListSchema = z
  .array(
    z.object({
      contentType: z
        .enum(["PlainText", "SSML", "CustomPayload"])
        .describe("Content type of the message string."),
      content: z.string().min(1).max(1000).describe("Text of the message."),
      groupNumber: z.number().int().min(1).max(5).describe("Message group.").optional(),
    })
  )
  .min(1)
  .max(15)
  .describe("Messages that convey information to the user.");

const promptSchema = z
  .object({
    messages: messageListSchema,
    maxAttempts: z.number().int().min(1).max(5).describe("Number of prompt retries."),
    responseCard: z.string().min(1).max(50000).describe("Response card body.").optional(),
  })
  .describe("Prompt used to obtain information from the user.");

const statementSchema = z
  .object({
    messages: messageListSchema,
    responseCard: z.string().min(1).max(50000).describe("Response card body.").optional(),
  })
  .describe("Statement used to convey information to the user.");

const intentReferenceSchema = z
  .object({
    intentName: intentNameSchema,
    intentVersion: versionSchema,
  })
  .describe("Identifies the specific version of an intent.");

const codeHookSchema = z
  .object({
    uri: z.string().min(20).max(2048).describe("ARN of the Lambda function."),
    messageVersion: z.string().min(1).max(5).describe("Lambda message version."),
  })
  .describe("Lambda function that verifies or fulfills requests to a bot.");

const fulfillmentActivitySchema = z
  .object({
    type: z
      .enum(["ReturnIntent", "CodeHook"])
      .describe("How the intent should be fulfilled."),
    codeHook: codeHookSchema.optional(),
  })
  .describe("Describes how the intent is fulfilled.");

const slotSchema = z
  .object({
    name: z.string().min(1).max(100).describe("Name of the slot."),
    description: z.string().max(200).describe("Description of the slot.").optional(),
    slotConstraint: z
      .enum(["Required", "Optional"])
      .describe("Whether the slot is required or optional."),
    slotType: z.string().min(1).max(100).describe("Type of the slot.").optional(),
    slotTypeVersion: versionSchema.optional(),
    valueElicitationPrompt: promptSchema.optional(),
    priority: z.number().int().min(0).max(100).describe("Elicitation order.").optional(),
    sampleUtterances: z
      .array(z.string().min(1).max(200))
      .describe("Sample utterances for the slot.")
      .optional(),
    responseCard: z.string().min(1).max(50000).describe("Response card body.").optional(),
    obfuscationSetting: z
      .enum(["NONE", "DEFAULT_OBFUSCATION"])
      .describe("Whether the slot is obfuscated in logs.")
      .optional(),
  })
  .describe("Identifies the version of a specific slot.");

const enumerationValueSchema = z
  .object({
    value: z.string().min(1).max(140).describe("Value of the slot type."),
    synonyms: z
      .array(z.string().min(1).max(140))
      .describe("Additional values related to the slot type value.")
      .optional(),
  })
  .describe("One value that a slot type can take.");

const inputContextListSchema = z
  .array(
    z.object({
      name: z.string().min(1).max(100).describe("Name of the context."),
    })
  )
  .max(5)
  .describe("Contexts that must be active for the intent to be selected.")
  .optional();

const outputContextListSchema = z
  .array(
    z.object({
      name: z.string().min(1).max(100).describe("Name of the context."),
      timeToLiveInSeconds: z
        .number()
        .int()
        .min(5)
        .max(86400)
        .describe("Seconds the context stays active."),
      turnsToLive: z
        .number()
        .int()
        .min(1)
        .max(20)
        .describe("Conversation turns the context stays active."),
    })
  )
  .max(10)
  .describe("Contexts that the intent activates when fulfilled.")
  .optional();

const kendraConfigurationSchema = z
  .object({
    kendraIndex: z.string().min(20).max(2048).describe("ARN of the Amazon Kendra index."),
    role: z.string().min(20).max(2048).describe("IAM role ARN with Kendra access."),
    queryFilterString: z.string().describe("Filter sent to Amazon Kendra.").optional(),
  })
  .describe("Configuration for the AMAZON.KendraSearchIntent intent.");

const logSettingsSchema = z
  .array(
    z.object({
      logType: z.enum(["AUDIO", "TEXT"]).describe("Type of logging to enable."),
      destination: z.enum(["CLOUDWATCH_LOGS", "S3"]).describe("Where logs are delivered."),
      kmsKeyArn: z.string().min(20).max(2048).describe("KMS key ARN.").optional(),
      resourceArn: z
        .string()
        .min(1)
        .max(2048)
        .describe("ARN of the log group or S3 bucket."),
    })
  )
  .describe("Conversation log settings.");

const conversationLogsSchema = z
  .object({
    logSettings: logSettingsSchema,
    iamRoleArn: z.string().min(20).max(2048).describe("IAM role ARN used to write logs."),
  })
  .describe("Provides the settings needed for conversation logs.");

const emptySchema = z.object({}).describe("This operation takes no parameters.");

const paginationSchema = {
  nextToken: nextTokenSchema,
  maxResults: maxResultsSchema,
};

const nameQuerySchema = {
  ...paginationSchema,
  nameContains: nameContainsSchema,
};

const botVersionsQuerySchema = {
  nextToken: nextTokenSchema,
  maxResults: maxResultsSchema,
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LexClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: LexClient;
}

/** Declarative description of one tool, used by {@link defineTool}. */
interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly schema: z.ZodTypeAny;
  readonly pathParams?: readonly string[];
  readonly queryParams?: readonly string[];
  readonly hasBody?: boolean;
}

let sharedClient: LexClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LexClient {
  if (sharedClient === null) {
    sharedClient = new LexClient();
  }
  return sharedClient;
}

function endpointOf(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
  if (found === undefined) {
    throw new Error(`No OpenAPI endpoint registered for operation ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

function defineTool(definition: ToolDefinition): McpTool {
  const endpoint = endpointOf(definition.name);
  const pathParams = definition.pathParams ?? [];
  const queryParams = definition.queryParams ?? [];
  const hasBody = definition.hasBody ?? false;

  return {
    name: definition.name,
    description: definition.description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: definition.schema,
    handler: async (input: unknown, client?: LexClient): Promise<unknown> => {
      const parsed = definition.schema.parse(input) as Record<string, unknown>;
      const pathValues: Record<string, string | number> = {};
      for (const key of pathParams) {
        const value = parsed[key];
        if (typeof value === "string" || typeof value === "number") {
          pathValues[key] = value;
        }
      }
      const query: QueryParams = {};
      for (const key of queryParams) {
        const value = parsed[key];
        if (value !== undefined) {
          query[key] = value as QueryValue;
        }
      }
      const body: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (pathParams.includes(key) || queryParams.includes(key)) {
          continue;
        }
        body[key] = value;
      }
      const active = client ?? getSharedClient();
      return active.call(definition.name, pathValues, {
        query,
        body: hasBody ? body : undefined,
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateBotVersion",
    description: "Creates a new version of the bot based on the $LATEST version.",
    schema: z.object({ name: botNameSchema, checksum: checksumSchema }),
    pathParams: ["name"],
    hasBody: true,
  }),
  defineTool({
    name: "CreateIntentVersion",
    description: "Creates a new version of the intent based on the $LATEST version.",
    schema: z.object({ name: intentNameSchema, checksum: checksumSchema }),
    pathParams: ["name"],
    hasBody: true,
  }),
  defineTool({
    name: "CreateSlotTypeVersion",
    description: "Creates a new version of the slot type based on the $LATEST version.",
    schema: z.object({ name: slotTypeNameSchema, checksum: checksumSchema }),
    pathParams: ["name"],
    hasBody: true,
  }),
  defineTool({
    name: "DeleteBot",
    description: "Deletes all versions of the bot, including the $LATEST version.",
    schema: z.object({ name: botNameSchema }),
    pathParams: ["name"],
  }),
  defineTool({
    name: "DeleteBotAlias",
    description: "Deletes an alias for the specified bot.",
    schema: z.object({ botName: botNameSchema, name: aliasNameSchema }),
    pathParams: ["botName", "name"],
  }),
  defineTool({
    name: "GetBotAlias",
    description: "Returns information about an Amazon Lex bot alias.",
    schema: z.object({ botName: botNameSchema, name: aliasNameSchema }),
    pathParams: ["botName", "name"],
  }),
  defineTool({
    name: "PutBotAlias",
    description: "Creates an alias for a bot version or replaces an existing alias.",
    schema: z.object({
      botName: botNameSchema,
      name: aliasNameSchema,
      botVersion: versionSchema,
      description: z.string().max(200).describe("Description of the alias.").optional(),
      checksum: checksumSchema,
      conversationLogs: conversationLogsSchema.optional(),
      tags: tagListSchema.optional(),
    }),
    pathParams: ["botName", "name"],
    hasBody: true,
  }),
  defineTool({
    name: "DeleteBotChannelAssociation",
    description: "Deletes the association between an Amazon Lex bot and a messaging platform.",
    schema: z.object({
      botName: botNameSchema,
      aliasName: aliasNameSchema,
      name: z.string().min(1).max(100).describe("Name of the association."),
    }),
    pathParams: ["botName", "aliasName", "name"],
  }),
  defineTool({
    name: "GetBotChannelAssociation",
    description: "Returns information about a bot and messaging platform association.",
    schema: z.object({
      botName: botNameSchema,
      aliasName: aliasNameSchema,
      name: z.string().min(1).max(100).describe("Name of the association."),
    }),
    pathParams: ["botName", "aliasName", "name"],
  }),
  defineTool({
    name: "DeleteBotVersion",
    description: "Deletes a specific version of a bot.",
    schema: z.object({
      name: botNameSchema,
      version: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[0-9]+$/)
        .describe("Numbered version of the bot to delete."),
    }),
    pathParams: ["name", "version"],
  }),
  defineTool({
    name: "DeleteIntent",
    description: "Deletes all versions of the intent, including the $LATEST version.",
    schema: z.object({ name: intentNameSchema }),
    pathParams: ["name"],
  }),
  defineTool({
    name: "DeleteIntentVersion",
    description: "Deletes a specific version of an intent.",
    schema: z.object({
      name: intentNameSchema,
      version: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[0-9]+$/)
        .describe("Numbered version of the intent to delete."),
    }),
    pathParams: ["name", "version"],
  }),
  defineTool({
    name: "GetIntent",
    description: "Returns information about an intent, including its version.",
    schema: z.object({ name: intentNameSchema, version: versionSchema }),
    pathParams: ["name", "version"],
  }),
  defineTool({
    name: "DeleteSlotType",
    description: "Deletes all versions of the slot type, including the $LATEST version.",
    schema: z.object({ name: slotTypeNameSchema }),
    pathParams: ["name"],
  }),
  defineTool({
    name: "DeleteSlotTypeVersion",
    description: "Deletes a specific version of a slot type.",
    schema: z.object({
      name: slotTypeNameSchema,
      version: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[0-9]+$/)
        .describe("Numbered version of the slot type to delete."),
    }),
    pathParams: ["name", "version"],
  }),
  defineTool({
    name: "DeleteUtterances",
    description: "Deletes stored utterances for a specific user.",
    schema: z.object({
      botName: botNameSchema,
      userId: z.string().min(2).max(100).describe("Identifier of the user."),
    }),
    pathParams: ["botName", "userId"],
  }),
  defineTool({
    name: "GetBot",
    description: "Returns metadata information for a specific bot version or alias.",
    schema: z.object({
      name: botNameSchema,
      versionoralias: z
        .string()
        .min(1)
        .describe("Version or alias of the bot, for example $LATEST or an alias name."),
    }),
    pathParams: ["name", "versionoralias"],
  }),
  defineTool({
    name: "GetBotAliases",
    description: "Returns a list of aliases for a specified Amazon Lex bot.",
    schema: z.object({ botName: botNameSchema, ...nameQuerySchema }),
    pathParams: ["botName"],
    queryParams: ["nextToken", "maxResults", "nameContains"],
  }),
  defineTool({
    name: "GetBotChannelAssociations",
    description: "Returns a list of all of the channels associated with the specified bot.",
    schema: z.object({ botName: botNameSchema, aliasName: aliasNameSchema, ...nameQuerySchema }),
    pathParams: ["botName", "aliasName"],
    queryParams: ["nextToken", "maxResults", "nameContains"],
  }),
  defineTool({
    name: "GetBotVersions",
    description: "Gets information about all of the versions of a bot.",
    schema: z.object({ name: botNameSchema, ...botVersionsQuerySchema }),
    pathParams: ["name"],
    queryParams: ["nextToken", "maxResults"],
  }),
  defineTool({
    name: "GetBots",
    description: "Returns information about all of your bots.",
    schema: z.object(nameQuerySchema),
    queryParams: ["nextToken", "maxResults", "nameContains"],
  }),
  defineTool({
    name: "GetBuiltinIntent",
    description: "Returns information about a built-in intent.",
    schema: z.object({
      signature: z.string().min(1).describe("Unique identifier of the built-in intent."),
    }),
    pathParams: ["signature"],
  }),
  defineTool({
    name: "GetBuiltinIntents",
    description: "Gets a list of built-in intents that meet the specified criteria.",
    schema: z.object({
      locale: localeSchema.optional(),
      signatureContains: z
        .string()
        .describe("Substring that a built-in intent signature must contain.")
        .optional(),
      ...paginationSchema,
    }),
    queryParams: ["locale", "signatureContains", "nextToken", "maxResults"],
  }),
  defineTool({
    name: "GetBuiltinSlotTypes",
    description: "Gets a list of built-in slot types that meet the specified criteria.",
    schema: z.object({
      locale: localeSchema.optional(),
      signatureContains: z
        .string()
        .describe("Substring that a built-in slot type signature must contain.")
        .optional(),
      ...paginationSchema,
    }),
    queryParams: ["locale", "signatureContains", "nextToken", "maxResults"],
  }),
  defineTool({
    name: "GetExport",
    description: "Exports the contents of an Amazon Lex resource in a specified format.",
    schema: z.object({
      name: z.string().min(1).max(100).describe("Name of the bot to export."),
      version: z.string().min(1).max(64).describe("Version of the bot to export."),
      resourceType: resourceTypeSchema,
      exportType: z
        .enum(["ALEXA_SKILLS_KIT", "LEX"])
        .describe("Format of the exported data."),
    }),
    queryParams: ["name", "version", "resourceType", "exportType"],
  }),
  defineTool({
    name: "GetImport",
    description: "Gets information about an import job started with StartImport.",
    schema: z.object({
      importId: z.string().min(1).describe("Identifier of the import job."),
    }),
    pathParams: ["importId"],
  }),
  defineTool({
    name: "GetIntentVersions",
    description: "Gets information about all of the versions of an intent.",
    schema: z.object({ name: intentNameSchema, ...botVersionsQuerySchema }),
    pathParams: ["name"],
    queryParams: ["nextToken", "maxResults"],
  }),
  defineTool({
    name: "GetIntents",
    description: "Returns intent information for all intents or those matching a substring.",
    schema: z.object(nameQuerySchema),
    queryParams: ["nextToken", "maxResults", "nameContains"],
  }),
  defineTool({
    name: "GetMigration",
    description: "Provides details about an ongoing or complete migration to Amazon Lex V2.",
    schema: z.object({
      migrationId: z
        .string()
        .min(10)
        .max(10)
        .regex(/^[0-9a-zA-Z]+$/)
        .describe("Unique identifier of the migration."),
    }),
    pathParams: ["migrationId"],
  }),
  defineTool({
    name: "GetMigrations",
    description: "Gets a list of migrations between Amazon Lex V1 and Amazon Lex V2.",
    schema: z.object({
      sortByAttribute: z
        .enum(["V1_BOT_NAME", "MIGRATION_DATE_TIME"])
        .describe("Field to sort the migrations by.")
        .optional(),
      sortByOrder: z.enum(["ASCENDING", "DESCENDING"]).describe("Sort order.").optional(),
      v1BotNameContains: z
        .string()
        .min(2)
        .max(50)
        .describe("Filters migrations by source bot name.")
        .optional(),
      migrationStatusEquals: z
        .enum(["IN_PROGRESS", "COMPLETED", "FAILED"])
        .describe("Filters migrations by status.")
        .optional(),
      ...paginationSchema,
    }),
    queryParams: [
      "sortByAttribute",
      "sortByOrder",
      "v1BotNameContains",
      "migrationStatusEquals",
      "maxResults",
      "nextToken",
    ],
  }),
  defineTool({
    name: "StartMigration",
    description: "Starts migrating a bot from Amazon Lex V1 to Amazon Lex V2.",
    schema: z.object({
      v1BotName: botNameSchema,
      v1BotVersion: versionSchema,
      v2BotName: z
        .string()
        .min(1)
        .max(100)
        .regex(/^([0-9a-zA-Z][_-]?)+$/)
        .describe("Name of the Amazon Lex V2 bot."),
      v2BotRole: z
        .string()
        .min(20)
        .max(2048)
        .describe("IAM role ARN that Amazon Lex uses to run the V2 bot."),
      migrationStrategy: z
        .enum(["CREATE_NEW", "UPDATE_EXISTING"])
        .describe("Strategy used to conduct the migration."),
    }),
    hasBody: true,
  }),
  defineTool({
    name: "GetSlotType",
    description: "Returns information about a specific version of a slot type.",
    schema: z.object({ name: slotTypeNameSchema, version: versionSchema }),
    pathParams: ["name", "version"],
  }),
  defineTool({
    name: "GetSlotTypeVersions",
    description: "Gets information about all versions of a slot type.",
    schema: z.object({ name: slotTypeNameSchema, ...botVersionsQuerySchema }),
    pathParams: ["name"],
    queryParams: ["nextToken", "maxResults"],
  }),
  defineTool({
    name: "GetSlotTypes",
    description: "Returns slot type information for all slot types or matching ones.",
    schema: z.object(nameQuerySchema),
    queryParams: ["nextToken", "maxResults", "nameContains"],
  }),
  defineTool({
    name: "GetUtterancesView",
    description: "Gets information about the utterances that users have made to your bot.",
    schema: z.object({
      botname: botNameSchema,
      bot_versions: z
        .array(versionSchema)
        .min(1)
        .max(5)
        .describe("Bot versions to include, at most 5 per request."),
      status_type: z
        .enum(["Detected", "Missed"])
        .describe("Return handled or unhandled utterances."),
      view: z.enum(["aggregation"]).describe("Aggregation view of the utterances."),
    }),
    pathParams: ["botname"],
    queryParams: ["bot_versions", "status_type", "view"],
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Gets a list of tags associated with the specified resource.",
    schema: z.object({ resourceArn: resourceArnSchema }),
    pathParams: ["resourceArn"],
  }),
  defineTool({
    name: "TagResource",
    description: "Adds the specified tags to the specified resource.",
    schema: z.object({ resourceArn: resourceArnSchema, tags: tagListSchema }),
    pathParams: ["resourceArn"],
    hasBody: true,
  }),
  defineTool({
    name: "PutBot",
    description: "Creates an Amazon Lex conversational bot or replaces an existing bot.",
    schema: z.object({
      name: botNameSchema,
      locale: localeSchema,
      childDirected: z
        .boolean()
        .describe("Whether the bot targets children under age 13 (COPPA)."),
      description: z.string().max(200).describe("Description of the bot.").optional(),
      intents: z.array(intentReferenceSchema).describe("Intents used by the bot.").optional(),
      clarificationPrompt: promptSchema.optional(),
      abortStatement: statementSchema.optional(),
      idleSessionTTLInSeconds: z
        .number()
        .int()
        .min(60)
        .max(86400)
        .describe("Seconds that conversation data is retained.")
        .optional(),
      voiceId: z.string().describe("Amazon Polly voice ID.").optional(),
      checksum: checksumSchema,
      processBehavior: z
        .enum(["SAVE", "BUILD"])
        .describe("Whether to build the bot after saving.")
        .optional(),
      nluIntentConfidenceThreshold: z
        .number()
        .min(0)
        .max(1)
        .describe("Confidence threshold for alternative intents.")
        .optional(),
      detectSentiment: z.boolean().describe("Send utterances to Comprehend.").optional(),
      createVersion: z.boolean().describe("Create a numbered version.").optional(),
      tags: tagListSchema.optional(),
    }),
    pathParams: ["name"],
    hasBody: true,
  }),
  defineTool({
    name: "PutIntent",
    description: "Creates an intent or replaces an existing intent.",
    schema: z.object({
      name: intentNameSchema,
      description: z.string().max(200).describe("Description of the intent.").optional(),
      slots: z.array(slotSchema).max(100).describe("Intent slots.").optional(),
      sampleUtterances: z
        .array(z.string().min(1).max(200))
        .max(1500)
        .describe("Utterances that signal the intent.")
        .optional(),
      confirmationPrompt: promptSchema.optional(),
      rejectionStatement: statementSchema.optional(),
      conclusionStatement: statementSchema.optional(),
      dialogCodeHook: codeHookSchema.optional(),
      fulfillmentActivity: fulfillmentActivitySchema.optional(),
      parentIntentSignature: z
        .string()
        .describe("Built-in intent this intent is based on.")
        .optional(),
      checksum: checksumSchema,
      createVersion: z.boolean().describe("Create a numbered version.").optional(),
      kendraConfiguration: kendraConfigurationSchema.optional(),
      inputContexts: inputContextListSchema,
      outputContexts: outputContextListSchema,
    }),
    pathParams: ["name"],
    hasBody: true,
  }),
  defineTool({
    name: "PutSlotType",
    description: "Creates a custom slot type or replaces an existing custom slot type.",
    schema: z.object({
      name: slotTypeNameSchema,
      description: z.string().max(200).describe("Description of the slot type.").optional(),
      enumerationValues: z
        .array(enumerationValueSchema)
        .max(10000)
        .describe("Values the slot type can take.")
        .optional(),
      checksum: checksumSchema,
      valueSelectionStrategy: z
        .enum(["ORIGINAL_VALUE", "TOP_RESOLUTION"])
        .describe("Slot resolution strategy.")
        .optional(),
      createVersion: z.boolean().describe("Create a numbered version.").optional(),
      parentSlotTypeSignature: z
        .string()
        .min(1)
        .max(100)
        .describe("Built-in slot type used as parent.")
        .optional(),
      slotTypeConfigurations: z
        .array(
          z.object({
            regexConfiguration: z
              .object({
                pattern: z.string().min(1).describe("Regular expression for slot values."),
              })
              .describe("Regular expression used to validate slot values.")
              .optional(),
          })
        )
        .max(10)
        .describe("Configuration extending the parent slot type.")
        .optional(),
    }),
    pathParams: ["name"],
    hasBody: true,
  }),
  defineTool({
    name: "StartImport",
    description: "Starts a job to import a resource to Amazon Lex.",
    schema: z.object({
      payload: z
        .string()
        .describe("Base64 zip archive containing the resource to import."),
      resourceType: resourceTypeSchema,
      mergeStrategy: z
        .enum(["OVERWRITE_LATEST", "FAIL_ON_CONFLICT"])
        .describe("Action to take on conflicting resources."),
      tags: tagListSchema.optional(),
    }),
    hasBody: true,
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a bot, bot alias or bot channel.",
    schema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(z.string().min(1).max(128))
        .max(200)
        .describe("Tag keys to remove from the resource."),
    }),
    pathParams: ["resourceArn"],
    queryParams: ["tagKeys"],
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
  client?: LexClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
