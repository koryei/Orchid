import { describe, expect, test } from "bun:test";
import { ApiError, DatabricksClient, type FetchLike } from "../src/client";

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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const WORKSPACE = {
  location: "East US 2",
  name: "myWorkspace",
  properties: {
    managedResourceGroupId: "/subscriptions/subid/resourceGroups/myManagedRG",
    provisioningState: "Created",
  },
  type: "Microsoft.Databricks/workspaces",
};

const IDS = { subscriptionId: "subid", resourceGroupName: "rg", workspaceName: "myWorkspace" };

describe("DatabricksClient write operations", () => {
  test("createOrUpdateWorkspace sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE, 201));
    const client = new DatabricksClient({ fetch });
    const created = await client.createOrUpdateWorkspace(IDS, {
      location: "East US 2",
      properties: { managedResourceGroupId: "/managed" },
    });
    expect(created.name).toBe("myWorkspace");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "East US 2",
      properties: { managedResourceGroupId: "/managed" },
    });
  });

  test("updateWorkspace patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...WORKSPACE, tags: { mytag1: "myvalue1" } }));
    const client = new DatabricksClient({ fetch });
    const updated = await client.updateWorkspace(IDS, { tags: { mytag1: "myvalue1" } });
    expect(updated.tags).toEqual({ mytag1: "myvalue1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { mytag1: "myvalue1" } });
  });

  test("deleteWorkspace resolves for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new DatabricksClient({ fetch });
    await expect(client.deleteWorkspace(IDS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Databricks/workspaces/myWorkspace"
    );
  });
});

describe("DatabricksClient resilience", () => {
  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new DatabricksClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable", message: "down" } }, 503));
    const client = new DatabricksClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound", message: "gone" } }, 404));
    const client = new DatabricksClient({ fetch, maxRetries: 3 });
    await expect(client.getWorkspace(IDS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DatabricksClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported base URL protocols", async () => {
    const remote = new DatabricksClient({ baseUrl: "ftp://example.test" });
    expect(() => remote.buildUrl("/providers/Microsoft.Databricks/operations")).toThrow(
      "Unsupported protocol"
    );
    const local = new DatabricksClient();
    await expect(
      local.listWorkspacesByResourceGroup({ subscriptionId: "", resourceGroupName: "rg" })
    ).rejects.toThrow("Missing required path parameter: subscriptionId");
  });

  test("rejects CRLF header injection", async () => {
    const client = new DatabricksClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "x-trace": "ok\r\nx-evil: 1" },
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DatabricksClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});
