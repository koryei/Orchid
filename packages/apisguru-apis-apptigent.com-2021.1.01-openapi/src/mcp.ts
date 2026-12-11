import { z } from "zod";
import {
  ApiError,
  PowerToolsClient,
  type ClientOptions,
  type FileLike,
} from "./client";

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
export interface McpTool<Schema extends z.ZodType = z.ZodType> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the PowerTools API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apptigent.com-2021.1.01-openapi";
const SERVER_VERSION = "2021.1.01";

const booleanString = z.enum(["true", "false"]).describe("Stringified boolean: true or false");

const currency = z
  .enum([
    "USD",
    "AUD",
    "BGN",
    "BRL",
    "CAD",
    "CHF",
    "CNY",
    "CZK",
    "DKK",
    "EUR",
    "GBP",
    "HKD",
    "HRK",
    "HUF",
    "IDR",
    "ILS",
    "INR",
    "ISK",
    "JPY",
    "KRW",
    "MXN",
    "MYR",
    "NOK",
    "NZD",
    "PHP",
    "PLN",
    "RON",
    "RUB",
    "SGD",
    "SEK",
    "THB",
    "TRY",
    "ZAR",
  ])
  .describe("ISO 4217 currency code");

const hashAlgorithm = z.enum(["MD5", "SHA1", "SHA256", "SHA384", "SHA512"]);

const fileSchema: z.ZodType<FileLike> = z
  .union([z.string().min(1), z.instanceof(Blob)])
  .describe("File content as a Blob or a plain string");

const emptySchema = z.object({}).strict();

const calculateNumberSchema = z
  .object({ decimals: z.number().min(0), input: z.number() })
  .strict();

const calculateNumbersSchema = z
  .object({ decimals: z.number().min(0), input: z.number(), value: z.number() })
  .strict();

const calculateSeriesSchema = z
  .object({ decimals: z.number().min(0), input: z.array(z.number()) })
  .strict();

const calculateMinMaxSchema = z
  .object({ input: z.array(z.number()), type: z.enum(["Minimum", "Maximum"]) })
  .strict();

const calculatePowerSchema = z
  .object({ decimals: z.number().min(0), input: z.number(), power: z.number() })
  .strict();

const numberRangeSchema = z.object({ start: z.number().min(0), end: z.number().min(0) }).strict();

const collectionModifySchema = z
  .object({
    input: z.array(z.string()),
    index: z.string().optional(),
    item: z.string().optional(),
    items: z.array(z.string()).optional(),
  })
  .strict();

const collectionSearchNumericSchema = z
  .object({
    input: z.array(z.number()),
    match: z.number(),
    type: z.enum(["Integer", "Decimal"]).optional(),
  })
  .strict();

const collectionSearchSchema = z
  .object({
    input: z.array(z.string()),
    match: z.string(),
    ignorecase: booleanString.optional(),
    trim: booleanString.optional(),
  })
  .strict();

const collectionConversionSchema = z.object({ input: z.array(z.string()), name: z.string() }).strict();

const collectionConversionXmlSchema = z
  .object({ input: z.array(z.string()), root: z.string(), child: z.string() })
  .strict();

const collectionFilterSchema = z
  .object({
    input: z.array(z.string()),
    keywords: z.string(),
    match: z.enum(["Any", "All", "None"]),
  })
  .strict();

const collectionSortSchema = z
  .object({ input: z.array(z.string()), order: z.enum(["Ascending", "Descending"]) })
  .strict();

const collectionSplitSchema = z
  .object({ input: z.array(z.string()), index: z.string().optional(), match: z.string().optional() })
  .strict();

const collectionReplaceSchema = z
  .object({
    ignoreCase: booleanString,
    input: z.array(z.string()),
    match: z.string(),
    replacement: z.string(),
  })
  .strict();

const collectionCountSchema = z.object({ input: z.array(z.string()) }).strict();

const csvToJsonSchema = z.object({ header: z.boolean(), input: z.string() }).strict();

const jsonToCsvSchema = z
  .object({
    header: z.boolean(),
    input: z.string(),
    omit: z.string().optional(),
    order: z.string().optional(),
  })
  .strict();

const jsonToHtmlSchema = z
  .object({
    header: z.boolean(),
    input: z.string(),
    alternate: z.string().optional(),
    attributes: z.string().optional(),
    omit: z.string().optional(),
    order: z.string().optional(),
  })
  .strict();

