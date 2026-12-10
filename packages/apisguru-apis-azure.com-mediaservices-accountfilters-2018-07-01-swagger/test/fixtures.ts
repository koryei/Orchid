import type {
  AccountFilter,
  AccountFilterCollection,
  ODataError,
} from "../src/client";

export const SUB_ID = "00000000-0000-0000-0000-000000000000";
export const RG = "contoso";
export const ACCOUNT_NAME = "contosomedia";
export const FILTER_NAME = "accountFilterWithTimeWindowAndTrack";
export const API_VERSION = "2018-07-01";

export const ACCOUNT_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Media/mediaServices/${ACCOUNT_NAME}/accountFilters`;
export const FILTER_PATH = `${ACCOUNT_PATH}/${FILTER_NAME}`;

export const TRACKS = [
  {
    trackSelections: [
      { operation: "Equal" as const, property: "Type" as const, value: "Audio" },
      { operation: "NotEqual" as const, property: "Language" as const, value: "en" },
      { operation: "NotEqual" as const, property: "FourCC" as const, value: "EC-3" },
    ],
  },
  {
    trackSelections: [
      { operation: "Equal" as const, property: "Type" as const, value: "Video" },
      { operation: "Equal" as const, property: "Bitrate" as const, value: "3000000-5000000" },
    ],
  },
];

export const FILTER: AccountFilter = {
  id: FILTER_PATH,
  name: FILTER_NAME,
  properties: {
    firstQuality: { bitrate: 128000 },
    presentationTimeRange: {
      endTimestamp: 170000000,
      forceEndTimestamp: false,
      liveBackoffDuration: 0,
      presentationWindowDuration: 900000000000,
      startTimestamp: 0,
      timescale: 10000000,
    },
    tracks: TRACKS,
  },
  type: "Microsoft.Media/mediaservices/accountFilters",
};

export const FILTERS: AccountFilterCollection = { value: [FILTER] };

export const FILTERS_PAGED: AccountFilterCollection = {
  "@odata.nextLink": "https://management.azure.com/next-page",
  value: [FILTER],
};

export const UPDATE_BODY: AccountFilter = {
  name: FILTER_NAME,
  properties: {
    tracks: [
      {
        trackSelections: [{ operation: "Equal", property: "Type", value: "Video" }],
      },
    ],
  },
};

export const CREATE_BODY: AccountFilter = {
  name: "newAccountFilter",
  properties: {
    firstQuality: { bitrate: 128000 },
    tracks: TRACKS,
  },
};

export const ODATA_ERROR: ODataError = {
  code: "NotFound",
  message: "The resource was not found.",
  target: "accountFilters",
};

export const ACCOUNT_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RG,
  accountName: ACCOUNT_NAME,
} as const;

export const FILTER_PARAMS = { ...ACCOUNT_PARAMS, filterName: FILTER_NAME } as const;
