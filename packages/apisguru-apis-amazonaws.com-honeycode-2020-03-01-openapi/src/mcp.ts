/**
 * Semantic MCP server for Amazon Honeycode (2020-03-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Inputs are budgeted (size and nesting) and checked for prototype-pollution
 * keys before a schema ever sees them, and validation errors are redacted.
 */
import { z } from "zod";
import {
  HoneycodeClient,
  PATHS,
  type BatchCreateTableRowsInput,
  type BatchDeleteTableRowsInput,
  type BatchUpdateTableRowsInput,
  type BatchUpsertTableRowsInput,
  type DescribeTableDataImportJobInput,
  type GetScreenDataInput,
  type InvokeScreenAutomationInput,
  type JsonObject,
  type ListTableColumnsInput,
  type ListTableRowsInput,
  type ListTablesInput,
  type ListTagsForResourceInput,
  type QueryTableRowsInput,
  type StartTableDataImportJobInput,
  type TagResourceInput,
  type UntagResourceInput,
} from "./client";
import {
  assertNoPrototypePollution,
  assertPayloadBudget,
  redactSecrets,
} from "./security";

/** Rejects control characters, which would corrupt logs, paths or headers. */
const noControlChars = (value: string): boolean => !/[\u0000-\u001f\u007f]/.test(value);

/** True when no key of `value` can pollute a prototype. */
function hasSafeKeys(value: unknown): boolean {
  try {
    assertNoPrototypePollution(value);
    return true;
  } catch {
    return false;
  }
}

const resourceId = z
  .string()
  .regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/)
  .describe("Resource identifier, a 36 character hexadecimal UUID.");

const rowId = z
  .string()
  .max(200)
  .regex(
    /^row:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/
  )
  .describe("Row identifier shaped row:<table-uuid>/<row-uuid>.");

const resourceArn = z
  .string()
  .min(1)
  .max(256)
  .regex(/^arn:aws:honeycode:[a-z0-9-]+:[0-9]{12}:[a-zA-Z]+:[A-Za-z0-9_-]+$/)
  .refine(noControlChars, "control characters are not allowed")
  .refine((value) => !value.includes(".."), "path traversal is not allowed")
  .describe("Amazon Resource Name of a workbook, table, screen or screen automation.");

const clientRequestToken = z
  .string()
  .min(32)
  .max(64)
  .refine(noControlChars, "control characters are not allowed")
  .describe("Idempotency token, valid for a few minutes, used to dedupe retried requests.");

const paginationToken = z
  .string()
  .min(1)
  .max(1024)
  .refine(noControlChars, "control characters are not allowed")
  .describe("Opaque pagination token returned by a previous page of results.");

const maxResults = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return in a single page, between 1 and 100.");

const cellInput = z
  .object({
    fact: z
      .string()
      .max(8192)
      .refine(noControlChars, "control characters are not allowed")
      .optional()
      .describe("Single value entered into the cell."),
    facts: z
      .array(z.string().max(8192).refine(noControlChars, "control characters are not allowed"))
      .max(220)
      .optional()
      .describe("Values entered into a ROWSET cell."),
  })
  .describe("Value to write into one cell: either a fact or a list of facts.");

const rowDataInput = z
  .record(cellInput)
  .refine((value) => Object.keys(value).length >= 1, "at least one column")
  .refine((value) => Object.keys(value).length <= 100, "at most 100 columns")
  .refine(hasSafeKeys, "unsafe keys")
  .describe("Map of column id to the cell value to write.");

const filter = z
  .object({
    formula: z
      .string()
      .min(1)
      .max(8192)
      .refine(noControlChars, "control characters are not allowed")
      .describe("Filter formula returning zero or more rows."),
    contextRowId: rowId.optional().describe("Row used as context when evaluating the formula."),
  })
  .describe("Filter formula and the optional context row it is evaluated against.");

const failedBatchItems = z
  .array(
    z.object({
      id: z.string().describe("Batch item id or row id that failed."),
      errorMessage: z.string().describe("Why the batch item failed."),
    })
  )
  .describe("Batch items the service rejected.");

const workbookCursor = z.number().int().describe("Workbook cursor after the operation.");

const tableRow = z
  .object({
    rowId: rowId.describe("Identifier of the row."),
    cells: z
      .array(
        z.object({
          formula: z.string().optional().describe("Formula contained in the cell."),
          format: z.string().optional().describe("Format of the cell."),
          rawValue: z.string().optional().describe("Raw value of the cell."),
          formattedValue: z.string().optional().describe("Displayed value of the cell."),
          formattedValues: z.array(z.string()).optional().describe("Values of a ROWSET cell."),
        })
      )
      .describe("Cells of the row, in column order."),
  })
  .describe("One row of a table.");

