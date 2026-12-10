import { describe, expect, test } from "bun:test";
import {
  ApiError,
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

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  vaultName: "vault-1",
};

const itemScope = {
  ...scope,
  fabricName: "Azure",
  containerName: "IaasVMContainer;iaasvmcontainerv2;rg;vm",
  protectedItemName: "VM;iaasvmcontainerv2;rg;vm",
};

describe("SDK endpoint manifest", () => {
  test("covers all 21 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(21);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith("/Subscriptions/"))).toBe(true);
    expect(SDK_ENDPOINTS.filter((entry) => entry.method === "GET")).toHaveLength(13);
  });

  test("expandPath URI-encodes every placeholder and rejects missing values", () => {
    const path = OrchidClient.expandPath("/v/{name}/items/{id}", { name: "a b", id: 7 });
    expect(path).toBe("/v/a%20b/items/7");
    expect(() => OrchidClient.expandPath("/v/{name}", {})).toThrow(
      "Missing required path parameter: name"
    );
  });
});

describe("OrchidClient", () => {
  test("backupJobsList hits the vault jobs path with api-version and OData filters", async () => {
    const payload = { value: [{ name: "job-1" }], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.backupJobsList({ ...scope, filter: "status eq 'Completed'" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/Subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.RecoveryServices/vaults/vault-1/backupJobs"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-15");
    expect(url.searchParams.get("$filter")).toBe("status eq 'Completed'");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("protectedItemsCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "item-1" }));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const body = { properties: { protectionState: "Protected" } };
    const result = await client.protectedItemsCreateOrUpdate(itemScope, body);
    expect(result).toEqual({ name: "item-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(url.pathname).toContain("/protectedItems/VM%3Biaasvmcontainerv2%3Brg%3Bvm");
  });

  test("restoresTrigger posts to the recovery point restore path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.restoresTrigger(
      { ...itemScope, recoveryPointId: "26083826328862" },
      { properties: { objectType: "IaasVMRestoreRequest" } }
    );
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/recoveryPoints/26083826328862/restore")).toBe(true);
  });

  test("protectedItemsDelete resolves an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.protectedItemsDelete(itemScope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.backupPoliciesList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.jobDetailsGet({ ...scope, jobName: "job-1" }).catch((err: unknown) => err);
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
    await expect(client.backupResourceVaultConfigsGet(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.backupProtectedItemsList(scope)).rejects.toThrow("Malformed JSON response");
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
      client.protectionPoliciesGet({ ...scope, policyName: "p1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/backupJobs")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      headers: { "X-Trace": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.jobCancellationsTrigger({ ...scope, jobName: "job-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(MCP_TOOLS).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every SDK endpoint is represented exactly once by an MCP tool", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) {
      expect(mcpKeys.has(key)).toBe(true);
    }
  });

  test("backup_jobs_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "job-1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "backup_jobs_list");
    if (!tool) {
      throw new Error("backup_jobs_list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "job-1" }] }));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/backupJobs")).toBe(true);
  });

  test("protected_items_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("protected_items_get", { ...itemScope, filter: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("protected_items_get", itemScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("job_cancellations_trigger forwards the job name and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const accepted = await server.callTool("job_cancellations_trigger", {
      ...scope,
      jobName: "job-9",
    });
    expect(accepted.isError).toBeUndefined();
    expect(accepted.content[0]?.text).toBe("null");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/backupJobs/job-9/cancel")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
