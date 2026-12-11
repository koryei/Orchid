/**
 * Reusable Zod field primitives for the MCP tool schemas.
 *
 * Each primitive mirrors one structure of the Lake Formation OpenAPI
 * document; the tool table composes them into a strict schema per operation.
 */
import { z } from "zod";

export const CATALOG_ID = z
  .string()
  .min(1)
  .max(255)
  .optional()
  .describe("The identifier for the Data Catalog. Defaults to the account ID.");

export const RESOURCE_ARN = z
  .string()
  .min(1)
  .describe("The Amazon Resource Name (ARN) of the resource.");

export const TRANSACTION_ID = z
  .string()
  .min(1)
  .max(255)
  .describe("An opaque identifier for a transaction.");

export const QUERY_ID = z.string().length(36).describe("The ID of the plan query operation.");

export const NEXT_TOKEN = z
  .string()
  .max(4096)
  .optional()
  .describe("A continuation token from a previous truncated response.");

export const MAX_RESULTS = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("The maximum number of results to return.");

export const PERMISSIONS = z
  .array(
    z.enum([
      "ALL",
      "SELECT",
      "ALTER",
      "DROP",
      "DELETE",
      "INSERT",
      "DESCRIBE",
      "CREATE_DATABASE",
      "CREATE_TABLE",
      "DATA_LOCATION_ACCESS",
      "CREATE_LF_TAG",
      "ASSOCIATE",
      "GRANT_WITH_LF_TAG_EXPRESSION",
    ])
  )
  .describe("The permissions granted to the principal on the resource.");

export const PRINCIPAL = z
  .object({
    DataLakePrincipalIdentifier: z.string().min(1).max(255).optional(),
  })
  .strict()
  .describe("The Lake Formation principal. Supported principals are IAM users or IAM roles.");

export const RESOURCE = z
  .record(z.unknown())
  .describe("A structure for the resource: Catalog, Database, Table, LFTag and friends.");

export const LF_TAG_KEY = z.string().min(1).max(128).describe("The key-name for the LF-tag.");

export const TAG_VALUES = z
  .array(z.string().max(256))
  .min(1)
  .max(50)
  .describe("A list of possible values an attribute can take.");

export const LF_TAGS = z
  .array(z.object({ CatalogId: CATALOG_ID, TagKey: LF_TAG_KEY, TagValues: TAG_VALUES }).strict())
  .min(1)
  .max(50)
  .describe("The LF-tags associated with the operation.");

export const EXPRESSION = z
  .array(z.object({ TagKey: LF_TAG_KEY, TagValues: TAG_VALUES }).strict())
  .describe("A list of LF-tag conditions that a resource must match.");

export const TABLE_DATA = z
  .object({
    TableCatalogId: z.string().min(1).max(255),
    DatabaseName: z.string().min(1).max(255),
    TableName: z.string().min(1).max(255),
    Name: z.string().min(1).max(255),
    RowFilter: z.record(z.unknown()).optional(),
    ColumnNames: z.array(z.string().min(1)).optional(),
    ColumnWildcard: z.record(z.unknown()).optional(),
    VersionId: z.string().min(1).max(255).optional(),
  })
  .strict()
  .describe("A structure that describes certain columns on certain rows.");

export const DATABASE_NAME = z.string().min(1).max(255).describe("A database in the Glue Data Catalog.");

export const TABLE_NAME = z.string().min(1).max(255).describe("A table in the database.");

export const ENTRIES = z
  .array(
    z
      .object({
        Id: z.string().min(1).max(255),
        Principal: PRINCIPAL.optional(),
        Resource: RESOURCE.optional(),
        Permissions: PERMISSIONS.optional(),
        PermissionsWithGrantOption: PERMISSIONS.optional(),
      })
      .strict()
  )
  .min(1)
  .max(20)
  .describe("A list of up to 20 entries for resource permissions.");

export const DATA_LAKE_SETTINGS = z
  .record(z.unknown())
  .describe("The data lake administrators and default permissions.");

export const DURATION_SECONDS = z
  .number()
  .int()
  .min(900)
  .max(43200)
  .optional()
  .describe("The time period, in seconds, for the temporary credentials.");

export const AUDIT_CONTEXT = z
  .object({ AdditionalAuditContext: z.string().max(2048).optional() })
  .strict()
  .optional()
  .describe("Auditing information for the privileged API.");

export const PARTITION = z.record(z.unknown()).describe("The values identifying a single partition.");

export const WORK_UNIT_ID = z
  .number()
  .int()
  .min(0)
  .describe("The work unit ID for which to get results.");

export const WORK_UNIT_TOKEN = z
  .string()
  .min(1)
  .describe("A work token used to query the service.");
