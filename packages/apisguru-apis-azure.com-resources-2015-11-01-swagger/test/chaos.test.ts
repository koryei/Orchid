import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourcesClient,
  createClient,
  type FetchLike,
  type ResourceGroup,
  type TagsListResult,
} from "../src/client";
import { SingleFlightTokenSource, createOAuthFetch } from "../src/oauth";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-chaos";
const SCOPE = `/subscriptions/${SUBSCRIPTION}`;
const POLICY_ASSIGNMENT_ID = `${SCOPE}/providers/Microsoft.Authorization/policyAssignments/pa-1`;
const TAGS_EMPTY: TagsListResult = { nextLink: "", value: [] };

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

function recordingFetch(responder: Responder): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: RecordedCall = {
      url: String(input),
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function recordingSleep(): { sleep: (ms: number) => Promise<void>; delays: number[] } {
  const delays: number[] = [];
  return {
    delays,
    sleep: (ms: number) => {
      delays.push(ms);
      return Promise.resolve();
    },
  };
}

function abortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}

function hangingFetch(): { fetch: FetchLike; attempts: () => number } {
  let attempts = 0;
  const fetchImpl: FetchLike = (_input, init) => {
    attempts += 1;
    const signal = init?.signal;
    return new Promise<Response>((_resolve, reject) => {
      if (!signal) {
        return;
      }
      if (signal.aborted) {
        reject(abortError());
        return;
      }
      signal.addEventListener("abort", () => reject(abortError()), { once: true });
    });
  };
  return { fetch: fetchImpl, attempts: () => attempts };
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 honours numeric Retry-After before replaying the request", async () => {
    const { sleep, delays } = recordingSleep();
    const { fetch, calls } = recordingFetch((_call, index) =>
      index === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "1" }) : json(TAGS_EMPTY)
    );
    const client = new ResourcesClient({ fetch, sleep, maxRetries: 2 });
    await expect(client.listTags(SUBSCRIPTION)).resolves.toEqual(TAGS_EMPTY);
    expect(delays).toEqual([1000]);
    expect(calls).toHaveLength(2);
  });

  test("429 caps an oversized Retry-After at the 2s ceiling and then backs off", async () => {
    const { sleep, delays } = recordingSleep();
    const { fetch } = recordingFetch((_call, index) => {
      if (index === 1) {
        return json({ code: "TooManyRequests" }, 429, { "Retry-After": "5" });
      }
      if (index === 2) {
        return json({ code: "TooManyRequests" }, 429, { "Retry-After": "0.25" });
      }
      return json(TAGS_EMPTY);
    });
    const client = new ResourcesClient({ fetch, sleep, maxRetries: 3 });
    await expect(client.listTags(SUBSCRIPTION)).resolves.toEqual(TAGS_EMPTY);
    expect(delays).toEqual([2000, 250]);
  });

  test("429 without Retry-After falls back to linear backoff from baseDelayMs", async () => {
    const { sleep, delays } = recordingSleep();
    const { fetch } = recordingFetch((_call, index) =>
      index <= 2 ? json({ code: "TooManyRequests" }, 429) : json(TAGS_EMPTY)
    );
    const client = new ResourcesClient({ fetch, sleep, maxRetries: 2, baseDelayMs: 10 });
    await expect(client.listTags(SUBSCRIPTION)).resolves.toEqual(TAGS_EMPTY);
    expect(delays).toEqual([10, 20]);
  });

  test("429 honours an HTTP-date Retry-After header", async () => {
    const { sleep, delays } = recordingSleep();
    const when = new Date(Date.now() + 1500).toUTCString();
    const { fetch } = recordingFetch((_call, index) =>
      index === 1 ? json({}, 429, { "Retry-After": when }) : json(TAGS_EMPTY)
    );
    const client = new ResourcesClient({ fetch, sleep, maxRetries: 1 });
    await expect(client.listTags(SUBSCRIPTION)).resolves.toEqual(TAGS_EMPTY);
    const delay = delays[0] ?? 0;
    expect(delay).toBeGreaterThan(0);
    expect(delay).toBeLessThanOrEqual(2000);
  });

  test("429 that never clears surfaces ApiError with the parsed error body", async () => {
    const { sleep } = recordingSleep();
    const { fetch, calls } = recordingFetch(() => json({ code: "TooManyRequests" }, 429));
    const client = new ResourcesClient({ fetch, sleep, maxRetries: 2 });
    const error = await client.listTags(SUBSCRIPTION).catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ code: "TooManyRequests" });
    }
    expect(calls).toHaveLength(3);
  });

  test("502 bad gateway is retried until the upstream recovers", async () => {
    const { sleep } = recordingSleep();
    const { fetch, calls } = recordingFetch((_call, index) =>
      index === 1 ? json({ message: "bad gateway" }, 502) : json({ nextLink: "n", value: [] })
    );
    const client = new ResourcesClient({ fetch, sleep, maxRetries: 1 });
    await expect(client.listResourceGroups(SUBSCRIPTION)).resolves.toEqual({ nextLink: "n", value: [] });
    expect(calls).toHaveLength(2);
  });

  test("503 service unavailable is retried and then succeeds", async () => {
    const { sleep } = recordingSleep();
    const { fetch, calls } = recordingFetch((_call, index) =>
      index === 1 ? json({ message: "unavailable" }, 503) : json({ value: [{ namespace: "Microsoft.Compute" }] })
    );
    const client = new ResourcesClient({ fetch, sleep, maxRetries: 2 });
    await expect(client.listProviders(SUBSCRIPTION)).resolves.toEqual({
      value: [{ namespace: "Microsoft.Compute" }],
    });
    expect(calls).toHaveLength(2);
  });

  test("504 gateway timeout is retried and the last failure is surfaced", async () => {
    const { sleep } = recordingSleep();
    const { fetch, calls } = recordingFetch(() => json({ message: "timeout" }, 504));
    const client = new ResourcesClient({ fetch, sleep, maxRetries: 1 });
    const error = await client.listProviders(SUBSCRIPTION).catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(504);
    }
    expect(calls).toHaveLength(2);
  });

  test("non-retryable 400 fails immediately without extra attempts", async () => {
    const { sleep, delays } = recordingSleep();
    const { fetch, calls } = recordingFetch(() => json({ code: "BadRequest" }, 400));
    const client = new ResourcesClient({ fetch, sleep, maxRetries: 3 });
    await expect(client.listTags(SUBSCRIPTION)).rejects.toBeInstanceOf(ApiError);
    expect(calls).toHaveLength(1);
    expect(delays).toEqual([]);
  });

  test("network failures are retried and then rethrown when they persist", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new TypeError("connection reset");
      }
      return json(TAGS_EMPTY);
    };
    const { sleep } = recordingSleep();
    await expect(new ResourcesClient({ fetch: fetchImpl, sleep }).listTags(SUBSCRIPTION)).resolves.toEqual(
      TAGS_EMPTY
    );
    expect(attempts).toBe(2);

    const alwaysFails: FetchLike = async () => {
      throw new TypeError("dns failure");
    };
    const error = await new ResourcesClient({ fetch: alwaysFails, sleep, maxRetries: 1 })
      .listTags(SUBSCRIPTION)
      .catch((reason: unknown) => reason);
    expect(error instanceof TypeError).toBe(true);
  });
});

