import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";

interface Recorded {
  url: string;
  method: string;
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET" });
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

describe("long-running operations", () => {
  test("polls while the operation is in progress and returns the final payload", async () => {
    let pollCalls = 0;
    const { fetch } = recordingFetch((url) => {
      if (url.pathname === "/async/1") {
        pollCalls += 1;
        return pollCalls < 3
          ? json({ status: "InProgress" }, 200)
          : json({ status: "Succeeded", properties: { provisioningState: "Succeeded" } });
      }
      return json({ name: "filterName", location: "West US" });
    });
    const client = new OrchidClient({ fetch, pollDelayMs: 0 });
    const created = await client.createOrUpdateRouteFilter({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
      body: { location: "West US" },
    });
    expect(created.name).toBe("filterName");

    const polled = await client.pollAsyncOperation("https://management.azure.com/async/1");
    expect(polled).toEqual({ status: "Succeeded", properties: { provisioningState: "Succeeded" } });
    expect(pollCalls).toBe(3);
  });

  test("delete follows an Azure-AsyncOperation header to completion", async () => {
    const { fetch, calls } = recordingFetch((url) => {
      if (url.pathname === "/async/delete") {
        return json({ status: "Succeeded", properties: { provisioningState: "Succeeded" } });
      }
      return new Response(null, {
        status: 202,
        headers: { "Azure-AsyncOperation": "https://management.azure.com/async/delete" },
      });
    });
    const client = new OrchidClient({ fetch, pollDelayMs: 0 });
    await client.deleteRouteFilter({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeFilterName: "filterName",
    });
    expect(calls.map((call) => call.url)).toEqual([
      "https://management.azure.com/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeFilters/filterName?api-version=2018-11-01",
      "https://management.azure.com/async/delete",
    ]);
  });

  test("rejects a failed long-running operation with ApiError", async () => {
    const { fetch } = recordingFetch(() => json({ status: "Failed" }, 200));
    const client = new OrchidClient({ fetch, pollDelayMs: 0, maxPollAttempts: 3 });
    const error = await client.pollAsyncOperation("https://management.azure.com/async/2").catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Failed");
    }
  });

  test("blocks polling of cross-origin status URLs", async () => {
    const { fetch } = recordingFetch(() => json({ status: "Succeeded" }));
    const client = new OrchidClient({ fetch, pollDelayMs: 0 });
    await expect(client.pollAsyncOperation("https://evil.test/async/3")).rejects.toThrow(
      "Poll URL origin mismatch"
    );
  });

  test("gives up after maxPollAttempts", async () => {
    const { fetch } = recordingFetch(() => json({ status: "Accepted" }, 202));
    const client = new OrchidClient({ fetch, pollDelayMs: 0, maxPollAttempts: 2 });
    await expect(client.pollAsyncOperation("https://management.azure.com/async/4")).rejects.toThrow(
      "Long-running operation timed out"
    );
  });

  test("follows Location headers when the status payload is empty", async () => {
    const { fetch, calls } = recordingFetch((url) => {
      if (url.pathname === "/async/5") {
        return new Response(null, {
          status: 200,
          headers: { Location: "https://management.azure.com/async/6" },
        });
      }
      return json({ status: "Succeeded", id: "done" });
    });
    const client = new OrchidClient({ fetch, pollDelayMs: 0 });
    const result = await client.pollAsyncOperation("https://management.azure.com/async/5");
    expect(result).toEqual({ status: "Succeeded", id: "done" });
    expect(calls.map((call) => call.url)).toEqual([
      "https://management.azure.com/async/5",
      "https://management.azure.com/async/6",
    ]);
  });
});
