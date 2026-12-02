const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const call = (fn) => new Promise((res, rej) => fn((e, d) => (e ? rej(e) : res(d))));

module.exports = {
	config: {
		name: "addpage",
		aliases: ["apg"],
		version: "2.0",
		author: "𝕸𝖎𝖑𝖔𝖓",
		countDown: 5,
		role: 2,
		description: { en: "Try to add a page/user to a group by UID (best effort)" },
		category: "box chat",
		guide: { en: "{pn} <UID> [threadID]" }
	},

	onStart: async function ({ api, event, args, message }) {
		const uid = (args[0] || "").trim();
		const tid = String(args[1] || event.threadID);

		if (!/^\d{5,}$/.test(uid))
			return message.reply("⚠️ ব্যবহার: addpage <UID> [threadID]");

		// ১. UID টা পেজ না ইউজার, নাম কী
		let name = uid, kind = "unknown";
		try {
			const info = await call((cb) => api.getUserInfo(uid, cb));
			const u = info && info[uid];
			if (u) { name = u.name || uid; kind = u.type || "unknown"; }
		} catch (e) {}

		// ২. আগে থেকেই গ্রুপে আছে কি না
		const inGroup = async () => {
			try {
				const t = await call((cb) => api.getThreadInfo(tid, cb));
				return (t.participantIDs || []).map(String).includes(uid);
			} catch (e) { return null; }
		};
		if ((await inGroup()) === true)
			return message.reply(`ℹ️ ${name} আগে থেকেই গ্রুপে আছে।`);

		// ৩. অ্যাড চেষ্টা (২ বার)
		let lastErr = null, sent = false;
		for (let i = 0; i < 2 && !sent; i++) {
			try {
				await call((cb) => api.addUserToGroup(uid, tid, cb));
				sent = true;
			} catch (e) {
				lastErr = e;
				await wait(2000);
			}
		}

		// ৪. সত্যিই অ্যাড হয়েছে কি না যাচাই
		if (sent) {
			await wait(2500);
			const now = await inGroup();
			if (now === true) return message.reply(`✅ অ্যাড হয়েছে: ${name} (${kind})`);
			return message.reply(
				`⚠️ ফেসবুক রিকোয়েস্ট নিয়েছে, কিন্তু ${name} (${kind}) এখনো গ্রুপে দেখা যাচ্ছে না।\n` +
				"গ্রুপে অ্যাপ্রুভাল চালু থাকলে অ্যাডমিন অ্যাপ্রুভ করতে হবে।"
			);
		}

		const reason = (lastErr && (lastErr.errorDescription || lastErr.error || lastErr.message)) || JSON.stringify(lastErr);
		return message.reply(
			`❌ অ্যাড হয়নি।\nনাম: ${name}\nধরন: ${kind}\nকারণ: ${reason}\n\n🔗 সরাসরি লিংক: https://facebook.com/${uid}`
		);
	}
};
