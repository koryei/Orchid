import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SUB = "00000000-0000-0000-0000-000000000000";
const LIST_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/deletedservices";
const BY_NAME_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/locations/{location}/deletedservices/{serviceName}";
const LIST_PATH = `/subscriptions/${SUB}/providers/Microsoft.ApiManagement/deletedservices`;
const BY_NAME_PATH = `/subscriptions/${SUB}/providers/Microsoft.ApiManagement/locations/westeurope/deletedservices/apim-1`;

const CONTRACT = {
  id: `/subscriptions/${SUB}/providers/Microsoft.ApiManagement/locations/westeurope/deletedservices/apim-1`,
  name: "apim-1",
  type: "Microsoft.ApiManagement/deletedservices",
  location: "westeurope",
  properties: { serviceId: "svc-1", deletionDate: "2024-01-01T00:00:00Z" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET ${LIST_TEMPLATE}`,
      `GET ${BY_NAME_TEMPLATE}`,
      `DELETE ${BY_NAME_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDeletedServices builds the ARM URL with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CONTRACT] }));
    const client = new OrchidClient({ fetch, token: "tok-123" });
    const page = await client.listDeletedServices({ subscriptionId: SUB });
    expect(page.value).toEqual([CONTRACT]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(new URL(DEFAULT_BASE_URL).origin);
    expect(url.pathname).toBe(LIST_PATH);
    expect(url.searchParams.get("api-version")).toBe("2023-03-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDeletedServiceByName encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CONTRACT));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const contract = await client.getDeletedServiceByName({
      subscriptionId: SUB,
      location: "westeurope",
      serviceName: "apim-1",
    });
    expect(contract.name).toBe("apim-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BY_NAME_PATH);
  });

  test("purgeDeletedService accepts 202 and surfaces the location header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json(CONTRACT, 202, { location: "https://management.azure.com/operations/1" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.purgeDeletedService({
      subscriptionId: SUB,
      location: "westeurope",
      serviceName: "apim-1",
    });
    expect(result.status).toBe(202);
    expect(result.location).toBe("https://management.azure.com/operations/1");
    expect(result.contract?.name).toBe("apim-1");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("purgeDeletedService accepts 204 with an empty body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.purgeDeletedService({
      subscriptionId: SUB,
      location: "westeurope",
      serviceName: "apim-1",
    });
    expect(result.status).toBe(204);
    expect(result.contract).toBeUndefined();
    expect(result.location).toBeUndefined();
  });

  test("listAllDeletedServices follows nextLink pages", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.searchParams.has("$skipToken")
        ? json({ value: [{ name: "apim-2" }] })
        : json({
            value: [{ name: "apim-1" }],
            nextLink: `https://management.azure.com${LIST_PATH}?api-version=2023-03-01-preview&$skipToken=page2`,
          })
    );
    const client = new OrchidClient({ fetch });
    const all = await client.listAllDeletedServices({ subscriptionId: SUB });
    expect(all.map((c) => c.name)).toEqual(["apim-1", "apim-2"]);
    expect(calls).toHaveLength(2);
  });

  test("rejects cross-origin nextLink targets", async () => {
    const { fetch } = mockFetch(() =>
      json({ value: [], nextLink: "https://evil.test/steal?token=1" })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.listAllDeletedServices({ subscriptionId: SUB })).rejects.toThrow(
      "SSRF blocked"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDeletedServices({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getDeletedServiceByName({ subscriptionId: SUB, location: "westeurope", serviceName: "apim-1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.purgeDeletedService({ subscriptionId: SUB, location: "westeurope", serviceName: "apim-1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listDeletedServices({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal in path parameters", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      client.getDeletedServiceByName({
        subscriptionId: SUB,
        location: "../..",
        serviceName: "apim-1",
      })
    ).toThrow("path traversal blocked");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl(LIST_PATH)).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listDeletedServices({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([`GET ${LIST_TEMPLATE}`, `GET ${BY_NAME_TEMPLATE}`, `DELETE ${BY_NAME_TEMPLATE}`]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [CONTRACT] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "deleted_services_list_by_subscription");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [CONTRACT] });
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("deleted_services_get_by_name", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("deleted_services_get_by_name", {
      subscriptionId: SUB,
      location: "westeurope",
      serviceName: "apim-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("purge tool handler returns the LRO status", async () => {
    const { fetch } = mockFetch(() =>
      json(CONTRACT, 202, { location: "https://management.azure.com/operations/1" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("deleted_services_purge", {
      subscriptionId: SUB,
      location: "westeurope",
      serviceName: "apim-1",
    });
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}");
    expect(parsed.status).toBe(202);
    expect(parsed.location).toBe("https://management.azure.com/operations/1");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
