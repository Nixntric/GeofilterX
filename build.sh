#!/usr/bin/env bash
# Packages extension/ into dist/GeofilterX-<version>.zip for a GitHub release.
set -euo pipefail
cd "$(dirname "$0")"
version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' extension/manifest.json)
mkdir -p dist
rm -f "dist/GeofilterX-$version.zip"
(cd extension && zip -qr "../dist/GeofilterX-$version.zip" .)
echo "dist/GeofilterX-$version.zip"
