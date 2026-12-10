import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Cisco PSIRT openVuln API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cisco.com-0.0.3-swagger";
const SERVER_VERSION = "0.0.3";

const CVRF = "/security/advisories/cvrf";
const OVAL = "/security/advisories/oval";

const severitySchema = z.enum(["critical", "high", "medium", "low"]);

const advisoryIdSchema = z
  .string()
  .min(1)
  .regex(/^cisco-sa-[A-Za-z0-9-]+$/, "Expected a Cisco advisory id such as cisco-sa-20150819-pcp");

const cveIdSchema = z
  .string()
  .min(1)
  .regex(/^CVE-[0-9]{4}-[0-9]{4,}$/i, "Expected a CVE identifier such as CVE-2018-1234");

const productSchema = z.string().min(1).describe("Product name to match, e.g. Cisco IOS");

const versionSchema = z.string().min(1).describe("Software version to look up, e.g. 15.6(2)T");

const yearSchema = z
  .string()
  .regex(/^[0-9]{4}$/, "Expected a four digit year")
  .describe("Four digit publication year, e.g. 2018");

const numberSchema = z
  .number()
  .int()
  .positive()
  .describe("Absolute number of latest advisories to return, e.g. 10");

const startDateSchema = z.string().min(1).describe("Start date (inclusive), e.g. 2018-01-01");
const endDateSchema = z.string().min(1).describe("End date (inclusive), e.g. 2018-12-31");

const advisoryByIdSchema = z.object({ advisoryId: advisoryIdSchema }).strict();
const cveSchema = z.object({ cveId: cveIdSchema }).strict();
const productQuerySchema = z.object({ product: productSchema }).strict();
const versionQuerySchema = z.object({ version: versionSchema }).strict();
const yearParamSchema = z.object({ year: yearSchema }).strict();
const latestSchema = z.object({ number: numberSchema }).strict();
const severityParamSchema = z.object({ severity: severitySchema }).strict();
const severityRangeSchema = z
  .object({ severity: severitySchema, startDate: startDateSchema, endDate: endDateSchema })
  .strict();
const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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