const variableValue = z
  .object({
    rawValue: z
      .string()
      .max(32767)
      .refine(noControlChars, "control characters are not allowed")
      .describe("Raw value of the screen variable."),
  })
  .describe("Value of one screen variable.");

const variableMap = z
  .record(variableValue)
  .refine((value) => Object.keys(value).length <= 100, "at most 100 variables")
  .describe("Map of screen variable name to its value.");

/**
 * Returns true when `value` is an https URL without credentials and without a
 * loopback, link-local or metadata host, the shapes an SSRF attempt targets.
 */
function isSafeImportUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") {
      return false;
    }
    if (parsed.username.length > 0 || parsed.password.length > 0) {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "[::1]" ||
      host === "::1" ||
      host.endsWith(".localhost") ||
      host === "169.254.169.254" ||
      host === "metadata.google.internal" ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const importDataSource = z
  .object({
    dataSourceConfig: z
      .object({
        dataSourceUrl: z
          .string()
          .max(8000)
          .regex(/^https:\/\/[^\n\r\x00\x08\x0B\x0C\x0E\x1F]*$/)
          .refine(isSafeImportUrl, "import URL must be a public https URL")
          .describe("HTTPS URL the import source is downloaded from."),
      })
      .optional()
      .describe("Configuration of the import data source."),
  })
  .describe("Source of the data being imported.");

const importOptions = z
  .object({
    destinationOptions: z
      .object({
        columnMap: z
          .record(z.object({ columnIndex: z.number().int().min(1).optional() }))
          .refine((value) => Object.keys(value).length <= 100, "at most 100 columns")
          .describe("Map of column id to import properties."),
      })
      .optional()
      .describe("Options relating to the destination of the import."),
    delimitedTextOptions: z
      .object({
        delimiter: z.string().min(1).max(1).describe("Delimiter separating columns."),
        hasHeaderRow: z.boolean().optional().describe("Whether the file has a header row."),
        ignoreEmptyRows: z.boolean().optional().describe("Whether empty rows are skipped."),
        dataCharacterEncoding: z
          .enum(["UTF-8", "US-ASCII", "ISO-8859-1", "UTF-16BE", "UTF-16LE", "UTF-16"])
          .optional()
          .describe("Encoding of the input file."),
      })
      .optional()
      .describe("Options relating to parsing delimited text."),
  })
  .describe("Options that shape how the import is parsed and applied.");

const jobStatus = z
  .enum(["SUBMITTED", "IN_PROGRESS", "COMPLETED", "FAILED"])
  .describe("Status of the import job.");

const importJobResult = z
  .object({
    jobStatus: jobStatus.describe("Current status of the import job."),
    message: z.string().describe("Details about the current status."),
    errorCode: z
      .enum([
        "ACCESS_DENIED",
        "INVALID_URL_ERROR",
        "INVALID_IMPORT_OPTIONS_ERROR",
        "INVALID_TABLE_ID_ERROR",
        "INVALID_TABLE_COLUMN_ID_ERROR",
        "TABLE_NOT_FOUND_ERROR",
        "FILE_EMPTY_ERROR",
        "INVALID_FILE_TYPE_ERROR",
        "FILE_PARSING_ERROR",
        "FILE_SIZE_LIMIT_ERROR",
        "FILE_NOT_FOUND_ERROR",
        "UNKNOWN_ERROR",
        "RESOURCE_NOT_FOUND_ERROR",
        "SYSTEM_LIMIT_ERROR",
      ])
      .optional()
      .describe("Reason for the failure when the job status is FAILED."),
  })
  .describe("Status and details of a table data import job.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: HoneycodeClient) => Promise<unknown>;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: HoneycodeClient;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: HoneycodeClient) => Promise<unknown>;
}

let sharedClient: HoneycodeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): HoneycodeClient {
  if (sharedClient === null) {
    sharedClient = new HoneycodeClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: HoneycodeClient): Promise<unknown> => {
      try {
        assertPayloadBudget(input);
        assertNoPrototypePollution(input);
      } catch (error) {
        const reason = error instanceof Error ? error.message : "invalid input";
        return Promise.reject(new Error(`Invalid input for ${spec.name}: ${redactSecrets(reason)}`));
      }
      const parsed = spec.inputSchema.safeParse(input);
      if (!parsed.success) {
        const first = parsed.error.issues[0];
        const where = first === undefined ? "" : first.path.join(".");
        const why = first === undefined ? "validation failed" : first.message;
        const suffix = where.length > 0 ? ` at ${where}` : "";
        return Promise.reject(
          new Error(`Invalid input for ${spec.name}${suffix}: ${redactSecrets(why)}`)
        );
      }
      const active = client ?? getSharedClient();
      return spec.handler(parsed.data, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchCreateTableRows",
    description:
      "Creates one or more rows at the end of a table in a workbook, setting the given cells.",
    method: "POST",
    path: PATHS.batchCreateTableRows,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook where the new rows are added."),
      tableId: resourceId.describe("Table where the new rows are added."),
      rowsToCreate: z
        .array(
          z.object({
            batchItemId: z
              .string()
              .min(1)
              .max(64)
              .refine(noControlChars, "control characters are not allowed")
              .describe("Client identifier of the row."),
            cellsToCreate: rowDataInput,
          })
        )
        .min(1)
        .max(100)
        .describe("Rows to create at the end of the table."),
      clientRequestToken: clientRequestToken.optional(),
    }),
    handler: (input, client) => client.batchCreateTableRows(input as BatchCreateTableRowsInput),
  }),
  defineTool({
    name: "BatchDeleteTableRows",
    description: "Deletes one or more rows, identified by row id, from a table in a workbook.",
    method: "POST",
    path: PATHS.batchDeleteTableRows,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook where the rows are deleted."),
      tableId: resourceId.describe("Table where the rows are deleted."),
      rowIds: z.array(rowId).min(1).max(100).describe("Row ids to delete."),
      clientRequestToken: clientRequestToken.optional(),
    }),
    handler: (input, client) => client.batchDeleteTableRows(input as BatchDeleteTableRowsInput),
  }),
  defineTool({
    name: "BatchUpdateTableRows",
    description: "Updates one or more rows of a table, setting the given cells per row.",
    method: "POST",
    path: PATHS.batchUpdateTableRows,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook where the rows are updated."),
      tableId: resourceId.describe("Table where the rows are updated."),
      rowsToUpdate: z
        .array(
          z.object({
            rowId: rowId.describe("Row to update."),
            cellsToUpdate: rowDataInput,
          })
        )
        .min(1)
        .max(100)
        .describe("Rows to update in the table."),
      clientRequestToken: clientRequestToken.optional(),
    }),
    handler: (input, client) => client.batchUpdateTableRows(input as BatchUpdateTableRowsInput),
  }),
  defineTool({
    name: "BatchUpsertTableRows",
    description:
      "Upserts one or more rows: matching rows found by the filter formula are updated, otherwise a row is appended.",
    method: "POST",
    path: PATHS.batchUpsertTableRows,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook where the rows are upserted."),
      tableId: resourceId.describe("Table where the rows are upserted."),
      rowsToUpsert: z
        .array(
          z.object({
            batchItemId: z
              .string()
              .min(1)
              .max(64)
              .refine(noControlChars, "control characters are not allowed")
              .describe("Client identifier of the item."),
            filter: filter.describe("Filter formula finding the rows to update."),
            cellsToUpdate: rowDataInput,
          })
        )
        .min(1)
        .max(100)
        .describe("Rows to upsert in the table."),
      clientRequestToken: clientRequestToken.optional(),
    }),
    handler: (input, client) => client.batchUpsertTableRows(input as BatchUpsertTableRowsInput),
  }),
  defineTool({
    name: "DescribeTableDataImportJob",
    description: "Retrieves the status and details of a table data import job.",
    method: "GET",
    path: PATHS.describeTableDataImportJob,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook the data was imported into."),
      tableId: resourceId.describe("Table the data was imported into."),
      jobId: z
        .string()
        .min(1)
        .max(100)
        .refine(noControlChars, "control characters are not allowed")
        .describe("Job id returned by StartTableDataImportJob."),
    }),
    handler: (input, client) =>
      client.describeTableDataImportJob(input as DescribeTableDataImportJobInput),
  }),
  defineTool({
    name: "GetScreenData",
    description:
      "Retrieves data from a screen in a Honeycode app, optionally setting screen variables.",
    method: "POST",
    path: PATHS.getScreenData,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook that contains the screen."),
      appId: resourceId.describe("App that contains the screen."),
      screenId: resourceId.describe("Screen to read."),
      variables: variableMap.optional(),
      maxResults: maxResults.optional(),
      nextToken: paginationToken.optional(),
    }),
    handler: (input, client) => client.getScreenData(input as GetScreenDataInput),
  }),
  defineTool({
    name: "InvokeScreenAutomation",
    description: "Invokes an action defined on a screen, optionally passing variables and a row.",
    method: "POST",
    path: PATHS.invokeScreenAutomation,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook that contains the screen automation."),
      appId: resourceId.describe("App that contains the screen automation."),
      screenId: resourceId.describe("Screen that contains the automation."),
      automationId: resourceId.describe("Automation action to perform."),
      variables: variableMap.optional(),
      rowId: rowId.optional().describe("Row for automations defined inside a block."),
      clientRequestToken: clientRequestToken.optional(),
    }),
    handler: (input, client) =>
      client.invokeScreenAutomation(input as InvokeScreenAutomationInput),
  }),
  defineTool({
    name: "ListTableColumns",
    description: "Lists every column of a table in a workbook.",
    method: "GET",
    path: PATHS.listTableColumns,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook that contains the table."),
      tableId: resourceId.describe("Table whose columns are listed."),
      nextToken: paginationToken.optional(),
    }),
    handler: (input, client) => client.listTableColumns(input as ListTableColumnsInput),
  }),
  defineTool({
    name: "ListTableRows",
    description: "Lists rows of a table in a workbook, optionally restricted to given row ids.",
    method: "POST",
    path: PATHS.listTableRows,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook that contains the table."),
      tableId: resourceId.describe("Table whose rows are listed."),
      rowIds: z.array(rowId).min(1).max(100).optional().describe("Only these rows are returned."),
      maxResults: maxResults.optional(),
      nextToken: paginationToken.optional(),
    }),
    handler: (input, client) => client.listTableRows(input as ListTableRowsInput),
  }),
  defineTool({
    name: "ListTables",
    description: "Lists every table of a workbook.",
    method: "GET",
    path: PATHS.listTables,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook whose tables are listed."),
      maxResults: maxResults.optional(),
      nextToken: paginationToken.optional(),
    }),
    handler: (input, client) => client.listTables(input as ListTablesInput),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags attached to an ARN-able resource.",
    method: "GET",
    path: PATHS.listTagsForResource,
    inputSchema: z.object({ resourceArn }),
    handler: (input, client) =>
      client.listTagsForResource(input as ListTagsForResourceInput),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to an ARN-able resource such as a workbook, table or screen.",
    method: "POST",
    path: PATHS.tagResource,
    inputSchema: z.object({
      resourceArn,
      tags: z
        .record(
          z
            .string()
            .min(1)
            .max(256)
            .refine(noControlChars, "control characters are not allowed")
        )
        .refine((value) => Object.keys(value).length <= 100, "at most 100 tags")
        .refine(hasSafeKeys, "unsafe keys")
        .describe("Tags to apply to the resource."),
    }),
    handler: (input, client) => client.tagResource(input as TagResourceInput),
  }),
  defineTool({
    name: "QueryTableRows",
    description: "Queries the rows of a table using a filter formula.",
    method: "POST",
    path: PATHS.queryTableRows,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook whose rows are queried."),
      tableId: resourceId.describe("Table whose rows are queried."),
      filterFormula: filter.describe("Filter formula selecting the matching rows."),
      maxResults: maxResults.optional(),
      nextToken: paginationToken.optional(),
    }),
    handler: (input, client) => client.queryTableRows(input as QueryTableRowsInput),
  }),
  defineTool({
    name: "StartTableDataImportJob",
    description: "Starts an import job on a table and returns the id of the new job.",
    method: "POST",
    path: PATHS.startTableDataImportJob,
    inputSchema: z.object({
      workbookId: resourceId.describe("Workbook the rows are imported into."),
      tableId: resourceId.describe("Table the rows are imported into."),
      dataSource: importDataSource,
      dataFormat: z.enum(["DELIMITED_TEXT"]).describe("Format of the imported data."),
      importOptions,
      clientRequestToken,
    }),
    handler: (input, client) =>
      client.startTableDataImportJob(input as StartTableDataImportJobInput),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags, identified by key, from an ARN-able resource.",
    method: "DELETE",
    path: PATHS.untagResource,
    inputSchema: z.object({
      resourceArn,
      tagKeys: z
        .array(
          z
            .string()
            .min(1)
            .max(100)
            .refine(noControlChars, "control characters are not allowed")
        )
        .max(100)
        .describe("Tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceInput),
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
  client?: HoneycodeClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${redactSecrets(name)}`);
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

export { failedBatchItems, importJobResult, tableRow, workbookCursor };
