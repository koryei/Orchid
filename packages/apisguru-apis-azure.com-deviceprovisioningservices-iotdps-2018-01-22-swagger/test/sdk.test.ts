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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUB = "sub-1";
const RG = "rg-1";
const SVC = "dps-1";

describe("SDK endpoint manifest", () => {
  test("covers all 18 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(18);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("GET /providers/Microsoft.Devices/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/verify"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.Devices/provisioningServices/Read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.Devices/provisioningServices/Read");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Devices/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-01-22");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("checkProvisioningServiceNameAvailability posts a JSON body and path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, reason: "Invalid", message: "name is valid" }));
    const client = createClient({ fetch, token: "token-value" });
    const result = await client.checkProvisioningServiceNameAvailability(SUB, { name: "my-dps" });
    expect(result.nameAvailable).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "my-dps" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("get encodes path segments and listByResourceGroup builds the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: SVC, location: "eastus" }));
    const client = new OrchidClient({ fetch });
    const result = await client.get(SUB, RG, SVC);
    expect(result.name).toBe(SVC);
    await client.listByResourceGroup(SUB, RG);
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Devices/provisioningServices/${SVC}`
    );
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Devices/provisioningServices`);
  });

  test("createOrUpdate sends PUT, update sends PATCH and delete tolerates 404", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "DELETE") {
        return json({ message: "gone" }, 404);
      }
      return json({ name: SVC, location: "eastus", tags: { foo: "bar" } });
    });
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const body = {
      location: "eastus",
      sku: { name: "S1" as const, capacity: 1 },
      properties: { allocationPolicy: "Hashed" as const },
    };
    await client.createOrUpdate(SUB, RG, SVC, body);
    await client.update(SUB, RG, SVC, { tags: { foo: "bar" } });
    await client.delete(SUB, RG, SVC);
    expect(calls.map((c) => c.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[1]?.body).toBe(JSON.stringify({ tags: { foo: "bar" } }));
  });

  test("certificate operations forward If-Match headers and certificate query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cert", properties: { isVerified: true } }));
    const client = new OrchidClient({ fetch });
    await client.certificatesList(SUB, RG, SVC);
    await client.certificatesGet(SUB, RG, SVC, "cert", "etag-1");
    await client.certificatesCreateOrUpdate(SUB, RG, SVC, "cert", { certificate: "base64" }, "etag-2");
    await client.certificatesGenerateVerificationCode(SUB, RG, SVC, "cert", "etag-3", {
      "certificate.name": "cn",
      "certificate.purpose": "clientAuthentication",
    });
    await client.certificatesVerifyCertificate(SUB, RG, SVC, "cert", "etag-4", { certificate: "leaf" });
    await client.certificatesDelete(SUB, RG, SVC, "cert", "etag-5", { "certificate.hasPrivateKey": false });
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "POST", "POST", "DELETE"]);
    expect(calls[1]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[2]?.headers.get("If-Match")).toBe("etag-2");
    const codeUrl = new URL(calls[3]?.url ?? "");
    expect(codeUrl.pathname.endsWith("/certificates/cert/generateVerificationCode")).toBe(true);
    expect(codeUrl.searchParams.get("certificate.name")).toBe("cn");
    expect(codeUrl.searchParams.get("certificate.purpose")).toBe("clientAuthentication");
    expect(new URL(calls[5]?.url ?? "").searchParams.get("certificate.hasPrivateKey")).toBe("false");
    expect(calls[4]?.body).toBe(JSON.stringify({ certificate: "leaf" }));
  });

  test("key, operation-result and sku operations use the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "Succeeded" }));
    const client = new OrchidClient({ fetch });
    await client.listKeys(SUB, RG, SVC);
    await client.listKeysForKeyName(SUB, RG, SVC, "testKey");
    await client.getOperationResult(SUB, RG, SVC, "op-1", "1508265712453");
    await client.listValidSkus(SUB, RG, SVC);
    const paths = calls.map((c) => new URL(c.url).pathname);
    expect(paths[0]).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Devices/provisioningServices/${SVC}/listkeys`
    );
    expect(paths[1]).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Devices/provisioningServices/${SVC}/keys/testKey/listkeys`
    );
    expect(paths[2]).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Devices/provisioningServices/${SVC}/operationresults/op-1`
    );
    expect(paths[3]).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Devices/provisioningServices/${SVC}/skus`
    );
    expect(new URL(calls[2]?.url ?? "").searchParams.get("asyncinfo")).toBe("1508265712453");
    expect(calls.every((c) => c.method === "POST" || c.method === "GET")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listBySubscription(SUB);
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listValidSkus(SUB, RG, SVC).catch((err: unknown) => err);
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
    await expect(client.listKeys(SUB, RG, SVC)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBySubscription(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Devices/operations")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(18);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(18);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_valid_skus handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "S1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_valid_skus");
    if (!tool) {
      throw new Error("list_valid_skus tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, provisioningServiceName: SVC });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"S1\"}]}");
  });

  test("get_operation_result validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_operation_result", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_operation_result", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      provisioningServiceName: SVC,
      operationId: "op-1",
      asyncinfo: "1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_provisioning_service reports success for a 404", async () => {
    const { fetch } = mockFetch(() => json({ message: "gone" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("delete_provisioning_service", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      provisioningServiceName: SVC,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"deleted\":true}");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });
});
