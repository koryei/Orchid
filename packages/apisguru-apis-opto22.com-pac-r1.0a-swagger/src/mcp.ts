import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ControllerResponse,
  type DigitalPointStateObject,
  type DigitalPointStateVar,
  type ErrorResponse,
  type FloatValueObject,
  type FloatVar,
  type Int32ValueObject,
  type Int32Var,
  type Int64StringValueObject,
  type Int64ValueObject,
  type Int64Var,
  type Int64VarAsString,
  type StrategyResponse,
  type StringValueObject,
  type StringVar,
  type TableDef,
} from "./client";
import {
  MAX_ARRAY_LENGTH,
  MAX_PATH_SEGMENT_LENGTH,
  MAX_STRING_LENGTH,
  assertSafeDepth,
  redactSecrets,
} from "./security";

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

/** Semantic MCP server exposing every operation of the PAC Control REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-opto22.com-pac-r1.0a-swagger";
const SERVER_VERSION = "0.0.1";
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;

/**
 * Bounded identifier schema: rejects empty, oversized and control-character
 * bearing names before they ever reach a path parameter. The check is a
 * single character-class scan, so it is linear in the input length.
 */
function nameSchema(label: string): z.ZodType<string, z.ZodTypeDef, string> {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_SEGMENT_LENGTH)
    .refine((value) => !CONTROL_CHAR_RE.test(value), { message: `Invalid characters in ${label}` })
    .describe(label);
}

const ioNameShape = { ioName: nameSchema("Name of the I/O point") };
const tableNameShape = { tableName: nameSchema("Name of the table") };
const indexShape = { index: z.number().int().describe("Index of the table element") };
const startIndexShape = {
  startIndex: z.number().int().optional().describe("Index of first element to access (default 0)"),
};
const numElementsShape = {
  numElements: z.number().int().optional().describe("Number of elements to read (default: rest of table)"),
};
const floatVarNameShape = { floatName: nameSchema("Name of the float variable") };
const int32VarNameShape = { int32Name: nameSchema("Name of the integer32 variable") };
const int64VarNameShape = { int64Name: nameSchema("Name of the integer64 variable") };
const stringVarNameShape = { stringName: nameSchema("Name of the string variable") };
const downTimerNameShape = { downTimerName: nameSchema("Name of the down timer") };
const upTimerNameShape = { upTimerName: nameSchema("Name of the up timer") };

const floatTableBody = z.array(z.number().describe("Float element value")).min(1).max(MAX_ARRAY_LENGTH);
const int32TableBody = z.array(z.number().int().describe("Integer32 element value")).min(1).max(MAX_ARRAY_LENGTH);
const int64TableBody = z.array(z.number().int().describe("Integer64 element value")).min(1).max(MAX_ARRAY_LENGTH);
const int64StringTableBody = z
  .array(z.string().max(MAX_STRING_LENGTH).describe("Integer64 element value as a decimal string"))
  .min(1)
  .max(MAX_ARRAY_LENGTH);
const stringTableBody = z
  .array(z.string().max(MAX_STRING_LENGTH).describe("String element value"))
  .min(1)
  .max(MAX_ARRAY_LENGTH);

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/**
 * Validate `input` against a strict schema after rejecting hostile shapes
 * (excessive nesting / node counts). Zod schemas here are non-recursive, so
 * validation stays linear in the payload size.
 */