const jsonToXmlSchema = z.object({ input: z.string(), root: z.string() }).strict();

const xmlToJsonSchema = z.object({ input: z.string() }).strict();

const dataQuerySchema = z.object({ input: z.string(), query: z.string() }).strict();

const caseConversionSchema = z
  .object({ alphacase: z.enum(["Upper", "Lower", "Title"]), input: z.string() })
  .strict();

const currencyConversionSchema = z
  .object({ input: z.number(), source: currency.optional(), target: currency })
  .strict();

const currencyFormatSchema = z.object({ input: z.number(), target: currency }).strict();

const measurementSchema = z
  .object({ input: z.number(), source: z.string(), target: z.string() })
  .strict();

const dateTimeDifferenceSchema = z.object({ dateTime1: z.string(), dateTime2: z.string() }).strict();

const dateTimeInfoSchema = z.object({ input: z.string(), culture: z.string().optional() }).strict();

const dateTimeFormatSchema = z
  .object({ input: z.string(), format: z.string(), culture: z.string().optional() })
  .strict();

const dateTimeConversionSchema = z
  .object({
    input: z.string(),
    source: z.string().optional(),
    target: z.string().optional(),
    format: z.string().optional(),
  })
  .strict();

const stringInputSchema = z.object({ source: z.string() }).strict();

const stringComparisonSchema = z
  .object({
    compare: z.string(),
    input: z.string(),
    lower: booleanString,
    trim: booleanString,
  })
  .strict();

const stringContainsSchema = z
  .object({ find: z.string(), input: z.string(), lower: booleanString })
  .strict();

const generateHashSchema = z.object({ algorithm: hashAlgorithm, input: z.string() }).strict();

const verifyHashSchema = z
  .object({ algorithm: hashAlgorithm, hash: z.string(), input: z.string() })
  .strict();

const generateUniqueIdSchema = z.object({ uppercase: booleanString }).strict();

const qrCodeSchema = z.object({ input: z.string(), payload: z.string() }).strict();

const joinStringsSchema = z
  .object({
    input: z.array(z.string()),
    separator: z.string(),
    lower: booleanString,
    trim: booleanString,
  })
  .strict();

const marketIndexSchema = z.object({ symbol: z.string(), date: z.string().optional() }).strict();

const stockPricesSchema = z
  .object({ symbols: z.string(), exchange: z.string().optional(), date: z.string().optional() })
  .strict();

const redactStringSchema = z
  .object({
    source: z.string(),
    value: z.string().optional(),
    values: z.array(z.string()).optional(),
    regex: z.string().optional(),
  })
  .strict();

const replaceStringSchema = z
  .object({ source: z.string(), value: z.string(), replacement: z.string() })
  .strict();

const splitStringSchema = z.object({ input: z.string(), characters: z.string() }).strict();

const trimStringSchema = z
  .object({ source: z.string(), type: z.enum(["Start", "End", "Both"]) })
  .strict();

const translateStringSchema = z.object({ input: z.string(), language: z.string() }).strict();

const stringToFileSchema = z
  .object({
    input: z.string(),
    filename: z.string(),
    extension: z.enum(["TXT", "CSV", "HTML", "XML", "CSS", "JSON", "JS"]),
  })
  .strict();

const textToSpeechSchema = z
  .object({
    text: z.string(),
    type: z.enum(["PlainText", "SSML"]),
    voice: z.string(),
  })
  .strict();

const convertImageSchema = z
  .object({ file: fileSchema, format: z.enum(["PNG", "JPG", "GIF", "BMP", "TIF"]) })
  .strict();

const cropImageSchema = z
  .object({
    file: fileSchema,
    Width: z.number(),
    Height: z.number(),
    position: z.enum([
      "TopLeft",
      "TopCenter",
      "TopRight",
      "MiddleLeft",
      "MiddleCenter",
      "MiddleRight",
      "BottomLeft",
      "BottomCenter",
      "BottomRight",
    ]),
  })
  .strict();

const fileToStringSchema = z.object({ file: fileSchema }).strict();

const flipImageSchema = z
  .object({ file: fileSchema, orientation: z.enum(["Horizontal", "Vertical"]) })
  .strict();

