"use strict";

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const output = path.resolve(root, "dist");
if (path.dirname(output) !== root || path.basename(output) !== "dist") {
  throw new Error("Refusing to build outside the project dist directory.");
}

const publicFiles = [
  "index.html",
  "institution.html",
  "scholarship.html",
  "styles.css",
  "countries.js",
  "universities.js",
  "scholarships.js",
  "programme-catalogue.js",
  "script.js",
  "institution-page.js",
  "scholarship-page.js",
  "payment-adapter.js",
  "form-validation.js",
];

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
for (const filename of publicFiles) {
  const source = path.join(root, filename);
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) {
    throw new Error(`Required frontend file is missing: ${filename}`);
  }
  fs.copyFileSync(source, path.join(output, filename));
}
fs.cpSync(path.join(root, "assets"), path.join(output, "assets"), { recursive: true });
fs.writeFileSync(
  path.join(output, "_routes.json"),
  `${JSON.stringify({ version: 1, include: ["/api/*"], exclude: [] }, null, 2)}\n`,
);
