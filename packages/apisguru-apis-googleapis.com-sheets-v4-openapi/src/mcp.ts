import { z } from "zod";
import { ApiError, OrchidClient, type JsonObject, type ValueRange } from "./client";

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

/** Semantic MCP server exposing every operation of the Sheets API v4. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-sheets-v4-openapi";
const SERVER_VERSION = "4.0.0";

const jsonObjectSchema = z.record(z.string(), z.unknown()).describe("Arbitrary JSON request body");

const xgafvSchema = z.enum(["1", "2"]).optional().describe("V1 error format");
const accessTokenSchema = z.string().min(1).optional().describe("OAuth access token");
const altSchema = z.enum(["json", "media", "proto"]).optional().describe("Data format for the response");
const callbackSchema = z.string().min(1).optional().describe("JSON-P callback name");
const fieldsSchema = z.string().min(1).optional().describe("Selector for fields to include in a partial response");
const keySchema = z.string().min(1).optional().describe("API key for the Google Cloud project");
const oauthTokenSchema = z.string().min(1).optional().describe("OAuth 2.0 token for the current user");
const prettyPrintSchema = z.boolean().optional().describe("Return the response with indentation and line breaks");
const quotaUserSchema = z.string().max(40).optional().describe("Quota bucket identifier of at most 40 characters");
const uploadProtocolSchema = z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart");
const uploadTypeSchema = z.string().min(1).optional().describe("Legacy upload protocol, e.g. media or multipart");

const spreadsheetIdSchema = z.string().min(1).describe("The ID of the spreadsheet");
const rangeSchema = z.string().min(1).describe("The A1 or R1C1 notation of the range, e.g. Sheet1!A1:D5");
const metadataIdSchema = z.number().int().describe("The ID of the developer metadata entry");
const sheetIdSchema = z.number().int().describe("The ID of the sheet");

const dimensionSchema = z.enum(["DIMENSION_UNSPECIFIED", "ROWS", "COLUMNS"]);
const valueRenderOptionSchema = z.enum(["FORMATTED_VALUE", "UNFORMATTED_VALUE", "FORMULA"]);
const dateTimeRenderOptionSchema = z.enum(["SERIAL_NUMBER", "FORMATTED_STRING"]);
const valueInputOptionSchema = z.enum(["INPUT_VALUE_OPTION_UNSPECIFIED", "RAW", "USER_ENTERED"]);

const cellValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

const valueRangeSchema = z
  .object({
    range: z.string().optional().describe("The range the values cover, in A1 notation"),
    majorDimension: dimensionSchema.optional().describe("The major dimension of the values"),
    values: z.array(z.array(cellValueSchema)).optional().describe("Row-major or column-major cell values"),
  })
  .strict()
  .describe("Data within a range of the spreadsheet");

const commonShape = {
  xgafv: xgafvSchema,
  accessToken: accessTokenSchema,
  alt: altSchema,
  callback: callbackSchema,
  fields: fieldsSchema,
  key: keySchema,
  oauthToken: oauthTokenSchema,
  prettyPrint: prettyPrintSchema,
  quotaUser: quotaUserSchema,
  uploadProtocol: uploadProtocolSchema,
  uploadType: uploadTypeSchema,
};

const readValuesShape = {
  majorDimension: dimensionSchema.optional().describe("The major dimension that results should use"),
  valueRenderOption: valueRenderOptionSchema.optional().describe("How values should be represented in the output"),
  dateTimeRenderOption: dateTimeRenderOptionSchema.optional().describe("How dates, times and durations are rendered"),
};

const writeValuesShape = {
  includeValuesInResponse: z.boolean().optional().describe("Include the updated values in the response"),
  responseValueRenderOption: valueRenderOptionSchema.optional().describe("How response values are rendered"),
  responseDateTimeRenderOption: dateTimeRenderOptionSchema.optional().describe("How response dates are rendered"),
  valueInputOption: valueInputOptionSchema.optional().describe("How the input data should be interpreted"),
};

const createInputSchema = z
  .object({
    body: jsonObjectSchema.optional().describe("A Spreadsheet resource describing the spreadsheet to create"),
    ...commonShape,
  })
  .strict();

const getSpreadsheetInputSchema = z
  .object({
    spreadsheetId: spreadsheetIdSchema,
    includeGridData: z.boolean().optional().describe("Return grid data with the spreadsheet"),
    ranges: z.array(z.string().min(1)).optional().describe("The ranges to retrieve from the spreadsheet"),
    ...commonShape,
  })
  .strict();

const getMetadataInputSchema = z
  .object({
    spreadsheetId: spreadsheetIdSchema,
    metadataId: metadataIdSchema,
    ...commonShape,
  })
  .strict();

const searchMetadataInputSchema = z
  .object({
    spreadsheetId: spreadsheetIdSchema,
    body: jsonObjectSchema.optional().describe("A SearchDeveloperMetadataRequest with data filters"),
    ...commonShape,
  })
  .strict();

const copySheetInputSchema = z
  .object({
    spreadsheetId: spreadsheetIdSchema,
    sheetId: sheetIdSchema,
    body: jsonObjectSchema.optional().describe("A CopySheetToAnotherSpreadsheetRequest with the destination ID"),
    ...commonShape,
  })
  .strict();

const getValuesInputSchema = z
  .object({
    spreadsheetId: spreadsheetIdSchema,
    range: rangeSchema,
    ...readValuesShape,
    ...commonShape,
  })
  .strict();

const updateValuesInputSchema = z
  .object({
    spreadsheetId: spreadsheetIdSchema,
    range: rangeSchema,
    body: valueRangeSchema.optional().describe("The ValueRange to write"),
    ...writeValuesShape,
    ...commonShape,
  })
  .strict();

const appendValuesInputSchema = z
  .object({
    spreadsheetId: spreadsheetIdSchema,
    range: rangeSchema,
    body: valueRangeSchema.optional().describe("The ValueRange to append"),
    insertDataOption: z.enum(["OVERWRITE", "INSERT_ROWS"]).optional().describe("How the input data should be inserted"),
    ...writeValuesShape,
    ...commonShape,
  })
  .strict();

const clearValuesInputSchema = z
  .object({
    spreadsheetId: spreadsheetIdSchema,
    range: rangeSchema,
    body: jsonObjectSchema.optional().describe("An optional ClearValuesRequest"),
    ...commonShape,
  })
  .strict();

const spreadsheetOnlyInputSchema = z
  .object({
    spreadsheetId: spreadsheetIdSchema,
    body: jsonObjectSchema.optional().describe("The JSON request body for this operation"),
    ...commonShape,
  })
  .strict();

const batchGetValuesInputSchema = z
  .object({
    spreadsheetId: spreadsheetIdSchema,
    ranges: z.array(z.string().min(1)).optional().describe("The ranges to retrieve values from"),
    ...readValuesShape,
    ...commonShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function commonParams(parsed: z.infer<typeof createInputSchema>): Parameters<OrchidClient["createSpreadsheet"]>[1] {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
  };
}

function bodyOf(body: JsonObject | undefined): JsonObject {
  return body ?? {};
}

function valueRangeOf(body: ValueRange | undefined): ValueRange {
  return body ?? {};
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "create_spreadsheet",
      description: "Create a new spreadsheet and return the created resource (POST /v4/spreadsheets).",
      method: "POST",
      path: "/v4/spreadsheets",
      operationId: "sheets.spreadsheets.create",
      inputSchema: createInputSchema,
      handler: (input) =>
        run(createInputSchema, input, (parsed) =>
          client.createSpreadsheet(bodyOf(parsed.body), commonParams(parsed))
        ),
    },
    {
      name: "get_spreadsheet",
      description:
        "Read a spreadsheet by ID, optionally including grid data or limited ranges (GET /v4/spreadsheets/{spreadsheetId}).",
      method: "GET",
      path: "/v4/spreadsheets/{spreadsheetId}",
      operationId: "sheets.spreadsheets.get",
      inputSchema: getSpreadsheetInputSchema,
      handler: (input) =>
        run(getSpreadsheetInputSchema, input, (parsed) =>
          client.getSpreadsheet(parsed.spreadsheetId, {
            includeGridData: parsed.includeGridData,
            ranges: parsed.ranges,
            ...commonParams(parsed),
          })
        ),
    },
    {
      name: "get_developer_metadata",
      description:
        "Return a developer metadata entry by ID (GET /v4/spreadsheets/{spreadsheetId}/developerMetadata/{metadataId}).",
      method: "GET",
      path: "/v4/spreadsheets/{spreadsheetId}/developerMetadata/{metadataId}",
      operationId: "sheets.spreadsheets.developerMetadata.get",
      inputSchema: getMetadataInputSchema,
      handler: (input) =>
        run(getMetadataInputSchema, input, (parsed) =>
          client.getDeveloperMetadata(parsed.spreadsheetId, parsed.metadataId, commonParams(parsed))
        ),
    },
    {
      name: "search_developer_metadata",
      description:
        "Return all developer metadata matching a set of data filters (POST /v4/spreadsheets/{spreadsheetId}/developerMetadata:search).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}/developerMetadata:search",
      operationId: "sheets.spreadsheets.developerMetadata.search",
      inputSchema: searchMetadataInputSchema,
      handler: (input) =>
        run(searchMetadataInputSchema, input, (parsed) =>
          client.searchDeveloperMetadata(parsed.spreadsheetId, bodyOf(parsed.body), commonParams(parsed))
        ),
    },
    {
      name: "copy_sheet_to",
      description:
        "Copy a single sheet into another spreadsheet and return the new sheet properties (POST /v4/spreadsheets/{spreadsheetId}/sheets/{sheetId}:copyTo).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}/sheets/{sheetId}:copyTo",
      operationId: "sheets.spreadsheets.sheets.copyTo",
      inputSchema: copySheetInputSchema,
      handler: (input) =>
        run(copySheetInputSchema, input, (parsed) =>
          client.copySheetTo(parsed.spreadsheetId, parsed.sheetId, bodyOf(parsed.body), commonParams(parsed))
        ),
    },
    {
      name: "get_values",
      description: "Read a range of values from a spreadsheet (GET /v4/spreadsheets/{spreadsheetId}/values/{range}).",
      method: "GET",
      path: "/v4/spreadsheets/{spreadsheetId}/values/{range}",
      operationId: "sheets.spreadsheets.values.get",
      inputSchema: getValuesInputSchema,
      handler: (input) =>
        run(getValuesInputSchema, input, (parsed) =>
          client.getValues(parsed.spreadsheetId, parsed.range, {
            majorDimension: parsed.majorDimension,
            valueRenderOption: parsed.valueRenderOption,
            dateTimeRenderOption: parsed.dateTimeRenderOption,
            ...commonParams(parsed),
          })
        ),
    },
    {
      name: "update_values",
      description: "Write values into a range of a spreadsheet (PUT /v4/spreadsheets/{spreadsheetId}/values/{range}).",
      method: "PUT",
      path: "/v4/spreadsheets/{spreadsheetId}/values/{range}",
      operationId: "sheets.spreadsheets.values.update",
      inputSchema: updateValuesInputSchema,
      handler: (input) =>
        run(updateValuesInputSchema, input, (parsed) =>
          client.updateValues(parsed.spreadsheetId, parsed.range, valueRangeOf(parsed.body), {
            includeValuesInResponse: parsed.includeValuesInResponse,
            responseValueRenderOption: parsed.responseValueRenderOption,
            responseDateTimeRenderOption: parsed.responseDateTimeRenderOption,
            valueInputOption: parsed.valueInputOption,
            ...commonParams(parsed),
          })
        ),
    },
    {
      name: "append_values",
      description:
        "Append values to a table detected inside a range (POST /v4/spreadsheets/{spreadsheetId}/values/{range}:append).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}/values/{range}:append",
      operationId: "sheets.spreadsheets.values.append",
      inputSchema: appendValuesInputSchema,
      handler: (input) =>
        run(appendValuesInputSchema, input, (parsed) =>
          client.appendValues(parsed.spreadsheetId, parsed.range, valueRangeOf(parsed.body), {
            includeValuesInResponse: parsed.includeValuesInResponse,
            insertDataOption: parsed.insertDataOption,
            responseValueRenderOption: parsed.responseValueRenderOption,
            responseDateTimeRenderOption: parsed.responseDateTimeRenderOption,
            valueInputOption: parsed.valueInputOption,
            ...commonParams(parsed),
          })
        ),
    },
    {
      name: "clear_values",
      description:
        "Clear the values of a range while keeping formatting (POST /v4/spreadsheets/{spreadsheetId}/values/{range}:clear).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}/values/{range}:clear",
      operationId: "sheets.spreadsheets.values.clear",
      inputSchema: clearValuesInputSchema,
      handler: (input) =>
        run(clearValuesInputSchema, input, (parsed) =>
          client.clearValues(parsed.spreadsheetId, parsed.range, bodyOf(parsed.body), commonParams(parsed))
        ),
    },
    {
      name: "batch_clear_values",
      description:
        "Clear one or more ranges of values in a spreadsheet (POST /v4/spreadsheets/{spreadsheetId}/values:batchClear).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}/values:batchClear",
      operationId: "sheets.spreadsheets.values.batchClear",
      inputSchema: spreadsheetOnlyInputSchema,
      handler: (input) =>
        run(spreadsheetOnlyInputSchema, input, (parsed) =>
          client.batchClearValues(parsed.spreadsheetId, bodyOf(parsed.body), commonParams(parsed))
        ),
    },
    {
      name: "batch_clear_values_by_data_filter",
      description:
        "Clear ranges selected by data filters (POST /v4/spreadsheets/{spreadsheetId}/values:batchClearByDataFilter).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}/values:batchClearByDataFilter",
      operationId: "sheets.spreadsheets.values.batchClearByDataFilter",
      inputSchema: spreadsheetOnlyInputSchema,
      handler: (input) =>
        run(spreadsheetOnlyInputSchema, input, (parsed) =>
          client.batchClearValuesByDataFilter(parsed.spreadsheetId, bodyOf(parsed.body), commonParams(parsed))
        ),
    },
    {
      name: "batch_get_values",
      description:
        "Read one or more ranges of values from a spreadsheet (GET /v4/spreadsheets/{spreadsheetId}/values:batchGet).",
      method: "GET",
      path: "/v4/spreadsheets/{spreadsheetId}/values:batchGet",
      operationId: "sheets.spreadsheets.values.batchGet",
      inputSchema: batchGetValuesInputSchema,
      handler: (input) =>
        run(batchGetValuesInputSchema, input, (parsed) =>
          client.batchGetValues(parsed.spreadsheetId, {
            ranges: parsed.ranges,
            majorDimension: parsed.majorDimension,
            valueRenderOption: parsed.valueRenderOption,
            dateTimeRenderOption: parsed.dateTimeRenderOption,
            ...commonParams(parsed),
          })
        ),
    },
    {
      name: "batch_get_values_by_data_filter",
      description:
        "Read values matching data filters (POST /v4/spreadsheets/{spreadsheetId}/values:batchGetByDataFilter).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}/values:batchGetByDataFilter",
      operationId: "sheets.spreadsheets.values.batchGetByDataFilter",
      inputSchema: spreadsheetOnlyInputSchema,
      handler: (input) =>
        run(spreadsheetOnlyInputSchema, input, (parsed) =>
          client.batchGetValuesByDataFilter(parsed.spreadsheetId, bodyOf(parsed.body), commonParams(parsed))
        ),
    },
    {
      name: "batch_update_values",
      description:
        "Write values into one or more ranges of a spreadsheet (POST /v4/spreadsheets/{spreadsheetId}/values:batchUpdate).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}/values:batchUpdate",
      operationId: "sheets.spreadsheets.values.batchUpdate",
      inputSchema: spreadsheetOnlyInputSchema,
      handler: (input) =>
        run(spreadsheetOnlyInputSchema, input, (parsed) =>
          client.batchUpdateValues(parsed.spreadsheetId, bodyOf(parsed.body), commonParams(parsed))
        ),
    },
    {
      name: "batch_update_values_by_data_filter",
      description:
        "Write values into ranges matched by data filters (POST /v4/spreadsheets/{spreadsheetId}/values:batchUpdateByDataFilter).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}/values:batchUpdateByDataFilter",
      operationId: "sheets.spreadsheets.values.batchUpdateByDataFilter",
      inputSchema: spreadsheetOnlyInputSchema,
      handler: (input) =>
        run(spreadsheetOnlyInputSchema, input, (parsed) =>
          client.batchUpdateValuesByDataFilter(parsed.spreadsheetId, bodyOf(parsed.body), commonParams(parsed))
        ),
    },
    {
      name: "batch_update_spreadsheet",
      description:
        "Apply one or more structural updates atomically to a spreadsheet (POST /v4/spreadsheets/{spreadsheetId}:batchUpdate).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}:batchUpdate",
      operationId: "sheets.spreadsheets.batchUpdate",
      inputSchema: spreadsheetOnlyInputSchema,
      handler: (input) =>
        run(spreadsheetOnlyInputSchema, input, (parsed) =>
          client.batchUpdateSpreadsheet(parsed.spreadsheetId, bodyOf(parsed.body), commonParams(parsed))
        ),
    },
    {
      name: "get_spreadsheet_by_data_filter",
      description:
        "Read selected subsets of a spreadsheet using data filters (POST /v4/spreadsheets/{spreadsheetId}:getByDataFilter).",
      method: "POST",
      path: "/v4/spreadsheets/{spreadsheetId}:getByDataFilter",
      operationId: "sheets.spreadsheets.getByDataFilter",
      inputSchema: spreadsheetOnlyInputSchema,
      handler: (input) =>
        run(spreadsheetOnlyInputSchema, input, (parsed) =>
          client.getSpreadsheetByDataFilter(parsed.spreadsheetId, bodyOf(parsed.body), commonParams(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
