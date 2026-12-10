
/** The result of creating an item. */
export interface CreateItemResponse {
  readonly itemId?: string;
  readonly questionId?: readonly string[];
}

/** A single response from an update. */
export interface UpdateReply {
  readonly createItem?: CreateItemResponse;
}
