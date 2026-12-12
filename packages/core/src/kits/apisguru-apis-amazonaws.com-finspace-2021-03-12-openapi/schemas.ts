/**
 * Zod vocabulary for the FinSpace MCP tool inputs.
 *
 * Every tool schema is generated from its endpoint row: path parameters and
 * fragment query parameters are required, declared query and body fields keep
 * the optionality the row gives them, and each name is looked up in a shared
 * vocabulary instead of being typed out once per tool.
 */
import { z } from "zod";
import {
  fieldName,
  fieldOptional,
  isBodyMethod,
  pathParamNames,
  requiredQueryNames,
  type Row,
} from "./catalog";

/** Longest single string accepted from a tool caller. */
const MAX_STRING = 10_000_000;

/** FinSpace environment identifier. */
export const idSchema = z
  .string()
  .min(1)
  .max(32)
  .describe("FinSpace environment identifier, 1-32 characters.");

/** Named resource identifier shared by databases, clusters and users. */
export function nameSchema(label: string): z.ZodString {
  return z
    .string()
    .min(3)
    .max(63)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9-_]*[a-zA-Z0-9]$/)
    .describe(`${label} name, 3-63 characters of letters, digits, '-' or '_'.`);
}

/** Idempotency token. */
export const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Idempotency token; retries with the same token return the original result.");

/** Opaque pagination token. */
export const paginationTokenSchema = z
  .string()
  .min(1)
  .max(1000)
  .describe("Opaque pagination token returned by a previous truncated response.");

/** Page size. */
export const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .describe("Maximum number of results per page (0-100).");

/** Map of tag key to tag value. */
export const tagMapSchema: z.ZodType<Record<string, string>> = z
  .record(
    z.string().min(1).max(50),
    z
      .string()
      .min(1)
      .max(256)
      .regex(/^[a-zA-Z0-9+\-=._:@ ]+$/)
  )
  .describe("Map of tag key to tag value.");

/** SAML federation configuration. */
export const federationParametersSchema = z
  .object({
    samlMetadataDocument: z.string().min(1000).max(MAX_STRING).optional(),
    samlMetadataURL: z.string().min(1).max(1000).optional(),
    applicationCallBackURL: z.string().min(1).max(1000).optional(),
    federationURN: z.string().min(1).max(255).optional(),
    federationProviderName: z.string().min(1).max(32).optional(),
    attributeMap: z.record(z.string().min(1).max(32), z.string().min(1).max(1000)).optional(),
  })
  .describe("Configuration used when the federation mode is FEDERATED.");

/** Authentication mode of an environment. */
export const federationModeSchema = z.enum(["FEDERATED", "LOCAL"]);

/** Superuser contact details. */
export const superuserParametersSchema = z.object({
  emailAddress: z.string().min(1).max(128).optional(),
  firstName: z.string().min(1).max(50).optional(),
  lastName: z.string().min(1).max(50).optional(),
});

/** One change applied to a database by a changeset. */
export const changeRequestSchema = z.object({
  changeType: z.enum(["PUT", "DELETE"]),
  s3Path: z.string().min(9).max(1093).optional(),
  dbPath: z.string().min(1).max(1025),
});

/** DNS server used by Route 53 outbound resolvers. */
export const dnsServerSchema = z.object({
  customDNSServerName: z.string().min(3).max(255),
  customDNSServerIP: z.string().min(7).max(15),
});

/** Transit gateway attachment configuration. */
export const transitGatewayConfigurationSchema = z.object({
  transitGatewayID: z.string().min(1).max(32),
  routableCIDRSpace: z
    .string()
    .regex(
      /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\/26$/
    ),
});

/** IAM role ARN assumed by a kdb user or cluster. */
export const iamRoleSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:aws[a-z-]*:iam::\d{12}:role\/?[a-zA-Z_0-9+=,.@\-_/]+$/);

/** Cluster kind. */
export const clusterTypeSchema = z.enum(["HDB", "RDB", "GATEWAY"]);

/** Schemas of path parameters, by name. */
const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  environmentId: idSchema,
  databaseName: nameSchema("Database"),
  clusterName: nameSchema("Cluster"),
  userName: z.string().min(1).max(50).regex(/^[0-9A-Za-z_-]{1,50}$/),
  changesetId: z.string().min(1).max(26),
  resourceArn: z.string().min(20).max(2048),
};

/** Schemas of query parameters, by name. */
const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  clientToken: clientTokenSchema,
  nextToken: paginationTokenSchema,
  maxResults: maxResultsSchema,
  tagKeys: z.array(z.string().min(1).max(128)).min(1).max(50),
  clusterType: clusterTypeSchema,
  userArn: z.string().min(20).max(2048),
};

/** Schemas of JSON body fields, by name. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  name: z.string().min(1).max(255),
  description: z.string().min(1).max(1000),
  kmsKeyId: z.string().min(1).max(1000),
  tags: tagMapSchema,
  federationMode: federationModeSchema,
  federationParameters: federationParametersSchema,
  superuserParameters: superuserParametersSchema,
  dataBundles: z.array(z.string().min(20).max(2048)),
  changeRequests: z.array(changeRequestSchema).min(1).max(32),
  clientToken: clientTokenSchema,
  databaseName: nameSchema("Database"),
  clusterName: nameSchema("Cluster"),
  clusterType: clusterTypeSchema,
  releaseLabel: z.string().min(1).max(16),
  azMode: z.enum(["SINGLE", "MULTI"]),
  userName: z.string().min(1).max(50).regex(/^[0-9A-Za-z_-]{1,50}$/),
  iamRole: iamRoleSchema,
  databases: z.array(z.object({ databaseName: nameSchema("Database") }).passthrough()),
  transitGatewayConfiguration: transitGatewayConfigurationSchema,
  customDNSConfiguration: z.array(dnsServerSchema),
};

/**
 * Builds the strict input schema of one tool from its row. Request bodies keep
 * unknown fields so service-side validation still sees every caller field.
 */
export function buildInputSchema(row: Row): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(row)) {
    shape[name] = PATH_SCHEMAS[name] ?? z.string().min(1);
  }
  for (const name of requiredQueryNames(row)) {
    shape[name] = QUERY_SCHEMAS[name] ?? z.string().min(1);
  }
  for (const field of row.q) {
    const name = fieldName(field);
    const base = QUERY_SCHEMAS[name] ?? z.string().min(1);
    shape[name] = fieldOptional(field) ? base.optional() : base;
  }
  for (const field of row.b) {
    const name = fieldName(field);
    const base = BODY_SCHEMAS[name] ?? z.unknown();
    shape[name] = fieldOptional(field) ? base.optional() : base;
  }
  const object = z.object(shape);
  return isBodyMethod(row.m) ? object.passthrough() : object;
}
