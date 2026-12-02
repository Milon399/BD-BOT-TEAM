// ╔══════════════════════════════════════════════════════════════════╗
// ║  WELCOME (event) — স্টাইলিশ ইউনিকোড সাপোর্ট সহ, সব এক ফাইলে        ║
// ║  Author: 𝕸𝖎𝖑𝖔𝖓                                                      ║
// ║  রাখো: scripts/events/welcome.js (পুরনোটার জায়গায়) — ব্যস।         ║
// ║  সবসময় চালু (অন/অফ নেই)। ফন্ট বট নিজে নেট থেকে একবার নামিয়ে নেয়।  ║
// ╚══════════════════════════════════════════════════════════════════╝
const { drive } = global.utils;
const { nickNameBot } = global.GoatBot.config;
const fs = require("fs-extra");
const path = require("path");
const os = require("os");
const axios = require("axios");
// canvas বা @napi-rs/canvas — যেটা আছে (ভেরিয়েবল দিয়ে require, যাতে অটো-ইনস্টল না চলে)
const C = (() => {
	for (const n of ["canvas", "@napi-rs/canvas"]) { try { return require(n); } catch (e) {} }
	throw new Error("[welcome] canvas প্যাকেজ পাওয়া যায়নি (npm i canvas)");
})();

// ===================== ১. টেক্সট ফিটিং (গ্রাফিম-সেফ) =====================
const T = (() => {
// কোনো নর্মালাইজেশন নেই, কোনো অক্ষর বাদ/বদল নেই। শুধু গ্রাফিম ক্লাস্টার ধরে লাইন ভাঙে।

const seg = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
// ভিরাম (হসন্ত) ও ZWJ দিয়ে শেষ হওয়া ক্লাস্টার পরের ক্লাস্টারের সাথে জোড়া থাকবে (যুক্তাক্ষর ভাঙবে না)
const VIRAMA = /[\u094D\u09CD\u0A4D\u0ACD\u0B4D\u0BCD\u0C4D\u0CCD\u0D4D\u0DCA\u1039\u17D2\u1B44\uA9C0\uA8C4\uA953\u200D]$/;

function graphemes(s) {
	const raw = seg ? Array.from(seg.segment(s), (x) => x.segment) : Array.from(s);
	const out = [];
	for (let i = 0; i < raw.length; i++) {
		let g = raw[i];
		while (VIRAMA.test(g) && i + 1 < raw.length) g += raw[++i];
		out.push(g);
	}
	return out;
}

const RTL_RE = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const LTR_RE = /[A-Za-z\u00C0-\u024F\u0900-\u09FF\u3040-\u30FF\u4E00-\u9FFF]/;
function isRTL(s) {
	for (const ch of s) {
		if (RTL_RE.test(ch)) return true;
		if (LTR_RE.test(ch)) return false;
	}
	return false;
}

const width = (ctx, s) => ctx.measureText(s).width;

// গ্রিডি র‍্যাপ: আগে শব্দ ধরে, শব্দ নিজেই বেশি বড় হলে গ্রাফিম ধরে ভাঙে। কোনো অক্ষর কাটে না।
function wrapLines(ctx, text, maxW) {
	const lines = [];
	for (const para of String(text).split(/\r?\n/)) {
		let line = "";
		for (const tok of para.split(/(\s+)/)) {
			if (!tok) continue;
			if (width(ctx, line + tok) <= maxW) { line += tok; continue; }
			if (/^\s+$/.test(tok)) { if (line.trim()) lines.push(line.trimEnd()); line = ""; continue; }
			if (line.trim()) {
				lines.push(line.trimEnd());
				line = "";
				if (width(ctx, tok) <= maxW) { line = tok; continue; }
			}
			let acc = line;
			for (const g of graphemes(tok)) {
				if (acc && width(ctx, acc + g) > maxW) { lines.push(acc.trimEnd()); acc = g; }
				else acc += g;
			}
			line = acc;
		}
		lines.push(line.trimEnd());
	}
	return lines.length ? lines : [""];
}

// o: { maxW, maxH, maxSize, minSize, stack, maxLines, lh }
// আগে এক লাইনে (সাইজ কিছুটা কমিয়ে) ঢোকানোর চেষ্টা, না হলে একাধিক লাইনে। কোনো অক্ষর কাটে না।
function fitText(ctx, text, o) {
	const lh = o.lh || 1.3, maxLines = o.maxLines || 1;
	const tryFit = (size, lim) => {
		ctx.font = `${size}px ${o.stack}`;
		const lines = wrapLines(ctx, text, o.maxW);
		return lines.length <= lim && lines.length * size * lh <= (o.maxH || 1e9) ? { size, lines, font: ctx.font, lh } : null;
	};
	if (maxLines > 1) for (let s = o.maxSize; s >= Math.max(o.minSize, Math.round(o.maxSize * 0.72)); s--) { const r = tryFit(s, 1); if (r) return r; }
	for (let s = o.maxSize; s >= o.minSize; s--) { const r = tryFit(s, maxLines); if (r) return r; }
	ctx.font = `${o.minSize}px ${o.stack}`;
	return { size: o.minSize, lines: wrapLines(ctx, text, o.maxW), font: ctx.font, lh }; // বেশি হলেও লাইন বাড়বে, অক্ষর কাটবে না
}

function drawFit(ctx, res, x, yCenter, o) {
	const maxH = o.maxH || 1e9;
	const step = Math.min(res.size * res.lh, maxH / res.lines.length);
	const y0 = yCenter - ((res.lines.length - 1) * step) / 2;
	const rtl = isRTL(res.lines.join(" "));
	ctx.save();
	ctx.font = res.font;
	ctx.fillStyle = o.color || "#fff";
	ctx.textBaseline = "middle";
	if (o.shadow) { ctx.shadowColor = o.shadow; ctx.shadowBlur = 8; }
	let ax = x;
	if (o.align === "center") ctx.textAlign = "center";
	else if (rtl) { try { ctx.direction = "rtl"; } catch (e) {} ctx.textAlign = "right"; ax = x + (o.maxW || 0); }
	else ctx.textAlign = "left";
	res.lines.forEach((l, i) => ctx.fillText(l, ax, y0 + i * step));
	ctx.restore();
	return { lines: res.lines.length };
}

return { graphemes, isRTL, wrapLines, fitText, drawFit };

})();

