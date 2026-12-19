# P1 — Merchant click aggregate readout

Problem: GA4 excludes /go/; absent GA4 events cannot certify zero merchant clicks.
The existing Cloudflare read-only monitor can query its already-authenticated
account without exporting credentials or creating another scheduled automation.

The monitor sends a fixed Analytics Engine SQL SELECT in the GET query parameter.
It reads merchant-level `SUM(_sample_interval)` from `offerte4zampe_outbound`
over a rolling seven-day window ending at the current second in UTC.

[Cloudflare Analytics Engine SQL API](https://developers.cloudflare.com/api/resources/analytics_engine/subresources/sql/methods/get/)

No IP, visitor identifiers, product/offer/page fields or prices are queried. Output
is a sampled estimate of consented tracked redirects, not unique visitors, all
clicks, sales or commissions. Worker consent/DNT/GPC/prefetch filtering is unchanged.
HTTP failures, absent dataset, malformed/overlarge results and insufficient access
remain unknown. Successful empty results produce no_rows without a zero total.
More than 100 merchant groups produces `outbound_unavailable`.

Public Actions logs contain only the outbound status. Merchant names, estimates,
and export windows are available to callers of `outboundMetrics` in a private
environment with access to the project. The Actions job uploads no analytics export.

Uses existing CLOUDFLARE_MCP_TOKEN only after existing whoami/account validation.
If it lacks Account Analytics read access, report not_authorized; do not broaden
permissions, create tokens or modify secrets. The readout has no local credentials;
actual access/data remain unverified until a permitted runner executes it.

No new workflow/schedule, production Worker, catalog, redirect, tracking, Amazon,
newsletter or account settings change. A missing aggregate warns independently of
Worker health. Existing production deployment protections remain unchanged.

The agent suite covers the fixed GET query, response validation, account scope, and
the projection used to publish the outbound status. Live validation requires a
read-only monitor run with the account's existing credential. Revert the PR to
roll back the added read.
