/** A compressed slice of the endpoint table. */
export interface EndpointPart {
  /** Comma separated dictionary of unique path segments. */
  segments: string;
  /** Comma separated dictionary of unique operationId words. */
  words: string;
  /** One line per operation: sharedSegments,newSegmentIds,methodLetter,sharedWords,newWordIds. */
  rows: string;
}
