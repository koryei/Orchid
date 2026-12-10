Build-url guard note: OrchidClient.buildUrl concatenates the configured base URL with
the endpoint path, so a caller supplied path can never change the request origin. It
also rejects any non HTTP(S) protocol before a request is issued.