// ===================== ২. ফন্ট (নামের লেখা অনুযায়ী নেট থেকে একবার নামে, তারপর temp-এ থাকে) =====================
const Fonts = (() => {
	const GF = "https://github.com/google/fonts/raw/main/ofl/";
	const JD = "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/";
	const enc = (s) => s.replace(/\[/g, "%5B").replace(/\]/g, "%5D").replace(/,/g, "%2C");
	// একই ফন্টের একাধিক সম্ভাব্য ফাইলনাম/মিরর — যেটা আগে মেলে (এবং গ্লিফ যাচাইয়ে পাস করে) সেটাই রাখা হয়
	const U = (...paths) => paths.flatMap((p) => [GF + enc(p), JD + enc(p)]);
	const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u;
	// ক্রমটাই ফলব্যাক ক্রম: { family, file, urls, cp (যাচাইয়ের অক্ষর), re (কখন লাগবে) }
	const SRC = [
		{ family: "MB-Poppins-Medium", file: "Poppins-Medium.ttf", urls: U("poppins/Poppins-Medium.ttf"), cp: 0x41, always: true },
		{ family: "MB-Poppins-Bold", file: "Poppins-Bold.ttf", urls: U("poppins/Poppins-Bold.ttf"), cp: 0x41, always: true },
		{ family: "MB-Poppins-BoldItalic", file: "Poppins-BoldItalic.ttf", urls: U("poppins/Poppins-BoldItalic.ttf"), cp: 0x41, always: true },
		{ family: "MB-Poppins-Italic", file: "Poppins-Italic.ttf", urls: U("poppins/Poppins-Italic.ttf"), cp: 0x41, always: true },
		// রঙিন ইমোজি (CBDT সংস্করণ — Cairo/Pango এটাই আঁকতে পারে)
		{ family: "MB-Emoji", file: "NotoColorEmoji.ttf", urls: ["https://github.com/googlefonts/noto-emoji/raw/main/fonts/NotoColorEmoji.ttf", "https://cdn.jsdelivr.net/gh/googlefonts/noto-emoji@main/fonts/NotoColorEmoji.ttf"], cp: 0x1f525, re: EMOJI_RE },
		{ family: "MB-NotoSans", file: "NotoSans.ttf", urls: U("notosans/NotoSans[wdth,wght].ttf", "notosans/NotoSans-Regular.ttf"), cp: 0x300, re: /[\u0300-\u036F\u20D0-\u20FF\u0370-\u052F]/u },
		{ family: "MB-Bengali", file: "NotoSansBengali.ttf", urls: U("notosansbengali/NotoSansBengali[wdth,wght].ttf", "notosansbengali/NotoSansBengali-Regular.ttf"), cp: 0x995, re: /\p{Script=Bengali}/u },
		{ family: "MB-Devanagari", file: "NotoSansDevanagari.ttf", urls: U("notosansdevanagari/NotoSansDevanagari[wdth,wght].ttf", "notosansdevanagari/NotoSansDevanagari-Regular.ttf"), cp: 0x915, re: /\p{Script=Devanagari}/u },
		{ family: "MB-Arabic", file: "NotoSansArabic.ttf", urls: U("notosansarabic/NotoSansArabic[wdth,wght].ttf", "notosansarabic/NotoSansArabic-Regular.ttf"), cp: 0x639, re: /[\p{Script=Arabic}\p{Script=Hebrew}]/u },
		{ family: "MB-Symbols", file: "NotoSansSymbols.ttf", urls: U("notosanssymbols/NotoSansSymbols[wght].ttf", "notosanssymbols/NotoSansSymbols-Regular.ttf"), cp: 0x2605, re: /[\u2190-\u2BFF\u{1F000}-\u{1F2FF}]/u },
		{ family: "MB-Symbols2", file: "NotoSansSymbols2.ttf", urls: U("notosanssymbols2/NotoSansSymbols2-Regular.ttf"), cp: 0x2620, re: /[\u2190-\u2BFF\u{1F000}-\u{1F2FF}\u{1D100}-\u{1D1FF}]/u },
		{ family: "MB-Math", file: "NotoSansMath.ttf", urls: U("notosansmath/NotoSansMath-Regular.ttf"), cp: 0x1d400, re: /[\u1D00-\u1DBF\u2070-\u209F\u2100-\u214F\u{1D400}-\u{1D7FF}]/u },
		{ family: "MB-JP", file: "NotoSansJP.ttf", urls: U("notosansjp/NotoSansJP[wght].ttf"), cp: 0x3042, re: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u },
		{ family: "MB-SC", file: "NotoSansSC.ttf", urls: U("notosanssc/NotoSansSC[wght].ttf"), cp: 0x4e2d, re: /\p{Script=Han}/u },
		{ family: "MB-KR", file: "NotoSansKR.ttf", urls: U("notosanskr/NotoSansKR[wght].ttf"), cp: 0xbc00, re: /\p{Script=Hangul}/u },
		{ family: "MB-Thai", file: "NotoSansThai.ttf", urls: U("notosansthai/NotoSansThai[wdth,wght].ttf", "notosansthai/NotoSansThai-Regular.ttf"), cp: 0xe01, re: /\p{Script=Thai}/u },
		{ family: "MB-Tibetan", file: "NotoSerifTibetan.ttf", urls: U("notoseriftibetan/NotoSerifTibetan[wght].ttf", "notoseriftibetan/NotoSerifTibetan-Regular.ttf", "notosanstibetan/NotoSansTibetan[wght].ttf"), cp: 0xf40, re: /\p{Script=Tibetan}/u },
		{ family: "MB-Javanese", file: "NotoSansJavanese.ttf", urls: U("notosansjavanese/NotoSansJavanese[wght].ttf", "notosansjavanese/NotoSansJavanese-Regular.ttf"), cp: 0xa98f, re: /\p{Script=Javanese}/u },
		{ family: "MB-Balinese", file: "NotoSansBalinese.ttf", urls: U("notosansbalinese/NotoSansBalinese[wght].ttf", "notosansbalinese/NotoSansBalinese-Regular.ttf"), cp: 0x1b13, re: /\p{Script=Balinese}/u },
		{ family: "MB-Hiero", file: "NotoSansEgyptianHieroglyphs.ttf", urls: U("notosansegyptianhieroglyphs/NotoSansEgyptianHieroglyphs-Regular.ttf"), cp: 0x13288, re: /[\u{13000}-\u{1342F}]/u },
		{ family: "MB-Cuneiform", file: "NotoSansCuneiform.ttf", urls: U("notosanscuneiform/NotoSansCuneiform-Regular.ttf"), cp: 0x1219c, re: /[\u{12000}-\u{1254F}]/u }
	];

	const DIR = path.join(os.tmpdir(), "welcome-fonts-v1");
	let ALL = [];
	const registered = new Set(), failed = new Set(), STACK = {};

	const q = (list) => list.filter((f) => ALL.some((a) => a[0] === f)).map((f) => `"${f}"`).concat("sans-serif").join(", ");
	function buildStacks() {
		ALL = SRC.filter((s) => fs.existsSync(path.join(DIR, s.file))).map((s) => [s.family, s.file]);
		const rest = SRC.slice(4).map((s) => s.family);
		Object.assign(STACK, {
			name: q(["MB-Poppins-Medium", ...rest]),
			nameBold: q(["MB-Poppins-Bold", ...rest]),
			label: q(["MB-Poppins-Medium"]),
			title: q(["MB-Poppins-BoldItalic"]),
			italic: q(["MB-Poppins-Italic"]),
			bold: q(["MB-Poppins-Bold"])
		});
	}
	function registerAll() {
		for (const [family, file] of ALL) {
			if (registered.has(family)) continue;
			try {
				if (C.registerFont) C.registerFont(path.join(DIR, file), { family });
				else C.GlobalFonts.registerFromPath(path.join(DIR, file), family);
				registered.add(family);
			} catch (e) { console.error("[welcome] font load failed:", file, e.message); }
		}
	}
	// কার্ড আঁকার আগে সব ফন্ট রেজিস্টার (সিঙ্ক্রোনাস)
	function ensureFonts() { fs.mkdirSync(DIR, { recursive: true }); buildStacks(); registerAll(); }

// ---------- cmap পার্সার (কোন কোডপয়েন্ট কোন ফন্টে আছে) ----------
function parseCmap(file) {
	const b = fs.readFileSync(file);
	const n = b.readUInt16BE(4);
	let off = 0;
	for (let i = 0; i < n; i++) if (b.toString("latin1", 12 + i * 16, 16 + i * 16) === "cmap") off = b.readUInt32BE(20 + i * 16);
	if (!off) return () => false;
	const subs = [];
	for (let i = 0; i < b.readUInt16BE(off + 2); i++)
		subs.push({ p: b.readUInt16BE(off + 4 + i * 8), e: b.readUInt16BE(off + 6 + i * 8), o: off + b.readUInt32BE(off + 8 + i * 8) });
	const pick = (f) => subs.filter((s) => b.readUInt16BE(s.o) === f);
	const t12 = pick(12)[0], t4 = pick(4)[0];
	const ranges = [];
	if (t12) {
		const g = b.readUInt32BE(t12.o + 12);
		for (let i = 0; i < g; i++) ranges.push([b.readUInt32BE(t12.o + 16 + i * 12), b.readUInt32BE(t12.o + 20 + i * 12)]);
	}
	if (t4) {
		const sc = b.readUInt16BE(t4.o + 6) / 2;
		for (let i = 0; i < sc; i++) {
			const end = b.readUInt16BE(t4.o + 14 + i * 2);
			const start = b.readUInt16BE(t4.o + 16 + sc * 2 + i * 2);
			if (start !== 0xffff) ranges.push([start, end]);
		}
	}
	return (cp) => ranges.some(([s, e]) => cp >= s && cp <= e);
}

const cmaps = {};
function fontHas(family, cp) {
	const file = (ALL.find((a) => a[0] === family) || [])[1];
	if (!file) return false;
	if (!cmaps[family]) cmaps[family] = parseCmap(path.join(DIR, file));
	return cmaps[family](cp);
}

const IGNORABLE = (c) => (c >= 0xfe00 && c <= 0xfe0f) || (c >= 0x200b && c <= 0x200f) || (c >= 0x202a && c <= 0x202e) || (c >= 0x2060 && c <= 0x206f) || (c >= 0xe0000 && c <= 0xe007f) || c === 0x20 || c === 10 || c === 13;

// যেসব অক্ষরের গ্লিফ কোনো রেজিস্টার্ড ফন্টে নেই (□ আসবে) তার তালিকা
function uncovered(text) {
	const miss = [];
	for (const ch of String(text)) {
		const cp = ch.codePointAt(0);
		if (IGNORABLE(cp)) continue;
		if (!ALL.some(([fam]) => fontHas(fam, cp)) && !miss.includes(ch)) miss.push(ch);
	}
	return miss;
}

	// নামের লেখায় যে স্ক্রিপ্ট আছে তার ফন্টই শুধু নামে। ফাইলে সত্যিই ওই গ্লিফ আছে কি না যাচাই করে তবেই রাখে।
	async function doPrepare(text) {
		fs.mkdirSync(DIR, { recursive: true });
		const jobs = SRC.filter((s) => (s.always || s.re.test(text)) && !fs.existsSync(path.join(DIR, s.file)) && !failed.has(s.file));
		await Promise.all(jobs.map(async (s) => {
			for (const url of s.urls) {
				const part = path.join(DIR, s.file + ".part");
				try {
					const r = await axios({ method: "GET", url, responseType: "arraybuffer", timeout: 120000, maxContentLength: 100 * 1024 * 1024 });
					const buf = Buffer.from(r.data);
					if (buf.length < 4000) continue;
					fs.writeFileSync(part, buf);
					if (parseCmap(part)(s.cp)) { fs.renameSync(part, path.join(DIR, s.file)); return; }
					fs.unlinkSync(part);
				} catch (e) { try { fs.unlinkSync(part); } catch (_) {} }
			}
			failed.add(s.file);
			console.warn("[welcome] ফন্ট নামানো যায়নি: " + s.file + " (ওই ধরনের অক্ষর □ আসতে পারে)");
		}));
		ensureFonts();
	}
	let chain = Promise.resolve();
	const prepare = (text) => (chain = chain.then(() => doPrepare(String(text))).catch((e) => console.error("[welcome] font prepare:", e.message)));

	return { ensureFonts, prepare, STACK, uncovered: (t) => { ensureFonts(); return uncovered(t); } };
})();

