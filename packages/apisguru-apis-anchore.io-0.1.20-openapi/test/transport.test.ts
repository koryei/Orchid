import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { methodSignatures } from "../src/sdk";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("request body encodings", () => {
  test("sends a raw dockerfile body with the forced content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "op1" }));
    const client = new OrchidClient({ fetch });
    await client.importImageDockerfile("op1", "FROM alpine:3");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/plain; utf-8");
    expect(calls[0]?.body).toBe("FROM alpine:3");
  });

  test("sends the manifest body with the docker manifest content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.importImageManifest("op1", { schemaVersion: 2 });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/vnd.docker.distribution.manifest.v2+json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ schemaVersion: 2 });
  });

  test("sends an image archive as multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.importImageArchive(new Blob(["tar-bytes"]), { query: { force: false } });
    const body = calls[0]?.body;
    expect(body instanceof FormData).toBe(true);
    if (body instanceof FormData) {
      expect(body.has("archive_file")).toBe(true);
    }
    expect(new URL(calls[0]?.url ?? "").searchParams.get("force")).toBe("false");
  });

  test("encodes basic auth credentials when no token is given", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, username: "admin", password: "pw" });
    await client.getStatus();
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("admin:pw")}`);
  });

  test("skips empty array query values and keeps supplied per-call headers", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.listImages({ query: { full: [] as string[], history: true }, headers: { "X-Trace": "t1" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("full")).toBe(false);
    expect(url.searchParams.get("history")).toBe("true");
    expect(calls[0]?.headers.get("X-Trace")).toBe("t1");
  });

  test("forwards positional query arguments of a generated method", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.queryVulnerabilities(["CVE-1", "CVE-2"], { query: { severity: "high" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/query/vulnerabilities");
    expect(url.searchParams.get("id")).toBe("CVE-1,CVE-2");
    expect(url.searchParams.get("severity")).toBe("high");
  });

  test("rejects a CRLF query value at request time", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listEvents({ query: { level: "info\r\nX-Evil: 1" } })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("method surface", () => {
  test("exposes methodSignatures as a helper of the package", () => {
    expect(typeof methodSignatures).toBe("function");
  });
});

describe("MCP tool catalogue details", () => {
  test("derives one path parameter field per placeholder", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_services_by_name_and_host");
    if (!tool) throw new Error("tool missing");
    expect(tool.inputSchema.safeParse({ servicename: "engine", hostid: "h1" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ servicename: "engine" }).success).toBe(false);
  });

  test("accepts an optional query record and rejects a malformed one", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "list_events");
    if (!tool) throw new Error("tool missing");
    expect(tool.inputSchema.safeParse({ query: { level: "info", limit: 5 } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ query: { "bad\r\nkey": "x" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { nested: { a: 1 } } }).success).toBe(false);
  });

  test("omits the body field for operations without a request body", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "get_status");
    if (!tool) throw new Error("tool missing");
    expect(tool.inputSchema.safeParse({ body: { a: 1 } }).success).toBe(false);
  });

  test("wraps a non-JSON error payload as a redacted tool error", async () => {
    const { fetch } = mockFetch(() => new Response("boom", { status: 500 }));
    const tools = createMcpTools(new OrchidClient({ fetch, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "get_status");
    if (!tool) throw new Error("tool missing");
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });
});
