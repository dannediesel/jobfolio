# Extension internals

The popup and the board share one React entry point. The body data attribute selects the surface. The standalone preview uses the same components with an in-memory store and sample jobs.

- **app.tsx** connects board actions, settings, editing, import, export and capture receipts.
- **design.tsx** draws the introduction and shared UI. The SVG terrain comes from local numeric functions.
- **worker.ts** coordinates capture and reminders. Only application pages may issue commands.
- **capture.ts** parses the selected page's structured job data. The injected function must remain self-contained.
- **model.ts** owns state transitions, revision checks, URL normalization and backup validation.
- **storage.ts** commits each command in one IndexedDB transaction. The first schema uses a single board snapshot. Profile larger collections before splitting it into stores.

Use the extension pages for persistent data. Reloading the standalone demo restores its example records.
