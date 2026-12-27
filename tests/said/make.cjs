/* Makes the visitor's lines as speech (a plain computer voice), so the bench can talk to Zib out loud, the way a visitor with a microphone does.
   Run:  npm i mespeak && node make.cjs /path/to/zib/tests   (add a business name to make only that one)
   Writes said/<business>.pcm (16 kHz, 16-bit, one channel) and said/<business>.json (where each line starts and ends, in samples). */
const fs = require("fs"), path = require("path");
const meSpeak = require("mespeak");
meSpeak.loadConfig(require("mespeak/src/mespeak_config.json"));
meSpeak.loadVoice(require("mespeak/voices/en/en-us.json"));
const dir = process.argv[2];
const html = fs.readFileSync(path.join(dir, "businesses.html"), "utf8");
const B = new Function(html.match(/const B=(\{[\s\S]*?\n\});/)[1].replace(/^/, "return "))();
const to16k = (wav) => {
  const rate = wav.readUInt32LE(24), at = wav.indexOf("data") + 8, n = (wav.length - at) >> 1, out = new Int16Array(Math.floor((n * 16000) / rate));
  for (let i = 0; i < out.length; i++) {
    const x = (i * rate) / 16000, a = Math.floor(x), b = Math.min(n - 1, a + 1), f = x - a;
    out[i] = Math.round(wav.readInt16LE(at + a * 2) * (1 - f) + wav.readInt16LE(at + b * 2) * f);
  }
  return out;
};
/* the voice library cannot make many lines in one go, so each business is made in a run of its own */
const only = process.argv[3];
if (!only) {
  for (const name of Object.keys(B)) if (B[name].lines) require("child_process").execFileSync(process.execPath, [__filename, dir, name], { stdio: ["ignore", "inherit", "ignore"] });
  process.exit(0);
}
let total = 0;
for (const [name, S] of Object.entries(B)) {
  if (name !== only) continue;
  const parts = [], index = [];
  let at = 0;
  for (const line of S.lines) {
    const pcm = to16k(Buffer.from(meSpeak.speak(line, { rawdata: "buffer", speed: 160, pitch: 45 })));
    index.push({ line, from: at, to: at + pcm.length });
    parts.push(Buffer.from(pcm.buffer));
    at += pcm.length;
  }
  fs.writeFileSync(path.join(dir, "said", name + ".pcm"), Buffer.concat(parts));
  fs.writeFileSync(path.join(dir, "said", name + ".json"), JSON.stringify(index));
  total += at * 2;
  console.log(name, S.lines.length, "lines", ((at * 2) / 1e6).toFixed(2), "MB");
}
