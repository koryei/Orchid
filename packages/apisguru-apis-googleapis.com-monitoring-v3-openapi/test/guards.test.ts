import { describe, expect, test } from "bun:test";
import { OrchidClient, TimeoutError, parseRetryAfter } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { IPS, hangingFetch, json, statefulFetch } from "./helpers";

describe("request guards", () => {
  test("parseRetryAfter understands delta-seconds, HTTP-dates and junk", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("2")).toBe(2_000);
    expect(parseRetryAfter("0.5")).toBe(500);
    expect(parseRetryAfter("nonsense")).toBeNull();
    const now = Date.parse("2024-01-01T00:00:00Z");
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:03 GMT", now)).toBe(3_000);
    expect(parseRetryAfter("Mon, 01 Jan 2024 00:00:00 GMT", now)).toBe(0);
  });

  test("a hanging request times out with a TimeoutError", async () => {
    const client = new OrchidClient({ fetch: hangingFetch(), timeoutMs: 5, maxRetries: 0 });
    const error = await client.call("GET", IPS).catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) {
      expect(error.timeoutMs).toBe(5);
    }
  });

  test("empty 204 responses resolve to undefined", async () => {
    const { fetch } = statefulFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    expect(await client.call("DELETE", "/v3/slo-1")).toBeUndefined();
  });

  test("array query values repeat and blank values are dropped", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.call("GET", IPS, { view: ["A", "B"], empty: "", missing: undefined, zero: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("view")).toEqual(["A", "B"]);
    expect(url.searchParams.has("empty")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
    expect(url.searchParams.get("zero")).toBe("0");
  });

  test("oversized bodies are rejected before any request is sent", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    let deep: Record<string, unknown> = {};
    const root = deep;
    for (let level = 0; level < 40; level += 1) {
      const next: Record<string, unknown> = {};
      deep.child = next;
      deep = next;
    }
    await expect(client.call("POST", "/v3/projects%2Fp1/timeSeries", {}, root)).rejects.toThrow("nesting");
    expect(calls).toHaveLength(0);
  });

  test("the api key is appended once even when the caller passes one", async () => {
    const { fetch, calls } = statefulFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "configured" });
    await client.call("GET", IPS, { key: "caller" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("configured");
  });
});

describe("MCP schema generation", () => {
  test("path parameters are required and unknown fields are rejected", () => {
    const server = createMcpServer(new OrchidClient());
    const tool = server.tools.find((entry) => entry.path === "/v3/{name}/timeSeries");
    if (!tool) {
      throw new Error("timeSeries tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ name: "projects/p1" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ name: "projects/p1", bogus: 1 }).success).toBe(false);
  });

  test("write tools accept an optional body and read tools ignore it", () => {
    const server = createMcpServer(new OrchidClient());
    const create = server.tools.find((entry) => entry.path === "/v3/{parent}/services" && entry.method === "POST");
    const list = server.tools.find((entry) => entry.path === "/v3/{parent}/services" && entry.method === "GET");
    if (!create || !list) {
      throw new Error("services tools missing");
    }
    expect(create.inputSchema.safeParse({ parent: "projects/p1", body: { displayName: "s" } }).success).toBe(true);
    expect(list.inputSchema.safeParse({ parent: "projects/p1", body: {} }).success).toBe(false);
  });

  test("every tool name is unique and derived from its operation id", () => {
    const server = createMcpServer(new OrchidClient());
    const names = server.tools.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("services_list");
    expect(names).toContain("group_members_list");
  });
});
