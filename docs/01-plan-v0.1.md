# Book Reader v0.1 release plan

**Goal** · Open an EPUB, read comfortably for several pages, close the app, and pick up at the same passage the next day.

The first release will support DRM-free, reflowable EPUBs. In these books, line breaks and page boundaries adapt to the available space. Fixed-layout EPUBs, PDFs, a personal library, annotations, and synchronization are out of scope for v0.1.

## Phase 1 · Test pagination on desktop

- [ ] Choose the first operating system to test on. Prepare two EPUBs we have permission to use, one with text only and one with images and multiple chapters.
- [ ] Try a reading engine in a desktop window using a sample book.
- [ ] Check how the engine calculates page boundaries and tracks the visible passage when the window width changes.
- [ ] Document the chosen technology, its limitations, and how to run the prototype.

**Acceptance test** · Read halfway through a chapter, resize the window, and verify that the same passage stays visible. Turn the page and check that no text is skipped.

## Phase 2 · Open and navigate a book

- [ ] Add an “Open EPUB” button that opens the system file picker.
- [ ] Support page turns in both directions with the arrow keys and discreet on-screen buttons.
- [ ] Link the table of contents to each chapter and allow page turns across chapter boundaries.
- [ ] Show a clear message for damaged or unsupported files and let the reader choose another file.

**Acceptance test** · Open a book offline, jump to a chapter from the table of contents, and turn pages across a chapter boundary in both directions. Then try to open a damaged file and verify that you can resume reading without restarting the app.

## Phase 3 · Make reading comfortable

- [ ] Center the text column and limit its width to keep lines readable on large screens.
- [ ] Offer light, sepia, and dark themes with legible text and controls on each background.
- [ ] Let readers adjust font size, line spacing, and margins without losing their place.
- [ ] Hide controls while reading and let readers bring them back with the mouse or keyboard. Turn pages without animation.

**Acceptance test** · Read for 20 minutes with your preferred settings and note any distractions or difficulties. Then try a large font in a narrow window and check that all text and images fit without horizontal scrolling.

## Phase 4 · Resume reading

- [ ] Save preferences and each book's reading position locally as the reader advances and when the app closes.
- [ ] Anchor the reading position to the book's content. Page numbers can change when readers adjust the typography.
- [ ] Restore preferences before calculating page boundaries, then return to the saved passage.

**Acceptance test** · Stop at different passages in two books, close the app, and reopen the books in reverse order. Verify that each book opens at its saved position and that the app retains your reading preferences.

## Phase 5 · Prepare the v0.1 release

- [ ] Package the app for installation on the operating system chosen in Phase 1.
- [ ] Repeat the previous acceptance tests offline using the installed app.
- [ ] Update the [README](../README.md) with installation steps, controls, and known limitations.

**Acceptance test** · A reader can install the app, open their own EPUB, adjust the reading settings, close the app, and resume reading without using a terminal.
