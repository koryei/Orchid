/** Data format for the response. */
export type AltFormat = "json";

/** Guests that should receive notification e-mails. */
export type SendUpdates = "all" | "externalOnly" | "none";

/** Event type filter accepted by the events list/watch operations. */
export type EventType = "default" | "focusTime" | "outOfOffice" | "workingLocation";

/** Sort order accepted by the events list/watch operations. */
export type EventOrderBy = "startTime" | "updated";

/** Minimum access role accepted by the calendar list operations. */
export type MinAccessRole = "freeBusyReader" | "owner" | "reader" | "writer";
