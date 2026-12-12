/** Build a ranking request body, omitting an absent criteria object. */
export function rankInput(input: Record<string, unknown>): Record<string, unknown> {
  const criteria = input["ranking_criteria"];
  const body: Record<string, unknown> = { listing_ids: input["listing_ids"] };
  if (criteria !== undefined) {
    body["ranking_criteria"] = criteria;
  }
  return body;
}
