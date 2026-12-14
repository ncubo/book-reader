# Book Reader v0.1 release plan

**Goal** · Open an EPUB, read comfortably for several pages, close the app, and pick up at the same passage the next day.

The first release will support DRM-free, reflowable EPUBs. In these books, line breaks and page boundaries adapt to the available space. Fixed-layout EPUBs, PDFs, a personal library, annotations, and synchronization are out of scope for v0.1.

## Technology stack

Book Reader will share one desktop codebase across macOS, Windows, and Linux. The first prototype runs on macOS. Verify pagination on each platform before release.

| Area | Technology | Role |
| --- | --- | --- |
| Desktop | Tauri 2 and Rust | Host the reading window and use its web view to open the system file picker. |
| Interface | React and TypeScript | Build the reader, navigation controls, and settings. |
| Development | Vite | Run the frontend during development and bundle it for release. |
| EPUB | epub.js and foliate-js | Use foliate-js for local files and keep epub.js for sample comparisons. |
| Styling | CSS Modules and Lucide React | Style the reading column, themes, and controls with consistent icons. |
| State | React state, with Zustand if needed | Keep state local until multiple views need to share it. |
| Storage | SQLite | Store preferences and per-book reading positions locally through rusqlite. |
| Testing | Vitest, Playwright, and Cargo tests | Check navigation logic, browser rendering, and native Rust code. |

Keep EPUB operations behind a small TypeScript interface for opening books, turning pages, and saving or restoring a reading position. This lets us compare engines with the same controls and test books.

## Phase 1 · Test pagination on desktop

- [x] Set up a Tauri 2 window with React, TypeScript, and Vite on macOS.
- [x] Prepare two EPUBs we have permission to use, one with text only and one with images and multiple chapters.
- [x] Run the same offline reading test with epub.js and foliate-js. Compare page breaks, image sizing, and position tracking after resizing.
- [x] Record the results, the selected engine, its limitations, and how to run the prototype.

**Acceptance test** · Read halfway through a chapter, resize the window, and verify that the same passage stays visible. Turn the page and check that no text is skipped.

### Phase 1 results

**Decision** · Use foliate-js 1.0.1 for Phase 2. Both engines passed the resize test. Foliate provided the same reading continuity without the XML dependency override needed by epub.js 0.3.93. Its renderer briefly ignores new input during page turns, so the adapter queues navigation until each turn finishes.

