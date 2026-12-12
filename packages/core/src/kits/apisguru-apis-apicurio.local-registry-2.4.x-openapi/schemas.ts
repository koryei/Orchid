import { z } from "zod";
import { pathParamNames } from "./client-impl";
import { ROUTES } from "./routes";
import { MAX_BODY_BYTES, MAX_OBJECT_KEYS, MAX_QUERY_VALUE_LENGTH, boundedJsonIssue } from "./guards";

/** Identifier schema: bounded, control-character free, traversal free. */
export const idSchema = z
  .string()
  .min(1)
  .max(512)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Control characters are not allowed")
  .refine((value) => !/\.\.|%2e|%2f|%5c|\\/i.test(value), "Path traversal sequences are not allowed");

/** Numeric identifier (content id, global id). */
export const numericIdSchema = z.number().int();

/** Raw artifact content: a bounded string or bounded, pollution-free JSON. */
export const contentSchema = z
  .union([
    z.string().max(MAX_BODY_BYTES),
    z.record(z.string().max(256), z.unknown()).refine((value) => boundedJsonIssue(value) === null, {
      message: "Content must be bounded JSON without prototype-pollution keys",
    }),
  ])
  .describe("Raw artifact content, as a JSON object or a raw string");

const RULE_SCHEMA = z.enum(["VALIDITY", "COMPATIBILITY"]);

/** Schema of one path parameter, chosen from its placeholder name. */
export function pathParamSchema(name: string): z.ZodTypeAny {
  if (name === "contentId" || name === "globalId") {
    return numericIdSchema.describe(`The numeric ${name}`);
  }
  if (name === "rule") {
    return RULE_SCHEMA.describe("The rule type");
  }
  return idSchema.describe(`The ${name} path parameter`);
}

/** Shape holding every path parameter of a template. */
export function pathShape(template: string): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = pathParamSchema(name);
  }
  return shape;
}

const QUERY_SCHEMAS: Record<string, z.ZodTypeAny> = {
  limit: z.number().int().min(1),
  offset: z.number().int().min(0),
  order: z.enum(["asc", "desc"]),
  orderby: z.enum(["name", "createdOn"]),
  dereference: z.boolean(),
  canonical: z.boolean(),
  ifExists: z.enum(["FAIL", "UPDATE", "RETURN", "RETURN_OR_UPDATE"]),
  forBrowser: z.boolean(),
  name: z.string().max(MAX_QUERY_VALUE_LENGTH),
  description: z.string().max(MAX_QUERY_VALUE_LENGTH),
  group: z.string().max(MAX_QUERY_VALUE_LENGTH),
  labels: z.array(z.string().max(MAX_QUERY_VALUE_LENGTH)).max(MAX_OBJECT_KEYS),
  properties: z.array(z.string().max(MAX_QUERY_VALUE_LENGTH)).max(MAX_OBJECT_KEYS),
  globalId: z.number().int(),
  contentId: z.number().int(),
  artifactType: z.string().min(1).max(256),
};

const PAGE_KEYS: readonly string[] = ["limit", "offset", "order", "orderby"];

/** Query parameter names accepted by each operation. */
const QUERY_KEYS: Record<string, readonly string[]> = {
  listGroups: PAGE_KEYS,
  listArtifactsInGroup: PAGE_KEYS,
  listArtifactVersions: ["offset", "limit"],
  searchArtifacts: [
    ...PAGE_KEYS,
    "name",
    "labels",
    "properties",
    "description",
    "group",
    "globalId",
    "contentId",
  ],
  searchArtifactsByContent: ["canonical", "artifactType", ...PAGE_KEYS],
  exportData: ["forBrowser"],
  createArtifact: ["ifExists", "canonical"],
  getArtifactVersionMetaDataByContent: ["canonical"],
  getLatestArtifact: ["dereference"],
  getArtifactVersion: ["dereference"],
  getContentByGlobalId: ["dereference"],
};

const ARTIFACT_HEADER_SCHEMAS: Record<string, z.ZodTypeAny> = {
  artifactType: z.string().min(1).max(256),
  artifactId: idSchema,
  version: z.string().max(512),
  name: z.string().max(512),
  nameEncoded: z.string().max(512),
  description: z.string().max(4096),
  descriptionEncoded: z.string().max(4096),
};

/** Operations carrying the artifact metadata headers. */
const HEADER_OPERATIONS: ReadonlySet<string> = new Set<string>([
  "createArtifact",
  "updateArtifact",
  "createArtifactVersion",
]);

/** Operations carrying a request body, and the field name of that body. */
const BODY_FIELDS: Record<string, string> = {
  importData: "data",
  searchArtifactsByContent: "data",
  createArtifact: "content",
  updateArtifact: "content",
  getArtifactVersionMetaDataByContent: "content",
  testUpdateArtifact: "content",
  createArtifactVersion: "content",
};

/** Bodies accepted by the remaining write operations. */
const GENERIC_BODY_OPERATIONS: ReadonlySet<string> = new Set<string>([
  "createRoleMapping",
  "updateRoleMapping",
  "createGlobalRule",
  "updateGlobalRuleConfig",
  "createGroup",
  "updateArtifactMetaData",
  "updateArtifactOwner",
  "createArtifactRule",
  "updateArtifactRuleConfig",
  "updateArtifactState",
  "updateArtifactVersionMetaData",
  "updateArtifactVersionState",
  "updateConfigProperty",
  "setLogConfiguration",
]);

/** Body field name of one operation, or `undefined` when it takes no body. */
export function bodyField(operationId: string): string | undefined {
  const named = BODY_FIELDS[operationId];
  if (named !== undefined) {
    return named;
  }
  return GENERIC_BODY_OPERATIONS.has(operationId) ? "body" : undefined;
}

/** Strict Zod schema of one operation, generated from its path template. */
export function operationSchema(operationId: string, template: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = pathShape(template);
  for (const key of QUERY_KEYS[operationId] ?? []) {
    const schema = QUERY_SCHEMAS[key];
    if (schema !== undefined) {
      shape[key] = schema.optional();
    }
  }
  if (HEADER_OPERATIONS.has(operationId)) {
    for (const [key, schema] of Object.entries(ARTIFACT_HEADER_SCHEMAS)) {
      shape[key] = schema.optional();
    }
  }
  const field = bodyField(operationId);
  if (field !== undefined) {
    shape[field] = contentSchema;
  }
  return z.object(shape).strict();
}

/** Every operation with its generated schema, in document order. */
export const OPERATION_SCHEMAS: readonly {
  operationId: string;
  path: string;
  schema: z.ZodTypeAny;
}[] = ROUTES.map(([, path, operationId]) => ({
  operationId,
  path,
  schema: operationSchema(operationId, path),
}));
