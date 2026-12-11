import { afterAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { AdsenseClient, ApiError, createMcpServer } from "../src/index";

interface Vector {
  id: string;
  category: string;
  method: string;
  path: string;
  params?: Record<string, string>;
  query?: Record<string, string | string[]>;
  response?: { status?: number; headers?: Record<string, string>; body?: unknown; rawBody?: string };
  expect?: { error?: string; status?: number; data?: string; encodedPath?: string; queryKeys?: string[] };
}

const vectors = (
  JSON.parse(
    readFileSync(new URL("../fixtures/adversarial_vectors.json", import.meta.url), "utf8")
  ) as { vectors: Vector[] }
).vectors;

const byId = new Map(vectors.map((vector) => [vector.id, vector]));

function vector(id: string): Vector {
  const found = byId.get(id);
  if (!found) throw new Error(`missing vector ${id}`);
  return found;
}

const hits: string[] = [];
const server = Bun.serve({
  port: 0,
  fetch(req: Request): Response {
    const url = new URL(req.url);
    hits.push(url.pathname + url.search);
    if (url.pathname.includes("slow")) {
      return new Promise<Response>((resolve) => {
        setTimeout(() => resolve(Response.json({ ok: true })), 200);
      }) as unknown as Response;
    }
    if (url.pathname.includes("truncated")) {
      return new Response('{"kind":"adsense#payments","items":[{"id":"p1"}', {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (url.pathname.includes("empty")) {
      return new Response("", { status: 204 });
    }
    if (url.pathname.includes("limited")) {
      return Response.json(
        { error: { code: 429, message: "Rate Limit Exceeded" } },
        { status: 429, headers: { "retry-after": "1" } }
      );
    }
    if (url.pathname.includes("unavailable")) {
      return Response.json({ error: { code: 503, message: "Backend Error" } }, { status: 503 });
    }
    return Response.json({ path: url.pathname, query: url.search, kind: "adsense#mock" });
  },
});

const baseUrl = `http://127.0.0.1:${server.port}`;

afterAll(() => {
  server.stop(true);
});

describe("chaos", () => {
  test("429 response surfaces ApiError with status and Retry-After header", async () => {
    const client = new AdsenseClient({ baseUrl });
    expect(vector("rate-limit-429-retry-after").expect?.status).toBe(429);
    try {
      await client.request("GET", "/limited");
      throw new Error("expected failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(429);
      expect(apiError.headers.get("retry-after")).toBe("1");
    }
  });

  test("503 response surfaces ApiError with the parsed error body", async () => {
    const client = new AdsenseClient({ baseUrl });
    try {
      await client.request("GET", "/unavailable");
      throw new Error("expected failure");
    } catch (error) {
      const apiError = error as ApiError;
      expect(apiError.status).toBe(503);
      expect((apiError.data as { error: { message: string } }).error.message).toBe("Backend Error");
    }
  });

  test("truncated JSON stream is returned as raw text instead of crashing", async () => {
    const client = new AdsenseClient({ baseUrl });
    const response = await client.request<string>("GET", "/truncated");
    expect(typeof response.data).toBe("string");
    expect(response.data.startsWith('{"kind":"adsense#payments"')).toBe(true);
    expect(vector("undici-stream-truncated").expect?.data).toBe("raw text");
  });

  test("empty 204 body becomes null", async () => {
    const client = new AdsenseClient({ baseUrl });
    const response = await client.request<null>("DELETE", "/empty");
    expect(response.status).toBe(204);
    expect(response.data).toBeNull();
    expect(vector("empty-body-204").expect?.data).toBeNull();
  });

  test("abort signal rejects a slow request", async () => {
    const controller = new AbortController();
    const client = new AdsenseClient({ baseUrl });
    const pending = client.request("GET", "/slow", { signal: controller.signal });
    controller.abort();
    let caught: unknown = null;
    try {
      await pending;
    } catch (error) {
      caught = error;
    }
    expect(caught).not.toBeNull();
    expect((caught as Error).name).toBe("AbortError");
  });

  test("array query values explode into repeated keys", async () => {
    const client = new AdsenseClient({ baseUrl });
    const response = await client.request<{ query: string }>("GET", "/reports", {
      query: { metric: ["PAGE_VIEWS", "CLICKS"], dimension: ["DATE"], maxResults: 10 },
    });
    const search = new URLSearchParams(response.data.query);
    expect(search.getAll("metric")).toEqual(["PAGE_VIEWS", "CLICKS"]);
    expect(search.getAll("dimension")).toEqual(["DATE"]);
    expect(search.get("maxResults")).toBe("10");
  });

  test("MCP handler rejects malformed input before any request", async () => {
    const before = hits.length;
    const mcpServer = createMcpServer({ baseUrl });
    const tool = mcpServer.tools.find((entry) => entry.operationId === "adsense.accounts.reports.saved.generate");
    expect(tool).toBeDefined();
    await expect(tool?.handler({ params: { accountId: "a" } })).rejects.toBeDefined();
    expect(hits.length).toBe(before);
  });
});
