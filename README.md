<p align="center"><img width="74" height="74" src="./tabphase.svg" alt="Tabphase logo"></p>
<h1 align="center">Tabphase</h1>
<p align="center">Your entire job search, in one place.</p>

Tabphase is a little side project I started alongside my studies at Linköping University.

> **Currently working on**  
> I'm experimenting with local AI and CV-based job recommendations. You can follow the progress on the [development branch](https://github.com/dannediesel/tabphase/tree/tabphase-0.5.0).

## Why I built this

At some point during my job search, I found myself with way too many browser tabs open, trying to remember which companies I had already applied to, which ones I was still waiting to hear back from and which deadlines were coming up.

I figured I could probably build something that would make my life a little easier. And since I had never built a browser extension before, it seemed like a fun excuse to learn something new along the way.

That's pretty much how Tabphase came about.

## What it does

Tabphase is a browser extension for Chrome and Edge that helps me keep track of my job applications in one place.

Here's what I've added so far.

- Saving job listings directly from a website.
- Automatically extracting information from job listings.
- Keeping track of applications, interviews and deadlines.
- Detecting duplicate job listings.
- Adding notes and reminders.
- Keeping track of companies I've contacted directly.
- Switching between Swedish and English.
- A few different themes, because I ended up spending quite a bit of time on the design as well.

Everything is stored locally in the browser, so there's no need to create an account or set up a backend.

## What I used

- React
- TypeScript
- Manifest V3
- IndexedDB
- Playwright
- GitHub Actions

## What I've learned

This was my first time building a browser extension, so there was quite a bit to figure out.

One of the more interesting challenges was getting Tabphase to extract information from different job websites, since they all structure their listings differently. I also got to work with browser APIs, local data storage and automated testing.

## What's next?

I'm mainly building this for myself, so I'll probably keep adding things whenever I come across something I wish it could do.

It's still a work in progress, and there's plenty of room for improvement. If someone else happens to find it useful, that's a nice bonus. :)

## Demo

Visit the [Tabphase project page](https://dannediesel.github.io/tabphase/).

If you're curious, you can [try the demo here](https://dannediesel.github.io/tabphase.html) without installing anything.

The demo uses fictional job listings and resets when you refresh the page.

## Getting started

Tabphase is an early development build. A new installation starts empty. If you already use Jobfolio, export a board backup first and rebuild/reload the same unpacked extension directory rather than installing a second copy.

With Node.js 24 and npm installed, run

```sh
npm ci
npm run check
```

Open `preview/Tabphase.html` to try the onboarding, popup simulation and dashboard without installing anything. Choose **Try extension** and use **Try a scenario** to simulate another link to the same job, incomplete fields or an application receipt.

To use the real extension, visit `chrome://extensions` or `edge://extensions`, enable developer mode and choose **Load unpacked**. Select the generated `dist` directory. Pin the Tabphase icon.

### Using the extension

1. Open a job listing and click Tabphase. A single clearly identified JobPosting can be saved immediately. On pages with incomplete data, review the draft first.
2. Open the dashboard with **Alt + Shift + J** or the extension options page. Add an unsolicited application with just an employer name.
3. Use the stage menu or drag a card on the board. Tabphase suggests a next step in the current language. Type your own to override it, or choose **Reset suggestion** to follow the stage again.
4. After applying, click Tabphase on the confirmation page. When it recognizes a Swedish or English confirmation, check the selected job or pick a saved one and click **Mark as applied**. You can also add a new application or mark a job directly from the listing receipt. Tabphase never submits an application.
5. Give a step a date to put it on the calendar. A new stage clears the old automatic step's reminder. Custom tasks keep their dates. Closing an application pauses reminders.
6. Switch between Swedish and English, or choose Midnight, Archipelago or Iris in settings. Export a JSON backup before removing the extension.

## How job listings are detected

In version 0.2.0, clicking the Tabphase icon tells the extension to read the active tab. One structured JobPosting with an employer, role and consistent detail URL can be saved immediately. The popup displays the source, location, employment type, work arrangement and closing date when available. Jobs already saved retain notes, stage and edits. Uncertain pages open a draft. Closing the draft leaves storage untouched.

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

## Project structure

- [Architecture](src/README.md) explains the worker, popup and transactional storage.
- [Privacy](PRIVACY.md) describes data access, optional notifications and backups.
- Run `npm run build` after editing and reload the unpacked extension. Use synthetic data for issues and pull requests. Include a short reproduction, expected behavior, test results and a screenshot for UI changes.

### Design

The introduction uses three layers of procedurally drawn contours. Scrolling moves the layers at different speeds. The heading, description and interactive example appear in sequence. Scrolling, arrow keys and chapter buttons share the same timing. Users can reverse the transition, skip the introduction or use the system preference for reduced motion. The daily workspace prioritizes tasks, with list and board views of the same records.

## Testing

Run `npm run check` to run the unit tests and build the extension. To run the browser tests, install Chromium with `npx playwright install chromium --no-shell` and run `npm run test:browser`.

See [Tests and release checks](tests/README.md) for details on the automated suite and remaining manual browser checks.

## Known limitations

No cloud sync, account or telemetry. A profile holds its own copy. Import requires an empty board and accepts backups up to 8 MB. Notifications depend on browser availability. A job listed on two different platforms can still produce separate cards. Existing cards keep their original data until edited. Only structured job listings are candidates for automatic capture. Browser store distribution is pending.

## License

MIT. Fonts, icons and bundled dependencies retain their respective [notices](NOTICES.txt).
