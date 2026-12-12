import { z } from "zod";
import { pathNames } from "@factory/core/sdk-table";
import { SDK_ENDPOINTS, queryNames, type EndpointSpec } from "./client";

const idSchema = z
  .string()
  .regex(
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$|^arn:[a-z-]*?:wisdom:[a-z0-9-]*?:[0-9]{12}:[a-z-]*?\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}(?:\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})?$/
  )
  .describe("A Wisdom resource identifier: either a UUID or a Wisdom ARN");

const arnSchema = z
  .string()
  .regex(
    /^arn:[a-z-]*?:wisdom:[a-z0-9-]*?:[0-9]{12}:[a-z-]*?\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}(?:\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})?$/
  )
  .describe("The Amazon Resource Name (ARN) of the resource");

const nameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9\s_.,-]+/)
  .describe("The resource name");

const descriptionSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9\s_.,-]+/)
  .describe("The resource description");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Idempotency token for the request");

const tagsSchema = z
  .record(z.string().min(1).max(256))
  .describe("Tags used to organize, track, or control access for the resource");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("The maximum number of results to return per page");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("The token for the next set of results");

const kmsSchema = z
  .object({ kmsKeyId: z.string().min(1).max(4096).optional() })
  .strict()
  .describe("The KMS key used for encryption");

const filterSchema = z
  .object({
    field: z.literal("NAME").describe("The field on which to filter"),
    operator: z.literal("EQUALS").describe("The comparison operator"),
    value: z.string().min(1).max(4096).describe("The desired field value"),
  })
  .strict();

const searchExpressionSchema = z
  .object({ filters: z.array(filterSchema).optional() })
  .strict()
  .describe("The search expression to filter results");

/** Schema of each path parameter, by parameter name. */
const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  assistantId: idSchema,
  assistantAssociationId: idSchema,
  knowledgeBaseId: idSchema,
  contentId: idSchema,
  sessionId: idSchema,
  resourceArn: arnSchema,
};

/** Schema of each query parameter, by parameter name. */
const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  maxResults: maxResultsSchema,
  nextToken: nextTokenSchema,
  waitTimeSeconds: z
    .number()
    .int()
    .min(0)
    .max(20)
    .describe("Seconds to wait for a recommendation to become available"),
  tagKeys: z
    .array(z.string().min(1).max(128))
    .min(1)
    .max(50)
    .describe("The tag keys to remove from the resource"),
};

/** Body fields of the operations that send one, keyed by operationId. */
const BODY_FIELDS: Readonly<Record<string, Readonly<Record<string, z.ZodTypeAny>>>> = {
  CreateAssistant: {
    name: nameSchema,
    type: z.literal("AGENT").describe("The type of assistant"),
    description: descriptionSchema.optional(),
    clientToken: clientTokenSchema.optional(),
    tags: tagsSchema.optional(),
    serverSideEncryptionConfiguration: kmsSchema.optional(),
  },
  CreateAssistantAssociation: {
    association: z
      .object({ knowledgeBaseId: z.string().optional() })
      .strict()
      .describe("The identifier of the associated knowledge base"),
    associationType: z.literal("KNOWLEDGE_BASE").describe("The type of association"),
    clientToken: clientTokenSchema.optional(),
    tags: tagsSchema.optional(),
  },
  CreateContent: {
    name: nameSchema,
    uploadId: z.string().min(1).max(1200).describe("A pointer to the uploaded asset"),
    title: z.string().min(1).max(255).optional().describe("The title of the content"),
    metadata: z.record(z.string().min(1).max(4096)).optional().describe("Attributes metadata"),
    overrideLinkOutUri: z.string().min(1).max(4096).optional(),
    clientToken: clientTokenSchema.optional(),
    tags: tagsSchema.optional(),
  },
  CreateKnowledgeBase: {
    name: nameSchema,
    knowledgeBaseType: z.enum(["EXTERNAL", "CUSTOM"]).describe("The type of knowledge base"),
    description: descriptionSchema.optional(),
    clientToken: clientTokenSchema.optional(),
    tags: tagsSchema.optional(),
    renderingConfiguration: z
      .object({ templateUri: z.string().min(1).max(4096).optional() })
      .strict()
      .optional(),
    serverSideEncryptionConfiguration: kmsSchema.optional(),
    sourceConfiguration: z
      .object({
        appIntegrations: z
          .object({
            appIntegrationArn: z.string().min(1).max(2048),
            objectFields: z.array(z.string().min(1).max(4096)).min(1).max(100).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  },
  CreateSession: {
    name: nameSchema,
    description: descriptionSchema.optional(),
    clientToken: clientTokenSchema.optional(),
    tags: tagsSchema.optional(),
  },
  UpdateContent: {
    title: z.string().min(1).max(255).optional(),
    metadata: z.record(z.string().min(1).max(4096)).optional(),
    overrideLinkOutUri: z.string().min(1).max(4096).optional(),
    removeOverrideLinkOutUri: z.boolean().optional(),
    revisionId: z.string().min(1).max(4096).optional(),
    uploadId: z.string().min(1).max(1200).optional(),
  },
  TagResource: { tags: tagsSchema },
  NotifyRecommendationsReceived: {
    recommendationIds: z
      .array(z.string().min(1))
      .min(1)
      .describe("The identifiers of the recommendations"),
  },
  QueryAssistant: { queryText: z.string().min(1).describe("The text to search for") },
  UpdateKnowledgeBaseTemplateUri: {
    templateUri: z.string().min(1).max(4096).describe("The template URI to update"),
  },
  SearchContent: { searchExpression: searchExpressionSchema },
  SearchSessions: { searchExpression: searchExpressionSchema },
  StartContentUpload: {
    contentType: z
      .string()
      .regex(
        /^(text\/(plain|html))|(application\/(pdf|vnd\.openxmlformats-officedocument\.wordprocessingml\.document))|(application\/x\.wisdom-json;source=(salesforce|servicenow|zendesk))$/
      )
      .describe("The type of content to upload"),
  },
};

/** Strict input schema of one operation, generated from its endpoint row. */
export function operationSchema(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames(endpoint.path)) {
    shape[name] = PATH_SCHEMAS[name] ?? z.string().min(1);
  }
  for (const name of queryNames(endpoint)) {
    const schema = QUERY_SCHEMAS[name];
    if (schema) {
      shape[name] = schema.optional();
    }
  }
  for (const [name, schema] of Object.entries(BODY_FIELDS[endpoint.operationId] ?? {})) {
    shape[name] = schema;
  }
  return z.object(shape).strict();
}

/** Every (operationId, schema) pair of the API surface. */
export const OPERATION_SCHEMAS: readonly (readonly [string, z.ZodTypeAny])[] = SDK_ENDPOINTS.map(
  (endpoint) => [endpoint.operationId, operationSchema(endpoint)] as const
);
