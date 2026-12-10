import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SCOPE = "subscriptions/00000000-0000-0000-0000-000000000000";
const BASE = `/${SCOPE}/providers/Microsoft.Blueprint/blueprints`;

describe("SDK endpoint manifest", () => {
  test("covers all 14 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toContain(
      "GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts/{artifactName}"
    );
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listBlueprints sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "simpleBlueprint", properties: { targetScope: "subscription" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listBlueprints(SCOPE)).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE);
    expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBlueprint addresses the named definition", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "simpleBlueprint" }));
    const client = createClient({ fetch });
    const result = await client.getBlueprint(SCOPE, "simpleBlueprint");
    expect(result.name).toBe("simpleBlueprint");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/simpleBlueprint`);
  });

  test("createOrUpdateBlueprint PUTs the JSON body", async () => {
    const body = { properties: { targetScope: "subscription" as const, description: "demo" } };
    const { fetch, calls } = mockFetch(() => json({ name: "simpleBlueprint", ...body }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateBlueprint(SCOPE, "simpleBlueprint", body);
    expect(result.name).toBe("simpleBlueprint");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteBlueprint accepts an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteBlueprint(SCOPE, "simpleBlueprint")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("artifact helpers address the artifact path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/artifacts/storageTemplate")
        ? json({ name: "storageTemplate", kind: "template" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateArtifact(SCOPE, "simpleBlueprint", "storageTemplate", {
      kind: "template",
      properties: { resourceGroup: "storageRG" },
    });
    expect(created.kind).toBe("template");
    await client.listArtifacts(SCOPE, "simpleBlueprint");
    await client.deleteArtifact(SCOPE, "simpleBlueprint", "storageTemplate");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/simpleBlueprint/artifacts/storageTemplate`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/simpleBlueprint/artifacts`);
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("published helpers address version-scoped paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "v2" }));
    const client = new OrchidClient({ fetch });
    await client.listPublishedBlueprints(SCOPE, "simpleBlueprint");
    await client.getPublishedBlueprint(SCOPE, "simpleBlueprint", "v2");
    await client.createPublishedBlueprint(SCOPE, "simpleBlueprint", "v2", { properties: {} });
    await client.deletePublishedBlueprint(SCOPE, "simpleBlueprint", "v2");
    await client.listPublishedArtifacts(SCOPE, "simpleBlueprint", "v2");
    await client.getPublishedArtifact(SCOPE, "simpleBlueprint", "v2", "ownerAssignment");
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `GET ${BASE}/simpleBlueprint/versions`,
      `GET ${BASE}/simpleBlueprint/versions/v2`,
      `PUT ${BASE}/simpleBlueprint/versions/v2`,
      `DELETE ${BASE}/simpleBlueprint/versions/v2`,
      `GET ${BASE}/simpleBlueprint/versions/v2/artifacts`,
      `GET ${BASE}/simpleBlueprint/versions/v2/artifacts/ownerAssignment`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBlueprints(SCOPE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBlueprint(SCOPE, "simpleBlueprint").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listBlueprints(SCOPE)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listBlueprints(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, path traversal and empty scopes", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.Blueprint/blueprints")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getBlueprint(SCOPE, "../admin")).toThrow("Unsafe path parameter");
    expect(() => client.listBlueprints("")).toThrow("scope");
    expect(client.buildUrl("/a", { q: "x", skip: undefined }).searchParams.get("q")).toBe("x");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("blueprints_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "simpleBlueprint" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "blueprints_get");
    if (!tool) {
      throw new Error("blueprints_get tool missing");
    }
    const result = await tool.handler({ scope: SCOPE, blueprintName: "simpleBlueprint" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "simpleBlueprint" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/simpleBlueprint`);
  });

  test("artifacts_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("artifacts_create_or_update", { scope: SCOPE });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("artifacts_create_or_update", {
      scope: SCOPE,
      blueprintName: "simpleBlueprint",
      artifactName: "storageTemplate",
      body: { kind: "template", properties: { resourceGroup: "storageRG" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.version).toBe("2018-11-01-preview");
  });
});
