// SPDX-License-Identifier: MIT
// Copyright (c) 2026 W5ADH
// "Try it before you flash": the radio's screen code (the firmware's UI host simulator, built for the browser by
// .github/workflows/emulator.yml into static/emu/<tree>/) running on the flasher's page, for the radio being
// installed (the "bubble:radio" event app.js sends). It loads only when the visitor starts it. Keys, a hold-to-talk
// PTT and a simulated call drive it; nothing connects to a radio.

import { STYLES, displaySize } from "./bubble-screen.js?v=6";

const box = document.querySelector("[data-bubble-emu]");
const base = new URL("../../", import.meta.url);
// the simulator tree each radio's screens come from (radios.json flash.board), and its Visual style numbers in
// STYLES order (UI_STYLE_* of that tree: the DM-32UV's custom-ui.patch, tyt/core/ui/ui_svc.h)
const TREES = { dm32: "dm32", md380: "tyt", mduv380: "tyt" };
const STYLE_IDS = { dm32: (i) => 4 + i, tyt: (i) => (i === 0 ? 2 : i === 1 ? 1 : i + 1) };
const KEYS = [["▲", "up"], ["MENU", "ok"], ["▼", "down"], ["BACK", "back"], ["★ QUICK", "quick"], ["#", "ctx"],
	["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6"], ["7", "7"], ["8", "8"], ["9", "9"], ["0", "0"]];
const KEYBOARD = { ArrowUp: "up", ArrowDown: "down", Enter: "ok", Escape: "back", Backspace: "back", "*": "quick", "#": "ctx" };

const h = (tag, attrs = {}, ...kids) => {
	const e = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) k.startsWith("on") ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v);
	e.append(...kids);
	return e;
};

let current = null;	// { tree, radio, stop }

function render(radio) {
	const tree = TREES[radio?.flash?.board];
	if (!box) return;
	if (current?.tree === tree && current.radio?.id === radio?.id) return;
	current?.stop?.();
	current = { tree, radio };
	box.hidden = !tree;
	if (!tree) return box.replaceChildren();
	const start = h("button", { type: "button", class: "bx-btn bx-btn-main" }, "Start the emulator");
	box.replaceChildren(
		h("div", { class: "bx-emu-intro" },
			h("h2", {}, `Try the ${radio.name} before you flash`),
			h("p", {}, "This runs the firmware's own screen code in your browser, with simulated radio traffic. Press keys, change the style, key up or take an incoming call. Nothing connects to a radio."),
			start, h("p", { class: "bx-emu-small" }, "About 2 MB to load. Keyboard: arrows, Enter, Esc, digits, space to talk.")));
	start.addEventListener("click", () => launch(tree, radio, start));
}

