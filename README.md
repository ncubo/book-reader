# Book Reader

Book Reader is a desktop prototype for reading EPUB files offline. The goal is to capture the simplicity of reading on a Kindle, with an uncluttered page, discreet controls, and text you can adjust for comfort.

**Project status** · Phase 2. You can open local DRM-free, reflowable EPUBs and navigate their contents. Closing the app clears your reading position.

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

## Read a book

- Choose **Open EPUB** or press **⌘O** on macOS or **Ctrl+O** on Windows and Linux. Select a local `.epub` file.
- Turn pages with **←** and **→** or the side buttons. The bottom-left menu opens the table of contents. Books without an index use numbered sections.
- The page counter is relative to the current section. Several chapters may share one section.
- If a file cannot be opened, the current book stays in place. Choose **Open EPUB** again to try another file.

The reader uses foliate-js for local books. It reads the selected file without copying it into a library. Fixed layouts, DRM, and interactive content are unsupported. Reading preferences and progress are not yet saved.

## Compare the sample books

Choose one of the two bundled examples from the title menu at the top left. For these examples, the engine menu switches between foliate-js and epub.js. Switching books or engines restarts the sample so each comparison begins at the same passage. See the [release plan and engine comparison](docs/01-plan-v0.1.md#phase-1-results).

## Development checks

| Command | What it does |
| --- | --- |
| `npm run dev` | Run just the frontend at `http://localhost:1420`. |
| `npm test` | Run the navigation unit tests. |
| `npm run test:reader` | Use Playwright and an installed copy of Google Chrome to check pagination, local files, navigation, and error recovery. |
| `npm run build` | Type-check the project and build the frontend. |
| `npm run tauri -- build --debug --no-bundle` | Build the desktop executable with local assets and no installer. |

## Project conventions

- Write all code, identifiers, comments, and documentation in English.
- Git ignores personal `.epub` files and the `local-data/` directory. Only add EPUBs to `tests/fixtures/` if we have permission to redistribute them.