const resizeImageSchema = z
  .object({
    file: fileSchema,
    algorithm: z.enum([
      "Bicubic (default)",
      "Bilinear",
      "Cubic (Box)",
      "Cubic (Catmull-Rom)",
      "Cubic (Hermite)",
      "Cubic (Spline)",
      "Nearest Neighbor",
      "Sinc (Lanczos2)",
      "Sinc (Lanczos3)",
      "Sinc (Lanczos5)",
      "Sinc (Lanczos8)",
      "Robidoux",
      "Robidoux Sharp",
    ]),
    units: z.enum(["Pixels", "Percent"]),
    width: z.number().optional(),
    height: z.number().optional(),
  })
  .strict();

const rotateImageSchema = z.object({ file: fileSchema, degrees: z.string() }).strict();

const speechToTextSchema = z.object({ file: fileSchema, language: z.string() }).strict();

const watermarkImageSchema = z
  .object({
    file: fileSchema,
    text: z.string(),
    font: z.string(),
    size: z.number(),
    color: z.string(),
    horizontal: z.enum(["Left", "Center", "Right"]),
    vertical: z.enum(["Top", "Center", "Bottom"]),
  })
  .strict();

const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function toBase64(bytes: Uint8Array): string {
  let out = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    out += BASE64_CHARS[first >> 2] ?? "";
    out += BASE64_CHARS[((first & 3) << 4) | ((second ?? 0) >> 4)] ?? "";
    out += second === undefined ? "=" : (BASE64_CHARS[((second & 15) << 2) | ((third ?? 0) >> 6)] ?? "");
    out += third === undefined ? "=" : (BASE64_CHARS[third & 63] ?? "");
  }
  return out;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  if (data instanceof Uint8Array) {
    return { content: [{ type: "text", text: JSON.stringify({ byteLength: data.length, base64: toBase64(data) }) }] };
  }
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

async function run<Schema extends z.ZodType, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodType> {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (parsed: z.infer<Schema>) => Promise<unknown>;
}

const PATH = "POST";

