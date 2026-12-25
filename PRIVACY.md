# Privacy

Tabphase keeps applications, links, notes, activity and preferences in IndexedDB under the extension origin, separately for each browser profile. It has no application server, analytics or user account.

Clicking the toolbar button grants temporary access to the selected tab. A packaged script reads the tab URL, first visible heading, bounded JSON-LD metadata and selected job details such as employer, location, employment type, work arrangement and deadline. It may read the page title on a recognized recruitment site. A company image that the page has already loaded and that the browser permits reading can be copied to a 48 × 48 PNG. Tabphase makes no separate logo request. A monogram is used if the image is unavailable. You can remove a captured image in the job editor.

The script also checks visible headings and status messages for common Swedish and English submission confirmations. The check returns a yes or no signal and ignores form controls. A matching source ID, listing URL or a unique company and role can preselect a saved job. The user confirms any status change. Tabphase does not monitor submissions in the background or store the confirmation page URL as a listing when it recognizes a receipt. Tabphase never stores a raw HTML snapshot. Check saved URLs and avoid adding private tokens to notes. Opening an original listing visits the external site.

The alarms permission supports scheduled checks. Notifications require a separate opt-in. The notification is generic and excludes employer names. If no time is supplied, reminders use 09:00 in the browser's local time zone. Sleeping devices can delay delivery.

Archiving hides a record. Deleting removes it from the active database. Exported JSON contains readable personal information and is outside the extension's control. Keep backups private. Export before uninstalling or moving profiles.

The offline preview uses temporary example data and has no access to the extension database.
