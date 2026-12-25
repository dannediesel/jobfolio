<p align="center"><img width="74" height="74" src="./tabphase.svg" alt="Tabphase logo"></p>
<h1 align="center">Tabphase</h1>
<p align="center">Your entire job search, in one place.</p>
<p align="center">A local job application tracker for Chrome and Edge. Built with React, TypeScript, Manifest V3 and IndexedDB.</p>

## Work in progress

This is where I'm currently working on the next version of Tabphase.

After building the initial application tracker, I started thinking about how I could make the actual job search a little easier as well. That led me to experiment with running an AI model locally in the browser and matching job listings against my CV.

### What's new compared to main

- Local AI-powered CV matching.
- PDF import and CV analysis.
- Job discovery through Platsbanken.
- Filtering of remote jobs.

### What I'm working towards

- Personalised job recommendations.
- Custom search preferences and interests.
- Support for more job sources.
- Improving recommendations based on user feedback.

Once everything is working as intended, I'll merge these changes into [main](https://github.com/dannediesel/tabphase/tree/main).

## Try it

Tabphase is an early development build. A new installation starts empty. If you already use Jobfolio, export a board backup first and rebuild/reload the same unpacked extension directory rather than installing a second copy. The standalone preview uses fictional jobs and resets on reload.

With Node.js 24 and npm installed, run

```sh
npm ci
npm run check
```

Open `preview/Tabphase.html` to try the onboarding, popup simulation and dashboard without installing anything. Choose **Try extension** and use **Try a scenario** to simulate another link to the same job, incomplete fields or an application receipt.

To use the real extension, visit `chrome://extensions` or `edge://extensions`, enable developer mode and choose **Load unpacked**. Select the generated `dist` directory. Pin the Tabphase icon.

## Local matching assets

The first build with CV matching downloads the pinned multilingual E5 model from Hugging Face (about 135 MB) and verifies all four files against [the recorded hashes](legal/model-source.txt). Later builds reuse the verified local cache. The unpacked extension includes the model, so end users need no separate download, API key or account.

## A day with Tabphase

1. Open a job listing and click Tabphase. A single clearly identified JobPosting can be saved immediately. On pages with incomplete data, review the draft first.
2. Open the dashboard with **Alt + Shift + J** or the extension options page. Add an unsolicited application with just an employer name.
3. Use the stage menu or drag a card on the board. Tabphase suggests a next step in the current language. Type your own to override it, or choose **Reset suggestion** to follow the stage again.
4. After applying, click Tabphase on the confirmation page. When it recognizes a Swedish or English confirmation, check the selected job or pick a saved one and click **Mark as applied**. You can also add a new application or mark a job directly from the listing receipt. Tabphase never submits an application.
5. Give a step a date to put it on the calendar. A new stage clears the old automatic step's reminder. Custom tasks keep their dates. Closing an application pauses reminders.
6. Switch between Swedish and English, or choose Midnight, Archipelago or Iris in settings. Export a JSON backup before removing the extension.

## How capture works in 0.2.0

A click reads the active tab. One structured JobPosting with an employer, role and consistent detail URL can be saved immediately. The popup displays the source, location, employment type, work arrangement and closing date when available. Jobs already saved retain notes, stage and edits. Uncertain pages open a draft. Closing the draft leaves storage untouched.

| Source | Duplicate identity | Examples of review hints |
| --- | --- | --- |
| LinkedIn | Numeric job ID across localized links | Employer, role, city and employment type |
| Indeed | Job key on a detail page | Company, title, location and working hours |
| Platsbanken | Numeric ad ID | Municipality, working hours, employment, placement and deadline |
| Teamtailor | Tenant hostname and job ID | Title, employer and labeled job details |
| Greenhouse | Region, employer board and job ID | Page title and location |
| Lever | Host, employer and posting ID | Role, city, commitment and work arrangement |
| Other career sites | Normalized URL | Structured data, heading and selected microdata |

The six adapters target common public detail pages. Browser tests use synthetic examples. Login-only variants, custom domains, redesigned pages and embedded listings can need manual input. Search results and expired listings should be reviewed. A missing year is only inferred when the displayed day and month agree with an explicit relative date. A logo appears if an already loaded company image can be copied locally.

## Design

The introduction uses three layers of procedurally drawn contours. Scrolling moves the layers at different speeds. The heading, description and interactive example appear in sequence. Scrolling, arrow keys and chapter buttons share the same timing. Users can reverse the transition, skip the introduction or use the system preference for reduced motion. The daily workspace prioritizes tasks, with list and board views of the same records.

## Development

- [Architecture](src/README.md) explains the worker, popup and transactional storage.
- [Tests and release checks](tests/README.md) covers the automated suite and remaining manual browser checks.
- [Privacy](PRIVACY.md) describes data access, optional notifications and backups.
- Run `npm run build` after editing and reload the unpacked extension. Use synthetic data for issues and pull requests. Include a short reproduction, expected behavior, test results and a screenshot for UI changes.

## Known limits

No cloud sync, account or telemetry. A profile holds its own copy. Import requires an empty board and accepts backups up to 8 MB. Notifications depend on browser availability. A job listed on two different platforms can still produce separate cards. Existing cards keep their original data until edited. Only structured job listings are candidates for automatic capture. Browser store distribution is pending.

## License

MIT. Fonts, icons and bundled dependencies retain their respective [notices](NOTICES.txt).
