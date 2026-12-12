import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, TrainingClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const sampleId = "9e27bc1b-7ae7-4e3b-a4e5-36153479dc01";
const BASE_PATH = "/customvision/v3.1/training";

interface Recorded {
  url: URL;
  method: string;
  body: string | undefined;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function recordingFetch(
  handler: (call: number) => Response = () => json({})
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    if (match[1] !== undefined) {
      names.push(match[1]);
    }
  }
  return names;
}

function filled(template: string): string {
  return template.replace(/\{[^}]+\}/g, encodeURIComponent(sampleId));
}

type Invocable = Record<string, (...args: unknown[]) => Promise<unknown>>;

describe("generated operation table", () => {
  test("every OpenAPI operation has a generated client method", () => {
    const client = createClient({ fetch: recordingFetch().fetch });
    const methods = client as unknown as Record<string, unknown>;
    const missing = SDK_ENDPOINTS.filter((entry) => typeof methods[methodName(entry.operationId)] !== "function");
    expect(missing.map((entry) => entry.operationId)).toEqual([]);
  });

  test("every generated method dispatches to its documented verb and path", async () => {
    const mismatches: string[] = [];
    for (const endpoint of SDK_ENDPOINTS) {
      const { fetch, calls } = recordingFetch();
      const client = new TrainingClient({ fetch });
      const args = pathParamNames(endpoint.path).map(() => sampleId);
      await (client as unknown as Invocable)[methodName(endpoint.operationId)]?.(...args).catch((err: unknown) => {
        mismatches.push(`${endpoint.operationId}: threw ${(err as Error).message}`);
      });
      const recorded = calls[0];
      if (!recorded) {
        mismatches.push(`${endpoint.operationId}: no request`);
        continue;
      }
      if (recorded.url.pathname !== `${BASE_PATH}${filled(endpoint.path)}`) {
        mismatches.push(`${endpoint.operationId}: ${recorded.url.pathname}`);
      }
      if (recorded.method !== endpoint.method) {
        mismatches.push(`${endpoint.operationId}: ${recorded.method} != ${endpoint.method}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  test("path parameters of multi-segment templates stay in template order", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new TrainingClient({ fetch });
    await client.getTag(sampleId, sampleId, { iterationId: "iter-1" });
    expect(calls[0]?.url.pathname).toBe(`${BASE_PATH}/projects/${sampleId}/tags/${sampleId}`);
    expect(calls[0]?.url.searchParams.get("iterationId")).toBe("iter-1");
  });
});

/** Extra scalar query values some tools need on top of their path parameters. */
const TOOL_EXTRAS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  delete_image_regions: { regionIds: [sampleId] },
  delete_prediction: { ids: [sampleId] },
  delete_image_tags: { imageIds: [sampleId], tagIds: [sampleId] },
  suggest_tags_and_regions: { iterationId: sampleId, imageIds: [sampleId] },
  query_suggested_images: { iterationId: sampleId },
  query_suggested_image_count: { iterationId: sampleId },
  export_iteration: { platform: "ONNX" },
  publish_iteration: { publishName: "Model1", predictionId: "/subscriptions/x" },
  create_tag: { name: "cat" },
};

describe("MCP tool table", () => {
  test("every tool without a request body reaches its endpoint", async () => {
    const mismatches: string[] = [];
    for (const tool of MCP_TOOLS) {
      const input: Record<string, unknown> = { ...TOOL_EXTRAS[tool.name] };
      for (const name of pathParamNames(tool.path)) {
        input[name] = sampleId;
      }
      if (!tool.inputSchema.safeParse(input).success) {
        continue;
      }
      const { fetch, calls } = recordingFetch();
      const bound = createMcpServer(new TrainingClient({ fetch })).tools.find((entry) => entry.name === tool.name);
      const result = await bound?.handler(input);
      if (result?.isError) {
        mismatches.push(`${tool.name}: ${result.content[0]?.text}`);
        continue;
      }
      if (calls[0]?.url.pathname !== `${BASE_PATH}${filled(tool.path)}`) {
        mismatches.push(`${tool.name}: ${calls[0]?.url.pathname ?? "no request"}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  test("every tool rejects an input with an unexpected key", () => {
    const accepted = MCP_TOOLS.filter(
      (tool) => tool.inputSchema.safeParse({ definitelyNotAParameter: true }).success
    );
    expect(accepted.map((tool) => tool.name)).toEqual([]);
  });

  test("update_project folds the domain id into project settings", async () => {
    const { fetch, calls } = recordingFetch(() => json({ id: sampleId }));
    const server = createMcpServer(new TrainingClient({ fetch }));
    const result = await server.callTool("update_project", {
      projectId: sampleId,
      body: { name: "renamed", description: null, domainId: sampleId },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.name).toBe("renamed");
    expect(body.settings).toEqual({ domainId: sampleId });
  });

  test("quick_test_image_url refuses a non-http url without calling the network", async () => {
    const { fetch, calls } = recordingFetch();
    const server = createMcpServer(new TrainingClient({ fetch }));
    for (const url of ["javascript:alert(1)", "file:///etc/passwd", ""]) {
      const result = await server.callTool("quick_test_image_url", { projectId: sampleId, body: { url } });
      expect(result.isError).toBe(true);
    }
    expect(calls).toHaveLength(0);
  });

  test("query_predictions maps tag ids onto the token shape", async () => {
    const { fetch, calls } = recordingFetch(() => json({ results: [] }));
    const server = createMcpServer(new TrainingClient({ fetch }));
    const result = await server.callTool("query_predictions", {
      projectId: sampleId,
      tagIds: [sampleId],
      orderBy: "Suggested",
      maxCount: 5,
    });
    expect(result.isError).toBeUndefined();
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.tags).toEqual([{ id: sampleId }]);
    expect(body.orderBy).toBe("Suggested");
    expect(body.maxCount).toBe(5);
    expect(calls[0]?.url.search).toBe("");
  });
});

describe("request behaviour of body-carrying operations", () => {
  test("optional query values are dropped and arrays are joined", async () => {
    const { fetch, calls } = recordingFetch(() => json([]));
    const client = new TrainingClient({ fetch });
    await client.getImagesByIds(sampleId, { imageIds: [sampleId, sampleId], iterationId: undefined });
    expect(calls[0]?.url.searchParams.get("imageIds")).toBe(`${sampleId},${sampleId}`);
    expect(calls[0]?.url.searchParams.has("iterationId")).toBe(false);
  });

  test("a 400 response surfaces ApiError with the parsed body", async () => {
    const { fetch } = recordingFetch(() => json({ code: "BadRequest", message: "bad name" }, 400));
    const client = new TrainingClient({ fetch, maxRetries: 0 });
    const error = await client.createTag(sampleId, { name: "" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ code: "BadRequest", message: "bad name" });
    }
  });

  test("a 204 response resolves to undefined", async () => {
    const { fetch } = recordingFetch(() => new Response(null, { status: 204 }));
    const client = new TrainingClient({ fetch });
    await expect(client.deleteTag(sampleId, sampleId)).resolves.toBeUndefined();
  });

  test("binary uploads are sent as multipart form data", async () => {
    let sawForm = false;
    const fetchImpl: FetchLike = async (_input, init) => {
      sawForm = init?.body instanceof FormData;
      return json({ isBatchSuccessful: true });
    };
    const client = new TrainingClient({ fetch: fetchImpl });
    await client.createImagesFromData(sampleId, new Blob([new Uint8Array([1, 2])]), { tagIds: [sampleId] });
    expect(sawForm).toBe(true);
  });

  test("one client instance routes concurrent operations independently", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new TrainingClient({ fetch });
    await Promise.all([
      client.getDomains(),
      client.getProjects(),
      client.getTags(sampleId),
      client.getIterations(sampleId),
    ]);
    expect(calls.map((call) => call.url.pathname).sort()).toEqual(
      [
        `${BASE_PATH}/domains`,
        `${BASE_PATH}/projects`,
        `${BASE_PATH}/projects/${sampleId}/iterations`,
        `${BASE_PATH}/projects/${sampleId}/tags`,
      ].sort()
    );
  });
});

describe("generated method error paths", () => {
  test("a missing path parameter is rejected before the request", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new TrainingClient({ fetch });
    await expect(client.getIteration("", sampleId)).rejects.toThrow("Empty path parameter");
    expect(calls).toHaveLength(0);
  });

  test("malformed JSON on a successful response is an ApiError", async () => {
    const { fetch } = recordingFetch(() => new Response("{oops", { status: 200 }));
    const client = new TrainingClient({ fetch, maxRetries: 0 });
    await expect(client.getDomains()).rejects.toThrow("Malformed JSON response");
  });

  test("a retried POST keeps its body and query on every attempt", async () => {
    const { fetch, calls } = recordingFetch((call) =>
      call === 1 ? json({ message: "slow" }, 429) : json({ id: sampleId })
    );
    const client = new TrainingClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await client.createTag(sampleId, { name: "cat" });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.url.searchParams.get("name")).toBe("cat");
    expect(calls[1]?.url.pathname).toBe(`${BASE_PATH}/projects/${sampleId}/tags`);
  });

  test("an empty query bag adds no search string", async () => {
    const { fetch, calls } = recordingFetch(() => json([]));
    const client = new TrainingClient({ fetch });
    await client.getTaggedImages(sampleId, {});
    expect(calls[0]?.url.search).toBe("");
  });

  test("a 401 refreshes the credential once for a generated method", async () => {
    let refreshes = 0;
    const { fetch } = recordingFetch((call) => (call === 1 ? json({ code: "Unauthorized" }, 401) : json([])));
    const client = new TrainingClient({
      fetch,
      apiKey: "expired",
      baseDelayMs: 1,
      maxRetries: 2,
      tokenProvider: async () => {
        refreshes += 1;
        return "fresh";
      },
    });
    await expect(client.getProjects()).resolves.toEqual([]);
    expect(refreshes).toBe(1);
  });
});
