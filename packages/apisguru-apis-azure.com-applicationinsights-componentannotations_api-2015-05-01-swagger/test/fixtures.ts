import type { Annotation, AnnotationsListResult } from "../src/client";

export const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
export const RESOURCE_GROUP = "my-resource-group";
export const RESOURCE_NAME = "my-component";
export const ANNOTATION_ID = "444e2c08-274a-4bbb-a89e-d77bb720f44a";
export const START = "2018-02-05T00:30:00.000Z";
export const END = "2018-02-06T00:33:00.000Z";

export const ANNOTATIONS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/Annotations";
export const ANNOTATION_TEMPLATE = `${ANNOTATIONS_TEMPLATE}/{annotationId}`;

export const ANNOTATIONS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Insights/components/${RESOURCE_NAME}/Annotations`;
export const ANNOTATION_PATH = `${ANNOTATIONS_PATH}/${ANNOTATION_ID}`;

export const ANNOTATION: Annotation = {
  AnnotationName: "TestAnnotation",
  Category: "Text",
  EventTime: "2018-01-31T13:41:38.657+00:00",
  Id: ANNOTATION_ID,
  Properties: '{"Comments":"Testing","Label":"Success"}',
};

export const ANNOTATION_LIST: AnnotationsListResult = {
  value: [
    ANNOTATION,
    {
      AnnotationName: "InsightsPortal-20180126-1",
      Category: "Deployment",
      EventTime: "2018-01-29T20:30:31+00:00",
      Id: "4de4524f-fca5-44a8-b7e6-a67d5107796e",
      Properties: '{"ReleaseName":"InsightsPortal-20180126-1"}',
    },
  ],
};

export const CREATED_ANNOTATIONS: readonly Annotation[] = [ANNOTATION];

export const COMPONENT = { resourceGroupName: RESOURCE_GROUP, resourceName: RESOURCE_NAME } as const;
export const ANNOTATION_PARAMS = { ...COMPONENT, annotationId: ANNOTATION_ID } as const;
export const RANGE = { start: START, end: END } as const;