function tool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  inputSchema: Schema,
  execute: (input: unknown) => Promise<McpToolResult>
): McpTool {
  return { ...meta, inputSchema, handler: execute };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      {
        name: "cvrf_advisory_by_id",
        description: "Obtain the CVRF advisory document for a given Cisco advisory id.",
        method: "GET",
        path: `${CVRF}/advisory/{advisory_id}`,
        operationId: "getCvrfAdvisoryById",
      },
      advisoryByIdSchema,
      (input) => run(advisoryByIdSchema, input, (parsed) => client.getCvrfAdvisoryById(parsed.advisoryId))
    ),
    tool(
      {
        name: "cvrf_all",
        description: "Obtain every Cisco security advisory in Common Vulnerability Reporting Format (CVRF).",
        method: "GET",
        path: `${CVRF}/all`,
        operationId: "getCvrfAll",
      },
      emptySchema,
      (input) => run(emptySchema, input, () => client.getCvrfAll())
    ),
    tool(
      {
        name: "cvrf_by_cve",
        description: "Obtain CVRF advisories for a Common Vulnerability Enumeration (CVE) identifier.",
        method: "GET",
        path: `${CVRF}/cve/{cve_id}`,
        operationId: "getCvrfByCve",
      },
      cveSchema,
      (input) => run(cveSchema, input, (parsed) => client.getCvrfByCve(parsed.cveId))
    ),
    tool(
      {
        name: "cvrf_latest",
        description: "Obtain the latest N Cisco security advisories in CVRF format.",
        method: "GET",
        path: `${CVRF}/latest/{number}`,
        operationId: "getCvrfLatest",
      },
      latestSchema,
      (input) => run(latestSchema, input, (parsed) => client.getCvrfLatest(parsed.number))
    ),
    tool(
      {
        name: "cvrf_by_product",
        description: "Obtain every CVRF advisory affecting the given product name.",
        method: "GET",
        path: `${CVRF}/product`,
        operationId: "getCvrfByProduct",
      },
      productQuerySchema,
      (input) => run(productQuerySchema, input, (parsed) => client.getCvrfByProduct(parsed.product))
    ),
    tool(
      {
        name: "cvrf_by_severity",
        description: "Obtain CVRF advisories for a security impact rating (critical, high, medium, low).",
        method: "GET",
        path: `${CVRF}/severity/{severity}`,
        operationId: "getCvrfBySeverity",
      },
      severityParamSchema,
      (input) => run(severityParamSchema, input, (parsed) => client.getCvrfBySeverity(parsed.severity))
    ),
    tool(
      {
        name: "cvrf_by_severity_first_published",
        description: "Obtain CVRF advisories for a severity rating filtered by first-published date range.",
        method: "GET",
        path: `${CVRF}/severity/{severity}/firstpublished`,
        operationId: "getCvrfBySeverityFirstPublished",
      },
      severityRangeSchema,
      (input) =>
        run(severityRangeSchema, input, (parsed) =>
          client.getCvrfBySeverityFirstPublished(parsed.severity, {
            startDate: parsed.startDate,
            endDate: parsed.endDate,
          })
        )
    ),
    tool(
      {
        name: "cvrf_by_severity_last_published",
        description: "Obtain CVRF advisories for a severity rating filtered by last-published date range.",
        method: "GET",
        path: `${CVRF}/severity/{severity}/lastpublished`,
        operationId: "getCvrfBySeverityLastPublished",
      },
      severityRangeSchema,
      (input) =>
        run(severityRangeSchema, input, (parsed) =>
          client.getCvrfBySeverityLastPublished(parsed.severity, {
            startDate: parsed.startDate,
            endDate: parsed.endDate,
          })
        )
    ),
    tool(
      {
        name: "cvrf_by_year",
        description: "Obtain every CVRF advisory originally published in the given four digit year.",
        method: "GET",
        path: `${CVRF}/year/{year}`,
        operationId: "getCvrfByYear",
      },
      yearParamSchema,
      (input) => run(yearParamSchema, input, (parsed) => client.getCvrfByYear(parsed.year))
    ),
    tool(
      {
        name: "ios_advisories",
        description: "Obtain every advisory that affects the given Cisco IOS version.",
        method: "GET",
        path: "/security/advisories/ios",
        operationId: "getIos",
      },
      versionQuerySchema,
      (input) => run(versionQuerySchema, input, (parsed) => client.getIos(parsed.version))
    ),
    tool(
      {
        name: "iosxe_advisories",
        description: "Obtain every advisory that affects the given Cisco IOS XE version.",
        method: "GET",
        path: "/security/advisories/iosxe",
        operationId: "getIosXe",
      },
      versionQuerySchema,
      (input) => run(versionQuerySchema, input, (parsed) => client.getIosXe(parsed.version))
    ),
    tool(
      {
        name: "oval_advisory_by_id",
        description: "Obtain OVAL definitions for a given Cisco advisory id.",
        method: "GET",
        path: `${OVAL}/advisory/{advisory_id}`,
        operationId: "getOvalAdvisoryById",
      },
      advisoryByIdSchema,
      (input) => run(advisoryByIdSchema, input, (parsed) => client.getOvalAdvisoryById(parsed.advisoryId))
    ),
    tool(
      {
        name: "oval_all",
        description: "Obtain every Open Vulnerability and Assessment Language (OVAL) definition available.",
        method: "GET",
        path: `${OVAL}/all`,
        operationId: "getOvalAll",
      },
      emptySchema,
      (input) => run(emptySchema, input, () => client.getOvalAll())
    ),
    tool(
      {
        name: "oval_by_cve",
        description: "Obtain OVAL definitions for a given CVE identifier.",
        method: "GET",
        path: `${OVAL}/cve/{cve_id}`,
        operationId: "getOvalByCve",
      },
      cveSchema,
      (input) => run(cveSchema, input, (parsed) => client.getOvalByCve(parsed.cveId))
    ),
    tool(
      {
        name: "oval_latest",
        description: "Obtain the latest N OVAL definitions.",
        method: "GET",
        path: `${OVAL}/latest/{number}`,
        operationId: "getOvalLatest",
      },
      latestSchema,
      (input) => run(latestSchema, input, (parsed) => client.getOvalLatest(parsed.number))
    ),
    tool(
      {
        name: "oval_by_product",
        description: "Obtain every OVAL definition affecting the given product name.",
        method: "GET",
        path: `${OVAL}/product`,
        operationId: "getOvalByProduct",
      },
      productQuerySchema,
      (input) => run(productQuerySchema, input, (parsed) => client.getOvalByProduct(parsed.product))
    ),
    tool(
      {
        name: "oval_by_severity",
        description: "Obtain OVAL definitions for a security impact rating (critical, high, medium, low).",
        method: "GET",
        path: `${OVAL}/severity/{severity}`,
        operationId: "getOvalBySeverity",
      },
      severityParamSchema,
      (input) => run(severityParamSchema, input, (parsed) => client.getOvalBySeverity(parsed.severity))
    ),
    tool(
      {
        name: "oval_by_severity_first_published",
        description: "Obtain OVAL definitions for a severity rating filtered by first-published date range.",
        method: "GET",
        path: `${OVAL}/severity/{severity}/firstpublished`,
        operationId: "getOvalBySeverityFirstPublished",
      },
      severityRangeSchema,
      (input) =>
        run(severityRangeSchema, input, (parsed) =>
          client.getOvalBySeverityFirstPublished(parsed.severity, {
            startDate: parsed.startDate,
            endDate: parsed.endDate,
          })
        )
    ),
    tool(
      {
        name: "oval_by_severity_last_published",
        description: "Obtain OVAL definitions for a severity rating filtered by last-published date range.",
        method: "GET",
        path: `${OVAL}/severity/{severity}/lastpublished`,
        operationId: "getOvalBySeverityLastPublished",
      },
      severityRangeSchema,
      (input) =>
        run(severityRangeSchema, input, (parsed) =>
          client.getOvalBySeverityLastPublished(parsed.severity, {
            startDate: parsed.startDate,
            endDate: parsed.endDate,
          })
        )
    ),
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
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
