  const call: SdkCall = <K extends OperationId>(
    operationId: K,
    options: TypedCallOptions<K>
  ): Promise<SdkResponse> => dispatch(operationId, options as unknown as CallOptions);
