/* SPDX-License-Identifier: MIT */
/* Copyright (c) 2026 W5ADH */
/* The one zlib function the UI simulator uses (crc32, for its settings store), for the browser build: emu_zlib.c
   implements it as zlib does (CRC-32/ISO-HDLC, the same values) */
#ifndef EMU_ZLIB_H
#define EMU_ZLIB_H
unsigned long crc32(unsigned long crc, const unsigned char *buf, unsigned int len);
#endif
