import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OFFER_DELEGATIONS_PATH,
  OFFER_DELEGATION_PATH,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OfferDelegation,
  type OfferDelegationList,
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

const SUBSCRIPTION_ID = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const RESOURCE_GROUP = "cnur9852subscrrg374";
const OFFER = "cnur9852tenantoffer374";
const DELEGATION = "testOfferDelegation";

const TARGET = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP,
  offer: OFFER,
};
const ITEM = { ...TARGET, offerDelegationName: DELEGATION };

const DELEGATION_RESOURCE: OfferDelegation = {
  id: `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Subscriptions.Admin/offers/${OFFER}/offerDelegations/${DELEGATION}`,
  location: "local",
  name: `${OFFER}/${DELEGATION}`,
  properties: { subscriptionId: "9e8052f2-70df-44c0-8300-f97949ca75f0" },
  type: "Microsoft.Subscriptions.Admin/offers/offerDelegations",
};

const DELEGATIONS: OfferDelegationList = { value: [DELEGATION_RESOURCE] };

const CONCRETE_COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Subscriptions.Admin/offers/${OFFER}/offerDelegations`;
const CONCRETE_ITEM_PATH = `${CONCRETE_COLLECTION_PATH}/${DELEGATION}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${OFFER_DELEGATIONS_PATH}`,
      `DELETE ${OFFER_DELEGATION_PATH}`,
      `GET ${OFFER_DELEGATION_PATH}`,
      `PUT ${OFFER_DELEGATION_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("offerDelegationsList sends the api-version query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(DELEGATIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.offerDelegationsList(TARGET);
    expect(result).toEqual(DELEGATIONS);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("offerDelegationsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(DELEGATION_RESOURCE));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.offerDelegationsGet({
      ...TARGET,
      offer: "Default Offer",
      offerDelegationName: DELEGATION,
    });
    expect(result).toEqual(DELEGATION_RESOURCE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(CONCRETE_ITEM_PATH.replace(OFFER, "Default%20Offer"));
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(DELEGATION_RESOURCE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.offerDelegationsGet(ITEM);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_ITEM_PATH);
  });

  test("offerDelegationsCreateOrUpdate sends a JSON body and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(DELEGATION_RESOURCE, 201));
    const client = new OrchidClient({ fetch });
    const payload: OfferDelegation = {
      properties: { subscriptionId: "9e8052f2-70df-44c0-8300-f97949ca75f0" },
    };
    const result = await client.offerDelegationsCreateOrUpdate({ ...ITEM, body: payload });
    expect(result).toEqual(DELEGATION_RESOURCE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_ITEM_PATH);
  });

  test("offerDelegationsDelete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.offerDelegationsDelete(ITEM)).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_ITEM_PATH);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(DELEGATIONS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.offerDelegationsList(TARGET)).resolves.toEqual(DELEGATIONS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.offerDelegationsList(TARGET).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.offerDelegationsList(TARGET)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.offerDelegationsList(TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/offerDelegations")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    await expect(
      httpsClient.offerDelegationsGet({ ...ITEM, offerDelegationName: "../secrets" })
    ).rejects.toThrow("Unsafe path parameter");
    await expect(
      httpsClient.offerDelegationsList({ ...TARGET, subscriptionId: "" })
    ).rejects.toThrow("Missing required path parameter");
    expect(() => httpsClient.buildPath("/offerDelegations/{offerDelegationName}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(DELEGATIONS));
    const client = new OrchidClient({ fetch });
    await expect(client.offerDelegationsList(TARGET)).resolves.toEqual(DELEGATIONS);
    expect(calls).toHaveLength(1);
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.offerDelegationsList(TARGET)).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(1);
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
      client.offerDelegationsList(TARGET, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${OFFER_DELEGATIONS_PATH}`,
      `GET ${OFFER_DELEGATION_PATH}`,
      `PUT ${OFFER_DELEGATION_PATH}`,
      `DELETE ${OFFER_DELEGATION_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return url.pathname.endsWith(`/${DELEGATION}`) ? json(DELEGATION_RESOURCE) : json(DELEGATIONS);
    });
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "offer_delegations_list");
    const getTool = tools.find((entry) => entry.name === "offer_delegations_get");
    const putTool = tools.find((entry) => entry.name === "offer_delegations_create_or_update");
    const deleteTool = tools.find((entry) => entry.name === "offer_delegations_delete");
    if (!listTool || !getTool || !putTool || !deleteTool) {
      throw new Error("offer delegation tools missing");
    }
    const listResult = await listTool.handler(TARGET);
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toBe(JSON.stringify(DELEGATIONS));
    const getResult = await getTool.handler(ITEM);
    expect(getResult.isError).toBeUndefined();
    expect(getResult.content[0]?.text).toBe(JSON.stringify(DELEGATION_RESOURCE));
    const putResult = await putTool.handler({
      ...ITEM,
      body: { properties: { subscriptionId: "9e8052f2-70df-44c0-8300-f97949ca75f0" } },
    });
    expect(putResult.isError).toBeUndefined();
    expect(putResult.content[0]?.text).toBe(JSON.stringify(DELEGATION_RESOURCE));
    const deleteResult = await deleteTool.handler(ITEM);
    expect(deleteResult.isError).toBeUndefined();
    expect(deleteResult.content[0]?.text).toBe("null");
    expect(calls).toHaveLength(4);
    expect(calls[3]?.method).toBe("DELETE");
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("offer_delegations_list", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("offer_delegations_list", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(DELEGATIONS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(4);
    expect(server.tools).toHaveLength(4);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("offer_delegations_list", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DELEGATIONS));
  });

  test("rejects extra properties on the tool input schema", async () => {
    const { fetch, calls } = mockFetch(() => json(DELEGATIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("offer_delegations_list tool missing");
    }
    const result = await tool.handler({ ...TARGET, extra: true });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
