# Book Reader

Book Reader is a desktop prototype for reading EPUB files offline. The goal is to capture the simplicity of reading on a Kindle, with an uncluttered page, discreet controls, and text you can adjust for comfort.

**Project status** · Phase 1. You can read two bundled sample books. Opening your own EPUB files and saving progress are planned for later phases.

## Planned for the first release

- Open a DRM-free EPUB from your computer.
- Turn pages with the arrow keys or mouse and jump to chapters from the table of contents.
- Adjust font size, line spacing, margins, and color theme.
- Pick up where you left off when you reopen a book, even if the window size has changed.

The app will store your reading progress and preferences locally. You won't need an account or an internet connection to read.

## Run the desktop prototype

The project targets macOS, Windows, and Linux. The prototype has been tested on macOS with Node.js 22.23, npm 10, and Rust 1.100. Install Node.js, npm, Rust with Cargo, and the [Tauri prerequisites for your operating system](https://v2.tauri.app/start/prerequisites/).

From the repository root, run the following commands. The first build needs internet access to download dependencies.

```sh
npm ci
npm run tauri dev
```

Choose a sample from the book title at the top left. Use the arrow keys or side buttons to turn pages. The chapter menu and page count are at the bottom. The count is relative to the current chapter.

The top-right menu switches between foliate-js and epub.js. Switching books or engines restarts the sample so each comparison begins at the same passage. See the [release plan and engine comparison](docs/01-plan-v0.1.md#phase-1-results).

## Development checks

| Command | What it does |
| --- | --- |
| `npm run dev` | Run just the frontend at `http://localhost:1420`. |
| `npm test` | Run the navigation unit tests. |
| `npm run test:reader` | Exercise both engines in an installed copy of Google Chrome using Playwright. |
| `npm run build` | Type-check the project and build the frontend. |
| `npm run tauri -- build --debug --no-bundle` | Build the desktop executable with local assets and no installer. |

## Project conventions

- Write all code, identifiers, comments, and documentation in English.
- Git ignores personal `.epub` files and the `local-data/` directory. Only add EPUBs to `tests/fixtures/` if we have permission to redistribute them.
