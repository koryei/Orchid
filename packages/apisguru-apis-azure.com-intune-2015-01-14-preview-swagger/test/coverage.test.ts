import { describe, expect, test } from "bun:test";
import { IntuneClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";

interface Recorded {
  method: string;
  url: URL;
  body: string | undefined;
}

function recorder(handler: () => Response = () => json({ value: [] })): { calls: Recorded[]; fetch: FetchLike } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      method: init?.method ?? "GET",
      url: new URL(String(input)),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler();
  };
  return { calls, fetch: fetchImpl };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("coverage: query families per operation", () => {
  test("select reads only send api-version and $select", async () => {
    const { calls, fetch } = recorder();
    const client = new IntuneClient({ fetch });
    await client.getFlaggedUserByName("tenant", "user", { select: "id" });
    const url = calls[0]?.url;
    expect(url?.pathname).toBe("/providers/Microsoft.Intune/locations/tenant/flaggedUsers/user");
    expect(url?.searchParams.get("$select")).toBe("id");
    expect(url?.searchParams.has("$filter")).toBe(false);
    expect(url?.searchParams.has("$top")).toBe(false);
  });

  test("list reads send api-version, $filter, $top and $select", async () => {
    const { calls, fetch } = recorder();
    const client = new IntuneClient({ fetch });
    await client.getFlaggedEnrolledApps("tenant", "user", { filter: "platform eq 'ios'", top: 3, select: "name" });
    const url = calls[0]?.url;
    expect(url?.pathname).toBe(
      "/providers/Microsoft.Intune/locations/tenant/flaggedUsers/user/flaggedEnrolledApps"
    );
    expect(url?.searchParams.get("$filter")).toBe("platform eq 'ios'");
    expect(url?.searchParams.get("$top")).toBe("3");
    expect(url?.searchParams.get("$select")).toBe("name");
  });

  test("version-only reads send nothing but api-version", async () => {
    const { calls, fetch } = recorder();
    const client = new IntuneClient({ fetch });
    await client.getStatuses("tenant", { apiVersion: "override" });
    const url = calls[0]?.url;
    expect(url?.pathname).toBe("/providers/Microsoft.Intune/locations/tenant/statuses/default");
    expect([...(url?.searchParams.keys() ?? [])]).toEqual(["api-version"]);
    expect(url?.searchParams.get("api-version")).toBe("override");
  });
});

describe("coverage: write operations", () => {
  test("iosAddGroup sends a PUT with the group id and JSON body", async () => {
    const { calls, fetch } = recorder(() => json({ id: "g1" }));
    const client = new IntuneClient({ fetch });
    await client.iosAddGroup("tenant", "policy", "group-1", { properties: { url: "https://graph/group-1" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(
      "/providers/Microsoft.Intune/locations/tenant/iosPolicies/policy/groups/group-1"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { url: "https://graph/group-1" } });
  });

  test("group deletes send DELETE without a body", async () => {
    const { calls, fetch } = recorder(() => new Response(null, { status: 204 }));
    const client = new IntuneClient({ fetch });
    await client.androidDeleteGroup("tenant", "policy", "group-1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(
      "/providers/Microsoft.Intune/locations/tenant/androidPolicies/policy/groups/group-1"
    );
  });

  test("device operations target the user device paths", async () => {
    const { calls, fetch } = recorder(() => json({ value: [] }));
    const client = new IntuneClient({ fetch });
    await client.getUserDevices("tenant", "user");
    await client.getUserDeviceByName("tenant", "user", "device-1", { select: "id" });
    await client.wipeUserDevice("tenant", "user", "device-1");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      "GET /providers/Microsoft.Intune/locations/tenant/users/user/devices",
      "GET /providers/Microsoft.Intune/locations/tenant/users/user/devices/device-1",
      "POST /providers/Microsoft.Intune/locations/tenant/users/user/devices/device-1/wipe",
    ]);
    expect(calls[1]?.url.searchParams.get("$select")).toBe("id");
  });

  test("operation results are read as a tenant collection", async () => {
    const { calls, fetch } = recorder();
    const client = new IntuneClient({ fetch });
    await client.getOperationResults("tenant", { top: 1 });
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Intune/locations/tenant/operationResults");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("1");
  });
});

describe("coverage: path templates", () => {
  test("every endpoint template starts at the Intune provider root", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/providers/Microsoft.Intune/locations")).toBe(true);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
    }
  });

  test("placeholders are filled once and URI encoded", async () => {
    const { calls, fetch } = recorder();
    const client = new IntuneClient({ fetch });
    await client.getFlaggedEnrolledApps("host name", "user/one");
    expect(calls[0]?.url.pathname).toBe(
      "/providers/Microsoft.Intune/locations/host%20name/flaggedUsers/user%2Fone/flaggedEnrolledApps"
    );
  });

  test("missing path parameters are refused before any request", () => {
    const { calls, fetch } = recorder();
    const client = new IntuneClient({ fetch });
    expect(() => client.getUserDeviceByName("tenant", "user", "")).toThrow("non-empty string");
    expect(calls).toHaveLength(0);
  });
});
