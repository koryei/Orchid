/**
 * Regression suite for the table-driven SDK surface.
 *
 * Every SDK method is installed from the endpoint table at construction time,
 * so these tests pin the two properties that hand-written methods used to
 * guarantee: one callable per operation id, and pagination parameters on the
 * query string only for the operations that declare them.
 */
import { describe, expect, test } from "bun:test";
import { CostExplorerClient, OPERATION_IDS, createClient, type JsonObject } from "../src/client";
import { PAGINATED } from "../src/endpoints";
import { MCP_TOOLS } from "../src/mcp";

interface Recorded {
  url: string;
  body: string | undefined;
}

type Caller = (input?: JsonObject) => Promise<unknown>;

function recordingFetch(): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/x-amz-json-1.1" } });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** Resolves the SDK method of one operation id at runtime. */
function methodOf(client: CostExplorerClient, operationId: string): Caller {
  const table = client as unknown as Record<string, Caller | undefined>;
  const method = table[operationId.charAt(0).toLowerCase() + operationId.slice(1)];
  if (method === undefined) {
    throw new Error(`missing SDK method for ${operationId}`);
  }
  return method;
}

const PERIOD = { Start: "2024-01-01", End: "2024-02-01" };

describe("table-driven SDK surface", () => {
  test("installs exactly one callable method per operation id", () => {
    const client = createClient();
    for (const operationId of OPERATION_IDS) {
      expect(typeof methodOf(client, operationId)).toBe("function");
    }
    expect(OPERATION_IDS).toHaveLength(38);
  });

  test("every MCP tool names an operation that the SDK can dispatch", () => {
    const client = createClient();
    for (const tool of MCP_TOOLS) {
      expect(typeof methodOf(client, tool.name)).toBe("function");
    }
  });

  test("sends pagination parameters in the query only for paginated operations", async () => {
    for (const operationId of OPERATION_IDS) {
      const { fetch, calls } = recordingFetch();
      const client = new CostExplorerClient({ fetch });
      await methodOf(client, operationId)({
        TimePeriod: PERIOD,
        MaxResults: 5,
        NextToken: "tok-1",
      });
      const first = calls[0];
      expect(first).toBeDefined();
      const url = new URL(first?.url ?? "https://ce.us-east-1.amazonaws.com/");
      const hasQuery = url.searchParams.get("NextToken") === "tok-1";
      expect(hasQuery).toBe(PAGINATED.has(operationId));
      expect(url.hash).toBe(`#X-Amz-Target=AWSInsightsIndexService.${operationId}`);
      const body = JSON.parse(first?.body ?? "{}") as JsonObject;
      expect(body["TimePeriod"]).toEqual(PERIOD);
    }
  });

  test("an operation without a body still posts an empty JSON object", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new CostExplorerClient({ fetch });

    await client.getAnomalyMonitors();

    expect(calls[0]?.body).toBe("{}");
    expect(calls[0]?.url).toBe(
      "https://ce.us-east-1.amazonaws.com/#X-Amz-Target=AWSInsightsIndexService.GetAnomalyMonitors"
    );
  });
});
