/**
 * Shared test helper: the smallest valid input accepted by a generated tool.
 *
 * The tool catalogue is generated from the route table, so a test that wants to
 * drive every handler has to build its input from the schema shape instead of
 * spelling each operation out. Body-bearing operations get a body their strict
 * schema actually accepts.
 */

/** The declared fields of a strict Zod object schema. */
export function shapeOf(schema: unknown): Record<string, unknown> {
  return (schema as { shape: Record<string, unknown> }).shape;
}

/** The smallest input a generated tool accepts, derived from its schema shape. */
export function minimalInput(name: string, schema: unknown): Record<string, unknown> {
  const contact = { nameFirst: "Ada", nameLast: "Lovelace", email: "ada@example.test", phone: "+1 555 0100" };
  const bodies: Record<string, unknown> = {
    certificate_create: { csr: "csr", productType: "DV_SSL", period: 1, contact },
    certificate_validate: { csr: "csr", productType: "DV_SSL", period: 1, contact },
    certificate_reissue: { csr: "csr" },
    certificate_renew: { csr: "csr" },
    certificate_revoke: { reason: "KEY_COMPROMISE" },
  };
  const ids: Record<string, unknown> = {
    certificateId: "cert-1",
    customerId: "cust-1",
    emailId: "mail-1",
    emailAddress: "ada@example.test",
    domain: "example.test",
    entitlementId: "ent-1",
    callbackUrl: "https://hook.example.test/cb",
  };
  const input: Record<string, unknown> = {};
  for (const key of Object.keys(shapeOf(schema))) {
    input[key] = key === "body" ? bodies[name] : ids[key];
  }
  return input;
}