async function launch(tree, radio, start) {
	start.disabled = true;
	start.textContent = "Loading…";
	let mod;
	try {
		// the build's source commit (emulator.yml) on the addresses: a new build is fetched, never an old saved copy
		const v = (await (await fetch(new URL("static/emu/source.txt", base), { cache: "no-cache" })).text()).trim().slice(0, 12);
		const { default: createEmu } = await import(new URL(`static/emu/${tree}/emu.mjs?v=${v}`, base).href);
		mod = await createEmu({ locateFile: (f) => new URL(`static/emu/${tree}/${f}?v=${v}`, base).href });
	} catch (e) {
		start.disabled = false;
		start.textContent = "Start the emulator";
		start.after(h("p", { class: "bx-emu-small" }, "The emulator could not load. Try again in a moment."));
		return;
	}
	if (current?.tree !== tree || current.radio?.id !== radio.id) return;	// another radio was picked meanwhile
	const [dw, dh] = displaySize(radio);
	const geom = `${dw}x${dh}`;
	const run = (s) => mod.ccall("emu_run", "number", ["string"], [s]);
	let style = 0;
	if (!mod.ccall("emu_start", "number", ["string", "number"], [geom, STYLE_IDS[tree](style)])) return;
	const w = mod._emu_width(), hgt = mod._emu_height();
	const canvas = h("canvas", { width: w, height: hgt, class: `bx-emu-screen ${dw > dh ? "wide" : "tall"}`, role: "img",
		"aria-label": `${radio.name} screen` });
	const ctx = canvas.getContext("2d");
	const img = ctx.createImageData(w, hgt);
	const draw = () => {
		const p = mod._emu_frame();
		img.data.set(mod.HEAPU8.subarray(p, p + w * hgt * 4));
		ctx.putImageData(img, 0, 0);
	};
	const press = (token) => { run(token); draw(); };

	const styleSel = h("select", { "aria-label": "Visual style" }, ...STYLES.map(([n], i) => h("option", { value: String(i) }, n)));
	styleSel.addEventListener("change", () => { style = Number(styleSel.value); mod._emu_style(STYLE_IDS[tree](style)); draw(); });
	const keys = h("div", { class: "bx-emu-keys" }, ...KEYS.map(([label, token]) =>
		h("button", { type: "button", onclick: () => press(token), "aria-label": label === "▲" ? "Up" : label === "▼" ? "Down" : label }, label)));
	const ptt = h("button", { type: "button", class: "bx-emu-ptt", "aria-label": "Push to talk (hold)" }, "PTT");
	let talking = false;
	const talk = (on) => { if (on === talking) return; talking = on; ptt.classList.toggle("on", on); press(on ? "pttdown" : "pttup"); };
	ptt.addEventListener("pointerdown", (e) => { e.preventDefault(); ptt.setPointerCapture(e.pointerId); talk(true); });
	for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) ptt.addEventListener(ev, () => talk(false));
	const sim = h("div", { class: "bx-emu-sim" },
		h("button", { type: "button", onclick: () => press("rx:9991234,91,g") }, "Incoming call"),
		h("button", { type: "button", onclick: () => press("rxend") }, "End call"),
		h("button", { type: "button", onclick: () => { mod.ccall("emu_start", "number", ["string", "number"], [geom, STYLE_IDS[tree](style)]); draw(); } }, "Reset"));
	const panel = h("div", { class: "bx-emu" },
		h("div", { class: "bx-emu-radio" }, canvas),
		h("div", { class: "bx-emu-controls" },
			h("label", { class: "bx-emu-style" }, "Visual style", styleSel), ptt, keys, sim,
			h("p", { class: "bx-emu-small" }, "Sample stations and channels are made up. The screen code is the firmware's; the radio around it is simulated.")));
	box.replaceChildren(h("h2", {}, `${radio.name} emulator`), panel);

	const onKey = (e) => {
		if (!panel.isConnected || e.target.closest?.("select, input, textarea")) return;
		if (e.key === " ") { e.preventDefault(); if (!e.repeat) talk(true); return; }
		const token = KEYBOARD[e.key] || (/^[0-9]$/.test(e.key) ? e.key : null);
		if (token && canvas.getBoundingClientRect().bottom > 0) { e.preventDefault(); press(token); }
	};
	const onKeyUp = (e) => { if (e.key === " ") talk(false); };
	document.addEventListener("keydown", onKey);
	document.addEventListener("keyup", onKeyUp);
	// time passes for the radio while the panel is on screen: animations, timeouts, the end of a call
	let visible = true;
	const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
	io.observe(canvas);
	const timer = setInterval(() => { if (visible && !document.hidden) press("wait:150"); }, 150);
	draw();
	current.stop = () => { clearInterval(timer); io.disconnect(); document.removeEventListener("keydown", onKey); document.removeEventListener("keyup", onKeyUp); };
}

if (box) {
	document.addEventListener("bubble:radio", (e) => e.detail && render(e.detail));
	fetch(new URL("data/radios.json", base)).then((r) => r.json())
		.then((d) => { if (!current) render(d.radios.find((x) => x.flash.board === box.dataset.bubbleEmu)); }).catch(() => {});
}
