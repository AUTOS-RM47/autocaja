"use strict";

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const { execFileSync } = require("node:child_process");

const ROOT = __dirname;
const PROJECT_ROOT = path.resolve(ROOT, "..");
const RES_DIR = path.join(ROOT, "src", "main", "res");
const MIPMAP_DIR = path.join(RES_DIR, "mipmap-xxhdpi");
const BUILD_DIR = path.join(ROOT, "build");
const OUT_PUBLIC = path.join(PROJECT_ROOT, "public", "downloads");

const ANDROID_HOME = process.env.ANDROID_HOME || "/opt/android-sdk";
const BUILD_TOOLS = path.join(ANDROID_HOME, "build-tools", "35.0.0");
const PLATFORM_JAR = path.join(ANDROID_HOME, "platforms", "android-35", "android.jar");

fs.mkdirSync(MIPMAP_DIR, { recursive: true });
fs.mkdirSync(BUILD_DIR, { recursive: true });
fs.mkdirSync(OUT_PUBLIC, { recursive: true });

// Generate crisp 192x192 PNG launcher icon using pure Node zlib (blue rounded square + white car silhouette)
function createPngIcon(size = 192) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.22;

  function insideRoundedRect(x, y) {
    const dx = Math.max(0, Math.abs(x - cx) - (size / 2 - r));
    const dy = Math.max(0, Math.abs(y - cy) - (size / 2 - r));
    return dx * dx + dy * dy <= r * r;
  }

  function inRect(x, y, x0, y0, x1, y1) {
    return x >= x0 && x <= x1 && y >= y0 && y <= y1;
  }

  function inCircle(x, y, ox, oy, rad) {
    const dx = x - ox;
    const dy = y - oy;
    return dx * dx + dy * dy <= rad * rad;
  }

  const s = size / 192;
  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      if (!insideRoundedRect(x, y)) {
        raw[idx] = 0; raw[idx + 1] = 0; raw[idx + 2] = 0; raw[idx + 3] = 0;
        continue;
      }

      // Gradient background (#1d4ed8 -> #0f172a)
      const t = (x + y) / (2 * size);
      let R = Math.round(29 * (1 - t) + 15 * t);
      let G = Math.round(78 * (1 - t) + 23 * t);
      let B = Math.round(216 * (1 - t) + 42 * t);

      // Stylized white car silhouette
      const inBody = inRect(x, y, 34 * s, 88 * s, 158 * s, 122 * s);
      const inCabin =
        y >= 58 * s && y <= 92 * s &&
        x >= (56 * s + (92 * s - y) * 0.45) &&
        x <= (136 * s - (92 * s - y) * 0.45);
      const inWheelL = inCircle(x, y, 62 * s, 126 * s, 16 * s);
      const inWheelR = inCircle(x, y, 130 * s, 126 * s, 16 * s);
      const inHubL = inCircle(x, y, 62 * s, 126 * s, 7 * s);
      const inHubR = inCircle(x, y, 130 * s, 126 * s, 7 * s);
      const inWindow =
        y >= 65 * s && y <= 86 * s &&
        x >= (62 * s + (86 * s - y) * 0.45) &&
        x <= (130 * s - (86 * s - y) * 0.45);

      if (inBody || inCabin) {
        R = 255; G = 255; B = 255;
      }
      if (inWindow) {
        R = 29; G = 78; B = 216;
      }
      if (inWheelL || inWheelR) {
        R = 226; G = 232; B = 240;
      }
      if (inHubL || inHubR) {
        R = 15; G = 23; B = 42;
      }

      raw[idx] = R; raw[idx + 1] = G; raw[idx + 2] = B; raw[idx + 3] = 255;
    }
  }

  function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
    return (c ^ 0xffffffff) >>> 0;
  }
  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const tBuf = Buffer.from(type, "ascii");
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([tBuf, data])), 0);
    return Buffer.concat([len, tBuf, data, crcBuf]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

function run(cmd, args) {
  console.log(">", cmd, args.join(" "));
  execFileSync(cmd, args, { stdio: "inherit" });
}

fs.writeFileSync(path.join(MIPMAP_DIR, "ic_launcher.png"), createPngIcon(192));

const aapt2 = path.join(BUILD_TOOLS, "aapt2");
const d8 = path.join(BUILD_TOOLS, "d8");
const zipalign = path.join(BUILD_TOOLS, "zipalign");
const apksigner = path.join(BUILD_TOOLS, "apksigner");

const compiledRes = path.join(BUILD_DIR, "res.zip");
const baseApk = path.join(BUILD_DIR, "base.apk");
const alignedApk = path.join(BUILD_DIR, "aligned.apk");
const finalApk = path.join(OUT_PUBLIC, "AutoCaja.apk");
const genDir = path.join(BUILD_DIR, "gen");
const classesDir = path.join(BUILD_DIR, "classes");
const dexDir = path.join(BUILD_DIR, "dex");
const keystore = path.join(BUILD_DIR, "autocaja-release.jks");

fs.rmSync(genDir, { recursive: true, force: true });
fs.rmSync(classesDir, { recursive: true, force: true });
fs.rmSync(dexDir, { recursive: true, force: true });
fs.mkdirSync(genDir, { recursive: true });
fs.mkdirSync(classesDir, { recursive: true });
fs.mkdirSync(dexDir, { recursive: true });

// 1. Compile & link resources
run(aapt2, ["compile", "--dir", RES_DIR, "-o", compiledRes]);
run(aapt2, [
  "link", "-o", baseApk,
  "-I", PLATFORM_JAR,
  "--manifest", path.join(ROOT, "src", "main", "AndroidManifest.xml"),
  "--java", genDir,
  compiledRes
]);

// 2. Compile Java sources
const rJava = path.join(genDir, "com", "autocaja", "app", "R.java");
const mainJava = path.join(ROOT, "src", "main", "java", "com", "autocaja", "app", "MainActivity.java");
run("javac", [
  "--release", "8",
  "-classpath", PLATFORM_JAR,
  "-d", classesDir,
  mainJava, rJava
]);

// 3. Dex classes
const classFiles = [];
function collectClasses(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) collectClasses(p);
    else if (entry.name.endsWith(".class")) classFiles.push(p);
  }
}
collectClasses(classesDir);
run(d8, ["--lib", PLATFORM_JAR, "--min-api", "24", "--output", dexDir, ...classFiles]);

