# Book Reader

Book Reader will be a desktop app for reading local EPUB files offline. The goal is to capture the simplicity of reading on a Kindle, with an uncluttered page, discreet controls, and text you can adjust for comfort.

**Project status** · In planning. There is no runnable app yet.

## First release

- Open a DRM-free EPUB from your computer.
- Turn pages with the arrow keys or mouse and jump to chapters from the table of contents.
- Adjust font size, line spacing, margins, and color theme.
- Pick up where you left off when you reopen a book, even if the window size has changed.

The app will store your reading progress and preferences locally. You won't need an account or an internet connection to read.

## Getting started

The [v0.1 release plan](docs/01-plan-v0.1.md) outlines each development phase and how to verify it. We'll start by testing EPUB pagination in a desktop window before choosing a technology stack.

## Project conventions

- Write all code, identifiers, comments, and documentation in English.
- Git ignores personal `.epub` files and the `local-data/` directory. Only add EPUBs to `tests/fixtures/` if we have permission to redistribute them.
