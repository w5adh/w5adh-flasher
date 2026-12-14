// SPDX-License-Identifier: MIT
// Copyright (c) 2026 W5ADH
// zlib's crc32 (CRC-32/ISO-HDLC: reflected polynomial 0xEDB88320, initial and final inversion), bit by bit
#include "zlib.h"
unsigned long crc32(unsigned long crc, const unsigned char *buf, unsigned int len)
{
	if (buf == 0)
		return 0;
	crc = ~crc & 0xFFFFFFFFul;
	while (len--) {
		crc ^= *buf++;
		for (int k = 0; k < 8; k++)
			crc = (crc >> 1) ^ (0xEDB88320ul & (0ul - (crc & 1ul)));
	}
	return ~crc & 0xFFFFFFFFul;
}
