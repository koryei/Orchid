/**
 * Request bodies for the Azure Resource Manager tag-update operations.
 */

/** Patch payload carrying resource tags. */
export interface TagsObject {
  /** Resource tags. */
  readonly tags?: Record<string, string>;
}

/**
 * Normalize a {@link TagsObject} into a JSON-serializable patch body.
 *
 * `undefined` tags are dropped so the wire payload only carries what the
 * caller explicitly provided.
 */
export function toTagsPatch(body: TagsObject): Record<string, unknown> {
  return body.tags === undefined ? {} : { tags: { ...body.tags } };
}
