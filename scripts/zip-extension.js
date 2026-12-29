const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");
const output = path.join(dist, "smart-bilingual-reader.zip");

fs.mkdirSync(dist, { recursive: true });
if (fs.existsSync(output)) {
  fs.rmSync(output);
}

const includeItems = [
  "manifest.json",
  "src",
  "README.md",
  "README_EN.md",
  "LICENSE",
  "package.json"
];

let result = spawnSync(
  "zip",
  ["-r", output, ...includeItems, "-x", "*/.DS_Store"],
  { cwd: root, stdio: "inherit" }
);

if (result.error?.code === "ENOENT" && process.platform === "win32") {
  const pathsLiteral = includeItems.map((item) => `'${item}'`).join(", ");
  result = spawnSync(
    "powershell",
    [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      `Compress-Archive -Path ${pathsLiteral} -DestinationPath '${output}' -Force`
    ],
    { cwd: root, stdio: "inherit" }
  );
}

if (result.status !== 0) {
  throw new Error("zip command failed");
}

console.log(output);