async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertSafeDepth(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const deviceSchema = z.object({}).strict();
  const ioNameSchema = z.object(ioNameShape).strict();
  const tableNameSchema = z.object(tableNameShape).strict();
  const tableRangeSchema = z.object({ ...tableNameShape, ...startIndexShape, ...numElementsShape }).strict();
  const tableElementSchema = z.object({ ...tableNameShape, ...indexShape }).strict();

  return [
    {
      name: "read_device_details",
      description: "Returns controller type, firmware version and date, both MAC addresses and uptime in seconds.",
      method: "GET",
      path: "/device",
      operationId: "readDeviceDetails",
      inputSchema: deviceSchema,
      handler: (input) =>
        run(deviceSchema, input, async (): Promise<ControllerResponse> => client.readDeviceDetails()),
    },
    {
      name: "read_strategy_details",
      description:
        "Returns the name, date, time and CRC of the loaded strategy plus the number of running charts.",
      method: "GET",
      path: "/device/strategy",
      operationId: "readStrategyDetails",
      inputSchema: deviceSchema,
      handler: (input) =>
        run(deviceSchema, input, async (): Promise<StrategyResponse> => client.readStrategyDetails()),
    },
    {
      name: "read_analog_inputs",
      description: "Returns the name and engineering units for every analog input point in the strategy.",
      method: "GET",
      path: "/device/strategy/ios/analogInputs",
      operationId: "readAnalogInputs",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<FloatVar[]> => client.readAnalogInputs()),
    },
    {
      name: "read_analog_input_eu",
      description: "Reads the engineering-units value of the named analog input point.",
      method: "GET",
      path: "/device/strategy/ios/analogInputs/{ioName}/eu",
      operationId: "readAnalogInputEu",
      inputSchema: ioNameSchema,
      handler: (input) =>
        run(ioNameSchema, input, async (parsed): Promise<FloatValueObject> =>
          client.readAnalogInputEu(parsed.ioName)
        ),
    },
    {
      name: "read_analog_outputs",
      description: "Returns the name and engineering units for every analog output point in the strategy.",
      method: "GET",
      path: "/device/strategy/ios/analogOutputs",
      operationId: "readAnalogOutputs",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<FloatVar[]> => client.readAnalogOutputs()),
    },
    {
      name: "read_analog_output_eu",
      description: "Reads the engineering-units value of the named analog output point.",
      method: "GET",
      path: "/device/strategy/ios/analogOutputs/{ioName}/eu",
      operationId: "readAnalogOutputEu",
      inputSchema: ioNameSchema,
      handler: (input) =>
        run(ioNameSchema, input, async (parsed): Promise<FloatValueObject> =>
          client.readAnalogOutputEu(parsed.ioName)
        ),
    },
    {
      name: "write_analog_output_eu",
      description: "Sets the engineering-units value of the named analog output point.",
      method: "POST",
      path: "/device/strategy/ios/analogOutputs/{ioName}/eu",
      operationId: "writeAnalogOutputEu",
      inputSchema: z.object({ ...ioNameShape, value: z.number().describe("Value to write") }).strict(),
      handler: (input) =>
        run(
          z.object({ ...ioNameShape, value: z.number() }).strict(),
          input,
          async (parsed): Promise<void> => client.writeAnalogOutputEu(parsed.ioName, { value: parsed.value })
        ),
    },
    {
      name: "read_digital_inputs",
      description: "Returns the name and state of every digital input point in the strategy.",
      method: "GET",
      path: "/device/strategy/ios/digitalInputs",
      operationId: "readDigitalInputs",
      inputSchema: deviceSchema,
      handler: (input) =>
        run(deviceSchema, input, async (): Promise<DigitalPointStateVar[]> => client.readDigitalInputs()),
    },
    {
      name: "read_digital_input_state",
      description: "Returns the state of the named digital input point.",
      method: "GET",
      path: "/device/strategy/ios/digitalInputs/{ioName}/state",
      operationId: "readDigitalInputState",
      inputSchema: ioNameSchema,
      handler: (input) =>
        run(ioNameSchema, input, async (parsed): Promise<DigitalPointStateObject> =>
          client.readDigitalInputState(parsed.ioName)
        ),
    },
    {
      name: "read_digital_outputs",
      description: "Returns the name and state of every digital output point in the strategy.",
      method: "GET",
      path: "/device/strategy/ios/digitalOutputs",
      operationId: "readDigitalOutputs",
      inputSchema: deviceSchema,
      handler: (input) =>
        run(deviceSchema, input, async (): Promise<DigitalPointStateVar[]> => client.readDigitalOutputs()),
    },
    {
      name: "read_digital_output_state",
      description: "Returns the state of the named digital output point.",
      method: "GET",
      path: "/device/strategy/ios/digitalOutputs/{ioName}/state",
      operationId: "readDigitalOutputState",
      inputSchema: ioNameSchema,
      handler: (input) =>
        run(ioNameSchema, input, async (parsed): Promise<DigitalPointStateObject> =>
          client.readDigitalOutputState(parsed.ioName)
        ),
    },
    {
      name: "write_digital_output_state",
      description: "Sets the state of the named digital output point.",
      method: "POST",
      path: "/device/strategy/ios/digitalOutputs/{ioName}/state",
      operationId: "writeDigitalOutputState",
      inputSchema: z
        .object({ ...ioNameShape, value: z.boolean().describe("State to write (true = on)") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...ioNameShape, value: z.boolean() }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeDigitalOutputState(parsed.ioName, { value: parsed.value })
        ),
    },
    {
      name: "read_float_tables",
      description: "Returns the name and length of every float table in the strategy.",
      method: "GET",
      path: "/device/strategy/tables/floats",
      operationId: "readFloatTables",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<TableDef[]> => client.readFloatTables()),
    },
    {
      name: "read_float_table",
      description: "Reads a range of elements from the named float table.",
      method: "GET",
      path: "/device/strategy/tables/floats/{tableName}",
      operationId: "readFloatTable",
      inputSchema: tableRangeSchema,
      handler: (input) =>
        run(tableRangeSchema, input, async (parsed): Promise<number[]> =>
          client.readFloatTable(parsed.tableName, {
            startIndex: parsed.startIndex,
            numElements: parsed.numElements,
          })
        ),
    },
    {
      name: "write_float_table",
      description: "Writes an array of values into the named float table starting at startIndex.",
      method: "POST",
      path: "/device/strategy/tables/floats/{tableName}",
      operationId: "writeFloatTable",
      inputSchema: z.object({ ...tableNameShape, ...startIndexShape, values: floatTableBody }).strict(),
      handler: (input) =>
        run(
          z.object({ ...tableNameShape, ...startIndexShape, values: floatTableBody }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeFloatTable(parsed.tableName, parsed.values, { startIndex: parsed.startIndex })
        ),
    },
    {
      name: "read_float_table_element",
      description: "Reads a single element of the named float table by index.",
      method: "GET",
      path: "/device/strategy/tables/floats/{tableName}/{index}",
      operationId: "readFloatTableElement",
      inputSchema: tableElementSchema,
      handler: (input) =>
        run(tableElementSchema, input, async (parsed): Promise<FloatValueObject> =>
          client.readFloatTableElement(parsed.tableName, parsed.index)
        ),
    },
    {
      name: "write_float_table_element",
      description: "Writes a single element of the named float table by index.",
      method: "POST",
      path: "/device/strategy/tables/floats/{tableName}/{index}",
      operationId: "writeFloatTableElement",
      inputSchema: z
        .object({ ...tableNameShape, ...indexShape, value: z.number().describe("Element value to write") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...tableNameShape, ...indexShape, value: z.number() }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeFloatTableElement(parsed.tableName, parsed.index, { value: parsed.value })
        ),
    },
    {
      name: "read_int32_tables",
      description: "Returns the name and length of every integer32 table in the strategy.",
      method: "GET",
      path: "/device/strategy/tables/int32s",
      operationId: "readInt32Tables",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<TableDef[]> => client.readInt32Tables()),
    },
    {
      name: "read_int32_table",
      description: "Reads a range of elements from the named integer32 table.",
      method: "GET",
      path: "/device/strategy/tables/int32s/{tableName}",
      operationId: "readInt32Table",
      inputSchema: tableRangeSchema,
      handler: (input) =>
        run(tableRangeSchema, input, async (parsed): Promise<number[]> =>
          client.readInt32Table(parsed.tableName, {
            startIndex: parsed.startIndex,
            numElements: parsed.numElements,
          })
        ),
    },
    {
      name: "write_int32_table",
      description: "Writes an array of values into the named integer32 table starting at startIndex.",
      method: "POST",
      path: "/device/strategy/tables/int32s/{tableName}",
      operationId: "writeInt32Table",
      inputSchema: z.object({ ...tableNameShape, ...startIndexShape, values: int32TableBody }).strict(),
      handler: (input) =>
        run(
          z.object({ ...tableNameShape, ...startIndexShape, values: int32TableBody }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeInt32Table(parsed.tableName, parsed.values, { startIndex: parsed.startIndex })
        ),
    },
    {
      name: "read_int32_table_element",
      description: "Reads a single element of the named integer32 table by index.",
      method: "GET",
      path: "/device/strategy/tables/int32s/{tableName}/{index}",
      operationId: "readInt32TableElement",
      inputSchema: tableElementSchema,
      handler: (input) =>
        run(tableElementSchema, input, async (parsed): Promise<Int32ValueObject> =>
          client.readInt32TableElement(parsed.tableName, parsed.index)
        ),
    },
    {
      name: "write_int32_table_element",
      description: "Writes a single element of the named integer32 table by index.",
      method: "POST",
      path: "/device/strategy/tables/int32s/{tableName}/{index}",
      operationId: "writeInt32TableElement",
      inputSchema: z
        .object({ ...tableNameShape, ...indexShape, value: z.number().int().describe("Element value") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...tableNameShape, ...indexShape, value: z.number().int() }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeInt32TableElement(parsed.tableName, parsed.index, { value: parsed.value })
        ),
    },
    {
      name: "read_int64_tables",
      description: "Returns the name and length of every integer64 table in the strategy.",
      method: "GET",
      path: "/device/strategy/tables/int64s",
      operationId: "readInt64Tables",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<TableDef[]> => client.readInt64Tables()),
    },
    {
      name: "read_int64_table",
      description: "Reads a range of elements from the named integer64 table as numbers.",
      method: "GET",
      path: "/device/strategy/tables/int64s/{tableName}",
      operationId: "readInt64Table",
      inputSchema: tableRangeSchema,
      handler: (input) =>
        run(tableRangeSchema, input, async (parsed): Promise<number[]> =>
          client.readInt64Table(parsed.tableName, {
            startIndex: parsed.startIndex,
            numElements: parsed.numElements,
          })
        ),
    },
    {
      name: "write_int64_table",
      description: "Writes an array of numeric values into the named integer64 table starting at startIndex.",
      method: "POST",
      path: "/device/strategy/tables/int64s/{tableName}",
      operationId: "writeInt64Table",
      inputSchema: z.object({ ...tableNameShape, ...startIndexShape, values: int64TableBody }).strict(),
      handler: (input) =>
        run(
          z.object({ ...tableNameShape, ...startIndexShape, values: int64TableBody }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeInt64Table(parsed.tableName, parsed.values, { startIndex: parsed.startIndex })
        ),
    },
    {
      name: "read_int64_table_as_string",
      description: "Reads a range of elements from the named integer64 table as decimal strings.",
      method: "GET",
      path: "/device/strategy/tables/int64s/{tableName}/_string",
      operationId: "readInt64TableAsString",
      inputSchema: tableRangeSchema,
      handler: (input) =>
        run(tableRangeSchema, input, async (parsed): Promise<string[]> =>
          client.readInt64TableAsString(parsed.tableName, {
            startIndex: parsed.startIndex,
            numElements: parsed.numElements,
          })
        ),
    },
    {
      name: "write_int64_table_as_string",
      description: "Writes an array of decimal strings into the named integer64 table starting at startIndex.",
      method: "POST",
      path: "/device/strategy/tables/int64s/{tableName}/_string",
      operationId: "writeInt64TableAsString",
      inputSchema: z.object({ ...tableNameShape, ...startIndexShape, values: int64StringTableBody }).strict(),
      handler: (input) =>
        run(
          z.object({ ...tableNameShape, ...startIndexShape, values: int64StringTableBody }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeInt64TableAsString(parsed.tableName, parsed.values, { startIndex: parsed.startIndex })
        ),
    },
    {
      name: "read_int64_table_element",
      description: "Reads a single element of the named integer64 table by index.",
      method: "GET",
      path: "/device/strategy/tables/int64s/{tableName}/{index}",
      operationId: "readInt64TableElement",
      inputSchema: tableElementSchema,
      handler: (input) =>
        run(tableElementSchema, input, async (parsed): Promise<Int64ValueObject> =>
          client.readInt64TableElement(parsed.tableName, parsed.index)
        ),
    },
    {
      name: "write_int64_table_element",
      description: "Writes a single element of the named integer64 table by index.",
      method: "POST",
      path: "/device/strategy/tables/int64s/{tableName}/{index}",
      operationId: "writeInt64TableElement",
      inputSchema: z
        .object({ ...tableNameShape, ...indexShape, value: z.number().int().describe("Element value") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...tableNameShape, ...indexShape, value: z.number().int() }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeInt64TableElement(parsed.tableName, parsed.index, { value: parsed.value })
        ),
    },
    {
      name: "read_int64_table_element_as_string",
      description: "Reads a single element of the named integer64 table by index as a decimal string.",
      method: "GET",
      path: "/device/strategy/tables/int64s/{tableName}/{index}/_string",
      operationId: "readInt64TableElementAsString",
      inputSchema: tableElementSchema,
      handler: (input) =>
        run(tableElementSchema, input, async (parsed): Promise<Int64StringValueObject> =>
          client.readInt64TableElementAsString(parsed.tableName, parsed.index)
        ),
    },
    {
      name: "write_int64_table_element_as_string",
      description: "Writes a single element of the named integer64 table by index from a decimal string.",
      method: "POST",
      path: "/device/strategy/tables/int64s/{tableName}/{index}/_string",
      operationId: "writeInt64TableElementAsString",
      inputSchema: z
        .object({
          ...tableNameShape,
          ...indexShape,
          value: z.string().max(MAX_STRING_LENGTH).describe("Element value as decimal string"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...tableNameShape, ...indexShape, value: z.string() }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeInt64TableElementAsString(parsed.tableName, parsed.index, { value: parsed.value })
        ),
    },
    {
      name: "read_string_tables",
      description: "Returns the name and length of every string table in the strategy.",
      method: "GET",
      path: "/device/strategy/tables/strings",
      operationId: "readStringTables",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<TableDef[]> => client.readStringTables()),
    },
    {
      name: "read_string_table",
      description: "Reads a range of elements from the named string table.",
      method: "GET",
      path: "/device/strategy/tables/strings/{tableName}",
      operationId: "readStringTable",
      inputSchema: tableRangeSchema,
      handler: (input) =>
        run(tableRangeSchema, input, async (parsed): Promise<string[]> =>
          client.readStringTable(parsed.tableName, {
            startIndex: parsed.startIndex,
            numElements: parsed.numElements,
          })
        ),
    },
    {
      name: "write_string_table",
      description: "Writes an array of strings into the named string table starting at startIndex.",
      method: "POST",
      path: "/device/strategy/tables/strings/{tableName}",
      operationId: "writeStringTable",
      inputSchema: z.object({ ...tableNameShape, ...startIndexShape, values: stringTableBody }).strict(),
      handler: (input) =>
        run(
          z.object({ ...tableNameShape, ...startIndexShape, values: stringTableBody }).strict(),
          input,
          async (parsed): Promise<ErrorResponse> =>
            client.writeStringTable(parsed.tableName, parsed.values, { startIndex: parsed.startIndex })
        ),
    },
    {
      name: "read_string_table_element",
      description: "Reads a single element of the named string table by index.",
      method: "GET",
      path: "/device/strategy/tables/strings/{tableName}/{index}",
      operationId: "readStringTableElement",
      inputSchema: tableElementSchema,
      handler: (input) =>
        run(tableElementSchema, input, async (parsed): Promise<StringValueObject> =>
          client.readStringTableElement(parsed.tableName, parsed.index)
        ),
    },
    {
      name: "write_string_table_element",
      description: "Writes a single element of the named string table by index.",
      method: "POST",
      path: "/device/strategy/tables/strings/{tableName}/{index}",
      operationId: "writeStringTableElement",
      inputSchema: z
        .object({
          ...tableNameShape,
          ...indexShape,
          value: z.string().max(MAX_STRING_LENGTH).describe("Element value"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...tableNameShape, ...indexShape, value: z.string() }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeStringTableElement(parsed.tableName, parsed.index, { value: parsed.value })
        ),
    },
    {
      name: "read_down_timer_vars",
      description: "Returns the name and current value of every down timer in the strategy.",
      method: "GET",
      path: "/device/strategy/vars/downTimers",
      operationId: "readDownTimerVars",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<FloatVar[]> => client.readDownTimerVars()),
    },
    {
      name: "read_down_timer_value",
      description: "Returns the current value of the named down timer.",
      method: "GET",
      path: "/device/strategy/vars/downTimers/{downTimerName}/value",
      operationId: "readDownTimerValue",
      inputSchema: z.object(downTimerNameShape).strict(),
      handler: (input) =>
        run(z.object(downTimerNameShape).strict(), input, async (parsed): Promise<FloatValueObject> =>
          client.readDownTimerValue(parsed.downTimerName)
        ),
    },
    {
      name: "read_float_vars",
      description: "Returns the name and value of every float variable in the strategy.",
      method: "GET",
      path: "/device/strategy/vars/floats",
      operationId: "readFloatVars",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<FloatVar[]> => client.readFloatVars()),
    },
    {
      name: "read_float_var",
      description: "Returns the value of the named float variable.",
      method: "GET",
      path: "/device/strategy/vars/floats/{floatName}",
      operationId: "readFloatVar",
      inputSchema: z.object(floatVarNameShape).strict(),
      handler: (input) =>
        run(z.object(floatVarNameShape).strict(), input, async (parsed): Promise<FloatValueObject> =>
          client.readFloatVar(parsed.floatName)
        ),
    },
    {
      name: "write_float_var",
      description: "Sets the value of the named float variable.",
      method: "POST",
      path: "/device/strategy/vars/floats/{floatName}",
      operationId: "writeFloatVar",
      inputSchema: z
        .object({ ...floatVarNameShape, value: z.number().describe("Value to write") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...floatVarNameShape, value: z.number() }).strict(),
          input,
          async (parsed): Promise<void> => client.writeFloatVar(parsed.floatName, { value: parsed.value })
        ),
    },
    {
      name: "read_int32_vars",
      description: "Returns the name and value of every integer32 variable in the strategy.",
      method: "GET",
      path: "/device/strategy/vars/int32s",
      operationId: "readInt32Vars",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<Int32Var[]> => client.readInt32Vars()),
    },
    {
      name: "read_int32_var",
      description: "Returns the value of the named integer32 variable.",
      method: "GET",
      path: "/device/strategy/vars/int32s/{int32Name}",
      operationId: "readInt32Var",
      inputSchema: z.object(int32VarNameShape).strict(),
      handler: (input) =>
        run(z.object(int32VarNameShape).strict(), input, async (parsed): Promise<Int32ValueObject> =>
          client.readInt32Var(parsed.int32Name)
        ),
    },
    {
      name: "write_int32_var",
      description: "Sets the value of the named integer32 variable.",
      method: "POST",
      path: "/device/strategy/vars/int32s/{int32Name}",
      operationId: "writeInt32Var",
      inputSchema: z
        .object({ ...int32VarNameShape, value: z.number().int().describe("Value to write") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...int32VarNameShape, value: z.number().int() }).strict(),
          input,
          async (parsed): Promise<void> => client.writeInt32Var(parsed.int32Name, { value: parsed.value })
        ),
    },
    {
      name: "read_int64_vars",
      description: "Returns the name and value of every integer64 variable in the strategy.",
      method: "GET",
      path: "/device/strategy/vars/int64s",
      operationId: "readInt64Vars",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<Int64Var[]> => client.readInt64Vars()),
    },
    {
      name: "read_int64_vars_as_strings",
      description: "Returns the name and value as a decimal string of every integer64 variable in the strategy.",
      method: "GET",
      path: "/device/strategy/vars/int64s/_string",
      operationId: "readInt64VarsAsStrings",
      inputSchema: deviceSchema,
      handler: (input) =>
        run(deviceSchema, input, async (): Promise<Int64VarAsString[]> => client.readInt64VarsAsStrings()),
    },
    {
      name: "read_int64_var",
      description: "Returns the value of the named integer64 variable.",
      method: "GET",
      path: "/device/strategy/vars/int64s/{int64Name}",
      operationId: "readInt64Var",
      inputSchema: z.object(int64VarNameShape).strict(),
      handler: (input) =>
        run(z.object(int64VarNameShape).strict(), input, async (parsed): Promise<Int64ValueObject> =>
          client.readInt64Var(parsed.int64Name)
        ),
    },
    {
      name: "write_int64_var",
      description: "Sets the value of the named integer64 variable.",
      method: "POST",
      path: "/device/strategy/vars/int64s/{int64Name}",
      operationId: "writeInt64Var",
      inputSchema: z
        .object({ ...int64VarNameShape, value: z.number().int().describe("Value to write") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...int64VarNameShape, value: z.number().int() }).strict(),
          input,
          async (parsed): Promise<void> => client.writeInt64Var(parsed.int64Name, { value: parsed.value })
        ),
    },
    {
      name: "read_int64_var_as_string",
      description: "Returns the value of the named integer64 variable as a decimal string.",
      method: "GET",
      path: "/device/strategy/vars/int64s/{int64Name}/_string",
      operationId: "readInt64VarAsString",
      inputSchema: z.object(int64VarNameShape).strict(),
      handler: (input) =>
        run(z.object(int64VarNameShape).strict(), input, async (parsed): Promise<Int64StringValueObject> =>
          client.readInt64VarAsString(parsed.int64Name)
        ),
    },
    {
      name: "write_int64_var_as_string",
      description: "Sets the value of the named integer64 variable from a decimal string.",
      method: "POST",
      path: "/device/strategy/vars/int64s/{int64Name}/_string",
      operationId: "writeInt64VarAsString",
      inputSchema: z
        .object({
          ...int64VarNameShape,
          value: z.string().max(MAX_STRING_LENGTH).describe("Value as decimal string"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...int64VarNameShape, value: z.string() }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.writeInt64VarAsString(parsed.int64Name, { value: parsed.value })
        ),
    },
    {
      name: "read_string_vars",
      description: "Returns the name and value of every string variable in the strategy.",
      method: "GET",
      path: "/device/strategy/vars/strings",
      operationId: "readStringVars",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<StringVar[]> => client.readStringVars()),
    },
    {
      name: "read_string_var",
      description: "Returns the value of the named string variable.",
      method: "GET",
      path: "/device/strategy/vars/strings/{stringName}",
      operationId: "readStringVar",
      inputSchema: z.object(stringVarNameShape).strict(),
      handler: (input) =>
        run(z.object(stringVarNameShape).strict(), input, async (parsed): Promise<StringValueObject> =>
          client.readStringVar(parsed.stringName)
        ),
    },
    {
      name: "write_string_var",
      description: "Sets the value of the named string variable, truncating to the configured width.",
      method: "POST",
      path: "/device/strategy/vars/strings/{stringName}",
      operationId: "writeStringVar",
      inputSchema: z
        .object({ ...stringVarNameShape, value: z.string().max(MAX_STRING_LENGTH).describe("String to write") })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...stringVarNameShape, value: z.string() }).strict(),
          input,
          async (parsed): Promise<ErrorResponse> =>
            client.writeStringVar(parsed.stringName, { value: parsed.value })
        ),
    },
    {
      name: "read_up_timer_vars",
      description: "Returns the name and current value of every up timer in the strategy.",
      method: "GET",
      path: "/device/strategy/vars/upTimers",
      operationId: "readUpTimerVars",
      inputSchema: deviceSchema,
      handler: (input) => run(deviceSchema, input, async (): Promise<FloatVar[]> => client.readUpTimerVars()),
    },
    {
      name: "read_up_timer_value",
      description: "Returns the current value of the named up timer.",
      method: "GET",
      path: "/device/strategy/vars/upTimers/{upTimerName}/value",
      operationId: "readUpTimerValue",
      inputSchema: z.object(upTimerNameShape).strict(),
      handler: (input) =>
        run(z.object(upTimerNameShape).strict(), input, async (parsed): Promise<FloatValueObject> =>
          client.readUpTimerValue(parsed.upTimerName)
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

export type { ClientOptions };
