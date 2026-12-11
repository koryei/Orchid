import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type ClientOptions } from "../src/client";
import { attempt, chaosServer, jsonStep, sleep, type ChaosServer, type Step } from "./support/chaos";

let server: ChaosServer | undefined;

function start(plan: (path: string, call: number) => Step): ChaosServer {
  server = chaosServer(plan);
  return server;
}

afterEach(() => {
  server?.stop();
  server = undefined;
});

function clientFor(target: ChaosServer, options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ baseUrl: target.url, baseDelayMs: 1, ...options });
}

/** 401 on the first hit of every path, then success carrying the path. */
function unauthorizedOnce(path: string, call: number): Step {
  return call === 1 ? jsonStep({ message: "token expired" }, 401) : jsonStep({ path });
}

describe("OAuth refresh race", () => {
  test("refreshes a single token for concurrent 401 responses", async () => {
    const target = start((path, call) => (call === 1 ? { ...jsonStep({}, 401), delayMs: 15 } : jsonStep({ path })));
    let refreshes = 0;
    const client = clientFor(target, {
      onUnauthorized: async () => {
        refreshes += 1;
        await sleep(20);
        return "fresh-token";
      },
    });
    const results = await Promise.all([
      client.getCompany({ shortName: "acme" }),
      client.getArea({ shortName: "acme", areaID: "a1" }),
      client.getBranch({ shortName: "acme", branchID: "b1" }),
      client.getCounty({ shortName: "acme", countyID: "c1" }),
      client.getProperty({ shortName: "acme", propertyID: "p1" }),
    ]);
    expect(refreshes).toBe(1);
    expect(results).toHaveLength(5);
    expect(results.every((entry) => entry !== undefined)).toBe(true);
  });

  test("replays the request with the refreshed bearer token", async () => {
    const target = start(unauthorizedOnce);
    const client = clientFor(target, { onUnauthorized: () => "fresh-2" });
    await expect(client.getCompany({ shortName: "acme" })).resolves.toEqual({ path: "/v2/tier2/acme/company" });
    expect(target.log).toHaveLength(2);
    expect(target.log[0]?.headers["authorization"]).toBeUndefined();
    expect(target.log[1]?.headers["authorization"]).toBe("Bearer fresh-2");
  });

  test("replays a POST body and method after refreshing", async () => {
    const target = start(unauthorizedOnce);
    const client = clientFor(target, { onUnauthorized: () => "fresh-2" });
    const booked = await client.makeViewingBooking(
      {
        shortName: "acme",
        forename: "Ada",
        surname: "Lovelace",
        mobilePhone: "0123456789",
        emailAddress: "ada@example.test",
        propertyIDsToView: ["p1"],
      },
      { Start: "a", End: "b", StaffName: "Staff", StaffID: "s1" }
    );
    expect(booked).toEqual({ path: "/v2/tier2/acme/viewing/bookings" } as unknown as boolean);
    expect(target.log.map((entry) => entry.method)).toEqual(["POST", "POST"]);
    expect(target.log[1]?.body).toBe(target.log[0]?.body);
  });

  test("a failing refresh rejects every waiting caller", async () => {
    const target = start((_path, call) => (call === 1 ? jsonStep({}, 401) : jsonStep({ ok: true })));
    const client = clientFor(target, {
      onUnauthorized: async () => {
        await sleep(10);
        throw new Error("refresh denied");
      },
    });
    const failures = await Promise.all([
      attempt(client.getCompany({ shortName: "acme" })),
      attempt(client.getStaffMember({ shortName: "acme", applicationStaffID: "s1" })),
      attempt(client.listStaff({ shortName: "acme", offset: 0, count: 5 })),
    ]);
    expect(failures.map((error) => error.message)).toEqual([
      "refresh denied",
      "refresh denied",
      "refresh denied",
    ]);
  });

  test("a rejected refresh is retried by the next call instead of being cached", async () => {
    const target = start((_path, call) => (call <= 2 ? jsonStep({}, 401) : jsonStep({ ok: true })));
    let refreshes = 0;
    const client = clientFor(target, {
      onUnauthorized: () => {
        refreshes += 1;
        if (refreshes === 1) {
          throw new Error("transient refresh failure");
        }
        return "fresh-3";
      },
    });
    await attempt(client.getCompany({ shortName: "acme" }));
    await expect(client.getCompany({ shortName: "acme" })).resolves.toEqual({ ok: true });
    expect(refreshes).toBe(2);
  });

  test("does not refresh when no handler is configured", async () => {
    const target = start(() => jsonStep({ message: "bad key" }, 401));
    const error = await attempt(clientFor(target).getCompany({ shortName: "acme" }));
    expect(error instanceof ApiError ? error.status : 0).toBe(401);
    expect(target.pathCount("/v2/tier2/acme/company")).toBe(1);
  });

  test("does not refresh on 403 forbidden", async () => {
    const target = start(() => jsonStep({ message: "forbidden" }, 403));
    let refreshes = 0;
    const error = await attempt(
      clientFor(target, {
        onUnauthorized: () => {
          refreshes += 1;
          return "fresh";
        },
      }).getCompany({ shortName: "acme" })
    );
    expect(error instanceof ApiError ? error.status : 0).toBe(403);
    expect(refreshes).toBe(0);
  });

  test("stops after maxAuthRetries refreshes and raises the 401", async () => {
    const target = start(() => jsonStep({ message: "still expired" }, 401));
    let refreshes = 0;
    const error = await attempt(
      clientFor(target, {
        maxAuthRetries: 2,
        onUnauthorized: () => {
          refreshes += 1;
          return `token-${refreshes}`;
        },
      }).getCompany({ shortName: "acme" })
    );
    expect(refreshes).toBe(2);
    expect(error instanceof ApiError ? error.status : 0).toBe(401);
    expect(target.pathCount("/v2/tier2/acme/company")).toBe(3);
  });

  test("an undefined refresh result raises the original 401", async () => {
    const target = start(() => jsonStep({ message: "no session" }, 401));
    const error = await attempt(
      clientFor(target, { onUnauthorized: () => undefined }).getCompany({ shortName: "acme" })
    );
    expect(error instanceof ApiError ? error.status : 0).toBe(401);
    expect(target.pathCount("/v2/tier2/acme/company")).toBe(1);
  });

  test("never leaks the refreshed token into an error message", async () => {
    const target = start((_path, call) => (call === 1 ? jsonStep({}, 401) : jsonStep({}, 500)));
    const error = await attempt(
      clientFor(target, { onUnauthorized: () => "super-secret-refresh" }).getCompany({ shortName: "acme" })
    );
    expect(error.message).not.toContain("super-secret-refresh");
  });

  test("rejects a refreshed token containing CRLF", async () => {
    const target = start(() => jsonStep({}, 401));
    const error = await attempt(
      clientFor(target, { onUnauthorized: () => "bad\r\nX-Injected: 1" }).getCompany({ shortName: "acme" })
    );
    expect(error.message).toContain("CRLF");
  });

  test("serialises refreshes across sequential 401 bursts", async () => {
    const target = start((path, call) => (call % 2 === 1 ? jsonStep({}, 401) : jsonStep({ path })));
    let refreshes = 0;
    const client = clientFor(target, {
      onUnauthorized: async () => {
        refreshes += 1;
        await sleep(5);
        return `token-${refreshes}`;
      },
    });
    await client.getCompany({ shortName: "acme" });
    await client.getCompany({ shortName: "acme" });
    expect(refreshes).toBe(2);
    expect(target.pathCount("/v2/tier2/acme/company")).toBe(4);
  });
});
