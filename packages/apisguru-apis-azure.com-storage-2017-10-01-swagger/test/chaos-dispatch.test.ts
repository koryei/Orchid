import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Task {
  pathname: string;
  responses: (() => Response | Promise<Response>)[];
  calls: { method: string; body: string | undefined }[];
}

/** Rejection that mirrors a real fetch reacting to an aborted signal. */
function abortRejection(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    const fail = (): void => reject(new Error("The operation was aborted"));
    if (signal.aborted) {
      fail();
      return;
    }
    signal.addEventListener("abort", fail, { once: true });
  });
}

/**
 * Scripted fetch stub: each path pops the next scripted response, so a test can
 * describe a stateful sequence (429, then 503, then 200) per endpoint. Like a
 * real fetch it honours the request abort signal.
 */
function scriptedFetch(): { fetch: FetchLike; tasks: Map<string, Task> } {
  const tasks = new Map<string, Task>();
  const fetchImpl: FetchLike = async (input, init) => {
    const pathname = new URL(String(input)).pathname;
    const task = tasks.get(pathname);
    if (!task) {
      return new Response(JSON.stringify({ error: "unscripted" }), { status: 404 });
    }
    task.calls.push({
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = task.responses.shift();
    if (!next) {
      return new Response(JSON.stringify({ error: "script exhausted" }), { status: 500 });
    }
    const response = next();
    const signal = init?.signal;
    if (signal === undefined || signal === null) {
      return response;
    }
    return Promise.race([response, abortRejection(signal)]);
  };
  return { fetch: fetchImpl, tasks };
}

function script(
  tasks: Map<string, Task>,
  pathname: string,
  responses: (() => Response | Promise<Response>)[]
): Task {
  const task: Task = { pathname, responses, calls: [] };
  tasks.set(pathname, task);
  return task;
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    // Never settles: the server accepts the request and stops responding.
  });
}

const SUB = "/subscriptions/sub";
const GROUP = `${SUB}/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts`;
const ACCOUNT = `${GROUP}/sto8596`;

afterEach(() => {
  // Each test owns its scripted stub, so there is nothing global to release.
});

