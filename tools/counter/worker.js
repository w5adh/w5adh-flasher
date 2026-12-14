// SPDX-License-Identifier: MIT
// Copyright (c) 2026 W5ADH
// Capsule's install counter: a Cloudflare Worker with one KV namespace bound as COUNT. The web flasher adds one after
// every install that finishes (POST /hit, from the site's own pages only); the home page shows the total (GET /count).
// It keeps the number only: no IP address, radio or anything else about who installed.
const SITE = "https://w5adh.github.io";

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const headers = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Methods": "GET, POST",
			"Content-Type": "application/json", "Cache-Control": "no-store" };
		const answer = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
		if (request.method === "OPTIONS") return new Response(null, { headers });
		const installs = async () => parseInt((await env.COUNT.get("installs")) || "0", 10) || 0;
		if (url.pathname === "/count" && request.method === "GET")
			return answer({ installs: await installs() });
		if (url.pathname === "/hit" && request.method === "POST") {
			if (request.headers.get("Origin") !== SITE) return answer({ error: "not from the flasher" }, 403);
			const n = (await installs()) + 1;
			await env.COUNT.put("installs", String(n));
			return answer({ installs: n });
		}
		return answer({ error: "not found" }, 404);
	},
};
