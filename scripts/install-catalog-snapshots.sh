#!/bin/sh
set -eu

if [ "$#" -ne 3 ]; then
  echo "Usage: install-catalog-snapshots OUTPUT_DIR DISCOGS_DATE MUSICBRAINZ_DATE" >&2
  exit 1
fi

destination="$1"
releases="https://github.com/Nicholas-Nazario/backspin/releases/download"

install_snapshot() {
  name="$1"
  snapshot="$2"
  if [ -z "$snapshot" ]; then
    return
  fi
  case "$snapshot" in
    [0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]) ;;
    *) echo "Invalid snapshot date for $name: $snapshot" >&2; exit 1 ;;
  esac

  archive="$name.sqlite.gz"
  base="$releases/$name-$snapshot"
  curl --fail --silent --show-error --location --retry 3 "$base/$archive" -o "$archive"
  curl --fail --silent --show-error --location --retry 3 "$base/$archive.sha256" -o "$archive.sha256"
  sha256sum --check "$archive.sha256"
  gzip -d "$archive"
  rm "$archive.sha256"
}

cd "$destination"
install_snapshot discogs-masters "$2"
install_snapshot musicbrainz "$3"
