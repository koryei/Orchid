import { describe, expect, test } from "bun:test";
import * as pkg from "../src/index";
import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import {
  ARTIFACT_CONTENT,
  EXPERIMENT,
  EXPERIMENT_ID,
  EXPERIMENT_PARAMS,
  EXPERIMENT_PATH,
  RUN_PARAMS,
  RUN_PATH,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SDK operations not covered elsewhere", () => {
  test("experimentsGetById and experimentsCreate hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json(EXPERIMENT));
    const client = new OrchidClient({ fetch });
    await client.experimentsGetById({ ...EXPERIMENT_PARAMS, experimentId: EXPERIMENT_ID });
    await client.experimentsCreate(EXPERIMENT_PARAMS);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname.endsWith(`/experimentids/${EXPERIMENT_ID}`)).toBe(true);
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.url.pathname).toBe(EXPERIMENT_PATH);
  });

  test("runArtifactsListSasByPrefix forwards path and continuation token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ARTIFACT_CONTENT], continuationToken: "next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.runArtifactsListSasByPrefix(RUN_PARAMS, { path: "a/b", continuationToken: "tok" });
    expect(result.value?.[0]?.contentUri).toBe(ARTIFACT_CONTENT.contentUri);
    expect(calls[0]?.url.pathname.endsWith("/artifacts/prefix/contentinfo")).toBe(true);
    expect(calls[0]?.url.searchParams.get("path")).toBe("a/b");
    expect(calls[0]?.url.searchParams.get("continuationToken")).toBe("tok");
  });

  test("runMetricsBatchPost and runsGetByQuery dispatch with their payloads", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.runMetricsBatchPost(RUN_PARAMS, { values: [{ name: "loss", numCells: 1 }] });
    await client.runsGetByQuery(EXPERIMENT_PARAMS, { top: 3 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${RUN_PATH}/batch/metrics`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ values: [{ name: "loss", numCells: 1 }] });
    expect(calls[1]?.url.pathname).toBe(`${EXPERIMENT_PATH}/runs:query`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ top: 3 });
  });
});

describe("package surface", () => {
  test("index re-exports the client, the MCP server and the hardening helpers", () => {
    expect(typeof pkg.OrchidClient).toBe("function");
    expect(typeof pkg.createClient).toBe("function");
    expect(pkg.SDK_ENDPOINTS).toHaveLength(26);
    expect(pkg.MCP_TOOLS).toHaveLength(26);
    expect(typeof pkg.createMcpServer).toBe("function");
    expect(pkg.MCP_SERVER.listTools()).toHaveLength(26);
    for (const helper of [pkg.safeHeader, pkg.safeHeaderName, pkg.safeSegment, pkg.safeQueryKey, pkg.safeQueryValue]) {
      expect(typeof helper).toBe("function");
    }
    expect(pkg.safeSegment("run-0001")).toBe("run-0001");
    expect(() => pkg.safeSegment("../etc")).toThrow("Unsafe path parameter");
    expect(() => pkg.assertSafeJson(JSON.parse('{"__proto__":{"x":1}}'))).toThrow("forbidden key");
    expect(pkg.redactSecrets("token abc123def", ["abc123def"])).toBe("token [REDACTED]");
  });

  test("every MCP tool is bound to a distinct operation", () => {
    const operationIds = new Set(MCP_TOOLS.map((tool) => tool.operationId));
    expect(operationIds.size).toBe(MCP_TOOLS.length);
  });
});