describe("chaos: aborts, timeouts and hostile payloads", () => {
  test("per-attempt timeout aborts the request and retries before failing", async () => {
    const { fetch, attempts } = hangingFetch();
    const { sleep } = recordingSleep();
    const client = new ResourcesClient({ fetch, sleep, timeoutMs: 5, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.listTags(SUBSCRIPTION).catch((reason: unknown) => reason);
    expect((error as { name?: string }).name).toBe("AbortError");
    expect(attempts()).toBe(3);
  });

  test("external AbortSignal stops retries immediately", async () => {
    const { fetch } = hangingFetch();
    const { sleep } = recordingSleep();
    const controller = new AbortController();
    const client = new ResourcesClient({ fetch, sleep, timeoutMs: 5000, maxRetries: 3 });
    const pending = client.listTags(SUBSCRIPTION, { signal: controller.signal });
    controller.abort();
    const error = await pending.catch((reason: unknown) => reason);
    expect((error as { name?: string }).name).toBe("AbortError");
  });

  test("an already-aborted signal never reaches the network", async () => {
    const { fetch, calls } = recordingFetch(() => json(TAGS_EMPTY));
    const controller = new AbortController();
    controller.abort();
    const client = new ResourcesClient({ fetch });
    const error = await client
      .listTags(SUBSCRIPTION, { signal: controller.signal })
      .catch((reason: unknown) => reason);
    expect((error as { name?: string }).name).toBe("AbortError");
    expect(calls).toHaveLength(0);
  });

  test("malformed JSON on a 200 response raises ApiError carrying the raw text", async () => {
    const { fetch } = recordingFetch(() => new Response("{oops"));
    const client = new ResourcesClient({ fetch, maxRetries: 0 });
    const error = await client.listTags(SUBSCRIPTION).catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(200);
      expect(error.body).toBe("{oops");
    }
  });

  test("malformed JSON on an error response keeps the raw text as the body", async () => {
    const { fetch } = recordingFetch(() => new Response("<html>gateway</html>", { status: 500 }));
    const client = new ResourcesClient({ fetch, maxRetries: 0 });
    const error = await client.listTags(SUBSCRIPTION).catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>gateway</html>");
    }
  });

  test("empty 204 responses decode to undefined for void operations", async () => {
    const { fetch, calls } = recordingFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.deleteResourceGroup(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("HEAD existence probes map 204 to true and 404 to false", async () => {
    const present = recordingFetch(() => new Response(null, { status: 204 }));
    await expect(
      createClient({ fetch: present.fetch }).checkDeploymentExistence(SUBSCRIPTION, RESOURCE_GROUP, "dep-1")
    ).resolves.toBe(true);

    const missing = recordingFetch(() => json({ code: "NotFound" }, 404));
    await expect(
      createClient({ fetch: missing.fetch }).checkResourceGroupExistence(SUBSCRIPTION, RESOURCE_GROUP)
    ).resolves.toBe(false);
    expect(missing.calls[0]?.method).toBe("HEAD");
  });

  test("CRLF sequences in tokens and custom headers are rejected before dispatch", async () => {
    const { fetch, calls } = recordingFetch(() => json(TAGS_EMPTY));
    const injected = new ResourcesClient({ fetch, token: "abc\r\nX-Evil: 1" });
    await expect(injected.listTags(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence in header value");

    const headerInjection = new ResourcesClient({ fetch, headers: { "X-Trace": "ok\nX-Evil: 1" } });
    await expect(headerInjection.listTags(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("path traversal and prototype-polluting parameters stay encoded", async () => {
    const { fetch, calls } = recordingFetch(() => json({ name: "pa-1" }));
    const client = createClient({ fetch });
    await expect(client.getPolicyAssignmentById("/subscriptions/../../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    const result = await client.getPolicyAssignment(SCOPE, "__proto__");
    expect(result).toEqual({ name: "pa-1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SCOPE}/providers/Microsoft.Authorization/policyAssignments/__proto__`
    );
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("empty query values are omitted from the request URL", async () => {
    const { fetch, calls } = recordingFetch(() => json({ nextLink: "n", value: [] }));
    await createClient({ fetch }).listResourceGroups(SUBSCRIPTION, { filter: "", top: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.get("$top")).toBe("0");
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
  });
});

describe("chaos: stateful mock server", () => {
  interface Store {
    readonly groups: Map<string, ResourceGroup>;
    requests: number;
  }

  function statefulGroupServer(store: Store, failures: readonly number[] = []): FetchLike {
    const pending = [...failures];
    return async (input, init) => {
      store.requests += 1;
      const failure = pending.shift();
      if (failure !== undefined) {
        return json({ code: "Transient" }, failure);
      }
      const url = new URL(String(input));
      const match = /^\/subscriptions\/([^/]+)\/resourcegroups\/([^/]+)$/i.exec(url.pathname);
      if (!match) {
        return json({ code: "NotFound" }, 404);
      }
      const name = decodeURIComponent(match[2] ?? "").toLowerCase();
      const method = (init?.method ?? "GET").toUpperCase();
      if (method === "PUT") {
        const body = JSON.parse(String(init?.body ?? "{}")) as ResourceGroup;
        const stored: ResourceGroup = { ...body, name };
        store.groups.set(name, stored);
        return json(stored, 201);
      }
      if (method === "GET") {
        const found = store.groups.get(name);
        return found ? json(found) : json({ code: "ResourceGroupNotFound" }, 404);
      }
      if (method === "HEAD") {
        return new Response(null, { status: store.groups.has(name) ? 204 : 404 });
      }
      if (method === "DELETE") {
        store.groups.delete(name);
        return new Response(null, { status: 200 });
      }
      return json({ code: "MethodNotAllowed" }, 405);
    };
  }

  test("resource group lifecycle keeps state across create, read, head and delete", async () => {
    const store: Store = { groups: new Map<string, ResourceGroup>(), requests: 0 };
    const client = createClient({ fetch: statefulGroupServer(store), maxRetries: 0 });
    const body: ResourceGroup = { location: "westus", name: RESOURCE_GROUP };

    await expect(client.createOrUpdateResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, body)).resolves.toEqual(body);
    await expect(client.getResourceGroup(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(body);
    await expect(client.checkResourceGroupExistence(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toBe(true);
    await client.deleteResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    await expect(client.checkResourceGroupExistence(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toBe(false);
    const error = await client.getResourceGroup(SUBSCRIPTION, RESOURCE_GROUP).catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
    }
    expect(store.requests).toBe(6);
  });

  test("stateful server recovers from a 503 burst inside one lifecycle", async () => {
    const store: Store = { groups: new Map<string, ResourceGroup>(), requests: 0 };
    const { sleep } = recordingSleep();
    const client = new ResourcesClient({
      fetch: statefulGroupServer(store, [503, 502]),
      sleep,
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const body: ResourceGroup = { location: "eastus", name: RESOURCE_GROUP };
    await expect(client.createOrUpdateResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, body)).resolves.toEqual(body);
    expect(store.requests).toBe(3);
  });

  test("paged listing advances a server-side cursor exactly once per request", async () => {
    const firstPage: TagsListResult = {
      nextLink: `${SCOPE}/tagNames?page=2`,
      value: [{ tagName: "env" }],
    };
    const secondPage: TagsListResult = { nextLink: "", value: [{ tagName: "owner" }] };
    const pages: readonly TagsListResult[] = [firstPage, secondPage];
    let cursor = 0;
    const fetchImpl: FetchLike = async () => {
      const page = pages[Math.min(cursor, pages.length - 1)] ?? TAGS_EMPTY;
      cursor += 1;
      return json(page);
    };
    const client = createClient({ fetch: fetchImpl });
    await expect(client.listTags(SUBSCRIPTION)).resolves.toEqual(firstPage);
    await expect(client.listTags(SUBSCRIPTION)).resolves.toEqual(secondPage);
    expect(cursor).toBe(2);
  });

  test("429 Retry-After jitter never exceeds the cap and always converges", async () => {
    const { sleep, delays } = recordingSleep();
    const retryAfter = ["0.01", "0.02", "0.03"];
    const { fetch, calls } = recordingFetch((_call, index) => {
      const header = retryAfter[index - 1];
      return header === undefined ? json(TAGS_EMPTY) : json({}, 429, { "Retry-After": header });
    });
    const client = new ResourcesClient({ fetch, sleep, maxRetries: 3 });
    await expect(client.listTags(SUBSCRIPTION)).resolves.toEqual(TAGS_EMPTY);
    expect(calls).toHaveLength(4);
    expect(delays).toEqual([10, 20, 30]);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent getToken callers share exactly one refresh (single flight)", async () => {
    let refreshes = 0;
    const source = new SingleFlightTokenSource({
      refresh: async () => {
        refreshes += 1;
        const issued = `token-${refreshes}`;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return issued;
      },
    });
    const tokens = await Promise.all(Array.from({ length: 25 }, () => source.getToken()));
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(source.refreshes).toBe(1);
    expect(source.current()).toBe(tokens[0]);
  });

  test("cached tokens are returned without contacting the authorization server", async () => {
    let refreshes = 0;
    const source = new SingleFlightTokenSource({
      refresh: async () => {
        refreshes += 1;
        return "token-1";
      },
      initialToken: "seed",
    });
    expect(await source.getToken()).toBe("seed");
    expect(refreshes).toBe(0);
    source.invalidate("seed");
    expect(await source.getToken()).toBe("token-1");
    expect(refreshes).toBe(1);
  });

  test("invalidate with a stale token never discards a newer refresh", async () => {
    let counter = 0;
    const source = new SingleFlightTokenSource({
      refresh: async () => {
        counter += 1;
        return `t${counter}`;
      },
    });
    expect(await source.getToken()).toBe("t1");
    source.invalidate("t1");
    expect(await source.getToken()).toBe("t2");
    source.invalidate("t1");
    expect(await source.getToken()).toBe("t2");
    expect(source.refreshes).toBe(2);
  });

  test("a failed refresh rejects every waiter and the next call retries", async () => {
    let attempts = 0;
    const source = new SingleFlightTokenSource({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("authorization server unavailable");
        }
        return "token-ok";
      },
    });
    const settled = await Promise.allSettled([source.getToken(), source.getToken(), source.getToken()]);
    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(await source.getToken()).toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("concurrent 401 responses trigger a single shared refresh and replay", async () => {
    let refreshes = 0;
    const source = new SingleFlightTokenSource({
      refresh: async () => {
        refreshes += 1;
        const issued = `token-${refreshes}`;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return issued;
      },
    });
    let unauthorized = 0;
    const inner: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      if (authorization === "Bearer token-2") {
        return json({ value: [] });
      }
      unauthorized += 1;
      return new Response(null, { status: 401 });
    };
    const oauthFetch = createOAuthFetch({ tokenSource: source, fetch: inner });
    const responses = await Promise.all(Array.from({ length: 20 }, () => oauthFetch(`${SCOPE}/tagNames`)));
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(unauthorized).toBe(20);
    expect(refreshes).toBe(2);
    expect(source.refreshes).toBe(2);
    expect(oauthFetch.tokenSource).toBe(source);
  });

  test("refreshes stop after maxRefreshAttempts when every response is 401", async () => {
    let refreshes = 0;
    const source = new SingleFlightTokenSource({
      refresh: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const inner: FetchLike = async () => new Response(null, { status: 401 });
    const oauthFetch = createOAuthFetch({ tokenSource: source, fetch: inner });
    const response = await oauthFetch(`${SCOPE}/tagNames`);
    expect(response.status).toBe(401);
    expect(refreshes).toBe(2);
  });

  test("OAuth fetch forwards caller headers alongside the bearer token", async () => {
    const source = new SingleFlightTokenSource({ refresh: async () => "token-1" });
    const { fetch, calls } = recordingFetch(() => json(TAGS_EMPTY));
    const oauthFetch = createOAuthFetch({ tokenSource: source, fetch });
    await oauthFetch(`${SCOPE}/tagNames`, { headers: { "X-Trace": "abc" }, method: "GET" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc");
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool surfaces a retried 429 as a successful result", async () => {
    const { sleep } = recordingSleep();
    const { fetch } = recordingFetch((_call, index) =>
      index === 1
        ? json({}, 429, { "Retry-After": "0" })
        : json({ nextLink: "n", value: [{ tagName: "env" }] })
    );
    const tools = createMcpTools(new ResourcesClient({ fetch, sleep, maxRetries: 1 }));
    const tool = tools.find((entry) => entry.name === "tags_list");
    if (!tool) {
      throw new Error("tags_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      nextLink: "n",
      value: [{ tagName: "env" }],
    });
  });

  test("MCP tool reports malformed JSON payloads as tool errors", async () => {
    const { fetch } = recordingFetch(() => new Response("{broken"));
    const server = createMcpServer(new ResourcesClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("tags_list", { subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON");
  });

  test("MCP tool rejects missing path parameters through its Zod schema", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const server = createMcpServer(new ResourcesClient({ fetch }));
    const result = await server.callTool("resource_groups_get", { subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("every MCP tool dispatches a real request for a well-formed input", async () => {
    const { fetch, calls } = recordingFetch(() => json({ value: [] }));
    const server = createMcpServer(new ResourcesClient({ fetch, maxRetries: 0 }));
    const scalar: Record<string, unknown> = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      sourceResourceGroupName: RESOURCE_GROUP,
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "virtualMachines/vm1",
      resourceType: "extensions",
      resourceName: "ext1",
      deploymentName: "dep-1",
      operationId: "op-1",
      tagName: "env",
      tagValue: "prod",
      policyDefinitionName: "pd-1",
      policyAssignmentName: "pa-1",
      policyAssignmentId: POLICY_ASSIGNMENT_ID,
      scope: SCOPE,
      filter: "tagname eq 'env'",
      top: 5,
      template: {},
      body: {},
    };
    let dispatched = 0;
    for (const tool of MCP_TOOLS) {
      const shape = (tool.inputSchema as unknown as { shape?: Record<string, unknown> }).shape ?? {};
      const input: Record<string, unknown> = {};
      for (const key of Object.keys(shape)) {
        input[key] = scalar[key];
      }
      const result = await server.callTool(tool.name, input);
      expect(result.isError).toBeUndefined();
      dispatched += 1;
    }
    expect(dispatched).toBe(MCP_TOOLS.length);
    expect(calls).toHaveLength(MCP_TOOLS.length);
    for (const call of calls) {
      expect(new URL(call.url).searchParams.get("api-version")).toBe("2015-11-01");
    }
  });
});
