#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# Copyright (c) 2026 W5ADH
"""Point the site at new Capsule images for the TYT MD-380 (UHF) and MD-UV380 / MD-UV390 (5 W).

    python tools/set_tyt_firmware.py path/to/release-folder

The folder holds a downloaded W5ADH-2 release: SHA256SUMS and any of
    rfoundry-md380-<version>.json / .bin        -> TYT MD-380 (UHF)
    rfoundry-mduv380-<version>.json / .bin      -> TYT MD-UV380 / MD-UV390 (5 W)
A radio whose files aren't in the release keeps the image the site already serves. 10 W builds are ignored.

Each image is checked against SHA256SUMS and its rfoundry-release/1 manifest (board, size, SHA-256, no codec, and no
byte inside a codec window) before it replaces the old one, as tools/set_firmware.py does for the DM-32UV. This
repository must never carry the AMBE codec.
"""
import hashlib
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CATALOG = ROOT / "data" / "releases.json"
# radios.json id, manifest board, file prefix, site folder, display name
TARGETS = (
	("md380-uhf", "md380", "rfoundry-md380-", "md380-uhf", "TYT MD-380 (UHF)"),
	("mduv390-5w", "mduv380", "rfoundry-mduv380-", "uv390", "TYT MD-UV380 / MD-UV390 (5 W)"),
)
# The build option each radio's flasher entry requires (radios.json flash.fixed_options), and the board_name a build
# with that option carries. A manifest that leaves the option out gets it only when its board_name proves it.
OPTIONS = {
	"md380": ("BAND", "uhf", "TYT MD-380"),
	"mduv380": ("POWER", "5w", "TYT MD-UV380"),
}


def sha(data):
	return hashlib.sha256(data).hexdigest()


def pick(folder, prefix):
	"""The release's one manifest for this radio, leaving out 10 W builds; None when the release has none."""
	found = [p for p in folder.glob(prefix + "*.json")
		 if "10w" not in p.name and re.fullmatch(re.escape(prefix) + r"[A-Za-z0-9._-]+\.json", p.name)]
	if len(found) > 1:
		sys.exit("more than one %s manifest in the release: %s" % (prefix, ", ".join(p.name for p in found)))
	return found[0] if found else None


def check(man_path, board, sums):
	m = json.loads(man_path.read_bytes())
	if m.get("format") != "rfoundry-release/1" or m.get("board") != board:
		sys.exit("%s is not a %s rfoundry-release/1 manifest" % (man_path.name, board))
	name_opt, want, board_name = OPTIONS[board]
	opts = m.get("build_options") or {}
	if name_opt in opts:
		if opts[name_opt] != want:
			sys.exit("%s is a %s=%s build; this site takes %s=%s only" % (man_path.name, name_opt, opts[name_opt], name_opt, want))
	elif m.get("board_name") == board_name:
		m["build_options"] = {**opts, name_opt: want}	# the flasher checks the manifest declares it
	else:
		sys.exit("%s doesn't say %s=%s, and its board name %r doesn't prove it" % (man_path.name, name_opt, want, m.get("board_name")))
	name = m["image"]["file"]
	image = (man_path.parent / name).read_bytes()
	for fname, data in ((name, image), (man_path.name, man_path.read_bytes())):  # as released
		if sums.get(fname) != sha(data):
			sys.exit("SHA256SUMS does not match %s" % fname)
	if len(image) != m["image"]["size"] or sha(image) != m["image"]["sha256"]:
		sys.exit("%s doesn't match its manifest" % name)
	start = int(m["ranges"][0]["addr"], 16)
	end = start + len(image)
	for w in m["codec"]["windows"]:
		lo = int(w["addr"], 16)
		if start < lo + w["size"] and lo < end:
			sys.exit("refused: %s would reach the codec" % name)
	if m["codec"]["included"] or "codec" in name:
		sys.exit("refused: %s carries the codec" % name)
	return m, image


def main(folder):
	folder = pathlib.Path(folder)
	sums = dict(line.split()[::-1] for line in (folder / "SHA256SUMS").read_text("ascii").splitlines() if line.strip())
	catalog = json.loads(CATALOG.read_text("utf-8"))["releases"]
	changed = []
	for radio, board, prefix, sub, title in TARGETS:
		man_path = pick(folder, prefix)
		if man_path is None:
			print("%s: no image in this release, keeping the current one" % title)
			continue
		m, image = check(man_path, board, sums)
		dest = ROOT / "firmware" / sub
		dest.mkdir(parents=True, exist_ok=True)
		for old in dest.glob(prefix + "*"):
			old.unlink()
		name = m["image"]["file"]
		(dest / name).write_bytes(image)
		text = json.dumps(m, indent=2) + "\n"
		(dest / man_path.name).write_text(text, "utf-8")
		(dest / "SHA256SUMS").write_text("%s  %s\n%s  %s\n" % (sha(image), name, sha(text.encode()), man_path.name), "ascii")
		entry = {"board": radio, "variant": "full", "version": m["version"], "name": "%s · Capsule %s" % (title, ("v" + m["version"]) if re.fullmatch(r"[0-9]+\.[0-9]+(\.[0-9]+)?", m["version"]) else m["version"]),
			 "git": m.get("git"), "git_time": m.get("git_time"), "features": m.get("features", ""), "off": m.get("off"),
			 "image": "firmware/%s/%s" % (sub, name), "manifest": "firmware/%s/%s" % (sub, man_path.name),
			 "size": len(image), "sha256": sha(image)}
		catalog = [e for e in catalog if e["board"] != radio] + [entry]
		changed.append("%s %s" % (title, m["version"]))
	CATALOG.write_text(json.dumps({"releases": catalog}, indent=1, ensure_ascii=False) + "\n", "utf-8")
	print("updated: " + (", ".join(changed) or "nothing"))


if __name__ == "__main__":
	if len(sys.argv) != 2:
		sys.exit(__doc__)
	main(sys.argv[1])
