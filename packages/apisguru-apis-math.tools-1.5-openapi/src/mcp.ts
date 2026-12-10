import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type MathToolsResponse } from "./client";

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

/** Semantic MCP server exposing every operation of the math.tools Numbers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-math.tools-1.5-openapi";
const SERVER_VERSION = "0.0.1";

const noParamsSchema = z.object({}).strict();

const optionalNumberSchema = z
  .object({
    number: z.number().int().optional().describe("Number value to query"),
  })
  .strict();

const requiredNumberSchema = z
  .object({
    number: z.number().int().describe("Number value to query"),
  })
  .strict();

const baseNumberSchema = z
  .object({
    number: z.number().int().describe("Number to convert"),
    from: z.number().int().optional().describe("Base of the supplied number (default 10)"),
  })
  .strict();

const baseConvertSchema = z
  .object({
    number: z.number().int().describe("Number to convert to the target base"),
    from: z.number().int().optional().describe("Base of the supplied number (default 10)"),
    to: z.number().int().describe("Target base to convert to"),
  })
  .strict();

const languageNumberSchema = z
  .object({
    number: z.number().int().optional().describe("Number value to spell"),
    language: z.string().min(1).optional().describe("Language to use, e.g. en_US"),
  })
  .strict();

const piSchema = z
  .object({
    from: z.number().int().optional().describe("Optional start position in the digits of pi"),
    to: z.number().int().optional().describe("Optional end position in the digits of pi"),
  })
  .strict();

const randomSchema = z
  .object({
    min: z.number().int().optional().describe("Minimum number value in the range"),
    max: z.number().int().optional().describe("Maximum number value in the range"),
    total: z.number().int().positive().optional().describe("Total number of random numbers to generate"),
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

async function execute(run: () => Promise<MathToolsResponse>): Promise<McpToolResult> {
  try {
    return textResult(await run());
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly invoke: (client: OrchidClient, input: z.infer<Schema>) => Promise<MathToolsResponse>;
}

function buildTool<Schema extends z.ZodTypeAny>(client: OrchidClient, spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: "GET",
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => {
      const parsed = spec.inputSchema.safeParse(input);
      if (!parsed.success) {
        return Promise.resolve(errorResult(parsed.error));
      }
      return execute(() => spec.invoke(client, parsed.data));
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    buildTool(client, {
      name: "numbers_base",
      description: "Convert a given number from one base to another base.",
      path: "/numbers/base",
      operationId: "convertBase",
      inputSchema: baseConvertSchema,
      invoke: (c, i) => c.convertBase({ number: i.number, from: i.from, to: i.to }),
    }),
    buildTool(client, {
      name: "numbers_base_binary",
      description: "Convert a given number to binary.",
      path: "/numbers/base/binary",
      operationId: "toBinary",
      inputSchema: baseNumberSchema,
      invoke: (c, i) => c.toBinary({ number: i.number, from: i.from }),
    }),
    buildTool(client, {
      name: "numbers_base_hex",
      description: "Convert a given number to hexadecimal.",
      path: "/numbers/base/hex",
      operationId: "toHex",
      inputSchema: baseNumberSchema,
      invoke: (c, i) => c.toHex({ number: i.number, from: i.from }),
    }),
    buildTool(client, {
      name: "numbers_base_octal",
      description: "Convert a given number to octal.",
      path: "/numbers/base/octal",
      operationId: "toOctal",
      inputSchema: baseNumberSchema,
      invoke: (c, i) => c.toOctal({ number: i.number, from: i.from }),
    }),
    buildTool(client, {
      name: "numbers_cardinal",
      description: "Get the cardinal spelling of the given number.",
      path: "/numbers/cardinal",
      operationId: "cardinal",
      inputSchema: languageNumberSchema,
      invoke: (c, i) => c.cardinal({ number: i.number, language: i.language }),
    }),
    buildTool(client, {
      name: "numbers_currency",
      description: "Spell out the number as a currency.",
      path: "/numbers/currency",
      operationId: "currency",
      inputSchema: languageNumberSchema,
      invoke: (c, i) => c.currency({ number: i.number, language: i.language }),
    }),
    buildTool(client, {
      name: "numbers_fact",
      description: "Get a random interesting fact about a number.",
      path: "/numbers/fact",
      operationId: "fact",
      inputSchema: requiredNumberSchema,
      invoke: (c, i) => c.fact({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_is_cube",
      description: "Check whether a given number is a cube number.",
      path: "/numbers/is-cube",
      operationId: "isCube",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isCube({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_is_palindrome",
      description: "Check whether a given number is a palindrome number.",
      path: "/numbers/is-palindrome",
      operationId: "isPalindrome",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isPalindrome({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_is_square",
      description: "Check whether a given number is a square number.",
      path: "/numbers/is-square",
      operationId: "isSquare",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isSquare({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_is_triangle",
      description: "Check whether a given number is a triangle number.",
      path: "/numbers/is-triangle",
      operationId: "isTriangle",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isTriangle({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_nod",
      description: "Get the number of the day for the current day.",
      path: "/numbers/nod",
      operationId: "numberOfTheDay",
      inputSchema: noParamsSchema,
      invoke: (c) => c.numberOfTheDay(),
    }),
    buildTool(client, {
      name: "numbers_numeral_chinese",
      description: "Convert a number to a Chinese numeral.",
      path: "/numbers/numeral/chinese",
      operationId: "numeralChinese",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.numeralChinese({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_numeral_egyptian",
      description: "Convert a number to an Egyptian numeral.",
      path: "/numbers/numeral/egyptian",
      operationId: "numeralEgyptian",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.numeralEgyptian({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_numeral_roman",
      description: "Convert a number to a Roman numeral.",
      path: "/numbers/numeral/roman",
      operationId: "numeralRoman",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.numeralRoman({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_ordinal",
      description: "Get the ordinal spelling of the given number.",
      path: "/numbers/ordinal",
      operationId: "ordinal",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.ordinal({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_pi",
      description: "Get digits of pi between two optional positions.",
      path: "/numbers/pi",
      operationId: "piDigits",
      inputSchema: piSchema,
      invoke: (c, i) => c.piDigits({ from: i.from, to: i.to }),
    }),
    buildTool(client, {
      name: "numbers_prime_factors",
      description: "Get the prime factors of a given number.",
      path: "/numbers/prime/factors",
      operationId: "primeFactors",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.primeFactors({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_prime_is_fermat_prime",
      description: "Check whether a number is a known Fermat prime.",
      path: "/numbers/prime/is-fermat-prime",
      operationId: "isFermatPrime",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isFermatPrime({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_prime_is_fibonacci_prime",
      description: "Check whether a number is a known Fibonacci prime.",
      path: "/numbers/prime/is-fibonacci-prime",
      operationId: "isFibonacciPrime",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isFibonacciPrime({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_prime_is_mersenne_prime",
      description: "Check whether a number is a known Mersenne prime.",
      path: "/numbers/prime/is-mersenne-prime",
      operationId: "isMersennePrime",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isMersennePrime({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_prime_is_partition_prime",
      description: "Check whether a number is a known partition prime.",
      path: "/numbers/prime/is-partition-prime",
      operationId: "isPartitionPrime",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isPartitionPrime({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_prime_is_pell_prime",
      description: "Check whether a number is a known Pell prime.",
      path: "/numbers/prime/is-pell-prime",
      operationId: "isPellPrime",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isPellPrime({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_prime_is_perfect",
      description: "Check whether a number is a perfect number.",
      path: "/numbers/prime/is-perfect",
      operationId: "isPerfect",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isPerfect({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_prime_is_prime",
      description: "Check whether a number is a known prime number.",
      path: "/numbers/prime/is-prime",
      operationId: "isPrime",
      inputSchema: optionalNumberSchema,
      invoke: (c, i) => c.isPrime({ number: i.number }),
    }),
    buildTool(client, {
      name: "numbers_random",
      description: "Generate random number(s) inside an optional range.",
      path: "/numbers/random",
      operationId: "random",
      inputSchema: randomSchema,
      invoke: (c, i) => c.random({ min: i.min, max: i.max, total: i.total }),
    }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
