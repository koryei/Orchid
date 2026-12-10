import { describe, expect, test } from "bun:test";
import { ApiError, CloudProfilerClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  CreateProfileInput,
  ListProfilesInput,
  MCP_TOOLS,
  PatchProfileInput,
  createListProfilesTool,
  createPatchProfileTool,
  createProfileTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  contentType: string | null;
}

const SAMPLE_PROFILE = {
  name: "projects/demo/profiles/abc123",
  profileType: "CPU",
  duration: "10s",
  startTime: "2024-05-01T10:00:00Z",
  deployment: { projectId: "demo", target: "my-service", labels: { language: "go" } },
  labels: { env: "prod" },
  profileBytes: "H4sIAAAA",
};

const LIST_SAMPLE = {
  profiles: [SAMPLE_PROFILE],
  nextPageToken: "next-token",
  skippedProfiles: 0,
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      contentType: new Headers(init?.headers).get("Content-Type"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every Cloud Profiler v2 operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual([
      "GET /v2/{parent}/profiles",
      "PATCH /v2/{name}",
      "POST /v2/{parent}/profiles",
      "POST /v2/{parent}/profiles:createOffline",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.startsWith("cloudprofiler.")).toBe(true);
    }
  });

  test("MCP_TOOLS exposes a strict schema and handler for every endpoint", () => {
    const toolCount: number = MCP_TOOLS.length;
    expect(toolCount).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("list_profiles")?.path).toBe("/v2/{parent}/profiles");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("CloudProfilerClient", () => {
  test("listProfiles sends GET with path and pagination query", async () => {
    const mock = makeFetch([jsonResponse(LIST_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { Authorization: "Bearer token" } });
    const result = await client.listProfiles({
      parent: "projects/demo",
      pageSize: 100,
      pageToken: "cursor",
      prettyPrint: true,
    });

    expect(result.nextPageToken).toBe("next-token");
    expect(result.profiles?.[0]?.profileType).toBe("CPU");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://cloudprofiler.googleapis.com");
    expect(url.pathname).toBe("/v2/projects/demo/profiles");
    expect(url.searchParams.get("pageSize")).toBe("100");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("patchProfile sends PATCH with JSON body and updateMask", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PROFILE)]);
    const client = new CloudProfilerClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.patchProfile({
      name: "projects/demo/profiles/abc123",
      updateMask: "labels",
      profile: { labels: { env: "prod" } },
    });

    expect(result.name).toBe("projects/demo/profiles/abc123");
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ labels: { env: "prod" } });
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/v2/projects/demo/profiles/abc123");
    expect(url.searchParams.get("updateMask")).toBe("labels");
  });

  test("createProfile posts the create request and createOfflineProfile posts a profile", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PROFILE), jsonResponse(SAMPLE_PROFILE)]);
    const client = createClient({ fetch: mock.fetch });

    const created = await client.createProfile({
      parent: "projects/demo",
      request: { deployment: { projectId: "demo" }, profileType: ["CPU", "WALL"] },
    });
    expect(created.profileType).toBe("CPU");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      deployment: { projectId: "demo" },
      profileType: ["CPU", "WALL"],
    });

    const offline = await client.createOfflineProfile({
      parent: "projects/demo",
      profile: { profileType: "HEAP", profileBytes: "H4sIAAAA" },
    });
    expect(offline.name).toBe("projects/demo/profiles/abc123");
    const url = new URL(mock.calls[1]?.url ?? "");
    expect(url.pathname).toBe("/v2/projects/demo/profiles:createOffline");
    expect(mock.calls[1]?.method).toBe("POST");
  });

  test("retries a 429 with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(LIST_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listProfiles({ parent: "projects/demo" });

    expect(result.skippedProfiles).toBe(0);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_PROFILE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.createProfile({ parent: "projects/demo", request: {} });

    expect(result.deployment?.target).toBe("my-service");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listProfiles({ parent: "projects/missing" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listProfiles({ parent: "projects/demo" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection and empty path parameters", async () => {
    const mock = makeFetch([jsonResponse(LIST_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.listProfiles({ parent: "projects/demo" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);

    const safe = createClient({ fetch: mock.fetch });
    await expect(safe.listProfiles({ parent: "" })).rejects.toThrow(
      "Missing required path parameter: parent"
    );
  });
});

describe("MCP tool handlers", () => {
  test("list_profiles handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(LIST_SAMPLE)]);
    const tool = createListProfilesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ parent: "projects/demo", pageSize: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.profiles?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("patch_profile handler forwards the parsed payload", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PROFILE)]);
    const tool = createPatchProfileTool({ fetch: mock.fetch });
    const result = await tool.handler({
      name: "projects/demo/profiles/abc123",
      updateMask: "profile_bytes,labels",
      profile: { labels: { env: "prod" } },
    });

    expect(result.labels?.env).toBe("prod");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("updateMask")).toBe(
      "profile_bytes,labels"
    );
  });

  test("create_profile handler passes a narrowed request object", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_PROFILE)]);
    const tool = createProfileTool({ fetch: mock.fetch });
    await tool.handler({
      parent: "projects/demo",
      request: { deployment: { projectId: "demo" }, profileType: ["HEAP"] },
    });

    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      deployment: { projectId: "demo" },
      profileType: ["HEAP"],
    });
  });

  test("schemas reject unknown properties, empty parents and bad profile types", () => {
    expect(ListProfilesInput.safeParse({ parent: "projects/demo", unexpected: true }).success).toBe(
      false
    );
    expect(ListProfilesInput.safeParse({ parent: "" }).success).toBe(false);
    expect(PatchProfileInput.safeParse({ name: "profiles/1", alt: "xml" }).success).toBe(false);
    expect(
      CreateProfileInput.safeParse({ parent: "projects/demo", request: { profileType: ["NOPE"] } })
        .success
    ).toBe(false);
  });
});
