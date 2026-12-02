const fs = require("fs-extra");
const path = require("path");

const dbPath = path.join(process.cwd(), "database", "noprefix.json");

function isOn() {
	try {
		fs.ensureFileSync(dbPath);
		const raw = fs.readFileSync(dbPath, "utf8");
		return raw ? JSON.parse(raw).enable === true : false;
	} catch (e) {
		return false;
	}
}

function setState(enable) {
	fs.ensureFileSync(dbPath);
	fs.writeFileSync(dbPath, JSON.stringify({ enable }, null, 2));
}

module.exports = {
	config: {
		name: "noprefix",
		aliases: ["np"],
		version: "1.0",
		author: "𝕸𝖎𝖑𝖔𝖓",
		countDown: 3,
		role: 0, // কমান্ড চালানোর রোল নিচে নিজে চেক করা হয় (শুধু রোল ২), কারণ onChat সবার জন্য চালু রাখতে হবে
		description: {
			en: "Turn no-prefix mode on/off for everyone (bot admin only)"
		},
		category: "owner",
		guide: {
			en: "{pn} on | off"
		}
	},

	onStart: async function ({ args, message, role }) {
		if (role < 2)
			return message.reply("❌ এই কমান্ড শুধু বট অ্যাডমিন (রোল ২) ব্যবহার করতে পারবে।");

		const input = (args[0] || "").toLowerCase();

		if (input === "on") {
			setState(true);
			return message.reply("✅ No Prefix মোড চালু হয়েছে। এখন সবাই প্রিফিক্স ছাড়াই কমান্ড ব্যবহার করতে পারবে।");
		}
		if (input === "off") {
			setState(false);
			return message.reply("✅ No Prefix মোড বন্ধ হয়েছে। আগের নিয়মে প্রিফিক্স লাগবে।");
		}

		return message.reply(
			`ℹ️ বর্তমান অবস্থা: ${isOn() ? "ON ✅" : "OFF ❌"}\nব্যবহার: noprefix on | off`
		);
	},

	onChat: async function (params) {
		const { event, role, prefix } = params;

		if (!event.body || !isOn()) return;

		const body = event.body.trim();
		if (body.startsWith(prefix)) return; // প্রিফিক্স সহ হলে নরমাল সিস্টেমই চালাবে

		const args = body.split(/ +/);
		const name = args.shift().toLowerCase();

		const { commands, aliases } = global.GoatBot;
		const cmdName = commands.has(name) ? name : aliases.get(name);
		if (!cmdName) return;

		const cmd = commands.get(cmdName);
		if (!cmd || typeof cmd.onStart !== "function") return;
		if ((cmd.config.role ?? 0) > role) return; // রোল না থাকলে চালাবে না

		const lang = global.GoatBot.config.language || "en";
		const getLang = (key, ...values) => {
			let text = cmd.langs?.[lang]?.[key] || cmd.langs?.en?.[key] || key;
			values.forEach((v, i) => {
				text = text.replace(new RegExp(`%${i + 1}`, "g"), v);
			});
			return text;
		};

		try {
			await cmd.onStart({ ...params, args, commandName: cmdName, getLang });
		} catch (err) {
			console.error(`[noprefix] ${cmdName} error:`, err);
		}
	}
};
