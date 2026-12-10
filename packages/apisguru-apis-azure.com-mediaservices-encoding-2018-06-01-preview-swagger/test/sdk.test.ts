import { describe, expect, it } from "bun:test";
import {
  createClient,
  createMcpServer,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  SdkError,
  type SdkResponse,
} from "../src/index";

interface RecordedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const mockFetch = (
  responder: (request: RecordedRequest) => Response | Promise<Response>
): { fetch: typeof fetch; requests: RecordedRequest[] } => {
  const requests: RecordedRequest[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const request: RecordedRequest = {
      url,
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(request);
    return responder(request);
  }) as typeof fetch;
  return { fetch: impl, requests };
};

const json = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const accountPath = {
  subscriptionId: "sub-id",
  resourceGroupName: "rg-1",
  accountName: "media-1",
};

const transformPath = { ...accountPath, transformName: "SampleTransform" };
const jobPath = { ...transformPath, jobName: "job1" };

describe("SDK client", () => {
  it("exposes an endpoint manifest with unique operation ids and method/path pairs", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    const pairs = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it("lists transforms with encoded path params and the api-version query", async () => {
    const { fetch, requests } = mockFetch(() =>
      json({ value: [{ name: "SampleEncode", properties: {} }], "@odata.nextLink": null })
    );
    const client = createClient({ baseUrl: "https://example.test/", fetch, token: "token-1" });
    const response = await client.Transforms_List({
      path: accountPath,
      query: { "$top": 5, "$filter": "properties/description eq 'x'" },
    });
    expect(response.status).toBe(200);
    expect((response.data as { value: unknown[] }).value).toHaveLength(1);
    const request = requests[0];
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("authorization")).toBe("Bearer token-1");
    const url = new URL(request?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/rg-1/providers/Microsoft.Media/mediaServices/media-1/transforms"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("properties/description eq 'x'");
  });

  it("rejects a call with a missing path parameter", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(
      client.call("Transforms_Get", {
        path: { ...accountPath, transformName: "" },
      })
    ).rejects.toThrow(/Missing path parameter "transformName"/);
  });

  it("retries on 429 honoring Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, requests } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) return json({ error: "throttled" }, 429, { "retry-after": "0" });
      return json({ name: "SampleTransform", properties: {} });
    });
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 2 });
    const response = await client.Transforms_Get({ path: transformPath });
    expect(response.ok).toBe(true);
    expect((response.data as { name: string }).name).toBe("SampleTransform");
    expect(requests).toHaveLength(2);
  });

  it("retries 503 responses and gives up after the retry budget", async () => {
    const { fetch, requests } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = createClient({ fetch, retryBaseMs: 1, maxRetries: 1 });
    await expect(client.Transforms_Get({ path: transformPath })).rejects.toMatchObject({
      status: 503,
    });
    expect(requests).toHaveLength(2);
  });

  it("surfaces errors with status and retry-after metadata", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = createClient({ fetch });
    const failure = client.Transforms_Delete({ path: transformPath });
    await expect(failure).rejects.toBeInstanceOf(SdkError);
    await expect(failure).rejects.toMatchObject({ status: 404, retryAfter: null });
  });

  it("sends JSON bodies for transform creation and parses the collection envelope", async () => {
    const { fetch, requests } = mockFetch((request) =>
      request.method === "PUT"
        ? json({ name: "CreatedTransform", properties: { outputs: [] } }, 201)
        : json({ value: [{ name: "job1" }], "@odata.nextLink": null })
    );
    const client = createClient({ fetch });
    const response = await client.Transforms_CreateOrUpdate({
      path: transformPath,
      body: {
        properties: {
          outputs: [
            {
              preset: {
                "@odata.type": "#Microsoft.Media.BuiltInStandardEncoderPreset",
                presetName: "AdaptiveStreaming",
              },
            },
          ],
        },
      },
    });
    expect(response.status).toBe(201);
    const request = requests[0];
    expect(request?.method).toBe("PUT");
    expect(request?.headers.get("content-type")).toBe("application/json");
    expect((JSON.parse(request?.body ?? "{}") as { properties: unknown }).properties).toBeDefined();
    const list = await client.Jobs_List({ path: transformPath });
    expect(list.status).toBe(200);
    expect((list.data as { value: unknown[] }).value).toHaveLength(1);
    const listUrl = new URL(requests[1]?.url ?? "");
    expect(listUrl.pathname.endsWith("/transforms/SampleTransform/jobs")).toBe(true);
  });

  it("posts to cancelJob and accepts an empty 200 response", async () => {
    const { fetch, requests } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    const response = await client.Jobs_CancelJob({ path: jobPath });
    expect(response.status).toBe(200);
    expect(response.data).toBeUndefined();
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.url).toContain("/jobs/job1/cancelJob");
  });

  it("aborts requests that exceed the configured timeout", async () => {
    const hanging = (async (_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      });
    }) as typeof fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5 });
    await expect(client.Transforms_Get({ path: transformPath })).rejects.toThrow(
      /timed out after 5ms/
    );
  });

  it("resolves async token providers once per in-flight batch", async () => {
    let calls = 0;
    const { fetch, requests } = mockFetch(() => json({}));
    const client = createClient({
      fetch,
      token: async () => {
        calls += 1;
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.Transforms_Get({ path: transformPath }),
      client.Jobs_Get({ path: jobPath }),
    ]);
    expect(calls).toBe(1);
    expect(
      requests.every((request) => request.headers.get("authorization") === "Bearer token-1")
    ).toBe(true);
  });
});

describe("MCP server", () => {
  it("exposes one tool per endpoint with a strict schema and a handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.inputSchema.safeParse({ path: {} }).success).toBe(false);
    }
  });

  it("invokes a tool handler through the SDK client", async () => {
    const { fetch, requests } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    const response: SdkResponse = await server.callTool("mediaservices_jobs_list", {
      path: transformPath,
      query: { filter: "state eq 'Queued'", top: 3, skip: 0 },
    });
    expect(response.status).toBe(200);
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/transforms/SampleTransform/jobs")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("state eq 'Queued'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("$skip")).toBe("0");
  });

  it("forwards job-scoped path parameters for create", async () => {
    const { fetch, requests } = mockFetch(() => json({ name: "job1" }, 201));
    const server = createMcpServer({ fetch, baseUrl: "https://example.test" });
    await server.callTool("mediaservices_jobs_create", {
      path: jobPath,
      body: { properties: { input: { "@odata.type": "#Microsoft.Media.JobInputAsset" } } },
    });
    const url = new URL(requests[0]?.url ?? "");
    expect(url.pathname.endsWith("/transforms/SampleTransform/jobs/job1")).toBe(true);
    expect(requests[0]?.method).toBe("PUT");
    expect(requests[0]?.headers.get("content-type")).toBe("application/json");
  });

  it("rejects unknown tools and malformed tool input", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer({ fetch });
    await expect(server.callTool("does_not_exist", {})).rejects.toThrow(/Unknown MCP tool/);
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "Transforms_Get");
    expect(getTool).toBeDefined();
    await expect(getTool?.handler({ path: transformPath, query: { top: "five" } })).rejects.toThrow();
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "Transforms_List");
    await expect(listTool?.handler({ path: accountPath, unexpected: true })).rejects.toThrow();
  });

  it("lists tool metadata for MCP discovery", () => {
    const server = createMcpServer();
    const listed = server.listTools();
    expect(listed).toHaveLength(SDK_ENDPOINTS.length);
    expect(listed[0]?.name.startsWith("mediaservices_")).toBe(true);
    expect(listed.every((tool) => tool.description.length > 0)).toBe(true);
  });
});
