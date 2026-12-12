import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { EXPERIMENT, EXPERIMENT_PARAMS, RUN_PARAMS, RUN_PATH } from "./fixtures";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("error handling", () => {
  test("the caller signal is forwarded to fetch", async () => {
    let forwarded: AbortSignal | null | undefined;
    const fetchImpl: FetchLike = async (_input, init) => {
      forwarded = init?.signal;
      return json(EXPERIMENT);
    };
    const controller = new AbortController();
    const client = new OrchidClient({ fetch: fetchImpl });
    await client.experimentsGet(EXPERIMENT_PARAMS, { signal: controller.signal });
    expect(forwarded).toBeDefined();
    expect(forwarded === null).toBe(false);
  });

  test("a network failure is retried and then surfaced", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      throw new Error("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.runsGet(RUN_PARAMS)).rejects.toThrow("socket hang up");
    expect(calls).toBe(2);
  });

  test("a non-JSON error body is surfaced with the HTTP status", async () => {
    const fetchImpl: FetchLike = async () => new Response("upstream unavailable", { status: 500 });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.experimentsGet(EXPERIMENT_PARAMS)).rejects.toThrow("HTTP 500");
  });
});

describe("MCP tool errors", () => {
  test("a rejected handler surfaces the HTTP status prefix", async () => {
    const fetchImpl: FetchLike = async () => json({ error: { code: "BadRequest" } }, 400);
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl }));
    const result = await server.callTool("experiments_get", { ...EXPERIMENT_PARAMS });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("a successful listing tool returns the serialized payload", async () => {
    const fetchImpl: FetchLike = async () => json({ value: [{ runId: "run-0001" }], continuationToken: "c" });
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl }));
    const result = await server.callTool("runs_get_child", { ...RUN_PARAMS });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ runId: "run-0001" }], continuationToken: "c" });
  });

  test("missing required path parameters are reported as tool input errors", async () => {
    const fetchImpl: FetchLike = async () => json(EXPERIMENT);
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl }));
    const result = await server.callTool("runs_get_details", { runId: "run-0001" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Invalid tool input");
  });

  test("listTools exposes the run detail schema and description", () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const tool = server.listTools().find((entry) => entry.name === "runs_get_details");
    expect(tool?.description).toContain("Run Details");
    expect(tool?.inputSchema.safeParse({ ...RUN_PARAMS }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ ...RUN_PARAMS, runId: "" }).success).toBe(false);
    expect(RUN_PATH.endsWith(`/runs/${RUN_PARAMS.runId}`)).toBe(true);
  });
});
