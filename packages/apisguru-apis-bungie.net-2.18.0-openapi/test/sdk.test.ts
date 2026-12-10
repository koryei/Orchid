import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

function envelope(payload: unknown): Response {
  return json({ Response: payload, ErrorCode: 1, ErrorStatus: "Success", Message: "Ok", ThrottleSeconds: 0 });
}

function specEndpoints(): string[] {
  const specPath = join(import.meta.dir, "..", "..", "..", "specs", "valid", "apisguru-apis-bungie.net-2.18.0-openapi.json");
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as { paths: Record<string, Record<string, unknown>> };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const keys: string[] = [];
  for (const [path, operations] of Object.entries(doc.paths)) {
    for (const method of methods) {
      if (operations[method]) {
        keys.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return keys;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const expected = specEndpoints();
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(expected);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("substitutes path parameters and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => envelope({ isDefault: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.invoke("GroupV2.GetMembersOfGroup", {
      params: { groupId: 42, currentpage: 2, nameSearch: "guard" },
    });
    expect(result).toEqual({
      Response: { isDefault: true },
      ErrorCode: 1,
      ErrorStatus: "Success",
      Message: "Ok",
      ThrottleSeconds: 0,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.bungie.net");
    expect(url.pathname).toBe("/Platform/GroupV2/42/Members/");
    expect(url.searchParams.get("currentpage")).toBe("2");
    expect(url.searchParams.get("nameSearch")).toBe("guard");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the API key header, bearer token and JSON body for POST operations", async () => {
    const { fetch, calls } = mockFetch(() => envelope(7));
    const client = createClient({ fetch, apiKey: "test-key", accessToken: "test-token" });
    await client.invoke("Destiny2.EquipItem", { body: { itemId: "1", characterId: "2" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-API-Key")).toBe("test-key");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ itemId: "1", characterId: "2" });
  });

  test("array query parameters are serialised as comma separated values", async () => {
    const { fetch, calls } = mockFetch(() => envelope({}));
    const client = new OrchidClient({ fetch });
    await client.invoke("Destiny2.GetProfile", {
      params: { membershipType: 3, destinyMembershipId: 9, components: [100, 200] },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Platform/Destiny2/3/Profile/9/");
    expect(url.searchParams.get("components")).toBe("100,200");
  });

  test("rejects a missing required path parameter", async () => {
    const { fetch, calls } = mockFetch(() => envelope({}));
    const client = new OrchidClient({ fetch });
    await expect(client.invoke("GroupV2.GetGroup", {})).rejects.toThrow("Missing path parameter: groupId");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : envelope(["ok"])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.invoke("User.GetAvailableThemes");
    expect(result).toEqual({
      Response: ["ok"],
      ErrorCode: 1,
      ErrorStatus: "Success",
      Message: "Ok",
      ThrottleSeconds: 0,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.invoke(".GetCommonSettings").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.invoke("App.GetBungieApplications")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("surfaces Bungie error envelopes as ApiError", async () => {
    const { fetch } = mockFetch(() =>
      json({ ErrorCode: 2101, ErrorStatus: "InvalidParameters", Message: "bad group id", Response: null })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.invoke("GroupV2.GetGroup", { params: { groupId: 0 } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.errorCode).toBe(2101);
      expect(error.errorStatus).toBe("InvalidParameters");
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.invoke(".GetCommonSettings")).rejects.toThrow("Malformed JSON response");
  });

  test("invokeData unwraps the Response payload of the envelope", async () => {
    const { fetch } = mockFetch(() => envelope({ version: "1.2.3" }));
    const client = new OrchidClient({ fetch });
    await expect(client.invokeData("Destiny2.GetDestinyManifest")).resolves.toEqual({ version: "1.2.3" });
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.invoke(".GetGlobalAlerts", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and normalises traversal inside the origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/Settings/")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("/../evil");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/evil");
  });

  test("operation() resolves known ids and rejects unknown ones", () => {
    const client = new OrchidClient();
    expect(client.operation("Destiny2.GetDestinyManifest")).toEqual({
      method: "GET",
      path: "/Destiny2/Manifest/",
      operationId: "Destiny2.GetDestinyManifest",
    });
    expect(client.operation("Nope.DoesNotExist")).toBeUndefined();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const expected = specEndpoints();
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(expected);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters are required in the Zod schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "GroupV2.GetGroup");
    if (!tool) {
      throw new Error("GroupV2.GetGroup tool missing");
    }
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ groupId: "12" }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => envelope({ version: "9.9.9" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "Destiny2.GetDestinyManifest");
    if (!tool) {
      throw new Error("manifest tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({
      Response: { version: "9.9.9" },
      ErrorCode: 1,
      ErrorStatus: "Success",
      Message: "Ok",
      ThrottleSeconds: 0,
    });
    expect(calls[0]?.url).toBe("https://www.bungie.net/Platform/Destiny2/Manifest/");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("group_v2_get_group", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("group_v2_get_group", { groupId: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => envelope([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