// ===================== ৩. কার্ড আঁকা =====================
const Card = (() => {

const W = 1536, H = 1024;
const GOLD = "#f5c542";

// ---------- ছোট হেল্পার ----------
function rr(c, x, y, w, h, r) {
	c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
	c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function goldGrad(c, y0, y1) {
	const g = c.createLinearGradient(0, y0, 0, y1);
	g.addColorStop(0, "#fff6bf"); g.addColorStop(0.5, "#f5c542"); g.addColorStop(1, "#a8701a");
	return g;
}
function glow(c, color, lw, blur, path) {
	c.save(); c.shadowColor = color; c.shadowBlur = blur; c.strokeStyle = color; c.lineWidth = lw; path(); c.stroke(); c.restore();
}
function spaced(c, text, cx, y, gap) { // ঠিক-করা লেটার-স্পেসিং (শুধু স্ট্যাটিক ইংরেজি লেখার জন্য)
	const ws = Array.from(text).map((ch) => c.measureText(ch).width);
	const total = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
	let x = cx - total / 2; c.textAlign = "left";
	Array.from(text).forEach((ch, i) => { c.fillText(ch, x, y); x += ws[i] + gap; });
}

// ---------- আইকন ----------
function iUser(c, cx, cy, s, col) {
	c.save(); c.fillStyle = col; c.beginPath(); c.arc(cx, cy - s * 0.22, s * 0.26, 0, 7); c.fill();
	c.beginPath(); c.ellipse(cx, cy + s * 0.46, s * 0.42, s * 0.3, 0, Math.PI, 0); c.fill(); c.restore();
}
function iGroup(c, cx, cy, s, col) { iUser(c, cx - s * 0.32, cy + s * 0.05, s * 0.7, col); iUser(c, cx + s * 0.32, cy + s * 0.05, s * 0.7, col); iUser(c, cx, cy - s * 0.02, s * 0.85, col); }
function iCheck(c, cx, cy, r, bg) {
	c.save(); c.fillStyle = bg; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
	c.strokeStyle = "#fff"; c.lineWidth = r * 0.28; c.lineCap = "round"; c.lineJoin = "round";
	c.beginPath(); c.moveTo(cx - r * 0.45, cy); c.lineTo(cx - r * 0.1, cy + r * 0.38); c.lineTo(cx + r * 0.5, cy - r * 0.35); c.stroke(); c.restore();
}
function iFb(c, cx, cy, r, F) {
	c.save(); c.fillStyle = "#1877f2"; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
	c.fillStyle = "#fff"; c.font = `${r * 1.7}px ${F.bold}`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText("f", cx + r * 0.06, cy + r * 0.62); c.restore();
}
function iCal(c, cx, cy, s) {
	c.save(); c.strokeStyle = GOLD; c.fillStyle = GOLD; c.lineWidth = 3; rr(c, cx - s * 0.5, cy - s * 0.42, s, s * 0.9, 5); c.stroke();
	c.fillRect(cx - s * 0.5, cy - s * 0.42, s, s * 0.22);
	for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) c.fillRect(cx - s * 0.34 + i * s * 0.26, cy - s * 0.06 + j * s * 0.24, s * 0.14, s * 0.14); c.restore();
}
function iCrown(c, cx, cy, s) {
	c.save(); c.fillStyle = goldGrad(c, cy - s / 2, cy + s / 2); c.beginPath();
	c.moveTo(cx - s * 0.5, cy + s * 0.35); c.lineTo(cx - s * 0.55, cy - s * 0.3); c.lineTo(cx - s * 0.2, cy + s * 0.02); c.lineTo(cx, cy - s * 0.45);
	c.lineTo(cx + s * 0.2, cy + s * 0.02); c.lineTo(cx + s * 0.55, cy - s * 0.3); c.lineTo(cx + s * 0.5, cy + s * 0.35); c.closePath(); c.fill(); c.restore();
}
function iShield(c, cx, cy, s) {
	c.save(); c.strokeStyle = GOLD; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy - s * 0.5); c.lineTo(cx + s * 0.45, cy - s * 0.3); c.lineTo(cx + s * 0.4, cy + s * 0.15);
	c.quadraticCurveTo(cx + s * 0.3, cy + s * 0.4, cx, cy + s * 0.52); c.quadraticCurveTo(cx - s * 0.3, cy + s * 0.4, cx - s * 0.4, cy + s * 0.15); c.lineTo(cx - s * 0.45, cy - s * 0.3); c.closePath(); c.stroke();
	c.fillStyle = GOLD; c.beginPath(); c.arc(cx, cy - s * 0.05, s * 0.12, 0, 7); c.fill(); c.restore();
}
function iGlobe(c, cx, cy, s) {
	c.save(); c.fillStyle = "#e8eefc"; c.beginPath(); c.arc(cx, cy, s * 0.48, 0, 7); c.fill();
	c.strokeStyle = "#0a0f1c"; c.lineWidth = 2; c.beginPath(); c.ellipse(cx, cy, s * 0.2, s * 0.48, 0, 0, 7); c.moveTo(cx - s * 0.48, cy); c.lineTo(cx + s * 0.48, cy); c.stroke(); c.restore();
}
function iStar(c, cx, cy, s, col) {
	c.save(); c.fillStyle = col || goldGrad(c, cy - s, cy + s); c.beginPath();
	for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.22 : s * 0.5, a = -Math.PI / 2 + (i * Math.PI) / 5; c.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
	c.closePath(); c.fill(); c.restore();
}
function iHeart(c, cx, cy, s) {
	c.save(); c.fillStyle = GOLD; c.beginPath(); c.moveTo(cx, cy + s * 0.4);
	c.bezierCurveTo(cx - s * 0.7, cy - s * 0.05, cx - s * 0.3, cy - s * 0.6, cx, cy - s * 0.2);
	c.bezierCurveTo(cx + s * 0.3, cy - s * 0.6, cx + s * 0.7, cy - s * 0.05, cx, cy + s * 0.4); c.fill(); c.restore();
}

// ---------- ডেকোরেশন ----------
function laurel(c, cx, cy, R, mirror) {
	for (let i = 0; i < 9; i++) {
		const t = i / 8, a = (150 + t * 100) * (Math.PI / 180), px = cx + R * Math.cos(a) * (mirror ? -1 : 1), py = cy + R * Math.sin(a);
		c.save(); c.translate(px, py); c.rotate((mirror ? -1 : 1) * (a + Math.PI / 2) + (mirror ? Math.PI : 0) - 0.5);
		c.fillStyle = goldGrad(c, -R * 0.12, R * 0.12); c.shadowColor = GOLD; c.shadowBlur = 8;
		c.beginPath(); c.ellipse(0, 0, R * 0.17, R * 0.065, 0, 0, 7); c.fill(); c.restore();
	}
}
function avatar(c, img, cx, cy, r) {
	c.save(); c.shadowColor = GOLD; c.shadowBlur = 26; c.fillStyle = goldGrad(c, cy - r, cy + r); c.beginPath(); c.arc(cx, cy, r + 9, 0, 7); c.fill(); c.restore();
	c.save(); c.fillStyle = "#05060d"; c.beginPath(); c.arc(cx, cy, r + 3, 0, 7); c.fill(); c.restore();
	c.save(); c.beginPath(); c.arc(cx, cy, r, 0, 7); c.clip();
	const iw = img.width || 1, ih = img.height || 1, sc = Math.max((2 * r) / iw, (2 * r) / ih);
	c.drawImage(img, cx - (iw * sc) / 2, cy - (ih * sc) / 2, iw * sc, ih * sc); c.restore();
}
function panel(c, x, y, w, h, color) {
	c.save(); rr(c, x, y, w, h, 26); c.fillStyle = "rgba(4,6,12,0.93)"; c.fill(); c.restore();
	glow(c, color, 5, 24, () => rr(c, x, y, w, h, 26));
	c.save(); c.strokeStyle = "rgba(245,197,66,0.85)"; c.lineWidth = 2; rr(c, x + 8, y + 8, w - 16, h - 16, 20); c.stroke(); c.restore();
}
function tab(c, F, cx, y, w, h, label, icon) {
	const x = cx - w / 2;
	c.save(); rr(c, x, y, w, h, 20); c.fillStyle = "#060812"; c.fill(); glow(c, GOLD, 3, 12, () => rr(c, x, y, w, h, 20)); c.restore();
	icon(c, x + 52, y + h / 2);
	c.save(); c.font = `36px ${F.bold}`; c.fillStyle = goldGrad(c, y, y + h); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(label, cx + 30, y + h / 2 + 2); c.restore();
}

// ---------- ডায়নামিক ইনফো সারি ----------
// rows: [{ icon(c,x,y), label, value, maxLines, badge }]
function drawRows(c, F, rows, g) {
	let base = g.base;
	const measure = () => rows.map((r) => {
		const res = T.fitText(c, r.value, { maxW: g.valW - (r.badge ? 40 : 0), maxSize: g.size, minSize: 15, stack: F.name, maxLines: r.maxLines || 1, lh: 1.22 });
		return { res, h: Math.max(base, res.lines.length * res.size * 1.22 + 8) };
	});
	let m = measure(), total = m.reduce((a, b) => a + b.h, 0);
	const avail = g.bottom - g.top;
	if (total > avail) { base = Math.max(34, base - (total - avail) / rows.length); m = measure(); }
	let y = g.top;
	rows.forEach((r, i) => {
		const h = m[i].h, cy = y + h / 2;
		r.icon(c, g.xIcon, cy);
		c.save(); c.font = `${g.lsize}px ${F.label}`; c.fillStyle = "#e9eefc"; c.textAlign = "left"; c.textBaseline = "middle";
		c.fillText(r.label, g.xLabel, cy); c.fillText(":", g.xColon, cy); c.restore();
		T.drawFit(c, m[i].res, g.xVal, cy, { color: r.color || "#fff", maxW: g.valW - (r.badge ? 40 : 0), maxH: h });
		if (r.badge) {
			const lw = Math.max(...m[i].res.lines.map((l) => (c.font = m[i].res.font, c.measureText(l).width)));
			r.badge(c, g.xVal + Math.min(lw, g.valW - 40) + 24, cy);
		}
		if (i < rows.length - 1) { c.save(); c.strokeStyle = "rgba(255,255,255,0.10)"; c.lineWidth = 1; c.beginPath(); c.moveTo(g.xIcon - 14, y + h); c.lineTo(g.xVal + g.valW, y + h); c.stroke(); c.restore(); }
		y += h;
	});
}

// ---------- প্লেসহোল্ডার অ্যাভাটার ----------
function placeholder(createCanvas, F, text) {
	const cv = createCanvas(400, 400), c = cv.getContext("2d");
	const g = c.createLinearGradient(0, 0, 400, 400); g.addColorStop(0, "#1b3a8a"); g.addColorStop(1, "#6b21a8");
	c.fillStyle = g; c.fillRect(0, 0, 400, 400);
	const gs = T.graphemes(String(text || "?"));
	const first = gs.find((g) => /[\p{L}\p{N}]/u.test(g)) || gs[0] || "?";
	c.fillStyle = "#fff"; c.font = `200px ${F.nameBold}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(first, 200, 215);
	return cv;
}

// ---------- মূল ফাংশন ----------
// d: { memberName, memberUid, memberId, joinDate, rank, addedByName, addedByUid, addedByAdmin, groupName, totalMembers, groupType, createdOn }
// imgs: { member, addedBy, group }  (null হলে প্লেসহোল্ডার)
// cfg: { title, official, subtitle, footerTop, footerMain, tagLeft, tagRight, verified }
function drawCard(createCanvas, F, d, imgs, cfg) {
	const cv = createCanvas(W, H), c = cv.getContext("2d");
	imgs = imgs || {};

	// পটভূমি + গ্লো
	c.fillStyle = "#04050b"; c.fillRect(0, 0, W, H);
	[[0, 80, 520, "rgba(30,90,255,0.45)"], [W, 140, 520, "rgba(30,90,255,0.35)"], [60, H - 60, 480, "rgba(170,60,255,0.40)"], [W - 40, H - 40, 520, "rgba(40,220,80,0.30)"], [W / 2, 40, 420, "rgba(245,197,66,0.18)"]].forEach(([x, y, r, col]) => {
		const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
	});
	glow(c, GOLD, 5, 18, () => rr(c, 8, 8, W - 16, H - 16, 28));
	c.save(); c.strokeStyle = "rgba(60,120,255,0.8)"; c.lineWidth = 2; rr(c, 20, 20, W - 40, H - 40, 22); c.stroke(); c.restore();

	// টাইটেল
	let ts = 130; c.font = `${ts}px ${F.title}`; ts = ts * Math.min(1, 760 / c.measureText(cfg.title).width); c.font = `${ts}px ${F.title}`;
	const tg = c.createLinearGradient(0, 40, 0, 150); tg.addColorStop(0, "#ffffff"); tg.addColorStop(0.5, "#b9bec8"); tg.addColorStop(0.55, "#6d7380"); tg.addColorStop(1, "#f4f6fa");
	c.save(); c.textAlign = "center"; c.textBaseline = "alphabetic"; c.shadowColor = "rgba(255,200,80,0.8)"; c.shadowBlur = 20; c.lineWidth = 6; c.strokeStyle = "#7a5410"; c.strokeText(cfg.title, 790, 135); c.fillStyle = tg; c.fillText(cfg.title, 790, 135); c.restore();
	iCrown(c, 760, 38, 80); iCrown(c, 478, 62, 46);
	c.save(); c.font = `46px ${F.bold}`; c.fillStyle = goldGrad(c, 150, 200); c.textBaseline = "alphabetic"; spaced(c, cfg.official, 830, 192, 10); c.restore();
	c.save(); c.strokeStyle = GOLD; c.lineWidth = 3; [[450, 560, 190], [1070, 1180, 190]].forEach(([a, b, y]) => { c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke(); }); c.restore();
	c.save(); c.font = `35px ${F.italic}`; c.fillStyle = "#fff"; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillText(cfg.subtitle, 905, 245); c.strokeStyle = GOLD; c.lineWidth = 2; c.beginPath(); c.moveTo(500, 235); c.lineTo(580, 235); c.moveTo(1230, 235); c.lineTo(1300, 235); c.stroke(); c.restore();
	c.save(); c.font = `54px ${F.italic}`; c.fillStyle = "#fff"; c.textAlign = "left"; c.fillText("Stay", 120, 70); c.fillText("Connected", 70, 120); c.restore(); iHeart(c, 398, 100, 30);

	// ফেসবুক লোগো
	laurel(c, 1370, 120, 120, false); laurel(c, 1370, 120, 120, true);
	c.save(); c.shadowColor = GOLD; c.shadowBlur = 22; c.fillStyle = goldGrad(c, 40, 200); c.beginPath(); c.arc(1370, 120, 82, 0, 7); c.fill(); c.restore(); iFb(c, 1370, 120, 72, F);

	// বাম: গ্রুপ পিকচার
	laurel(c, 300, 372, 215, false); laurel(c, 300, 372, 215, true);
	avatar(c, imgs.group || placeholder(createCanvas, F, d.groupName), 300, 365, 168);
	c.save(); c.beginPath(); c.moveTo(150, 466); c.lineTo(455, 466); c.lineTo(485, 494); c.lineTo(455, 522); c.lineTo(150, 522); c.lineTo(122, 494); c.closePath();
	c.fillStyle = goldGrad(c, 466, 522); c.shadowColor = GOLD; c.shadowBlur = 16; c.fill(); c.restore();
	c.save(); c.font = `32px ${F.title}`; c.fillStyle = "#2a1800"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Group Picture", 303, 495); c.restore(); iStar(c, 190, 495, 24, "#2a1800"); iStar(c, 416, 495, 24, "#2a1800");
	c.save(); c.font = `30px ${F.bold}`; c.fillStyle = goldGrad(c, 538, 566); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("Group Name", 322, 550); c.restore();
	c.save(); rr(c, 85, 565, 475, 68, 22); c.fillStyle = "#060812"; c.fill(); glow(c, GOLD, 3, 12, () => rr(c, 85, 565, 475, 68, 22)); c.restore();
	const gn = T.fitText(c, d.groupName, { maxW: 380, maxH: 58, maxSize: 40, minSize: 16, stack: F.nameBold, maxLines: 2, lh: 1.15 });
	T.drawFit(c, gn, 105, 599, { color: "#fff", maxW: 380, maxH: 58 });
	if (cfg.verified) iCheck(c, 520, 599, 17, "#1d9bf0");

	// New Member
	panel(c, 580, 290, 930, 310, "#2a7bff");
	tab(c, F, 1060, 270, 450, 68, "New Member", (cc, x, y) => iUser(cc, x, y, 44, GOLD));
	avatar(c, imgs.member || placeholder(createCanvas, F, d.memberName), 752, 450, 112);
	drawRows(c, F, [
		{ icon: (cc, x, y) => iUser(cc, x, y, 34, GOLD), label: "Name", value: d.memberName, maxLines: 2 },
		{ icon: (cc, x, y) => iFb(cc, x, y, 17, F), label: "Facebook ID", value: d.memberUid },
		{ icon: (cc, x, y) => iGroup(cc, x, y, 34, GOLD), label: "Member ID", value: d.memberId },
		{ icon: (cc, x, y) => iCal(cc, x, y, 32), label: "Join Date", value: d.joinDate },
		{ icon: (cc, x, y) => iCrown(cc, x, y, 36), label: "Group Rank", value: d.rank }
	], { top: 356, bottom: 585, base: 44, size: 33, lsize: 28, xIcon: 920, xLabel: 962, xColon: 1135, xVal: 1160, valW: 330 });

	// Added By
	panel(c, 40, 668, 705, 225, "#c13bff");
	tab(c, F, 392, 648, 390, 62, "Added By", (cc, x, y) => iStar(cc, x, y, 44));
	avatar(c, imgs.addedBy || placeholder(createCanvas, F, d.addedByName), 165, 790, 86);
	drawRows(c, F, [
		{ icon: (cc, x, y) => iUser(cc, x, y, 30, GOLD), label: "Name", value: d.addedByName, maxLines: 2 },
		{ icon: (cc, x, y) => iFb(cc, x, y, 16, F), label: "Facebook ID", value: d.addedByUid },
		{ icon: (cc, x, y) => iShield(cc, x, y, 32), label: "Admin", value: d.addedByAdmin ? "Yes" : "No", badge: d.addedByAdmin ? (cc, x, y) => iCheck(cc, x, y, 14, "#22c55e") : null }
	], { top: 724, bottom: 876, base: 40, size: 30, lsize: 26, xIcon: 292, xLabel: 326, xColon: 482, xVal: 498, valW: 232 });

	// Group Information
	panel(c, 770, 652, 730, 240, "#3cff3c");
	tab(c, F, 1050, 630, 500, 64, "Group Information", (cc, x, y) => iGroup(cc, x, y, 44, GOLD));
	avatar(c, imgs.group || placeholder(createCanvas, F, d.groupName), 900, 792, 90);
	drawRows(c, F, [
		{ icon: (cc, x, y) => iUser(cc, x, y, 30, GOLD), label: "Group Name", value: d.groupName, maxLines: 2, badge: cfg.verified ? (cc, x, y) => iCheck(cc, x, y, 14, "#1d9bf0") : null },
		{ icon: (cc, x, y) => iGroup(cc, x, y, 30, GOLD), label: "Total Members", value: d.totalMembers },
		{ icon: (cc, x, y) => iGlobe(cc, x, y, 30), label: "Group Type", value: d.groupType },
		{ icon: (cc, x, y) => iCal(cc, x, y, 28), label: "Created On", value: d.createdOn }
	], { top: 712, bottom: 878, base: 40, size: 30, lsize: 24, xIcon: 1026, xLabel: 1056, xColon: 1240, xVal: 1256, valW: 220 });

	// ফুটার
	c.save(); c.beginPath(); c.moveTo(390, 1008); c.lineTo(436, 896); c.lineTo(1104, 896); c.lineTo(1150, 1008); c.closePath(); c.fillStyle = "#07090f"; c.fill(); glow(c, GOLD, 4, 18, () => { c.beginPath(); c.moveTo(390, 1008); c.lineTo(436, 896); c.lineTo(1104, 896); c.lineTo(1150, 1008); c.closePath(); }); c.restore();
	c.save(); c.font = `30px ${F.bold}`; c.fillStyle = "#fff"; c.textBaseline = "alphabetic"; spaced(c, cfg.footerTop, 770, 945, 8); c.restore();
	c.save(); let fs = 78; c.font = `${fs}px ${F.title}`; fs = fs * Math.min(1, 560 / c.measureText(cfg.footerMain).width); c.font = `${fs}px ${F.title}`; c.fillStyle = goldGrad(c, 945, 1000); c.textAlign = "center"; c.textBaseline = "alphabetic"; c.shadowColor = GOLD; c.shadowBlur = 14; c.fillText(cfg.footerMain, 770, 996); c.restore();
	iStar(c, 475, 972, 34); iStar(c, 1065, 972, 34);
	c.save(); c.font = `40px ${F.italic}`; c.fillStyle = "#fff"; c.textAlign = "left"; c.fillText("One Group", 55, 960); c.fillText("One Family", 85, 1002); c.restore(); iHeart(c, 338, 990, 30);
	c.save(); c.font = `30px ${F.title}`; c.fillStyle = GOLD; c.textAlign = "right"; c.fillText(cfg.tagRight, 1470, 965); c.restore();

	return cv;
}

return { drawCard, W, H };

})();

// ===================== ৪. ডেটা + ছবি =====================
// ======= কার্ডের লেখা এখানে বদলাও =======
const CFG = {
	title: "MILONBOT",
	official: "OFFICIAL GROUP",
	subtitle: "Facebook Group Member Information",
	footerTop: "DEVELOPED BY",
	footerMain: "MILON BOSS",
	tagRight: "Powered by MilonBot",
	verified: true, // গ্রুপ নামের পাশে নীল টিক (শুধু ডেকোরেশন)
	timezone: "Asia/Dhaka",
	maxCards: 3 // একসাথে অনেকে জয়েন করলে সর্বোচ্চ কয়টা কার্ড
};
// =========================================
const TOKEN = "6628568379%7Cc1e620fa708a1d5696fb991c1bde5662";

function fmtParts(date, opt) {
	const p = {};
	new Intl.DateTimeFormat("en-GB", Object.assign({ timeZone: CFG.timezone }, opt)).formatToParts(date).forEach((x) => (p[x.type] = x.value));
	return p;
}
function fmtDateTime(date) {
	const p = fmtParts(date, { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
	return `${p.day} ${p.month} ${p.year} | ${p.hour}:${p.minute} ${String(p.dayPeriod).toUpperCase()}`;
}
function fmtDate(date) {
	const p = fmtParts(date, { day: "2-digit", month: "short", year: "numeric" });
	return `${p.day} ${p.month} ${p.year}`;
}
const fmtCount = (n) => (n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "K+" : String(n));
const call = (fn) => new Promise((res) => { try { fn((e, d) => res(e ? null : d)); } catch (e) { res(null); } });

async function fetchImg(url) {
	if (!url) return null;
	try {
		const r = await axios({ method: "GET", url, responseType: "arraybuffer", timeout: 10000 });
		return await C.loadImage(Buffer.from(r.data));
	} catch (e) { return null; }
}
// প্রোফাইল ছবি: গ্রাফ API → না পেলে getUserInfo এর thumbSrc
async function loadProfile(api, uid) {
	let img = await fetchImg(`https://graph.facebook.com/${uid}/picture?width=500&height=500&access_token=${TOKEN}`);
	if (img) return img;
	const info = await call((cb) => api.getUserInfo([uid], cb));
	return info && info[uid] && info[uid].thumbSrc ? await fetchImg(info[uid].thumbSrc) : null;
}

// নাম/গ্রুপ নাম হুবহু যেভাবে আছে সেভাবেই আঁকা হয়। কোনো নর্মালাইজ, ফিল্টার বা কাটাকাটি নেই।
async function makeCard({ api, userID, userName, inviterID, inviterName, threadID, threadName, memberCount, memberId, info, createdOn, adminYes }) {
	info = info || {};
	const d = {
		memberName: userName, memberUid: String(userID), memberId,
		joinDate: fmtDateTime(new Date()), rank: "#" + memberCount,
		addedByName: inviterName, addedByUid: String(inviterID || "—"), addedByAdmin: !!adminYes,
		groupName: threadName, totalMembers: fmtCount(memberCount),
		groupType: info.approvalMode ? "Private" : "Public", createdOn
	};
	const [im, ib, ig] = await Promise.all([loadProfile(api, userID), inviterID ? loadProfile(api, inviterID) : null, fetchImg(info.imageSrc)]);
	await Fonts.prepare(userName + " " + threadName + " " + inviterName); // নামের লেখা অনুযায়ী দরকারি ফন্ট নামানো (একবারই)
	Fonts.ensureFonts(); // কার্ড আঁকার আগেই সব ফন্ট রেজিস্টার (সিঙ্ক্রোনাস)
	const cv = Card.drawCard(C.createCanvas, Fonts.STACK, d, { member: im, addedBy: ib, group: ig }, CFG);
	const file = path.join(os.tmpdir(), `welcome_${threadID}_${userID}_${Date.now()}.png`);
	await fs.writeFile(file, cv.toBuffer("image/png"));
	return { file, missing: Fonts.uncovered(userName + " " + threadName + " " + inviterName) };
}

// ===================== ৫. ইভেন্ট =====================
module.exports = {
	config: {
		name: "welcome",
		version: "9.0",
		author: "𝕸𝖎𝖑𝖔𝖓",
		category: "events"
	},

	langs: {
		en: {
			defaultWelcomeMessage: "𝗪𝗲𝗹𝗰𝗼𝗺𝗲 {userName} 🎉\n┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄\n✦ Glad to have you here! Enjoy your stay and make great memories 🌸",
			botAddedMessage:
				"━━━━━━━━━━━━━━━━━━━\n🤖 ᴛʜᴀɴᴋ ʏᴏᴜ ғᴏʀ ᴀᴅᴅɪɴɢ ᴍᴇ ᴛᴏ ᴛʜᴇ ɢʀᴏᴜᴘ! 💖\n\n⚙️ ʙᴏᴛ ᴘʀᴇꜰɪx : %1\n📜 ᴛʏᴘᴇ %1help ᴛᴏ sᴇᴇ ᴀʟʟ ᴄᴏᴍᴍᴀɴᴅs\n\n✨ ʟᴇᴛ's ᴍᴀᴋᴇ ᴛʜɪs ɢʀᴏᴜᴘ ᴇᴠᴇɴ ᴍᴏʀᴇ ꜰᴜɴ ᴛᴏɢᴇᴛʜᴇʀ! 😄\n━━━━━━━━━━━━━━━━━━━"
		}
	},

	onStart: async ({ threadsData, message, event, api, usersData, getLang }) => {
		if (event.logMessageType !== "log:subscribe") return;

		const { threadID } = event;
		const threadData = await threadsData.get(threadID);

		const addedMembers = event.logMessageData.addedParticipants || [];
		const prefix = global.utils.getPrefix(threadID);
		const botID = api.getCurrentUserID();
		const inviterID = event.author;
		const info = (await call((cb) => api.getThreadInfo(threadID, cb))) || {};
		const threadName = threadData.threadName || info.threadName || "our group";
		const memberCount = (event.participantIDs || info.participantIDs || []).length || 1;
		const inviterName = (inviterID && ((await usersData.getName(inviterID)) || (await call((cb) => api.getUserInfo([inviterID], cb)).then((i) => i && i[inviterID] && i[inviterID].name)))) || String(inviterID || "—");
		const adminIDs = (threadData.adminIDs || (info.adminIDs || []).map((a) => a.id || a)).map(String);

		// মেম্বার আইডি কাউন্টার ও "Created On" ডেটাবেসে (threadsData) থাকে, তাই রিস্টার্টে হারায় না
		const state = Object.assign({ counter: 0, members: {}, createdOn: "" }, (threadData.data || {}).welcomeCard);
		if (!state.createdOn) state.createdOn = fmtDate(new Date());
		let sent = 0;

		for (const user of addedMembers) {
			const userID = user.userFbId;

			if (userID == botID) {
				if (nickNameBot) await api.changeNickname(nickNameBot, threadID, botID);
				await message.send(getLang("botAddedMessage", prefix));
				continue;
			}
			if (sent >= CFG.maxCards) break;
			sent++;

			const userName = user.fullName; // হুবহু যেভাবে এসেছে
			if (!state.members[userID]) { state.counter++; state.members[userID] = "MB-" + String(state.counter).padStart(6, "0"); }

			// {userName} ইত্যাদি বদলানো — ফাংশন দিয়ে, যাতে নামে $& বা $1 থাকলেও অক্ষর বদলায় না
			let { welcomeMessage = getLang("defaultWelcomeMessage") } = threadData.data || {};
			welcomeMessage = welcomeMessage
				.replace(/\{userName\}/g, () => userName)
				.replace(/\{userTag\}/g, () => userName)
				.replace(/\{threadName\}/g, () => threadName)
				.replace(/\{memberCount\}/g, () => memberCount)
				.replace(/\{inviterName\}/g, () => inviterName);

			let card = null;
			try {
				card = await makeCard({
					api, userID, userName, inviterID, inviterName, threadID, threadName, memberCount,
					memberId: state.members[userID], info, createdOn: state.createdOn, adminYes: adminIDs.includes(String(inviterID))
				});
				if (card.missing.length) console.warn(`[welcome] এই অক্ষরের ফন্ট পাওয়া যায়নি (□ আসতে পারে): ${card.missing.join(" ")}`);
			} catch (err) {
				console.error("Welcome image creation failed:", err);
			}

			const form = { body: welcomeMessage, mentions: [{ tag: userName, id: userID }] };
			if (card && fs.existsSync(card.file)) {
				form.attachment = fs.createReadStream(card.file);
			} else if (threadData.data && threadData.data.welcomeAttachment) {
				const attachments = threadData.data.welcomeAttachment.map((f) => drive.getFile(f, "stream"));
				form.attachment = (await Promise.allSettled(attachments)).filter(({ status }) => status === "fulfilled").map(({ value }) => value);
			}

			await message.send(form);
			if (card) setTimeout(() => { try { fs.unlinkSync(card.file); } catch (_) {} }, 8000);
		}

		await threadsData.set(threadID, state, "data.welcomeCard");
	}
};