function tool<Schema extends z.ZodType>(path: string, spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: PATH,
    path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, spec.run),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PowerToolsClient): readonly McpTool[] {
  return [
    tool("/AddToCollection", {
      name: "add_to_collection",
      description: "Add an item or a list of items to a collection at an optional index.",
      operationId: "AddToCollection",
      inputSchema: collectionModifySchema,
      run: (parsed) => client.addToCollection(parsed),
    }),
    tool("/CSVtoJSON", {
      name: "csv_to_json",
      description: "Convert a CSV string into a JSON array, optionally treating the first row as a header.",
      operationId: "CsvToJson",
      inputSchema: csvToJsonSchema,
      run: (parsed) => client.csvToJson(parsed),
    }),
    tool("/CalculateAbsolute", {
      name: "calculate_absolute",
      description: "Calculate the absolute value of a number rounded to the given decimals.",
      operationId: "CalculateAbsolute",
      inputSchema: calculateNumberSchema,
      run: (parsed) => client.calculateAbsolute(parsed),
    }),
    tool("/CalculateAddition", {
      name: "calculate_addition",
      description: "Calculate the sum of two numbers rounded to the given decimals.",
      operationId: "CalculateAddition",
      inputSchema: calculateNumbersSchema,
      run: (parsed) => client.calculateAddition(parsed),
    }),
    tool("/CalculateAverage", {
      name: "calculate_average",
      description: "Calculate the average of a series of numbers rounded to the given decimals.",
      operationId: "CalculateAverage",
      inputSchema: calculateSeriesSchema,
      run: (parsed) => client.calculateAverage(parsed),
    }),
    tool("/CalculateCosine", {
      name: "calculate_cosine",
      description: "Calculate the cosine of an angle rounded to the given decimals.",
      operationId: "CalculateCosine",
      inputSchema: calculateNumberSchema,
      run: (parsed) => client.calculateCosine(parsed),
    }),
    tool("/CalculateDivision", {
      name: "calculate_division",
      description: "Calculate the quotient of two numbers rounded to the given decimals.",
      operationId: "CalculateDivision",
      inputSchema: calculateNumbersSchema,
      run: (parsed) => client.calculateDivision(parsed),
    }),
    tool("/CalculateLogarithm", {
      name: "calculate_logarithm",
      description: "Calculate the logarithm of a number rounded to the given decimals.",
      operationId: "CalculateLogarithm",
      inputSchema: calculateNumberSchema,
      run: (parsed) => client.calculateLogarithm(parsed),
    }),
    tool("/CalculateMedian", {
      name: "calculate_median",
      description: "Calculate the median of a series of numbers rounded to the given decimals.",
      operationId: "CalculateMedian",
      inputSchema: calculateSeriesSchema,
      run: (parsed) => client.calculateMedian(parsed),
    }),
    tool("/CalculateMinMax", {
      name: "calculate_min_max",
      description: "Calculate the minimum or maximum value of a numeric series.",
      operationId: "CalculateMinMax",
      inputSchema: calculateMinMaxSchema,
      run: (parsed) => client.calculateMinMax(parsed),
    }),
    tool("/CalculateModulo", {
      name: "calculate_modulo",
      description: "Calculate the remainder of dividing two numbers.",
      operationId: "CalculateModulo",
      inputSchema: calculateNumbersSchema,
      run: (parsed) => client.calculateModulo(parsed),
    }),
    tool("/CalculateMultiplication", {
      name: "calculate_multiplication",
      description: "Calculate the product of two numbers rounded to the given decimals.",
      operationId: "CalculateMultiplication",
      inputSchema: calculateNumbersSchema,
      run: (parsed) => client.calculateMultiplication(parsed),
    }),
    tool("/CalculateNthRoot", {
      name: "calculate_nth_root",
      description: "Calculate the n-th root of a number rounded to the given decimals.",
      operationId: "CalculateNthRoot",
      inputSchema: calculateNumbersSchema,
      run: (parsed) => client.calculateNthRoot(parsed),
    }),
    tool("/CalculatePower", {
      name: "calculate_power",
      description: "Raise a number to a specified power rounded to the given decimals.",
      operationId: "CalculatePower",
      inputSchema: calculatePowerSchema,
      run: (parsed) => client.calculatePower(parsed),
    }),
    tool("/CalculateSine", {
      name: "calculate_sine",
      description: "Calculate the sine of an angle rounded to the given decimals.",
      operationId: "CalculateSine",
      inputSchema: calculateNumberSchema,
      run: (parsed) => client.calculateSine(parsed),
    }),
    tool("/CalculateSquareRoot", {
      name: "calculate_square_root",
      description: "Calculate the square root of a number rounded to the given decimals.",
      operationId: "CalculateSquareRoot",
      inputSchema: calculateNumberSchema,
      run: (parsed) => client.calculateSquareRoot(parsed),
    }),
    tool("/CalculateSubtraction", {
      name: "calculate_subtraction",
      description: "Calculate the difference between two numbers rounded to the given decimals.",
      operationId: "CalculateSubtraction",
      inputSchema: calculateNumbersSchema,
      run: (parsed) => client.calculateSubtraction(parsed),
    }),
    tool("/CalculateSum", {
      name: "calculate_sum",
      description: "Calculate the sum of a series of numbers rounded to the given decimals.",
      operationId: "CalculateSum",
      inputSchema: calculateSeriesSchema,
      run: (parsed) => client.calculateSum(parsed),
    }),
    tool("/CalculateTangent", {
      name: "calculate_tangent",
      description: "Calculate the tangent of an angle rounded to the given decimals.",
      operationId: "CalculateTangent",
      inputSchema: calculateNumberSchema,
      run: (parsed) => client.calculateTangent(parsed),
    }),
    tool("/CalculateVariance", {
      name: "calculate_variance",
      description: "Calculate the statistical variance of a numeric series.",
      operationId: "CalculateVariance",
      inputSchema: calculateSeriesSchema,
      run: (parsed) => client.calculateVariance(parsed),
    }),
    tool("/CollectionContainsNumber", {
      name: "collection_contains_number",
      description: "Determine whether a numeric collection contains a specific number.",
      operationId: "CollectionContainsNumber",
      inputSchema: collectionSearchNumericSchema,
      run: (parsed) => client.collectionContainsNumber(parsed),
    }),
    tool("/CollectionContainsString", {
      name: "collection_contains_string",
      description: "Determine whether any item of a collection contains a specific string.",
      operationId: "CollectionContainsString",
      inputSchema: collectionSearchSchema,
      run: (parsed) => client.collectionContainsString(parsed),
    }),
    tool("/CollectionEndsWithString", {
      name: "collection_ends_with_string",
      description: "Determine whether any item of a collection ends with a specific string.",
      operationId: "CollectionEndsWithString",
      inputSchema: collectionSearchSchema,
      run: (parsed) => client.collectionEndsWithString(parsed),
    }),
    tool("/CollectionStartsWithString", {
      name: "collection_starts_with_string",
      description: "Determine whether any item of a collection starts with a specific string.",
      operationId: "CollectionStartsWithString",
      inputSchema: collectionSearchSchema,
      run: (parsed) => client.collectionStartsWithString(parsed),
    }),
    tool("/CollectionToJSON", {
      name: "collection_to_json",
      description: "Convert a collection into a named JSON object.",
      operationId: "CollectionToJSON",
      inputSchema: collectionConversionSchema,
      run: (parsed) => client.collectionToJson(parsed),
    }),
    tool("/CollectionToXML", {
      name: "collection_to_xml",
      description: "Convert a collection into an XML string with a root node and repeated child nodes.",
      operationId: "CollectionToXml",
      inputSchema: collectionConversionXmlSchema,
      run: (parsed) => client.collectionToXml(parsed),
    }),
    tool("/CompareStrings", {
      name: "compare_strings",
      description: "Compare two strings, optionally trimming and lowercasing them first.",
      operationId: "CompareStrings",
      inputSchema: stringComparisonSchema,
      run: (parsed) => client.compareStrings(parsed),
    }),
    tool("/ContainsString", {
      name: "contains_string",
      description: "Determine whether a string contains another string.",
      operationId: "ContainsString",
      inputSchema: stringContainsSchema,
      run: (parsed) => client.containsString(parsed),
    }),
    tool("/ConvertAngle", {
      name: "convert_angle",
      description: "Convert an angle measurement between units such as Degree, Radian or Gradian.",
      operationId: "ConvertAngle",
      inputSchema: measurementSchema,
      run: (parsed) => client.convertAngle(parsed),
    }),
    tool("/ConvertArea", {
      name: "convert_area",
      description: "Convert an area measurement between units such as SquareMeter or Acre.",
      operationId: "ConvertArea",
      inputSchema: measurementSchema,
      run: (parsed) => client.convertArea(parsed),
    }),
    tool("/ConvertCase", {
      name: "convert_case",
      description: "Convert a string to upper, lower or title case.",
      operationId: "ConvertCase",
      inputSchema: caseConversionSchema,
      run: (parsed) => client.convertCase(parsed),
    }),
    tool("/ConvertCurrency", {
      name: "convert_currency",
      description: "Calculate the monetary value of an amount in a different currency.",
      operationId: "ConvertCurrency",
      inputSchema: currencyConversionSchema,
      run: (parsed) => client.convertCurrency(parsed),
    }),
    tool("/ConvertDistance", {
      name: "convert_distance",
      description: "Convert a distance measurement between units such as Meter, Foot or Mile.",
      operationId: "ConvertDistance",
      inputSchema: measurementSchema,
      run: (parsed) => client.convertDistance(parsed),
    }),
    tool("/ConvertDuration", {
      name: "convert_duration",
      description: "Convert a duration measurement between units such as Second, Hour or Day.",
      operationId: "ConvertDuration",
      inputSchema: measurementSchema,
      run: (parsed) => client.convertDuration(parsed),
    }),
    tool("/ConvertEnergy", {
      name: "convert_energy",
      description: "Convert an energy measurement between units such as Joule or KilowattHour.",
      operationId: "ConvertEnergy",
      inputSchema: measurementSchema,
      run: (parsed) => client.convertEnergy(parsed),
    }),
    tool("/ConvertImage", {
      name: "convert_image",
      description: "Convert an image file from its current format to PNG, JPG, GIF, BMP or TIF.",
      operationId: "ConvertImage",
      inputSchema: convertImageSchema,
      run: (parsed) => client.convertImage(parsed),
    }),
    tool("/ConvertPower", {
      name: "convert_power",
      description: "Convert a power measurement between units such as Watt or Kilowatt.",
      operationId: "ConvertPower",
      inputSchema: measurementSchema,
      run: (parsed) => client.convertPower(parsed),
    }),
    tool("/ConvertSpeed", {
      name: "convert_speed",
      description: "Convert a speed measurement between units such as MeterPerSecond or Knot.",
      operationId: "ConvertSpeed",
      inputSchema: measurementSchema,
      run: (parsed) => client.convertSpeed(parsed),
    }),
    tool("/ConvertTemperature", {
      name: "convert_temperature",
      description: "Convert a temperature measurement between Celsius, Fahrenheit, Newton and Kelvin.",
      operationId: "ConvertTemperature",
      inputSchema: measurementSchema,
      run: (parsed) => client.convertTemperature(parsed),
    }),
    tool("/ConvertVolume", {
      name: "convert_volume",
      description: "Convert a volume measurement between units such as Liter, Gallon or Cup.",
      operationId: "ConvertVolume",
      inputSchema: measurementSchema,
      run: (parsed) => client.convertVolume(parsed),
    }),
    tool("/ConvertWeight", {
      name: "convert_weight",
      description: "Convert a weight measurement between units such as Gram, Ounce or Ton.",
      operationId: "ConvertWeight",
      inputSchema: measurementSchema,
      run: (parsed) => client.convertWeight(parsed),
    }),
    tool("/CountCollection", {
      name: "count_collection",
      description: "Count the items of a collection.",
      operationId: "CountCollection",
      inputSchema: collectionCountSchema,
      run: (parsed) => client.countCollection(parsed),
    }),
    tool("/CropImage", {
      name: "crop_image",
      description: "Crop an image to the given width and height from a named anchor position.",
      operationId: "CropImage",
      inputSchema: cropImageSchema,
      run: (parsed) => client.cropImage(parsed),
    }),
    tool("/DateTimeDifference", {
      name: "date_time_difference",
      description: "Calculate the difference between two date/time values.",
      operationId: "DateTimeDifference",
      inputSchema: dateTimeDifferenceSchema,
      run: (parsed) => client.dateTimeDifference(parsed),
    }),
    tool("/DateTimeInfo", {
      name: "date_time_info",
      description: "Retrieve date information such as day of year, week of year, seconds in day and ticks.",
      operationId: "DateTimeInfo",
      inputSchema: dateTimeInfoSchema,
      run: (parsed) => client.dateTimeInfo(parsed),
    }),
    tool("/DecodeString", {
      name: "decode_string",
      description: "Decode a Base64 encoded string.",
      operationId: "DecodeString",
      inputSchema: stringInputSchema,
      run: (parsed) => client.decodeString(parsed),
    }),
    tool("/EncodeString", {
      name: "encode_string",
      description: "Encode a string using Base64 encoding.",
      operationId: "EncodeString",
      inputSchema: stringInputSchema,
      run: (parsed) => client.encodeString(parsed),
    }),
    tool("/FileToString", {
      name: "file_to_string",
      description: "Convert a file into a Base64 string (10MB limit).",
      operationId: "FileToString",
      inputSchema: fileToStringSchema,
      run: (parsed) => client.fileToString(parsed),
    }),
    tool("/FilterCollection", {
      name: "filter_collection",
      description: "Filter a collection of strings by keywords using Any, All or None matching.",
      operationId: "FilterCollection",
      inputSchema: collectionFilterSchema,
      run: (parsed) => client.filterCollection(parsed),
    }),
    tool("/FlipImage", {
      name: "flip_image",
      description: "Flip an image horizontally or vertically.",
      operationId: "FlipImage",
      inputSchema: flipImageSchema,
      run: (parsed) => client.flipImage(parsed),
    }),
    tool("/FormatCurrency", {
      name: "format_currency",
      description: "Apply a currency symbol to a numeric value.",
      operationId: "FormatCurrency",
      inputSchema: currencyFormatSchema,
      run: (parsed) => client.formatCurrency(parsed),
    }),
    tool("/FormatDateTime", {
      name: "format_date_time",
      description: "Create a date/time string in a specific format for a specific culture.",
      operationId: "FormatDateTime",
      inputSchema: dateTimeFormatSchema,
      run: (parsed) => client.formatDateTime(parsed),
    }),
    tool("/GenerateGuid", {
      name: "generate_guid",
      description: "Generate a globally unique identifier, optionally uppercased.",
      operationId: "GenerateGuid",
      inputSchema: generateUniqueIdSchema,
      run: (parsed) => client.generateGuid(parsed),
    }),
    tool("/GenerateHash", {
      name: "generate_hash",
      description: "Generate an MD5, SHA1, SHA256, SHA384 or SHA512 hash from a string.",
      operationId: "GenerateHash",
      inputSchema: generateHashSchema,
      run: (parsed) => client.generateHash(parsed),
    }),
    tool("/GenerateQRCode", {
      name: "generate_qr_code",
      description: "Generate a QR code PNG image for a payload such as plain text, mail, URL or WiFi.",
      operationId: "GenerateQRCode",
      inputSchema: qrCodeSchema,
      run: (parsed) => client.generateQrCode(parsed),
    }),
    tool("/JSONtoCSV", {
      name: "json_to_csv",
      description: "Convert a JSON array into a CSV string with optional column order and omissions.",
      operationId: "JsonToCsv",
      inputSchema: jsonToCsvSchema,
      run: (parsed) => client.jsonToCsv(parsed),
    }),
    tool("/JSONtoHTML", {
      name: "json_to_html",
      description: "Convert a JSON array into an HTML table with optional attributes and header markup.",
      operationId: "JsonToHtml",
      inputSchema: jsonToHtmlSchema,
      run: (parsed) => client.jsonToHtml(parsed),
    }),
    tool("/JSONtoXML", {
      name: "json_to_xml",
      description: "Convert a JSON object into an XML string under a named root node.",
      operationId: "JsonToXml",
      inputSchema: jsonToXmlSchema,
      run: (parsed) => client.jsonToXml(parsed),
    }),
    tool("/JoinStrings", {
      name: "join_strings",
      description: "Join a collection of strings with a separator, optionally trimming and lowercasing.",
      operationId: "JoinStrings",
      inputSchema: joinStringsSchema,
      run: (parsed) => client.joinStrings(parsed),
    }),
    tool("/MarketIndex", {
      name: "market_index",
      description: "Get current and historical market index information for a symbol and optional date.",
      operationId: "MarketIndex",
      inputSchema: marketIndexSchema,
      run: (parsed) => client.marketIndex(parsed),
    }),
    tool("/QueryJSON", {
      name: "query_json",
      description: "Query a JSON document using a JSONPath expression.",
      operationId: "QueryJson",
      inputSchema: dataQuerySchema,
      run: (parsed) => client.queryJson(parsed),
    }),
    tool("/QueryXML", {
      name: "query_xml",
      description: "Query an XML document using an XPath expression.",
      operationId: "QueryXml",
      inputSchema: dataQuerySchema,
      run: (parsed) => client.queryXml(parsed),
    }),
    tool("/RandomNumber", {
      name: "random_number",
      description: "Generate a random number within a specified range.",
      operationId: "RandomNumber",
      inputSchema: numberRangeSchema,
      run: (parsed) => client.randomNumber(parsed),
    }),
    tool("/RedactString", {
      name: "redact_string",
      description: "Redact sensitive values, a collection of values or a regular expression from a string.",
      operationId: "RedactString",
      inputSchema: redactStringSchema,
      run: (parsed) => client.redactString(parsed),
    }),
    tool("/RemoveFromCollection", {
      name: "remove_from_collection",
      description: "Remove an item or a list of items from a collection at an optional index.",
      operationId: "RemoveFromCollection",
      inputSchema: collectionModifySchema,
      run: (parsed) => client.removeFromCollection(parsed),
    }),
    tool("/ReplaceString", {
      name: "replace_string",
      description: "Replace one value with another inside a string.",
      operationId: "ReplaceString",
      inputSchema: replaceStringSchema,
      run: (parsed) => client.replaceString(parsed),
    }),
    tool("/ReplaceValuesInCollection", {
      name: "replace_values_in_collection",
      description: "Replace whole or partial strings inside a collection, optionally ignoring case.",
      operationId: "ReplaceValuesInCollection",
      inputSchema: collectionReplaceSchema,
      run: (parsed) => client.replaceValuesInCollection(parsed),
    }),
    tool("/ResizeImage", {
      name: "resize_image",
      description: "Resize an image using pixels or percent and a resampling algorithm.",
      operationId: "ResizeImage",
      inputSchema: resizeImageSchema,
      run: (parsed) => client.resizeImage(parsed),
    }),
    tool("/RotateImage", {
      name: "rotate_image",
      description: "Rotate an image by a specified number of degrees.",
      operationId: "RotateImage",
      inputSchema: rotateImageSchema,
      run: (parsed) => client.rotateImage(parsed),
    }),
    tool("/RoundNumber", {
      name: "round_number",
      description: "Round a numeric value up or down to the given decimals.",
      operationId: "RoundNumber",
      inputSchema: calculateNumberSchema,
      run: (parsed) => client.roundNumber(parsed),
    }),
    tool("/ShortenLink", {
      name: "shorten_link",
      description: "Generate a short URL from a long URL.",
      operationId: "ShortenLink",
      inputSchema: stringInputSchema,
      run: (parsed) => client.shortenLink(parsed),
    }),
    tool("/SortCollection", {
      name: "sort_collection",
      description: "Sort a collection of strings in ascending or descending order.",
      operationId: "SortCollection",
      inputSchema: collectionSortSchema,
      run: (parsed) => client.sortCollection(parsed),
    }),
    tool("/SpeechToText", {
      name: "speech_to_text",
      description: "Transcribe an audio file (WAV, MP3, AAC, M4A) into text for a given language.",
      operationId: "SpeechToText",
      inputSchema: speechToTextSchema,
      run: (parsed) => client.speechToText(parsed),
    }),
    tool("/SplitCollection", {
      name: "split_collection",
      description: "Split a collection into two by a matching value or an index.",
      operationId: "SplitCollection",
      inputSchema: collectionSplitSchema,
      run: (parsed) => client.splitCollection(parsed),
    }),
    tool("/SplitString", {
      name: "split_string",
      description: "Split a string on one or more characters into an array.",
      operationId: "SplitString",
      inputSchema: splitStringSchema,
      run: (parsed) => client.splitString(parsed),
    }),
    tool("/StandardDeviation", {
      name: "standard_deviation",
      description: "Calculate the standard deviation of a numeric series.",
      operationId: "StandardDeviation",
      inputSchema: calculateSeriesSchema,
      run: (parsed) => client.standardDeviation(parsed),
    }),
    tool("/StockPrices", {
      name: "stock_prices",
      description: "Get current and historical stock prices for comma-separated ticker symbols.",
      operationId: "StockPrices",
      inputSchema: stockPricesSchema,
      run: (parsed) => client.stockPrices(parsed),
    }),
    tool("/StringToFile", {
      name: "string_to_file",
      description: "Convert a text string into a downloadable file with the given name and extension.",
      operationId: "StringToFile",
      inputSchema: stringToFileSchema,
      run: (parsed) => client.stringToFile(parsed),
    }),
    tool("/TextToSpeech", {
      name: "text_to_speech",
      description: "Convert text into an MP3 audio file using a specific voice.",
      operationId: "TextToSpeech",
      inputSchema: textToSpeechSchema,
      run: (parsed) => client.textToSpeech(parsed),
    }),
    tool("/TranslateString", {
      name: "translate_string",
      description: "Translate a string into a different language.",
      operationId: "TranslateString",
      inputSchema: translateStringSchema,
      run: (parsed) => client.translateString(parsed),
    }),
    tool("/TrimString", {
      name: "trim_string",
      description: "Trim leading, trailing or both kinds of whitespace from a string.",
      operationId: "TrimString",
      inputSchema: trimStringSchema,
      run: (parsed) => client.trimString(parsed),
    }),
    tool("/URLDecode", {
      name: "url_decode",
      description: "Decode an encoded URL component.",
      operationId: "UrlDecode",
      inputSchema: stringInputSchema,
      run: (parsed) => client.urlDecode(parsed),
    }),
    tool("/URLEncode", {
      name: "url_encode",
      description: "Encode a URL or URL component.",
      operationId: "UrlEncode",
      inputSchema: stringInputSchema,
      run: (parsed) => client.urlEncode(parsed),
    }),
    tool("/ValidateEmail", {
      name: "validate_email",
      description: "Determine whether an email address is valid.",
      operationId: "ValidateEmail",
      inputSchema: stringInputSchema,
      run: (parsed) => client.validateEmail(parsed),
    }),
    tool("/VerifyHash", {
      name: "verify_hash",
      description: "Verify a hashed value against the original source string.",
      operationId: "VerifyHash",
      inputSchema: verifyHashSchema,
      run: (parsed) => client.verifyHash(parsed),
    }),
    tool("/WatermarkImage", {
      name: "watermark_image",
      description: "Add watermark text to an image with a chosen font, size, colour and alignment.",
      operationId: "WatermarkImage",
      inputSchema: watermarkImageSchema,
      run: (parsed) => client.watermarkImage(parsed),
    }),
    tool("/WorldTime", {
      name: "world_time",
      description: "Convert a date/time value from one time zone to another.",
      operationId: "WorldTime",
      inputSchema: dateTimeConversionSchema,
      run: (parsed) => client.worldTime(parsed),
    }),
    tool("/XMLtoJSON", {
      name: "xml_to_json",
      description: "Convert an XML string into a JSON object.",
      operationId: "XmlToJson",
      inputSchema: xmlToJsonSchema,
      run: (parsed) => client.xmlToJson(parsed),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PowerToolsClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PowerToolsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PowerToolsClient());

export type { ClientOptions };
