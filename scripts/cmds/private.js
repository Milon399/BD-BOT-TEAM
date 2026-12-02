const fs = require("fs-extra");
const path = require("path");

const DATA_FILE = path.join(__dirname, "cache", "private_settings.json");
const state = { done: false };

function load() {
	try {
		fs.ensureDirSync(path.dirname(DATA_FILE));
		if (!fs.existsSync(DATA_FILE)) fs.writeJsonSync(DATA_FILE, {});
		return fs.readJsonSync(DATA_FILE);
	} catch (e) {
		return {};
	}
}

function save(data) {
	fs.ensureDirSync(path.dirname(DATA_FILE));
	fs.writeJsonSync(DATA_FILE, data, { spaces: 2 });
}

function findCommand(name) {
	const { commands, aliases } = global.GoatBot;
	name = String(name || "").toLowerCase();
	return commands.get(name) || commands.get(aliases.get(name));
}

// সেভ করা সেটিং কমান্ডে প্রয়োগ করে (রিস্টারের পর)
function applyAll() {
	const data = load();
	let all = true;
	for (const name in data) {
		const cmd = findCommand(name);
		if (!cmd) { all = false; continue; }
		if (cmd.config.name === "private") continue;
		cmd.config.role = data[name];
	}
	state.done = all;
}

module.exports = {
	config: {
		name: "private",
		aliases: ["public"],
		version: "1.0",
		author: "Milon",
		countDown: 3,
		role: 2,
		description: "কমান্ড প্রাইভেট (শুধু বট এডমিন) বা পাবলিক (সবাই) করুন",
		category: "owner",
		guide: {
			en: "{pn} <command> - প্রাইভেট করুন\n"
				+ "public <command> - পাবলিক করুন\n"
				+ "{pn} list - সব সেটিং দেখুন"
		}
	},

	onLoad: function () {
		setTimeout(applyAll, 5000);
		setTimeout(applyAll, 20000);
	},

	// বট চালু হওয়ার পর যতক্ষণ সব সেটিং প্রয়োগ না হয়, প্রতি মেসেজে চেষ্টা করবে
	onChat: async function () {
		if (!state.done) applyAll();
	},

	onStart: async function ({ message, args, event }) {
		// কোন নাম দিয়ে কল হয়েছে (private নাকি public) বের করা
		let prefix = global.GoatBot.config.prefix || "";
		try { prefix = global.utils.getPrefix(event.threadID) || prefix; } catch (e) {}
		let used = String(event.body || "").trim().split(/\s+/)[0] || "";
		if (prefix && used.startsWith(prefix)) used = used.slice(prefix.length);
		used = used.toLowerCase();
		const makePublic = used === "public";

		const input = (args[0] || "").toLowerCase();

		// লিস্ট
		if (input === "list") {
			const data = load();
			const names = Object.keys(data);
			if (!names.length) return message.reply("📋 কোনো সেটিং সেভ করা নেই।");
			const priv = names.filter(n => data[n] === 2);
			const pub = names.filter(n => data[n] === 0);
			let msg = "📋 কমান্ড সেটিং লিস্ট\n━━━━━━━━━━━━━━";
			msg += `\n\n🔒 Private (${priv.length}):\n` + (priv.length ? priv.join(", ") : "—");
			msg += `\n\n🌐 Public (${pub.length}):\n` + (pub.length ? pub.join(", ") : "—");
			return message.reply(msg);
		}

		if (!input) {
			return message.reply(
				"📌 ব্যবহার:\n"
				+ "• private <command>\n"
				+ "• public <command>\n"
				+ "• private list"
			);
		}

		const cmd = findCommand(input);
		if (!cmd) return message.reply(`❌ "${input}" নামে কোনো কমান্ড পাওয়া যায়নি।`);

		// নিজেকে প্রটেক্ট
		if (cmd.config.name === "private") {
			return message.reply("🛡️ private কমান্ডকে প্রাইভেট/পাবলিক করা যাবে না। এটি সবসময় শুধু বট এডমিনের জন্য।");
		}

		const newRole = makePublic ? 0 : 2;
		cmd.config.role = newRole;

		const data = load();
		data[cmd.config.name] = newRole;
		save(data);

		return message.reply(
			makePublic
				? `🌐 "${cmd.config.name}" এখন পাবলিক (সবাই ব্যবহার করতে পারবে)।`
				: `🔒 "${cmd.config.name}" এখন প্রাইভেট (শুধু বট এডমিন)।`
		);
	}
};
