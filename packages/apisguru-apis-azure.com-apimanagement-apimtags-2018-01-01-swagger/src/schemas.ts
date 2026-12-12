/**
 * The tool input schemas, generated from one field table: each field carries
 * its description, length bound and pattern once, and from that single source
 * both the Zod schema and the precompiled fast-path check are built.
 */
import { z } from "zod";
import { fastObject, type FieldSpec } from "./schema";

/** Longest string any free-form MCP field accepts, bounding payload size. */
const MAX_FIELD = 4096;

/** A field: its Zod schema plus the compiled fast-path predicate. */
interface Field {
  readonly schema: z.ZodTypeAny;
  readonly spec: FieldSpec;
}

const REJECT: FieldSpec = { required: false, test: () => false };

function bounded(description: string, pattern: RegExp, max: number): Field {
  return {
    schema: z.string().min(1).max(max).regex(pattern).describe(description),
    spec: {
      required: true,
      test: (value: unknown): boolean =>
        typeof value === "string" && value.length >= 1 && value.length <= max && pattern.test(value),
    },
  };
}

function optional(schema: z.ZodTypeAny): Field {
  return { schema: schema.optional(), spec: REJECT };
}

const FIELDS: Readonly<Record<string, Field>> = {
  subscriptionId: bounded(
    "Subscription credentials which uniquely identify Microsoft Azure subscription",
    /^[0-9a-zA-Z._-]+$/,
    256
  ),
  resourceGroupName: bounded("The name of the resource group", /^[0-9a-zA-Z._()-]+$/, 256),
  serviceName: bounded(
    "The name of the API Management service",
    /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/,
    50
  ),
  apiId: bounded(
    "API revision identifier, unique in the current API Management service instance",
    /^[^*#&+:<>?]+$/,
    256
  ),
  operationId: bounded(
    "Operation identifier within an API, unique in the current API Management service instance",
    /^(?:[\w]+|[\w][\w-]+[\w])$/,
    80
  ),
  productId: bounded(
    "Product identifier, unique in the current API Management service instance",
    /^(?:[\w]+|[\w][\w-]+[\w])$/,
    80
  ),
  tagId: bounded(
    "Tag identifier, unique in the current API Management service instance",
    /^(?:[\w]+|[\w][\w-]+[\w])$/,
    80
  ),
  ifMatch: bounded("ETag of the entity; use * for an unconditional operation", /^[\w.:/*+-]+$/, 256),
  apiVersion: optional(
    z
      .string()
      .min(1)
      .max(32)
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .describe("Client API version override (defaults to 2018-01-01)")
  ),
  filter: optional(z.string().max(MAX_FIELD).describe("OData filter expression")),
  top: optional(z.number().int().min(1).max(1000).describe("Number of records to return")),
  skip: optional(z.number().int().min(0).max(1_000_000).describe("Number of records to skip")),
  tags: optional(z.string().max(MAX_FIELD).describe("Comma separated tag names")),
};

/** Build a strict object schema plus its compiled fast path from field names. */
function objectOf(names: readonly string[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  const specs: Record<string, FieldSpec> = {};
  for (const name of names) {
    const field = FIELDS[name];
    if (!field) {
      throw new Error(`Unknown field: ${name}`);
    }
    shape[name] = field.schema;
    specs[name] = field.spec;
  }
  return fastObject(z.object(shape).strict(), specs);
}

const SERVICE = ["subscriptionId", "resourceGroupName", "serviceName"] as const;
const API = [...SERVICE, "apiId"] as const;
const OPERATION = [...API, "operationId"] as const;
const PRODUCT = [...SERVICE, "productId"] as const;
const TAG = [...SERVICE, "tagId"] as const;
const OPERATION_TAG = [...OPERATION, "tagId"] as const;
const API_TAG = [...API, "tagId"] as const;
const PRODUCT_TAG = [...PRODUCT, "tagId"] as const;
const LIST = ["filter", "top", "skip"] as const;

const tagCreateUpdateParametersSchema = z
  .object({
    properties: z
      .object({
        displayName: z.string().min(1).max(160).describe("Tag name"),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagDescriptionCreateParametersSchema = z
  .object({
    properties: z
      .object({
        description: z.string().max(MAX_FIELD).optional(),
        externalDocsDescription: z.string().max(MAX_FIELD).optional(),
        externalDocsUrl: z.string().max(2000).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const BODY = z.object({ body: tagCreateUpdateParametersSchema }).strict();
const DESC_BODY = z.object({ body: tagDescriptionCreateParametersSchema }).strict();

/** Schemas keyed by the tool that uses them. */
export const SCHEMAS = {
  serviceList: objectOf([...SERVICE, ...LIST]),
  apiList: objectOf([...API, ...LIST]),
  operationList: objectOf([...OPERATION, ...LIST]),
  operationByTags: objectOf([...API, ...LIST, "tags"]),
  productList: objectOf([...PRODUCT, ...LIST]),
  tag: objectOf(TAG),
  operationTag: objectOf(OPERATION_TAG),
  apiTag: objectOf(API_TAG),
  productTag: objectOf(PRODUCT_TAG),
  operationTagAssign: objectOf([...OPERATION_TAG, "ifMatch"]),
  apiTagAssign: objectOf([...API_TAG, "ifMatch"]),
  productTagAssign: objectOf([...PRODUCT_TAG, "ifMatch"]),
  operationTagDelete: objectOf([...OPERATION_TAG, "ifMatch"]),
  apiTagDelete: objectOf([...API_TAG, "ifMatch"]),
  productTagDelete: objectOf([...PRODUCT_TAG, "ifMatch"]),
  apiTagDescriptionDelete: objectOf([...API_TAG, "ifMatch"]),
  tagDelete: objectOf([...TAG, "ifMatch"]),
  tagUpdate: z.object({ ...shapeOf([...TAG, "ifMatch"]), body: tagCreateUpdateParametersSchema }).strict(),
  tagCreate: z.object({ ...shapeOf(TAG), body: tagCreateUpdateParametersSchema }).strict(),
  tagDescriptionCreate: z
    .object({ ...shapeOf([...API_TAG, "ifMatch"]), body: tagDescriptionCreateParametersSchema })
    .strict(),
} as const;

/** The raw shape of a set of named fields (used to compose body schemas). */
function shapeOf(names: readonly string[]): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    const field = FIELDS[name];
    if (field) {
      shape[name] = field.schema;
    }
  }
  return shape;
}
