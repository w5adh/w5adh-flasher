// SPDX-License-Identifier: MIT
// Copyright (c) 2026 W5ADH
// The bar at the top of every page with the number of radios flashed with Capsule, from the install counter
// (tools/counter; data/site.json counter_url). Nothing shows when the counter can't be reached.
const ROOT = new URL("../../", import.meta.url);

async function show() {
	const site = await (await fetch(new URL("data/site.json", ROOT))).json();
	if (!site.counter_url) return;
	const { installs } = await (await fetch(new URL("count", site.counter_url), { cache: "no-store" })).json();
	if (!Number.isFinite(installs) || installs < 0) return;
	const es = (document.documentElement.lang || "").startsWith("es");
	const n = installs.toLocaleString(es ? "es-ES" : "en-US");
	const bar = document.createElement("div");
	bar.className = "capsule-count-bar";
	bar.setAttribute("role", "status");
	const strong = document.createElement("strong");
	strong.textContent = n;
	bar.append(es ? "Radios con Capsule instalado: " : "Radios flashed with Capsule: ", strong);
	document.body.prepend(bar);
}

show().catch(() => {});