The prototype includes two original EPUBs created for this repository. *The Quiet Coast* contains three chapters and a landscape illustration. *A Room for Maps* contains a single text-only chapter. The [README](../README.md#run-from-source) covers setup and controls.

We tested the bundled books offline in the Tauri window on macOS. The table shows the number of pages in the first chapter and the size of the illustration in CSS pixels. The window changed from 1080 × 840 to 640 × 700, leaving 1080 × 808 and 640 × 668 for the web view.

| Engine | Sample | Wide pages | Narrow pages | Wide image |
| --- | --- | ---: | ---: | --- |
| foliate-js | The Quiet Coast | 3 | 5 | 625 × 167 |
| epub.js | The Quiet Coast | 3 | 5 | 682 × 182 |
| foliate-js | A Room for Maps | 4 | 5 | None |
| epub.js | A Room for Maps | 4 | 5 | None |

In all four runs, the first word of page two remained visible after resizing. The next page began with the word immediately after the last visible word. Both engines preserved the illustration's proportions. They used different column widths, so individual page breaks varied.

Run `npm run test:reader` to repeat the continuity and chapter checks in Chrome. Page counts can differ between Chrome and the operating system's web view. The tests use word positions instead of fixed page counts.

**Phase 1 limits** · The comparison used bundled samples only. Switching engines resets the position.

## Phase 2 · Open and navigate a book

- [x] Add an “Open EPUB” button that opens the system file picker.
- [x] Support page turns in both directions with the arrow keys and discreet on-screen buttons.
- [x] Link the table of contents to each chapter and allow page turns across chapter boundaries.
- [x] Show a clear message for damaged or unsupported files and let the reader choose another file.

**Acceptance test** · Open a book offline, jump to a chapter from the table of contents, and turn pages across a chapter boundary in both directions. Then try to open a damaged file and verify that you can resume reading without restarting the app.

### Phase 2 results

**Open EPUB** uses the web view's file input. The system picker supplies the selected file without requiring general filesystem access. A new book loads in a separate container at the current reading width. If loading fails, the previous book and position remain available.

Local books use foliate-js. The reader derives chapter labels and targets from the EPUB, including nested links and fragments. Where the table of contents has gaps, it provides numbered sections in reading order. DOMPurify removes active markup before display. The sample books retain their original engine comparison menu.

Playwright tests cover local selection, offline navigation, fragment links, missing indexes, fixed layouts, and error recovery. A macOS Tauri check simulated file selection with the two bundled EPUBs and verified that a damaged file did not replace the current book. Windows and Linux checks are pending.

## Phase 3 · Make reading comfortable

- [x] Center the text column and limit its width to keep lines readable on large screens.
- [x] Offer light, sepia, and dark themes with legible text and controls on each background.
- [x] Let readers adjust font size, line spacing, and margins without losing their place.
- [x] Hide controls while reading and let readers bring them back with the mouse or keyboard. Turn pages without animation.

**Acceptance test** · Read for 20 minutes with your preferred settings and note any distractions or difficulties. Then try a large font in a narrow window and check that all text and images fit without horizontal scrolling.

### Phase 3 results

The **Aa** panel controls the theme, typeface, font size, line spacing, and margins. Focus mode keeps the original page dimensions so hiding the controls does not change the visible passage. See the [reading controls](../README.md#customize-the-page).

Automated tests cover changes to the visible passage, theme colors, focus mode, and 32 px text in a 540 × 478 viewport. The macOS desktop check also verified that the same passage remained visible after changing the typeface, size, spacing, and margins. The 20-minute comfort assessment is still pending.

Phase 3 applied preferences within a session. Phase 4 adds persistence across launches.

## Phase 4 · Resume reading

- [x] Save preferences and each book's reading position locally as the reader advances and when the app closes.
- [x] Anchor the reading position to the book's content. Page numbers can change when readers adjust the typography.
- [x] Restore preferences before calculating page boundaries, then return to the saved passage.

**Acceptance test** · Stop at different passages in two books, close the app, and reopen the books in reverse order. Verify that each book opens at its saved position and that the app retains your reading preferences.

### Phase 4 results

The desktop app uses SQLite in the local application data directory. Each personal book is identified by a SHA-256 fingerprint computed in chunks. The database stores the latest EPUB Canonical Fragment Identifier (CFI) for that book. Changes to the layout alone do not move the saved position. Preferences load before the first book opens, and the window waits for pending writes when closing.

Readers select the file again to resume. The app retains neither the file nor its path. The [README](../README.md#resume-reading) describes this workflow and the separate storage used by the browser preview.

A macOS test opened two sample files as local books, changed the reading settings, and closed the window. On the next launch, it opened the renamed files in reverse order in a narrower window. The saved passage, chapter, theme, and font size were restored. The test used a separate SQLite database and simulated file selection.

## Phase 5 · Prepare the v0.1 release

- [x] Build installation packages for macOS, Windows, and Linux.
- [ ] Repeat the previous acceptance tests offline on each platform and record any differences in pagination or navigation.
- [x] Update the [README](../README.md) with installation steps, controls, and known limitations.

**Acceptance test** · A reader can install the app, open their own EPUB, adjust the reading settings, close the app, and resume reading without using a terminal.

### Phase 5 results

Local v0.1.0 test packages were built for macOS ARM64, Windows x64, and Debian Linux ARM64. The macOS and Linux packages launched successfully. The Windows installer was cross-compiled and still needs testing on Windows. The full offline acceptance pass remains open. See the [verification record and checklist](02-release-checks.md#local-verification-record).
