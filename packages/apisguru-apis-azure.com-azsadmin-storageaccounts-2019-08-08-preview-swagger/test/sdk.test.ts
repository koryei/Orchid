import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageAccount,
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

const SUB = "9ad61516-995c-4873-a21f-7e44904f0ed2";
const ACCOUNT = "f93c9df9e7af487fbda484a9201d9c18";
const TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Storage.Admin/locations/{location}";
const RESOLVED = `/subscriptions/${SUB}/providers/Microsoft.Storage.Admin/locations/local`;

const account: StorageAccount = {
  id: `/subscriptions/${SUB}/resourcegroups/System.local/providers/Microsoft.Storage.Admin/storageaccounts/${ACCOUNT}`,
  kind: "Storage",
  location: "local",
  name: ACCOUNT,
  properties: {
    accountId: ACCOUNT,
    accountStatus: "Active",
    accountType: "Standard_LRS",
    healthState: "Healthy",
    primaryEndpoints: { blob: "https://authprod.blob.local.azurestack.external/" },
    provisioningState: "Succeeded",
    statusOfPrimary: "Available",
  },
  type: "Microsoft.Storage.Admin/storageaccounts",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `POST ${TEMPLATE}/reclaimStorageCapacity`,
      `GET ${TEMPLATE}/storageaccounts`,
      `GET ${TEMPLATE}/storageaccounts/{accountId}`,
      `POST ${TEMPLATE}/storageaccounts/{accountId}/undelete`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listStorageAccounts expands path params, sends api-version and reads the page", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [account], "@odata.nextLink": "https://next.test/page2" })
    );
    const client = new OrchidClient({ fetch });
    const page = await client.listStorageAccounts({ subscriptionId: SUB, location: "local" });
    expect(page.value).toHaveLength(1);
    expect(page["@odata.nextLink"]).toBe("https://next.test/page2");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(`${RESOLVED}/storageaccounts`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-08-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listStorageAccounts forwards $filter and summary query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2019-08-08-preview" });
    await client.listStorageAccounts({
      subscriptionId: SUB,
      location: "local",
      filter: "name eq 'authprod'",
      summary: false,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'authprod'");
    expect(url.searchParams.get("summary")).toBe("false");
  });

  test("getStorageAccount encodes the account id and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new OrchidClient({ fetch });
    const result = await client.getStorageAccount({
      subscriptionId: SUB,
      location: "local",
      accountId: ACCOUNT,
    });
    expect(result.name).toBe(ACCOUNT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED}/storageaccounts/${ACCOUNT}`);
  });

  test("reclaimStorageCapacity posts with no body and resolves undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.reclaimStorageCapacity({ subscriptionId: SUB, location: "local" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED}/reclaimStorageCapacity`);
  });

  test("undeleteStorageAccount sends newAccountName and decodes the result", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ accountId: ACCOUNT, newAccountName: "restored" })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.undeleteStorageAccount({
      subscriptionId: SUB,
      location: "local",
      accountId: ACCOUNT,
      newAccountName: "restored",
    });
    expect(result?.newAccountName).toBe("restored");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(`${RESOLVED}/storageaccounts/${ACCOUNT}/undelete`);
    expect(url.searchParams.get("newAccountName")).toBe("restored");
  });

  test("sends the bearer token and rejects CRLF header injection", async () => {
    const ok = mockFetch(() => json(account));
    await new OrchidClient({ fetch: ok.fetch, token: "secret-token" }).getStorageAccount({
      subscriptionId: SUB,
      location: "local",
      accountId: ACCOUNT,
    });
    expect(ok.calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");

    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "bad\r\nInjected: 1" },
    });
    await expect(
      client.getStorageAccount({ subscriptionId: SUB, location: "local", accountId: ACCOUNT })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(account)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getStorageAccount({
      subscriptionId: SUB,
      location: "local",
      accountId: ACCOUNT,
    });
    expect(result.name).toBe(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listStorageAccounts({ subscriptionId: SUB, location: "local" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getStorageAccount({ subscriptionId: SUB, location: "local", accountId: ACCOUNT })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.listStorageAccounts({ subscriptionId: SUB, location: "local" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listStorageAccounts(
        { subscriptionId: SUB, location: "local" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, keeps a single origin and blocks empty path params", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const hostile = new OrchidClient().buildUrl("//evil.test/x");
    expect(hostile.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(hostile.host).toBe("adminmanagement.local.azurestack.external");
    expect(() =>
      new OrchidClient().getStorageAccount({ subscriptionId: SUB, location: "local", accountId: "" })
    ).toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `POST ${TEMPLATE}/reclaimStorageCapacity`,
      `GET ${TEMPLATE}/storageaccounts`,
      `GET ${TEMPLATE}/storageaccounts/{accountId}`,
      `POST ${TEMPLATE}/storageaccounts/{accountId}/undelete`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("storage_accounts_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(account));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "storage_accounts_get");
    if (!tool) {
      throw new Error("storage_accounts_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      location: "local",
      accountId: ACCOUNT,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(account);
  });

  test("storage_accounts_list validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("storage_accounts_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("storage_accounts_list", {
      subscriptionId: SUB,
      location: "local",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("reclaim and undelete handlers respond with OK for empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const reclaim = await server.callTool("storage_accounts_reclaim_storage_capacity", {
      subscriptionId: SUB,
      location: "local",
    });
    expect(reclaim.isError).toBeUndefined();
    expect(reclaim.content[0]?.text).toBe("OK");
    const undelete = await server.callTool("storage_accounts_undelete", {
      subscriptionId: SUB,
      location: "local",
      accountId: ACCOUNT,
    });
    expect(undelete.isError).toBeUndefined();
    expect(undelete.content[0]?.text).toBe("OK");
    expect(calls).toHaveLength(2);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toContain("storageaccounts");
    expect(server.version).toBe("0.0.1");
  });
});
