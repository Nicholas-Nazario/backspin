"""Generate goal-based playlists from extended playback history."""
import argparse
from collections import Counter, defaultdict
from datetime import date, datetime
import json
import math
from pathlib import Path

# Seed artists for each listening goal.
GOALS = {
    "High-energy indie guitars": "Good Kid|Dogpark|Foxtide|Ax and the Hatchetmen|West 22nd|INOHA",
    "Big pop-punk choruses": "Fall Out Boy|Panic! At The Disco|Paramore|My Chemical Romance|All Time Low|blink-182",
    "Melodic rap for a drive": "Luke Christopher|Bryce Vine|Skizzy Mars|Abhi The Nomad|Hoodie Allen|Kid Quill",
    "Bright synth-pop hooks": "COIN|Bad Suns|Smallpools|WALK THE MOON|The 1975|CHVRCHES",
    "Japanese fusion and city pop": "Masayoshi Takanaka|Makoto Matsushita|Kingo Hamada|bohemianvoodoo|Casiopea|T-SQUARE",
    "Acoustic singer-songwriter afternoon": "Noah Kahan|Vance Joy|Hozier|The Lumineers|Gregory Alan Isakov|Mt. Joy",
    "Groove-led alternative pop": "Dominic Fike|Remi Wolf|Malcolm Todd|Still Woozy|Omar Apollo|Steve Lacy",
    "Classic pop and rock songwriting": "The Beatles|Fleetwood Mac|Billy Joel|Elton John|Queen|George Harrison",
    "Lyrical rap rotation": "Logic|J. Cole|Kendrick Lamar|Joey Bada$$|JID|Saba",
    "Modern pop singalong": "Olivia Rodrigo|Beyoncé|Lady Gaga|Taylor Swift|Sabrina Carpenter|Chappell Roan",
}


def artist_weights(pool, tracks, sessions):
    seeds = set(pool.casefold().split("|"))
    affinity = Counter()
    appearances = Counter()
    for session in sessions:
        artists = {tracks[u]["artist"].casefold() for u in session}
        hits = len(seeds & artists)
        appearances.update(artists)
        if hits:
            for artist in artists:
                affinity[artist] += hits / math.sqrt(len(artists))
    related = sorted((a for a in affinity if a not in seeds),
                     key=lambda a: (-affinity[a] / math.sqrt(appearances[a]), a))[:18]
    weights = {a: 1 for a in seeds}
    weights.update({artist: 0.8 - i * 0.02 for i, artist in enumerate(related)})
    return weights


def generate(history):
    tracks = {}
    events = []
    days = defaultdict(set)
    for path in sorted(history.glob("Streaming_History_*.json")):
        for row in json.loads(path.read_bytes()):
            uri = row.get("spotify_track_uri") or ""
            artist = row.get("master_metadata_album_artist_name")
            title = row.get("master_metadata_track_name")
            if uri.startswith("spotify:track:") and artist and title:
                if row["ms_played"] < 30000 and row.get("reason_end") != "trackdone":
                    continue
                events.append((datetime.fromisoformat(row["ts"].replace("Z", "+00:00")).timestamp(), uri))
                tracks[uri] = dict(artist=artist, title=title, id=uri.split(":")[-1])
                days[uri].add(date.fromisoformat(row["ts"][:10]))
    cutoff = max(max(values) for values in days.values())
    sessions = []
    last = 0
    for timestamp, uri in sorted(events):
        if timestamp - last > 1800 or not sessions:
            sessions.append(set())
        sessions[-1].add(uri)
        last = timestamp
    base = {uri: sum(0.5 + 2 ** (-(cutoff - d).days / 180) for d in dates)
            for uri, dates in days.items()}
    playlists = []
    for goal, pool in GOALS.items():
        weights = artist_weights(pool, tracks, sessions)
        candidates = [u for u, t in tracks.items() if t["artist"].casefold() in weights]

        def score(uri):
            return weights[tracks[uri]["artist"].casefold()] * math.log1p(base[uri])

        selected = []
        titles = set()
        counts = Counter()
        for uri in sorted(candidates, key=lambda u: (-score(u), u)):
            track = tracks[uri]
            artist = track["artist"]
            key = (artist, track["title"].casefold())
            if key in titles or counts[artist] >= 2:
                continue
            selected.append(track)
            titles.add(key)
            counts[artist] += 1
            if len(selected) == 10:
                break
        if len(selected) != 10:
            raise ValueError(f"Insufficient tracks for {goal}")
        playlists.append(dict(goal=goal, tracks=selected))
    return playlists


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("history", type=Path)
    print(json.dumps(generate(parser.parse_args().history), ensure_ascii=False))
