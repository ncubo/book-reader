# Share the locked application sources and Cargo cache across package targets.
FROM node:22-bookworm-slim AS node
FROM rust:1-bookworm AS build
COPY --from=node /usr/local/ /usr/local/
RUN apt-get update && apt-get install -y --no-install-recommends \
    libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev patchelf \
    xvfb xauth dbus-x11
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/
COPY src-tauri/src src-tauri/src
RUN cargo fetch --locked --manifest-path src-tauri/Cargo.toml
COPY . .

# Bookworm's NSIS headers predate the restart manager used by Tauri.
FROM debian:trixie-slim AS nsis-headers
RUN apt-get update && apt-get install -y --no-install-recommends nsis-common

FROM build AS windows-build
RUN apt-get install -y --no-install-recommends gcc-mingw-w64-x86-64-posix nsis p7zip-full && \
    rustup target add x86_64-pc-windows-gnu
COPY --from=nsis-headers /usr/share/nsis/Include/Win/RestartManager.nsh /usr/share/nsis/Include/Win/
RUN npm run tauri -- build --ci --target x86_64-pc-windows-gnu --no-bundle -- --locked
RUN npm run tauri -- bundle --ci --target x86_64-pc-windows-gnu --bundles nsis
RUN 7z t src-tauri/target/x86_64-pc-windows-gnu/release/bundle/nsis/*.exe
# Tauri stamps the bundle type into the packaged executable during bundling.
RUN cd src-tauri/target/x86_64-pc-windows-gnu/release && \
    7z x -overified bundle/nsis/*.exe && \
    x86_64-w64-mingw32-objdump -f verified/book-reader.exe | grep 'pei-x86-64' && \
    x86_64-w64-mingw32-objdump -p verified/book-reader.exe | grep 'DLL Name: WebView2Loader.dll' && \
    cmp WebView2Loader.dll verified/WebView2Loader.dll
FROM scratch AS windows
COPY --from=windows-build /build/src-tauri/target/x86_64-pc-windows-gnu/release/bundle/nsis/*.exe /

FROM build AS linux-build
RUN npm test && cargo test --locked --manifest-path src-tauri/Cargo.toml && npm run package:linux
RUN dpkg -i src-tauri/target/release/bundle/deb/*.deb && \
    dpkg-deb --info src-tauri/target/release/bundle/deb/*.deb && \
    apt-get install -y --no-install-recommends fonts-dejavu-core xdotool sqlite3 && \
    useradd --create-home reader
USER reader
RUN --network=none timeout 30s dbus-run-session -- xvfb-run -a sh -eu <<'EOF'
/usr/bin/book-reader &
pid=$!
window=$(xdotool search --sync --onlyvisible --name "Book Reader" | head -1)
xdotool windowfocus --sync "$window"
database="$HOME/.local/share/app.bookreader.desktop/reader.sqlite3"
for attempt in $(seq 1 15); do
    sleep 1
    xdotool key Right
    sleep 0.5
    if test -f "$database" && sqlite3 "$database" "SELECT value FROM reading_state WHERE key LIKE 'sample:%'" | grep -q '^epubcfi('; then
        echo "The installed reader paginated a sample and saved its position offline."
        kill "$pid"
        exit 0
    fi
done
exit 1
EOF

FROM scratch AS linux
COPY --from=linux-build /build/src-tauri/target/release/bundle/deb/*.deb /
