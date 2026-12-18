# Extension internals

The popup and the board share one React entry point. The body data attribute selects the surface. The standalone preview uses the same components with an in-memory store and sample jobs.

- **app.tsx** connects board actions, settings, editing, import, export and capture receipts.
- **design.tsx** draws the introduction and shared UI. The SVG terrain comes from local numeric functions.
- **worker.ts** coordinates capture and reminders. Only application pages may issue commands.
- **sources.ts** derives an identity and detail URL for each supported source. Identity is recomputed for older cards, which avoids a database migration. The transaction in **model.ts** handles the final duplicate check.
- **capture.ts** reads visible hints and structured job data. The worker checks that the tab URL has not changed before saving. Visible text alone always requires review. The injected function must remain self-contained.
- **model.ts** owns state transitions, revision checks, URL normalization and backup validation.
- **storage.ts** commits each command in one IndexedDB transaction. The first schema uses a single board snapshot. Profile larger collections before splitting it into stores.

Use the extension pages for persistent data. Reloading the standalone demo restores its example records.