describe("chaos dispatch: every remaining operation survives an outage", () => {
  test("skusList retries a 503 before returning the SKU list", async () => {
    const { fetch, tasks } = scriptedFetch();
    const task = script(tasks, `${SUB}/providers/Microsoft.Storage/skus`, [
      () => json({ message: "unavailable" }, 503),
      () => json({ value: [{ name: "Standard_LRS", tier: "Standard" }] }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.skusList({ subscriptionId: "sub" });
    expect(result.value?.[0]?.name).toBe("Standard_LRS");
    expect(task.calls).toHaveLength(2);
  });

  test("usageList tolerates a 204 with no body", async () => {
    const { fetch, tasks } = scriptedFetch();
    script(tasks, `${SUB}/providers/Microsoft.Storage/usages`, [() => new Response(null, { status: 204 })]);
    const client = new OrchidClient({ fetch });
    expect(await client.usageList({ subscriptionId: "sub" })).toBeUndefined();
  });

  test("storageAccountsListByResourceGroup retries a 502 then succeeds", async () => {
    const { fetch, tasks } = scriptedFetch();
    const task = script(tasks, GROUP, [
      () => json({ message: "bad gateway" }, 502),
      () => json({ value: [{ name: "sto8596" }] }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.storageAccountsListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(result.value?.[0]?.name).toBe("sto8596");
    expect(task.calls.map((call) => call.method)).toEqual(["GET", "GET"]);
  });

  test("checkNameAvailability posts the body on every retry attempt", async () => {
    const { fetch, tasks } = scriptedFetch();
    const task = script(tasks, `${SUB}/providers/Microsoft.Storage/checkNameAvailability`, [
      () => json({ message: "throttled" }, 429, { "Retry-After": "0.01" }),
      () => json({ nameAvailable: false, reason: "AlreadyExists" }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.storageAccountsCheckNameAvailability({
      subscriptionId: "sub",
      body: { name: "sto1125", type: "Microsoft.Storage/storageAccounts" },
    });
    expect(result.reason).toBe("AlreadyExists");
    expect(task.calls).toHaveLength(2);
    expect(task.calls.every((call) => call.method === "POST")).toBe(true);
    const expectedBody = JSON.stringify({ name: "sto1125", type: "Microsoft.Storage/storageAccounts" });
    expect(task.calls.every((call) => call.body === expectedBody)).toBe(true);
  });

  test("listKeys surfaces a 401 without retrying", async () => {
    const { fetch, tasks } = scriptedFetch();
    const task = script(tasks, `${ACCOUNT}/listKeys`, [() => json({ code: 401, message: "denied" }, 401)]);
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .storageAccountsListKeys({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "sto8596" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError && error.status === 401).toBe(true);
    expect(task.calls).toHaveLength(1);
  });

  test("regenerateKey retries a 504 and keeps the request body", async () => {
    const { fetch, tasks } = scriptedFetch();
    const task = script(tasks, `${ACCOUNT}/regenerateKey`, [
      () => json({ message: "gateway timeout" }, 504),
      () => json({ keys: [{ keyName: "key1", value: "rotated" }] }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.storageAccountsRegenerateKey({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto8596",
      body: { keyName: "key1" },
    });
    expect(result.keys?.[0]?.value).toBe("rotated");
    expect(task.calls[1]?.body).toBe(JSON.stringify({ keyName: "key1" }));
  });

  test("ListAccountSas survives a timeout on the first attempt", async () => {
    const { fetch, tasks } = scriptedFetch();
    const task = script(tasks, `${ACCOUNT}/ListAccountSas`, [
      () => hang(),
      () => json({ accountSasToken: "sv=2015-04-05" }),
    ]);
    const client = new OrchidClient({ fetch, timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.storageAccountsListAccountSas({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto8596",
      body: {
        signedServices: "b",
        signedResourceTypes: "s",
        signedPermission: "r",
        signedExpiry: "2017-05-24T11:42:03Z",
      },
    });
    expect(result.accountSasToken).toBe("sv=2015-04-05");
    expect(task.calls).toHaveLength(2);
  });

  test("ListServiceSas rejects malformed JSON on success", async () => {
    const { fetch, tasks } = scriptedFetch();
    script(tasks, `${ACCOUNT}/ListServiceSas`, [() => new Response("{oops", { status: 200 })]);
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.storageAccountsListServiceSas({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        accountName: "sto8596",
        body: { canonicalizedResource: "/blob/sto8596/c", signedResource: "c" },
      })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("storageAccountsDelete tolerates a 204 after a 503 retry", async () => {
    const { fetch, tasks } = scriptedFetch();
    const task = script(tasks, ACCOUNT, [
      () => json({ message: "unavailable" }, 503),
      () => new Response(null, { status: 204 }),
    ]);
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    expect(
      await client.storageAccountsDelete({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "sto8596" })
    ).toBeUndefined();
    expect(task.calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("every read endpoint rejects a malformed JSON success body", async () => {
    const endpoints = [
      (client: OrchidClient) => client.operationsList(),
      (client: OrchidClient) => client.skusList({ subscriptionId: "sub" }),
      (client: OrchidClient) => client.storageAccountsList({ subscriptionId: "sub" }),
      (client: OrchidClient) => client.usageList({ subscriptionId: "sub" }),
      (client: OrchidClient) =>
        client.storageAccountsListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" }),
      (client: OrchidClient) =>
        client.storageAccountsGetProperties({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "sto8596" }),
      (client: OrchidClient) =>
        client.storageAccountsListKeys({ subscriptionId: "sub", resourceGroupName: "rg", accountName: "sto8596" }),
    ];
    for (const call of endpoints) {
      const { fetch, tasks } = scriptedFetch();
      for (const pathname of [
        "/providers/Microsoft.Storage/operations",
        `${SUB}/providers/Microsoft.Storage/skus`,
        `${SUB}/providers/Microsoft.Storage/storageAccounts`,
        `${SUB}/providers/Microsoft.Storage/usages`,
        GROUP,
        ACCOUNT,
        `${ACCOUNT}/listKeys`,
      ]) {
        script(tasks, pathname, [() => new Response("<<garbage>>", { status: 200 })]);
      }
      const client = new OrchidClient({ fetch, maxRetries: 0 });
      const error = await call(client).catch((err: unknown) => err);
      expect(error instanceof ApiError).toBe(true);
    }
  });
});

describe("chaos dispatch: MCP handlers under outage", () => {
  test("an MCP tool retries a 503 and returns the serialized result", async () => {
    const { fetch, tasks } = scriptedFetch();
    script(tasks, ACCOUNT, [
      () => json({ message: "unavailable" }, 503),
      () => json({ name: "sto8596", location: "eastus" }),
    ]);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("storage_accounts_get_properties", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto8596",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: "sto8596", location: "eastus" }));
  });

  test("an MCP tool reports an exhausted 429 with its status", async () => {
    const { fetch, tasks } = scriptedFetch();
    script(tasks, `${ACCOUNT}/listKeys`, [() => json({ message: "quota" }, 429, { "Retry-After": "0.01" })]);
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("storage_accounts_list_keys", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      accountName: "sto8596",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("an MCP tool reports a timeout as a redacted error", async () => {
    const { fetch, tasks } = scriptedFetch();
    script(tasks, "/providers/Microsoft.Storage/operations", [() => hang()]);
    const server = createMcpServer(
      new OrchidClient({ fetch, timeoutMs: 20, maxRetries: 0, accessToken: "secret-token-value" })
    );
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Request failed");
    expect(result.content[0]?.text).not.toContain("secret-token-value");
  });

  test("every MCP tool validates input before touching the network", async () => {
    const { fetch, tasks } = scriptedFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const tool of server.listTools()) {
      const result = await server.callTool(tool.name, { unexpected: "value" });
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toContain("Invalid input");
    }
    expect(tasks.size).toBe(0);
  });
});
