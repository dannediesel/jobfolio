# Privacy

Tabphase keeps applications, links, notes, activity and preferences in IndexedDB under the extension origin, separately for each browser profile. It has no application server, analytics or user account.

Clicking the toolbar button grants temporary access to the selected tab. A packaged script reads the tab URL, first visible heading, bounded JSON-LD metadata and selected job details such as employer, location, employment type, work arrangement and deadline. It may read the page title on a recognized recruitment site. A company image that the page has already loaded and that the browser permits reading can be copied to a 48 × 48 PNG. Tabphase makes no separate logo request. A monogram is used if the image is unavailable. You can remove a captured image in the job editor.

The script also checks visible headings and status messages for common Swedish and English submission confirmations. The check returns a yes or no signal and ignores form controls. A matching source ID, listing URL or a unique company and role can preselect a saved job. The user confirms any status change. Tabphase does not monitor submissions in the background or store the confirmation page URL as a listing when it recognizes a receipt. Tabphase never stores a raw HTML snapshot. Check saved URLs and avoid adding private tokens to notes. Opening an original listing visits the external site.

The alarms permission supports scheduled checks. Notifications require a separate opt-in. The notification is generic and excludes employer names. If no time is supplied, reminders use 09:00 in the browser's local time zone. Sleeping devices can delay delivery.

Archiving hides a record. Deleting removes it from the active database. Exported JSON contains readable personal information and is outside the extension's control. Keep backups private. Export before uninstalling or moving profiles.

The offline preview uses temporary example data and has no access to the extension database.

## Job discovery in 0.4.1
Opening Find jobs with a saved CV, choosing a CV, refreshing or changing a filter starts an online search. The extension requests listings from https://jobsearch.api.jobtechdev.se/search using four fixed filters (recent, IT, part-time and student) for the selected area. The service receives standard connection metadata including the IP address and the requested filters. Requests omit credentials and referrers. No CV text, filename, extracted skills, profile, saved jobs or employer preferences are sent. Internet is required to fetch new ads. Local analysis uses the bundled model and a keyword shortlist. Remote searches request the workplace code for remote work. Tabphase checks that code and looks for supporting wording and contradictory text on the device. Source coverage and ranking are limited. Selecting View listing opens an external Platsbanken page.

Search results and the loaded CV stay in memory while switching dashboard tabs. Clear removes the current search from the view. If a local CV was saved, use Delete saved CV to remove the stored copy. Saving a job adds its basic public metadata to the board. No CV text is copied to the board.

## Single-ad comparison
When you click Compare this listing, Tabphase takes the current selection or up to 20,000 characters of visible text from the main job article. It hands that text to the comparison tab via extension session storage. The entry is removed on receipt. Unread entries may remain until the browser session ends. Review the text and remove unrelated details. Paste the ad manually if the page cannot be read. The usual save-on-click behavior of the toolbar still applies.

The CV and matching results are processed on the device. Save CV locally stores extracted text, not the original PDF, in this browser profile's extension local storage until deleted. This text is not encrypted separately. Local CV text is excluded from Tabphase board backups. Remember to close other open comparison tabs after deleting it. The bundled E5 model runs in a short-lived worker. No accounts, telemetry, external AI requests or separate model installation.
