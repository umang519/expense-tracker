// Builds the Android app that opens Outlay full screen. See README.md.
import { spawnSync } from "child_process";
import { copyFile, mkdir, readFile, rm, stat } from "fs/promises";
import { createServer } from "http";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import bubblewrap from "@bubblewrap/core";

const { ConsoleLog, TwaGenerator, TwaManifest, fetchUtils } = bubblewrap;

const here = dirname(fileURLToPath(import.meta.url));
const projectDir = join(here, "project");
const outputDir = join(here, "output");
const isWindows = process.platform === "win32";

const ICONS = {
  "/icon.png": join(here, "..", "public", "icon-512.png"),
  "/maskable.png": join(here, "..", "public", "icon-maskable-512.png"),
  "/monochrome.png": join(here, "icon-monochrome.png"),
};

const BUILDS = {
  test: { task: "assembleDebug", built: "apk/debug/app-debug.apk", output: "outlay-test.apk" },
  release: { task: "bundleRelease", built: "bundle/release/app-release.aab", output: "outlay-release.aab" },
};

function run(command, args, cwd) {
  const { status, error } = spawnSync(command, args, { cwd, stdio: "inherit", shell: isWindows });
  if (error) throw error;
  if (status !== 0) throw new Error(`${command} failed with exit code ${status}`);
}

/** Bubblewrap only takes icons from a web address, so this lends it the ones in the repo. */
async function withIconServer(action) {
  const server = createServer(async (req, res) => {
    const file = ICONS[req.url];
    if (!file) return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": "image/png" }).end(await readFile(file));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    return await action(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
  }
}

async function generateProject(settings) {
  await rm(projectDir, { recursive: true, force: true });
  await mkdir(projectDir);
  fetchUtils.setFetchEngine("node-fetch");
  await withIconServer(async (icons) => {
    const manifest = new TwaManifest({
      ...settings,
      iconUrl: `${icons}/icon.png`,
      maskableIconUrl: `${icons}/maskable.png`,
      monochromeIconUrl: `${icons}/monochrome.png`,
      webManifestUrl: `https://${settings.host}/manifest.webmanifest`,
      fullScopeUrl: `https://${settings.host}/`,
    });
    await new TwaGenerator().createTwaProject(projectDir, manifest, new ConsoleLog("generate"));
  });
}

/** jarsigner asks for the password itself, so it never passes through this script. */
function sign(bundle, { path, alias }) {
  const jarsigner = `"${join(process.env.JAVA_HOME, "bin", "jarsigner")}"`;
  run(isWindows ? jarsigner : jarsigner.slice(1, -1), ["-keystore", path, `output/${bundle}`, alias], here);
}

async function main() {
  const build = BUILDS[process.argv[2]];
  if (!build) throw new Error("Usage: node build.mjs test | release");
  for (const name of ["JAVA_HOME", "ANDROID_HOME"]) {
    if (!process.env[name]) throw new Error(`Set ${name} first (see README.md)`);
  }
  const settings = JSON.parse(await readFile(join(here, "twa-manifest.json"), "utf8"));
  const isRelease = build === BUILDS.release;
  if (isRelease) {
    await stat(join(here, settings.signingKey.path)).catch(() => {
      throw new Error("No upload key yet. Create it first (see README.md)");
    });
  }

  await generateProject(settings);
  run(isWindows ? ".\\gradlew.bat" : "./gradlew", [build.task, "--no-daemon"], projectDir);
  await mkdir(outputDir, { recursive: true });
  const output = join(outputDir, build.output);
  await copyFile(join(projectDir, "app", "build", "outputs", build.built), output);
  if (isRelease) sign(build.output, settings.signingKey);
  console.log(`\nBuilt version ${settings.appVersion} (${settings.appVersionCode}) for ${settings.host}:\n${output}`);
}

main().catch((error) => {
  console.error(`\n${error.message}`);
  process.exit(1);
});
