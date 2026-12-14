// SPDX-License-Identifier: MIT
// Copyright (c) 2026 W5ADH
// The web emulator draws the screen itself: the simulator's PNG writer (ui_png.c, which needs zlib) is not built
#include <stdbool.h>
bool sim_save_png(const char *path, int scale) { (void)path; (void)scale; return false; }
void sim_sheet_begin(int count, int scale) { (void)count; (void)scale; }
bool sim_sheet_add(const char *label) { (void)label; return false; }
bool sim_sheet_save(const char *path) { (void)path; return false; }
