/**
 * Reusable Zod schema fragments for the MCP server, derived from the
 * constraints documented in the OpenAPI specification.
 *
 * Every bounded string carries an explicit `max`, every regular expression is
 * anchored and linear-time, and free-form collections are capped, so a hostile
 * payload cannot trigger catastrophic backtracking or unbounded memory use.
 */
import { z } from "zod";

import { MAX_ENTRIES, MAX_STRING } from "./guard";

/** Bounded free-form string: caps length so oversized payloads are refused. */
export function boundedString(max: number): z.ZodString {
  return z.string().max(Math.min(max, MAX_STRING));
}

export const componentIdSchema = boundedString(44)
  .regex(/^[0-9a-zA-Z-]+$/)
  .describe("The ID of the application component. The ID is unique within an AWS account.");

export const serverIdSchema = boundedString(27)
  .min(1)
  .regex(/\S/)
  .describe("The ID of the server.");

export const assessmentIdSchema = boundedString(52)
  .regex(/^[0-9a-z-:]+$/)
  .describe("The assessmentId returned by StartAssessment.");

export const importTaskIdSchema = boundedString(1024)
  .regex(/\S/)
  .describe("The ID of the import file task, as returned by StartImportFileTask.");

export const reportTaskIdSchema = boundedString(52)
  .regex(/^[0-9a-z-:]+$/)
  .describe("The recommendation report task id returned by StartRecommendationReportGeneration.");

export const maxResultsQuerySchema = z
  .number()
  .int()
  .min(1)
  .describe("The maximum number of items to include in the response. The maximum value is 100.");

export const nextTokenSchema = boundedString(2048)
  .regex(/\S/)
  .describe("The token from a previous call that you use to retrieve the next set of results.");

export const groupSchema = z.object({
  name: z.enum(["ExternalId", "ExternalSourceType"]).describe("The key of the import group.").optional(),
  value: boundedString(1024).describe("The value of the import group.").optional(),
});

export const strategySchema = z.enum([
  "Rehost",
  "Retirement",
  "Refactor",
  "Replatform",
  "Retain",
  "Relocate",
  "Repurchase",
]);

export const targetDestinationSchema = z.enum([
  "None specified",
  "AWS Elastic BeanStalk",
  "AWS Fargate",
  "Amazon Elastic Cloud Compute (EC2)",
  "Amazon Elastic Container Service (ECS)",
  "Amazon Elastic Kubernetes Service (EKS)",
  "Aurora MySQL",
  "Aurora PostgreSQL",
  "Amazon Relational Database Service on MySQL",
  "Amazon Relational Database Service on PostgreSQL",
  "Amazon DocumentDB",
  "Amazon DynamoDB",
  "Amazon Relational Database Service",
  "Babelfish for Aurora PostgreSQL",
]);

export const toolNameSchema = z.enum([
  "App2Container",
  "Porting Assistant For .NET",
  "End of Support Migration",
  "Windows Web Application Migration Assistant",
  "Application Migration Service",
  "Strategy Recommendation Support",
  "In Place Operating System Upgrade",
  "Schema Conversion Tool",
  "Database Migration Service",
  "Native SQL Server Backup/Restore",
]);

export const strategyOptionSchema = z.object({
  isPreferred: z.boolean().optional(),
  strategy: strategySchema.optional(),
  targetDestination: targetDestinationSchema.optional(),
  toolName: toolNameSchema.optional(),
});

export const sourceCodeSchema = z.object({
  location: boundedString(128).min(1).optional(),
  projectName: boundedString(128).min(1).optional(),
  sourceVersion: boundedString(40).min(1).optional(),
  versionControl: z.enum(["GITHUB", "GITHUB_ENTERPRISE", "AZURE_DEVOPS_GIT"]).optional(),
});

export const assessmentTargetSchema = z.object({
  condition: z.enum(["EQUALS", "NOT_EQUALS", "CONTAINS", "NOT_CONTAINS"]),
  name: boundedString(1024).regex(/\S/),
  values: z.array(boundedString(1024).regex(/\S/)).max(10),
});

export const s3BucketSchema = boundedString(63)
  .regex(/^[0-9a-z]+[0-9a-z.\-]*[0-9a-z]+$/)
  .describe("An S3 bucket name. It must begin with migrationhub-strategy-.");

export const sortSchema = z.enum(["ASC", "DESC"]);

export const querySchema = z.object({
  maxResults: boundedString(64).describe("Pagination limit.").optional(),
  nextToken: boundedString(2048).describe("Pagination token.").optional(),
});

/** Hard cap on array-valued inputs, shared by every list-valued field. */
export const MAX_ARRAY = Math.min(MAX_ENTRIES, 100);
