const fs = require("fs-extra");
const path = require("path");

const dbPath = path.join(process.cwd(), "database", "reactunsend.json");
const DEFAULT_REACT = "😠";

// 😡 ও 😠 একই ধরা হয়, ভ্যারিয়েশন সিলেক্টর বাদ দেওয়া হয়
function norm(s) {
	return String(s || "").replace(/\uFE0F/g, "").replace(/😡/g, "😠").trim();
}

function readData() {
	try {
		fs.ensureFileSync(dbPath);
		const raw = fs.readFileSync(dbPath, "utf8");
		const data = raw ? JSON.parse(raw) : {};
		return {
			enable: data.enable === true,
			react: data.react || DEFAULT_REACT,
			debug: data.debug === true
		};
	} catch (e) {
		return { enable: false, react: DEFAULT_REACT, debug: false };
	}
}

function writeData(data) {
	fs.ensureFileSync(dbPath);
	fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

module.exports = {
	config: {
		name: "reactunsend",
		aliases: ["ru", "unsendreact"],
		version: "1.2",
		author: "𝕸𝖎𝖑𝖔𝖓",
		countDown: 3,
		role: 2,
		description: {
			en: "Unsend bot's message when a specific reaction is added"
		},
		category: "box chat",
		guide: {
			en: "{pn} on | off\n{pn} set <emoji>\n{pn} debug on | off"
		}
	},

	onStart: async function ({ args, message }) {
		const data = readData();
		const input = (args[0] || "").toLowerCase();

		if (input === "on") {
			data.enable = true;
			writeData(data);
			return message.reply(`✅ React Unsend চালু হয়েছে।\nবটের মেসেজে ${data.react} রিয়েক্ট দিলে মেসেজ ডিলিট হবে।`);
		}

		if (input === "off") {
			data.enable = false;
			writeData(data);
			return message.reply("✅ React Unsend বন্ধ হয়েছে।");
		}

		if (input === "set") {
			const emoji = args[1];
			if (!emoji)
				return message.reply("⚠️ ইমোজি দাও। যেমন: reactunsend set 😠");
			data.react = emoji;
			writeData(data);
			return message.reply(`✅ ডিলিট রিয়েক্ট সেট হয়েছে: ${emoji}`);
		}

		if (input === "debug") {
			const v = (args[1] || "").toLowerCase();
			if (v !== "on" && v !== "off")
				return message.reply("⚠️ ব্যবহার: reactunsend debug on | off");
			data.debug = v === "on";
			writeData(data);
			return message.reply(`✅ Debug ${data.debug ? "চালু" : "বন্ধ"} হয়েছে। রিয়েক্ট ইভেন্ট কনসোলে দেখা যাবে।`);
		}

		return message.reply(
			`ℹ️ বর্তমান অবস্থা: ${data.enable ? "ON ✅" : "OFF ❌"}\nডিলিট রিয়েক্ট: ${data.react}\nDebug: ${data.debug ? "ON" : "OFF"}\n\nব্যবহার:\nreactunsend on | off\nreactunsend set <emoji>\nreactunsend debug on | off`
		);
	},

	onAnyEvent: async function ({ api, event, message }) {
		if (!event || event.type !== "message_reaction") return;

		const data = readData();

		if (data.debug)
			console.log("[reactunsend] reaction event:", JSON.stringify(event));

		if (!data.enable) return;
		if (!event.reaction) return; // রিয়েক্ট সরালে কিছু করবে না
		if (norm(event.reaction) !== norm(data.react)) return;

		try {
			if (message && typeof message.unsend === "function")
				await message.unsend(event.messageID);
			else
				api.unsendMessage(event.messageID, function () {});
		} catch (err) {
			if (data.debug) console.error("[reactunsend] unsend error:", err);
		}
	}
};
