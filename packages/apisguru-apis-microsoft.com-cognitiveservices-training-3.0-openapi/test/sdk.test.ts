import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: RequestInit["body"];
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
      body: init?.body,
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

const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const ITERATION_ID = "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(43);
    expect(keys).toContain("GET /domains");
    expect(keys).toContain("POST /projects/{projectId}/images");
    expect(keys).toContain("PATCH /projects/{projectId}/tags/{tagId}");
    expect(keys).toContain("POST /projects/{projectId}/train");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("every manifest entry has a matching MCP tool", () => {
    const manifest = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const tools = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(tools).toEqual(manifest);
  });
});

describe("OrchidClient", () => {
  test("getDomains sends the training key header and decodes JSON", async () => {
    const domains = [{ id: "b30a91ae-e3c1-4f73-a81e-c270bff27c39", name: "Retail", type: "Classification" }];
    const { fetch, calls } = mockFetch(() => json(domains));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getDomains();
    expect(result).toEqual(domains);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://southcentralus.api.cognitive.microsoft.com/customvision/v3.0/training/domains"
    );
    expect(calls[0]?.headers.get("Training-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createProject forwards query parameters including array form fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: PROJECT_ID, name: "My New Project" }));
    const client = createClient({ fetch });
    await client.createProject({
      name: "My New Project",
      description: "A test project",
      classificationType: "Multiclass",
      targetExportPlatforms: ["CoreML", "ONNX"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/customvision/v3.0/training/projects");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("name")).toBe("My New Project");
    expect(url.searchParams.get("description")).toBe("A test project");
    expect(url.searchParams.get("classificationType")).toBe("Multiclass");
    expect(url.searchParams.get("targetExportPlatforms")).toBe("CoreML,ONNX");
  });

  test("path parameters are encoded and traversal values are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: PROJECT_ID }));
    const client = new OrchidClient({ fetch });
    await client.getProject(PROJECT_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/customvision/v3.0/training/projects/${PROJECT_ID}`
    );
    expect(() => expandPath("/projects/{projectId}", { projectId: "../../etc/passwd" })).toThrow(
      "path traversal"
    );
    expect(() => expandPath("/projects/{projectId}", {})).toThrow("Missing path parameter");
  });

  test("updateProject sends a JSON body with the right content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: PROJECT_ID, name: "Renamed" }));
    const client = new OrchidClient({ fetch });
    const payload = { name: "Renamed", description: "Updated", settings: { domainId: PROJECT_ID } };
    const result = await client.updateProject(PROJECT_ID, payload);
    expect(result).toEqual({ id: PROJECT_ID, name: "Renamed" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(payload);
  });

  test("array query parameters are comma joined and empty arrays are omitted", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await client.deleteImages(PROJECT_ID, ["e31a14ab-5d78-4f7b-a267-3a1e4fd8a758", "cf0f83fb-ebaa-4b25-8e34-613a6a0b8a12"]);
    await client.getTaggedImages(PROJECT_ID, { tagIds: [], take: 10, skip: 0, orderBy: "Oldest" });
    const deleteUrl = new URL(calls[0]?.url ?? "");
    expect(deleteUrl.searchParams.get("imageIds")).toBe(
      "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758,cf0f83fb-ebaa-4b25-8e34-613a6a0b8a12"
    );
    const taggedUrl = new URL(calls[1]?.url ?? "");
    expect(taggedUrl.searchParams.has("tagIds")).toBe(false);
    expect(taggedUrl.searchParams.get("take")).toBe("10");
    expect(taggedUrl.searchParams.get("skip")).toBe("0");
    expect(taggedUrl.searchParams.get("orderBy")).toBe("Oldest");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "ErrorUnknown" }, 429, { "Retry-After": "0" }) : json([{ id: PROJECT_ID }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProjects()).resolves.toEqual([{ id: PROJECT_ID }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ErrorUnknown", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getIterations(PROJECT_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ErrorUnknown", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad key" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTags(PROJECT_ID)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("treats 204 No Content as an empty successful result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteProject(PROJECT_ID)).resolves.toBeUndefined();
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDomains()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDomains({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/customvision" });
    expect(() => client.buildUrl("/domains")).toThrow("Unsupported protocol");
    const injecting = new OrchidClient({ apiKey: "key\r\nX-Injected: 1" });
    expect(() => injecting.buildUrl("/domains")).not.toThrow();
    const { fetch } = mockFetch(() => json([]));
    const bad = new OrchidClient({ fetch, headers: { "X-Bad": "value\nsecond" } });
    await expect(bad.getDomains()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("accepts a trailing slash base url without duplicating the separator", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getDomains();
    expect(calls[0]?.url).toBe("https://example.test/api/domains");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod schema and handler per operation", () => {
    expect(MCP_TOOLS).toHaveLength(43);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("get_domain handler executes the SDK call for the path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: PROJECT_ID, name: "Retail" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_domain");
    if (!tool) {
      throw new Error("get_domain tool missing");
    }
    const result = await tool.handler({ domainId: PROJECT_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ id: PROJECT_ID, name: "Retail" }));
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/domains/${PROJECT_ID}`)).toBe(true);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "no key" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_tag", { projectId: PROJECT_ID });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text.startsWith("Invalid input")).toBe(true);
    const failure = await server.callTool("create_tag", { projectId: PROJECT_ID, name: "Tag1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("publish_iteration forwards required query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(true));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("publish_iteration", {
      projectId: PROJECT_ID,
      iterationId: ITERATION_ID,
      publishName: "Model1",
      predictionId: "/subscriptions/x/resourceGroups/y",
    });
    expect(result.content[0]?.text).toBe("true");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("publishName")).toBe("Model1");
    expect(url.searchParams.get("predictionId")).toBe("/subscriptions/x/resourceGroups/y");
    expect(calls[0]?.method).toBe("POST");
  });

  test("create_images_from_data posts multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json({ isBatchSuccessful: true, images: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_images_from_data", {
      projectId: PROJECT_ID,
      imageData: "aGVsbG8=",
      tagIds: [PROJECT_ID],
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("imageData") instanceof Blob).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("tagIds")).toBe(PROJECT_ID);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const { fetch } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(43);
    expect(server.listTools()[0]?.name).toBe("get_domains");
  });
});
