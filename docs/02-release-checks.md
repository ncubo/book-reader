# Book Reader v0.1.0 release checks

## Build the installers

Use the [development setup](../README.md#run-from-source) and run the packaging command on the target operating system. Package files appear under `src-tauri/target/release/bundle/`. Keep installers and personal books out of Git.

| Build host | Command | Output |
| --- | --- | --- |
| macOS | `npm run package:mac` | `macos/*.app` and `dmg/*.dmg` |
| Windows | `npm run package:windows` | `nsis/*.exe` |
| Debian or Ubuntu | `npm run package:linux` | `deb/*.deb` |

To build on GitHub-hosted machines, run the manual **Build desktop installers** workflow once it is available on the default branch. Each job runs the unit tests and saves the installer as a workflow artifact. The workflow does not publish a release.

## Build with Docker

From the repository root with Docker running, use either command. The Debian build targets the Docker host architecture. The Windows build cross-compiles for x64 using MinGW and packages the result with NSIS. The first build downloads several gigabytes of development tools.

```sh
docker build --file packaging/desktop.Dockerfile --target linux --output type=local,dest=out/linux .
docker build --file packaging/desktop.Dockerfile --target windows --output type=local,dest=out/windows .
```

The Docker context includes the source, configuration, and two bundled samples. The package outputs are ignored by Git. The Linux build installs the package in the container and runs a keyboard pagination test with networking disabled.

## Local verification record

| Package | Verified | Pending |
| --- | --- | --- |
| macOS ARM64 DMG | Verified the disk image checksum, mounted it read-only, copied the app into a temporary Applications directory, ejected the image, checked its ad hoc signature, and launched it without Vite. The app initialized SQLite. | Full offline checklist with the installed build and a personal EPUB. Developer ID signing and notarization for public distribution. |
| Linux ARM64 DEB | Installed with dpkg in Debian Bookworm. Launched as a non-root user on a virtual display without network access. Sent a right arrow and verified the saved EPUB location in SQLite. | Full offline checklist on a desktop, including the system file picker. |
| Windows x64 NSIS | Cross-compiled the application and tested the installer archive with 7-Zip. Extracted the executable, confirmed its x64 architecture and WebView2Loader import, and verified the bundled DLL against the build output. | Installation and the full offline checklist on Windows. The installer is unsigned. |

The previous [phase results](01-plan-v0.1.md) cover development builds. They do not substitute for the following checks on each installed package.

## Offline acceptance checklist

Use a separate test account or machine with the required system components installed. Quit any development server. Keep the two original [sample EPUBs](../tests/fixtures) in a local folder and prepare an empty file named `broken.epub`.

1. Install the package using the [installation instructions](../README.md#install-book-reader). Disconnect from the network and launch the installed app from the desktop.
2. Open `the-quiet-coast.epub` from the file picker. Check that the lighthouse image fits the page. Navigate to **A Day in Glass**, go back across the chapter boundary and return using the arrow keys.
3. Choose **Open EPUB** and select `broken.epub`. Check that an error appears and the same passage remains available. Open `a-room-for-maps.epub` without restarting.
4. Advance a page and note its first few words. Resize the window from 1080 × 840 to 540 × 510. The words should stay visible. Turn the page and check for skipped or duplicated text.
5. Switch between Light, Sepia, and Dark. Try 32 px text, relaxed spacing, and wide margins. Verify that all controls fit. Enter focus mode with **F**, turn pages, and restore controls with **Esc**.
6. Leave both books at different passages. Close the app, reopen it and select the files in reverse order. Check each passage and all five display settings. Repeat with a renamed copy.
7. Read for 20 minutes with your preferred settings. Record any discomfort, hard-to-read elements, or distracting controls.

Compare passages across platforms. Different fonts and rendering engines can change page counts. Record the operating system, architecture, installer, display settings, and any failures before marking the platform complete.
