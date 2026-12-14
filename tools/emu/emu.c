// SPDX-License-Identifier: MIT
// Copyright (c) 2026 W5ADH
// The web emulator's bridge to the UI host simulator (tests/host/sim/ui_sim.c): the firmware's own screen code, built
// for the browser. JavaScript starts a radio in a Visual style, sends it the simulator's script tokens (key presses,
// time passing, a call coming in) and reads the screen back as RGBA.
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include "sim/ui_sim.h"
#include "../../core/ui/gfx.h"
#include "../../core/ui/ui_svc.h"

#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define EXPORT EMSCRIPTEN_KEEPALIVE
#else
#define EXPORT
#endif

void ui_apply_setting(uint8_t id, int32_t v);

static uint8_t rgba[320 * 320 * 4];
static char err[256];

EXPORT int emu_width(void) { return gfx_width(); }
EXPORT int emu_height(void) { return gfx_height(); }
EXPORT const char *emu_error(void) { return err; }

// Run simulator tokens ("up", "ok", "wait:500", "pttdown", "rx:9991234,91,g" ...): 1 on success
EXPORT int emu_run(const char *script)
{
	err[0] = 0;
	return sim_run(script, err, sizeof err) ? 1 : 0;
}

// The Visual style (UI_STYLE_* of this tree), stored and applied as the radio's menu does it
EXPORT void emu_style(int style)
{
	ui_svc_setting_set(EMU_STYLE_SETTING, style);
	ui_apply_setting(EMU_STYLE_SETTING, style);
	emu_run("wait:200");
}

// A fresh radio on a display class ("240x320", "160x128"), at Home, in a style
EXPORT int emu_start(const char *geom, int style)
{
	const sim_geom_t *g = sim_geom_find(geom);
	if (g == NULL)
		return 0;
	sim_reset(g, SIM_MAP_K);
	emu_style(style);
	return 1;
}

// The screen as RGBA, width x height
EXPORT const uint8_t *emu_frame(void)
{
	int w = gfx_width(), h = gfx_height();
	for (int y = 0; y < h; y++)
		for (int x = 0; x < w; x++) {
			color_t c = gfx_get_pixel(x, y);
			uint8_t *p = rgba + ((size_t)y * w + x) * 4;
			p[0] = (uint8_t)(((c >> 11) & 31) * 255 / 31);
			p[1] = (uint8_t)(((c >> 5) & 63) * 255 / 63);
			p[2] = (uint8_t)((c & 31) * 255 / 31);
			p[3] = 255;
		}
	return rgba;
}

#ifndef __EMSCRIPTEN__
// Native check: start, press keys, write the screen as a PPM
int main(int argc, char **argv)
{
	if (argc < 5) { fprintf(stderr, "usage: emu GEOM STYLE SCRIPT OUT.ppm\n"); return 2; }
	if (!emu_start(argv[1], atoi(argv[2]))) { fprintf(stderr, "no geom\n"); return 1; }
	if (!emu_run(argv[3])) { fprintf(stderr, "script: %s\n", err); return 1; }
	const uint8_t *f = emu_frame();
	FILE *o = fopen(argv[4], "wb");
	fprintf(o, "P6 %d %d 255\n", emu_width(), emu_height());
	for (int i = 0; i < emu_width() * emu_height(); i++) fwrite(f + i * 4, 1, 3, o);
	fclose(o);
	return 0;
}
#endif
