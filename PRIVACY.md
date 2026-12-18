# Privacy

Jobfolio keeps applications, links, notes, activity and preferences in IndexedDB under the extension origin, separately for each browser profile. It has no application server, analytics or user account.

Clicking the toolbar button grants temporary access to the selected tab. A packaged script reads its URL, first heading and bounded JSON-LD metadata. It skips application form fields. Jobfolio never stores a raw HTML snapshot. Check saved URLs and avoid adding private tokens to notes. Opening an original listing visits the external site.

The alarms permission supports scheduled checks. Notifications require a separate opt-in. The notification is generic and excludes employer names. If no time is supplied, reminders use 09:00 in the browser's local time zone. Sleeping devices can delay delivery.

Archiving hides a record. Deleting removes it from the active database. Exported JSON contains readable personal information and is outside the extension's control. Keep backups private. Export before uninstalling or moving profiles.

The offline preview uses temporary example data and has no access to the extension database.
