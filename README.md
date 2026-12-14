# W5ADH Bubble Flasher

Web flasher and codeplug editor for **W5ADH Bubble** firmware: the Bubble UI and its Visual styles
(Settings → Display → Visual style) on top of the NXDN-P25-DM32 / RadioFoundry firmware.

**Site:** <https://w5adh.github.io/w5adh-flasher/en/> (English; Spanish at the site root)

| Radio | Flashing | Cable |
|---|---|---|
| Baofeng DM-32UV | Serial loader | Programming cable |
| TYT MD-380 (UHF) | USB DFU | USB programming cable |
| TYT MD-UV380 / MD-UV390 (5 W) | USB DFU | USB programming cable |

Everything runs in the browser. Your radio, backups and files never leave your computer.

## Requirements

- **Chrome or Edge on a desktop computer.** The flasher uses Web Serial and WebUSB, which Firefox and Safari lack.
- The radio's programming cable.
- The site must be served over `https://` or from `localhost`.

**Always keep the backup the flasher offers before installing.** This is experimental firmware: use it at your own
risk, on frequencies you are licensed for.

## Where the firmware comes from

The flasher serves the images in `firmware/`, listed in `data/releases.json`. The **Sync firmware** workflow
(`.github/workflows/sync-firmware.yml`) checks the latest release of
[w5adh/W5ADH-2](https://github.com/w5adh/W5ADH-2) every 30 minutes and installs it. Each W5ADH-2 release needs:

- `SHA256SUMS`
- `rfoundry-dm32-<version>.bin` and `.json` (DM-32UV Full, plus any preset images)
- `rfoundry-md380-<version>.bin` and `.json` (MD-380 UHF, optional)
- `rfoundry-mduv380-<version>.bin` and `.json` (MD-UV380 / MD-UV390 5 W, optional)
- `dm32-codeplug-editor.zip` (optional, keeps the codeplug editor in step)

The `.json` manifests are the `rfoundry-release/1` files made by `tools/release.py` in the firmware tree. The release
tag must be `v<version>`, matching the DM-32UV manifest. A radio whose files are missing from a release keeps the image
the site already serves. Run the workflow by hand from **Actions → Sync firmware → Run workflow**.

To install a release by hand instead:

```sh
python3 tools/set_firmware.py path/to/rfoundry-dm32-<version>.json [preset manifests...]
python3 tools/set_tyt_firmware.py path/to/release-folder
```

Both refuse an image that doesn't match its manifest and checksum, and any image that carries or reaches the AMBE
codec.

## The AMBE codec

This repository never carries the AMBE+2 codec (proprietary to DVSI). The flasher takes it from the radio's own flash
during the backup, or from the original manufacturer firmware file you pick, and merges it inside the browser. Nothing
is uploaded. The codec is only needed for DMR and NXDN voice. FM and P25 work without it.

## Hosting

Settings → Pages → Deploy from a branch: `main`, folder `/ (root)`. `.nojekyll` makes Pages serve files as they are.

Local test: run `python3 -m http.server 8000` in the folder that contains this repository, then open
<http://localhost:8000/w5adh-flasher/en/>.

## Practice mode

Try the flasher without a radio: `en/flash/#sim=dm32-stock` (DM-32UV on stock firmware) or `en/flash/#sim=dm32`.

## Credits and licenses

- [DM32 Web CPS & Flasher](https://github.com/donttellmeimcute/dm32-web-cps-flasher) by Roz (lyra XE1POC), which this
  site is forked from.
- [RadioFoundry](https://github.com/radiofoundry/radiofoundry): the original web flasher, codeplug editor and firmware
  base (MIT, The RadioFoundry Authors).
- [Open25-DM32](https://github.com/tylerwatt12/Open25-DM32) by tylerwatt12 (GPL-3.0).

Site code: MIT (`LICENSE`). Firmware images: GPL-3.0-or-later, with license texts in `firmware/LICENSES/`. See
`NOTICE` for details.

Baofeng, TYT, DVSI and AMBE are trademarks of their respective owners.
