#!/bin/sh
# SPDX-License-Identifier: MIT
# Copyright (c) 2026 W5ADH
# Build the web emulator from a RadioFoundry tree: the UI host simulator (tests/host, `make uiSim`) with the bridge in
# emu.c in place of uiSim.c's command line, compiled for the browser by Emscripten. The same compile line as the
# tree's own uiSim, so the screens are the firmware's.
#
#   tools/emu/build.sh TREE OUT_DIR STYLE_SETTING [EXTRA_CFLAGS]
#
# STYLE_SETTING: the tree's Visual style setting (UI_SET_STYLE, or UI_SET_CLASSIC_STYLE on the DM-32UV tree).
# CC=gcc builds a native check program (OUT_DIR/emu) instead, for trying the bridge without Emscripten.
set -eu
TREE=$(cd "$1" && pwd); OUT=$2; STYLE=$3; EXTRA=${4:-}
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
cd "$TREE/tests/host"
make uiSim >/dev/null    # the generated headers (out/gen) and a check that the tree builds
cp "$HERE/emu.c" emu.c
cp "$HERE/png_stub.c" emu_png_stub.c
LINE=$(make -n -B uiSim 2>/dev/null | grep -- '-o uiSim' | tail -1)
[ -n "$LINE" ] || { echo "no uiSim compile line" >&2; exit 1; }
# the bridge instead of the command line, the stub instead of the PNG writer, no zlib, no debug info
LINE=$(printf '%s' "$LINE" | sed -e 's| uiSim\.c | emu.c emu_png_stub.c |' -e 's| sim/ui_png\.c||' -e 's| -lz||' -e 's| -g | |' \
	-e "s| -o uiSim | $EXTRA -DEMU_STYLE_SETTING=$STYLE -o @OUT@ |")
if [ "${CC:-}" = gcc ]; then
	LINE=$(printf '%s' "$LINE" | sed -e 's|@OUT@|'"$OUT"'/emu|')
	eval "$LINE -lm"
else
	# no zlib for the browser: its one function the simulator uses, crc32, from tools/emu/zlib
	LINE=$(printf '%s' "$LINE" | sed -e 's|^[^ ]* |emcc -I'"$HERE"'/zlib |' -e 's|@OUT@|'"$OUT"'/emu.mjs '"$HERE"'/zlib/emu_zlib.c|')
	eval "$LINE -O2 -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createEmu -sENVIRONMENT=web,node \
		-sALLOW_MEMORY_GROWTH=1 -sTOTAL_STACK=1048576 \
		-sEXPORTED_FUNCTIONS=_emu_start,_emu_run,_emu_style,_emu_frame,_emu_width,_emu_height,_emu_error,_malloc,_free \
		-sEXPORTED_RUNTIME_METHODS=ccall,HEAPU8"
fi
rm -f emu.c emu_png_stub.c
echo "built $OUT"