// 4. Add classes.dex into APK
execFileSync("zip", ["-j", baseApk, path.join(dexDir, "classes.dex")], { stdio: "inherit" });

// 5. Zipalign
if (fs.existsSync(alignedApk)) fs.unlinkSync(alignedApk);
run(zipalign, ["-f", "-p", "4", baseApk, alignedApk]);

// 6. Generate keystore if missing & sign APK
if (!fs.existsSync(keystore)) {
  run("keytool", [
    "-genkeypair", "-v",
    "-keystore", keystore,
    "-storepass", "autocaja2026",
    "-keypass", "autocaja2026",
    "-alias", "autocaja",
    "-keyalg", "RSA",
    "-keysize", "2048",
    "-validity", "10000",
    "-dname", "CN=AutoCaja, OU=Automotor, O=AutoCaja, L=Argentina, C=AR"
  ]);
}
run(apksigner, [
  "sign",
  "--ks", keystore,
  "--ks-pass", "pass:autocaja2026",
  "--key-pass", "pass:autocaja2026",
  "--ks-key-alias", "autocaja",
  "--out", finalApk,
  alignedApk
]);

run(apksigner, ["verify", "--verbose", finalApk]);
console.log("APK generado con éxito en:", finalApk, "Tamaño:", fs.statSync(finalApk).size, "bytes");
