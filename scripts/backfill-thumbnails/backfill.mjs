// Creates the small copy (thumbnail) of every recipe image that does not have
// one yet. Recipes uploaded from now on get theirs when they are uploaded; this
// covers the images uploaded before that. Safe to run more than once: images
// that already have a thumbnail are skipped.
//
// Usage (from this folder, Node 18 or later):
//   npm install
//   node backfill.mjs --dry-run   # list what would be created
//   node backfill.mjs             # create and upload the thumbnails
//
// BACKEND_URL and CDN_URL override the production addresses.

import sharp from "sharp";

// Must match THUMBNAIL_MAX_SIZE, THUMBNAIL_QUALITY and thumbnail_name in
// src/common/images.tsx.
const THUMBNAIL_MAX_SIZE = 640;
const THUMBNAIL_QUALITY = 75;
const thumbnailName = (imageName) => `thumb_${imageName}.jpeg`;

const BACKEND_URL = withSlash(
  process.env.BACKEND_URL ?? "https://recipebackend-production-570f.up.railway.app/"
);
const CDN_URL = withSlash(
  process.env.CDN_URL ?? "https://cdn-server.espen-bardevik.workers.dev/"
);
const DRY_RUN = process.argv.includes("--dry-run");
const CONCURRENCY = 4;

function withSlash(url) {
  return url.endsWith("/") ? url : url + "/";
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${url} failed: ${response.status}`);
  }
  return response.json();
}

// Image names stored on recipes and external recipes. Values that are URLs
// have no stored file of their own and are left alone, as the app does.
async function storedImageNames() {
  const lists = await Promise.all([
    getJson(BACKEND_URL + "recipes"),
    getJson(BACKEND_URL + "external_recipes"),
  ]);
  const names = new Set();
  for (const recipe of lists.flat()) {
    const image = recipe.image;
    if (
      typeof image === "string" &&
      image !== "" &&
      image !== "undefined" &&
      !image.startsWith("http") &&
      !image.startsWith("data:") &&
      !image.startsWith("/")
    ) {
      names.add(image);
    }
  }
  return [...names];
}

// Only an image response counts: a missing file might come back as an error
// page with status 200.
async function isImage(url) {
  const response = await fetch(url);
  const type = response.headers.get("content-type") ?? "";
  await response.arrayBuffer();
  return response.ok && type.startsWith("image/");
}

async function backfill(imageName) {
  const thumbName = thumbnailName(imageName);
  if (await isImage(CDN_URL + encodeURI(thumbName))) {
    return "exists";
  }

  const response = await fetch(CDN_URL + encodeURI(imageName));
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || !type.startsWith("image/")) {
    return `missing image (${response.status} ${type || "no content type"})`;
  }
  const original = Buffer.from(await response.arrayBuffer());

  const thumbnail = await sharp(original)
    .rotate() // apply EXIF orientation before it is dropped
    .resize(THUMBNAIL_MAX_SIZE, THUMBNAIL_MAX_SIZE, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: THUMBNAIL_QUALITY, mozjpeg: true })
    .toBuffer();

  const sizes = `${kB(original.length)} -> ${kB(thumbnail.length)}`;
  if (DRY_RUN) {
    return `would create (${sizes})`;
  }

  const form = new FormData();
  form.append("file", new Blob([thumbnail], { type: "image/jpeg" }), thumbName);
  const upload = await fetch(BACKEND_URL + "upload", { method: "POST", body: form });
  if (!upload.ok) {
    throw new Error(`upload failed: ${upload.status}`);
  }
  return `created (${sizes})`;
}

function kB(bytes) {
  return `${Math.round(bytes / 1024)} kB`;
}

async function main() {
  const names = await storedImageNames();
  console.log(`${names.length} stored images${DRY_RUN ? " (dry run)" : ""}`);

  const counts = {};
  let failed = 0;
  let next = 0;
  async function worker() {
    while (next < names.length) {
      const name = names[next++];
      try {
        const result = await backfill(name);
        console.log(`${name}: ${result}`);
        const key = result.split(" (")[0];
        counts[key] = (counts[key] ?? 0) + 1;
      } catch (error) {
        failed++;
        console.error(`${name}: FAILED: ${error.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  console.log("\nSummary:", JSON.stringify({ ...counts, failed }));
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
