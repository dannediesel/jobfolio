# Verification

Run `npm run check` first. The unit suite includes concurrent save attempts using fake-indexeddb. Synthetic listings cover arrays, nested graphs, missing fields and ambiguous data.

Run `npx playwright install chromium --no-shell` and `npm run test:browser` to exercise the unpacked extension. The integration test opens the popup as an extension page and exercises its manual fallback. The actual toolbar gesture needs a separate manual check.

## Release checklist

- Load the same build into clean profiles of Chrome and Edge. Record the browser and OS versions.
- Click the toolbar action on a page with one JobPosting. Click again with a different tracking parameter. Verify one record.
- Check multiple listings and a restricted page. Confirm that closing the draft leaves the board unchanged.
- Create an unsolicited application. Change its stage by keyboard and by dragging. Restart and check history.
- Use a Swedish or English confirmation page. Verify that dismissing the suggestion leaves the record unchanged, then confirm and undo the stage change. An application button alone should never trigger confirmation.
- Check stage suggestions after switching languages. An explicit task should remain unchanged until reset. Verify that a date on an automatic step disappears when the stage changes.
- Export, restore in another empty profile, then verify occupied-board rejection.
- Check denied notifications, a due task after restart and an archived task.
- Try both languages, all three palettes, 200% zoom and reduced motion.
