import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";

const SUB = "00000000-0000-0000-0000-000000000000";
const BASE = "/subscriptions";
const ORDERS = "/providers/Microsoft.CertificateRegistration/certificateOrders";
const GROUP = `${BASE}/${SUB}/resourceGroups/rg${ORDERS}`;
const ORDER = `${GROUP}/order1`;
const CERT = `${ORDER}/certificates/cert1`;
const NAMED = `${GROUP}/named1`;

interface Recorded {
  method: string;
  pathname: string;
}

function recorder(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ method: init?.method ?? "GET", pathname: url.pathname });
    return new Response(JSON.stringify({ value: [], html: "<div/>" }), { status: 200 });
  };
  return { fetch: fetchImpl, calls };
}

describe("every operation maps to its OpenAPI method and path", () => {
  test("read and write operations of the order resource", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await client.list(SUB);
    await client.listByResourceGroup("rg", SUB);
    await client.get("rg", "order1", SUB);
    await client.delete("rg", "order1", SUB);
    await client.listCertificates("rg", "order1", SUB);
    expect(calls).toEqual([
      { method: "GET", pathname: `${BASE}/${SUB}${ORDERS}` },
      { method: "GET", pathname: GROUP },
      { method: "GET", pathname: ORDER },
      { method: "DELETE", pathname: ORDER },
      { method: "GET", pathname: `${ORDER}/certificates` },
    ]);
  });

  test("certificate operations use the nested certificate path", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    const resource = { location: "westus" };
    await client.getCertificate("rg", "order1", "cert1", SUB);
    await client.deleteCertificate("rg", "order1", "cert1", SUB);
    await client.createOrUpdateCertificate("rg", "order1", "cert1", SUB, resource);
    await client.updateCertificate("rg", "order1", "cert1", SUB, { properties: {} });
    expect(calls).toEqual([
      { method: "GET", pathname: CERT },
      { method: "DELETE", pathname: CERT },
      { method: "PUT", pathname: CERT },
      { method: "PATCH", pathname: CERT },
    ]);
  });

  test("action style operations append their suffix", async () => {
    const { fetch, calls } = recorder();
    const client = new OrchidClient({ fetch });
    await client.validatePurchaseInformation(SUB, { location: "westus" });
    await client.reissue("rg", "order1", SUB, {});
    await client.renew("rg", "order1", SUB, {});
    await client.resendEmail("rg", "order1", SUB);
    await client.resendRequestEmails("rg", "order1", SUB, { name: "a@b.test" });
    await client.retrieveSiteSeal("rg", "order1", SUB, { lightTheme: true });
    await client.verifyDomainOwnership("rg", "order1", SUB);
    await client.retrieveCertificateActions("rg", "named1", SUB);
    await client.retrieveCertificateEmailHistory("rg", "named1", SUB);
    expect(calls).toEqual([
      {
        method: "POST",
        pathname: `${BASE}/${SUB}/providers/Microsoft.CertificateRegistration/validateCertificateRegistrationInformation`,
      },
      { method: "POST", pathname: `${ORDER}/reissue` },
      { method: "POST", pathname: `${ORDER}/renew` },
      { method: "POST", pathname: `${ORDER}/resendEmail` },
      { method: "POST", pathname: `${ORDER}/resendRequestEmails` },
      { method: "POST", pathname: `${ORDER}/retrieveSiteSeal` },
      { method: "POST", pathname: `${ORDER}/verifyDomainOwnership` },
      { method: "POST", pathname: `${NAMED}/retrieveCertificateActions` },
      { method: "POST", pathname: `${NAMED}/retrieveEmailHistory` },
    ]);
  });

  test("the manifest lists every operation once with a unique key", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId === `${entry.method} ${entry.path}`)).toBe(
      true
    );
  });

  test("an unknown operation index is rejected", async () => {
    const { fetch } = recorder();
    const client = new OrchidClient({ fetch });
    await expect(client.call(99, [])).rejects.toThrow("Unknown operation index");
  });
});
