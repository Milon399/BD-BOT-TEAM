const Canvas = require("canvas");
const GIFEncoder = require("gifencoder");
const fs = require("fs-extra");
const path = require("path");

module.exports = {
	config: {
		name: "hack3",
		version: "2.0",
		author: "𝕸𝖎𝖑𝖔𝖓",
		countDown: 10,
		role: 0,
		shortDescription: {
			en: "Animated Kali Linux hacker terminal GIF",
			bn: "টার্গেট ও অ্যাটাকারের নামসহ অ্যানিমেটেড কালি লিনাক্স হ্যাকার GIF তৈরি করে"
		},
		longDescription: {
			en: "Generates a realistic animated Kali Linux hacker terminal GIF featuring both the attacker and the target's profile picture.",
			bn: "যাকে মেনশন বা রিপ্লাই দেওয়া হবে তার প্রোফাইল পিকচার এবং কে হ্যাক করছে তার নামসহ চলমান হ্যাকার টার্মিনাল GIF তৈরি করে।"
		},
		category: "fun",
		guide: {
			en: "{pn} [@mention | reply]",
			bn: "{pn} [@মেনশন অথবা মেসেজে রিপ্লাই দিন]"
		}
	},

	onStart: async function ({ api, event, message, usersData }) {
		try {
			// ১. কে হ্যাক করছে (Attacker) এবং কাকে হ্যাক করা হচ্ছে (Target) তাদের ID বের করা
			const attackerID = event.senderID;
			let targetID = Object.keys(event.mentions)[0] || event.messageReply?.senderID || attackerID;

			// ২. ইউজারকে অপেক্ষা করার মেসেজ পাঠানো
			const waitMsg = await message.reply("⏳ [HACK] Kali Linux টার্মিনাল সেশন রেন্ডার হচ্ছে... (কয়েক সেকেন্ড অপেক্ষা করুন)");

			// ৩. অ্যাটাকার ও টার্গেটের নাম এবং প্রোফাইল পিকচার সংগ্রহ করা
			const [attackerName, targetName, avatarUrl] = await Promise.all([
				usersData.getName(attackerID),
				usersData.getName(targetID),
				usersData.getAvatarUrl(targetID)
			]);

			const avatarImg = await Canvas.loadImage(avatarUrl).catch(() => null);

			// ৪. GIF এবং ক্যানভাস সেটআপ করা
			const width = 960;
			const height = 540;
			const encoder = new GIFEncoder(width, height);

			const cacheDir = path.join(__dirname, "cache");
			await fs.ensureDir(cacheDir);
			const gifPath = path.join(cacheDir, `hack3_anim_${targetID}_${Date.now()}.gif`);

			const stream = fs.createWriteStream(gifPath);
			encoder.createReadStream().pipe(stream);

			encoder.start();
			encoder.setRepeat(0);   // 0 মানে GIF-টি বারবার চলতে থাকবে
			encoder.setDelay(350);  // প্রতি ফ্রেমের গতি (মিলিসেকেন্ড)
			encoder.setQuality(12);

			const canvas = Canvas.createCanvas(width, height);
			const ctx = canvas.getContext("2d");

			// ৫. মজার জন্য ফেক আইপি এবং পাসওয়ার্ড জেনারেট করা
			const randomNum = (max) => Math.floor(Math.random() * max);
			const fakeIP = `${randomNum(223) + 1}.${randomNum(255)}.${randomNum(255)}.${randomNum(255)}`;
			const fakePass = `${Math.random().toString(36).substring(2, 8).toUpperCase()}@${100 + randomNum(900)}`;

			// টার্মিনালে ধাপে ধাপে দেখানোর জন্য লগ লিস্ট
			const terminalLogs = [
				{ text: `[*] Attacker    : ${attackerName.slice(0, 22)} (ROOT)`, color: "#f43f5e" },
				{ text: `[*] Target Name : ${targetName.slice(0, 22)}`, color: "#00ff41" },
				{ text: `[*] Target UID  : ${targetID}`, color: "#00ff41" },
				{ text: `[*] IP Address  : ${fakeIP} [LOCATED]`, color: "#facc15" },
				{ text: `[+] Bypassing 2FA Security Layer... [OK]`, color: "#00ff41" },
				{ text: `[+] Injecting Linux Kernel Exploit... [OK]`, color: "#00ff41" },
				{ text: `[+] Extracting Session Cookies... [100%]`, color: "#38bdf8" },
				{ text: `[!] Cracked Key : ${fakePass}`, color: "#ff2a2a" },
				{ text: `[✔] ACCESS GRANTED! System Hacked.`, color: "#00ff41" }
			];

			const totalFrames = 14;

			// ৬. অ্যানিমেশনের প্রতিটি ফ্রেম আঁকা
			for (let frame = 0; frame < totalFrames; frame++) {
				// ব্যাকগ্রাউন্ড এবং গ্রিড লাইন
				ctx.fillStyle = "#050805";
				ctx.fillRect(0, 0, width, height);

				ctx.strokeStyle = "rgba(0, 255, 65, 0.07)";
				ctx.lineWidth = 1;
				for (let x = 0; x < width; x += 25) {
					ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
				}
				for (let y = 0; y < height; y += 25) {
					ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
				}

				// বাইরের সবুজ বর্ডার ও Kali Linux হেডার বার
				ctx.strokeStyle = "#00ff41";
				ctx.lineWidth = 2;
				ctx.strokeRect(12, 12, width - 24, height - 24);

				ctx.fillStyle = "#1a1d24";
				ctx.fillRect(14, 14, width - 28, 34);

				// উইন্ডো কন্ট্রোল বাটন (লাল, হলুদ, সবুজ)
				[
					{ color: "#ff5f56", x: width - 35 },
					{ color: "#ffbd2e", x: width - 58 },
					{ color: "#27c93f", x: width - 81 }
				].forEach((btn) => {
					ctx.fillStyle = btn.color;
					ctx.beginPath();
					ctx.arc(btn.x, 31, 6, 0, Math.PI * 2);
					ctx.fill();
				});

				// টপ বার টাইটেল (অ্যাটাকারের নামসহ)
				ctx.fillStyle = "#e2e8f0";
				ctx.font = "bold 16px monospace";
				ctx.fillText(`root@kali: ~/HACK  [Operator: ${attackerName.slice(0, 18)}]`, 30, 36);

				// মেনু বার
				ctx.fillStyle = "#111318";
				ctx.fillRect(14, 48, width - 28, 24);
				ctx.fillStyle = "#94a3b8";
				ctx.font = "13px monospace";
				ctx.fillText("File   Edit   View   Search   Terminal   Help", 30, 64);

				// বাম পাশে টার্গেটের প্রোফাইল পিকচার এবং স্ক্যানিং লেজার
				const avX = 40, avY = 95, avSize = 185;
				ctx.strokeStyle = "#00ff41";
				ctx.lineWidth = 2;
				ctx.strokeRect(avX - 6, avY - 6, avSize + 12, avSize + 12);

				if (avatarImg) {
					ctx.drawImage(avatarImg, avX, avY, avSize, avSize);
					const scanY = avY + ((frame * 22) % avSize);
					ctx.fillStyle = "rgba(0, 255, 65, 0.45)";
					ctx.fillRect(avX, scanY, avSize, 4);
				} else {
					ctx.fillStyle = "#0f290f";
					ctx.fillRect(avX, avY, avSize, avSize);
					ctx.fillStyle = "#00ff41";
					ctx.font = "bold 16px monospace";
					ctx.fillText("TARGET LOCKED", avX + 30, avY + 95);
				}

				// ছবির নিচে স্ট্যাটাস ব্যাজ
				const isDone = frame >= totalFrames - 3;
				ctx.fillStyle = isDone ? "#ff2a2a" : "#d97706";
				ctx.fillRect(avX - 6, avY + avSize + 12, avSize + 12, 30);
				ctx.fillStyle = "#ffffff";
				ctx.font = "bold 15px monospace";
				ctx.fillText(isDone ? "STATUS: COMPROMISED" : "STATUS: SCANNING...", avX + 8, avY + avSize + 32);

				// নিচে র‍্যান্ডম হেক্স কোড
				ctx.fillStyle = "rgba(0, 255, 65, 0.65)";
				ctx.font = "12px monospace";
				for (let h = 0; h < 6; h++) {
					const randHex = randomNum(0xffffff).toString(16).toUpperCase().padStart(6, "0");
					ctx.fillText(`0x00${h}F: ${randHex} 8A 4C`, 36, 355 + h * 22);
				}

				// ডান পাশে Kali Linux টার্মিনাল কমান্ড ও লগ
				const logX = 265;
				let logY = 105;

				ctx.fillStyle = "#38bdf8";
				ctx.font = "bold 16px monospace";
				ctx.fillText("┌──(root㉿kali)-[~/HACK]", logX, logY);
				logY += 22;
				ctx.fillText("└─# ", logX, logY);
				ctx.fillStyle = "#ffffff";
				ctx.fillText(`./hack --attacker "${attackerName.slice(0, 14)}" --target ${targetID}`, logX + 42, logY);
				logY += 32;

				ctx.fillStyle = "#00ff41";
				ctx.font = "bold 24px monospace";
				ctx.fillText(">> SYSTEM BREACH: HACK <<", logX, logY);
				logY += 32;

				// ফ্রেম অনুযায়ী লগগুলো একে একে দেখানো
				const visibleCount = Math.min(terminalLogs.length, Math.floor((frame / (totalFrames - 3)) * terminalLogs.length) + 1);
				ctx.font = "bold 16px monospace";
				for (let i = 0; i < visibleCount; i++) {
					ctx.fillStyle = terminalLogs[i].color;
					ctx.fillText(terminalLogs[i].text, logX, logY);
					logY += 26;
				}

				// প্রগ্রেস বার (০% থেকে ১০০%)
				const progress = Math.min(100, Math.round(((frame + 1) / (totalFrames - 2)) * 100));
				const barY = 445, barWidth = 650;

				ctx.strokeStyle = "#00ff41";
				ctx.lineWidth = 2;
				ctx.strokeRect(logX, barY, barWidth, 24);

				ctx.fillStyle = "#00ff41";
				ctx.fillRect(logX + 3, barY + 3, ((barWidth - 6) * progress) / 100, 18);

				ctx.fillStyle = progress > 55 ? "#000000" : "#00ff41";
				ctx.font = "bold 14px monospace";
				ctx.fillText(`EXPLOITING TARGET SYSTEM - ${progress}%`, logX + 185, barY + 17);

				// নিচের কার্সর লাইন
				ctx.fillStyle = "#38bdf8";
				ctx.font = "bold 15px monospace";
				const cursor = frame % 2 === 0 ? "█" : "";
				ctx.fillText(`┌──(root㉿kali)-[~/HACK] └─# ${isDone ? "Hack Complete!" : "Running..."} ${cursor}`, logX, 498);

				if (frame === totalFrames - 1) encoder.setDelay(2500);
				encoder.addFrame(ctx);
			}

			encoder.finish();
			await new Promise((resolve) => stream.on("finish", resolve));

			// ৭. অপেক্ষা করার মেসেজ ডিলিট করে GIF ফাইলটি পাঠানো
			if (waitMsg?.messageID) api.unsendMessage(waitMsg.messageID).catch(() => {});

			await message.reply({
				body: `💻 [HACK] "${attackerName}" সফলভাবে "${targetName}"-এর সিস্টেম হ্যাক করেছে!`,
				attachment: fs.createReadStream(gifPath)
			}, () => fs.unlinkSync(gifPath));

		} catch (error) {
			console.error("Hack3 GIF Error:", error);
			return message.reply("❌ অ্যানিমেটেড GIF তৈরি করতে সমস্যা হয়েছে! আপনার বটে `gifencoder` এবং `canvas` ইনস্টল আছে কিনা চেক করুন (`npm install gifencoder canvas`)।");
		}
	}
};
