// imports/checkProducts.js
import mongoose from "mongoose";
import Product from "../models/Product.js";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import axios from "axios";
import cliProgress from "cli-progress";
import chalk from "chalk";
import { createCanvas } from "canvas"; // npm install canvas

dotenv.config();

// ---------- MongoDB ----------
await mongoose.connect(process.env.MONGO_URI);
console.log(chalk.green("✅ MongoDB connected"));

// ---------- Folders ----------
const IMAGE_DIR = "./downloads/images";
const VIDEO_DIR = "./downloads/videos";
const REPORT_DIR = "./reports";

[IMAGE_DIR, VIDEO_DIR, REPORT_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ---------- Placeholders ----------
const PLACEHOLDER_IMAGE = path.join(IMAGE_DIR, "placeholder.jpg");
const PLACEHOLDER_VIDEO = path.join(VIDEO_DIR, "placeholder.mp4");
const PLACEHOLDER_VIDEO_THUMB = path.join(VIDEO_DIR, "no_video.jpg");

// ---------- Generate placeholder image ----------
function generatePlaceholderImage(filePath, text = "No Image Available") {
  if (fs.existsSync(filePath)) return;
  const width = 400;
  const height = 400;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#cccccc";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#666666";
  ctx.font = "bold 24px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, width / 2, height / 2);

  const buffer = canvas.toBuffer("image/jpeg");
  fs.writeFileSync(filePath, buffer);
  console.log(chalk.yellow(`🖼 Placeholder created: ${filePath}`));
}

// Ensure placeholders exist
generatePlaceholderImage(PLACEHOLDER_IMAGE, "No Image Available");
generatePlaceholderImage(PLACEHOLDER_VIDEO_THUMB, "No Video Available");
if (!fs.existsSync(PLACEHOLDER_VIDEO)) fs.writeFileSync(PLACEHOLDER_VIDEO, "");

// ---------- Missing media report ----------
const MISSING_MEDIA_FILE = path.join(REPORT_DIR, `missing_media_${Date.now()}.json`);

// ---------- Download helper ----------
async function downloadFile(url, folder, retries = 3) {
  if (!url) return null;
  const filename = path.basename(url.split("?")[0]);
  const filepath = path.join(folder, filename);
  if (fs.existsSync(filepath)) return filepath;

  try {
    const response = await axios.get(url, { responseType: "stream" });
    const writer = fs.createWriteStream(filepath);
    response.data.pipe(writer);
    await new Promise((resolve, reject) => {
      writer.on("finish", resolve);
      writer.on("error", reject);
    });
    return filepath;
  } catch (err) {
    if (retries > 0) {
      await new Promise(r => setTimeout(r, 2000));
      return downloadFile(url, folder, retries - 1);
    } else {
      console.error(chalk.red(`❌ Failed to download ${url}: ${err.message}`));
      return null;
    }
  }
}

// ---------- Check products ----------
async function checkProducts() {
  const products = await Product.find();
  console.log(`\n📦 Total products: ${products.length}\n`);
  let missingMediaList = [];

  const progressBar = new cliProgress.SingleBar({
    format: 'Checking Products [{bar}] {percentage}% | {value}/{total} | Missing Media: {missing}',
    hideCursor: true,
    barCompleteChar: '█',
    barIncompleteChar: '░'
  });
  progressBar.start(products.length, 0, { missing: 0 });

  for (const p of products) {
    let imagesPaths = [];
    let imagesSources = [];
    if (Array.isArray(p.images) && p.images.length > 0) {
      const results = await Promise.allSettled(p.images.map(url => downloadFile(url, IMAGE_DIR)));
      results.forEach((r, idx) => {
        if (r.status === "fulfilled" && r.value) {
          imagesPaths.push(r.value);
          imagesSources.push(p.images[idx]);
        }
      });
    }

    let videosPaths = [];
    let videosSources = [];
    if (Array.isArray(p.videos) && p.videos.length > 0) {
      for (const url of p.videos) {
        const downloaded = await downloadFile(url, VIDEO_DIR);
        if (downloaded) {
          videosPaths.push(downloaded);
          videosSources.push(url);
        }
      }
    }

    // ---------- Fallbacks ----------
    const mainImagePath = p.mainImage && fs.existsSync(p.mainImage)
      ? p.mainImage
      : (imagesPaths[0] || PLACEHOLDER_IMAGE);

    if (videosPaths.length === 0 && Array.isArray(p.videos) && p.videos.length > 0) {
      videosPaths.push(PLACEHOLDER_VIDEO);
    }

    await Product.updateOne(
      { _id: p._id },
      {
        $set: {
          mainImage: mainImagePath,
          images: imagesPaths.length ? imagesPaths : [PLACEHOLDER_IMAGE],
          imagesSources,
          videos: videosPaths,
          videosSources,
          videoThumbnail: PLACEHOLDER_VIDEO_THUMB
        }
      }
    );

    const missingMainImage = mainImagePath === PLACEHOLDER_IMAGE;
    const missingImages = imagesPaths.length === 0;
    const missingVideos = videosPaths.includes(PLACEHOLDER_VIDEO) && Array.isArray(p.videos) && p.videos.length > 0;

    if (missingMainImage || missingImages || missingVideos) {
      missingMediaList.push({ name: p.name, missingMainImage, missingImages, missingVideos, imagesSources, videosSources });
    }

    progressBar.increment(1, { missing: missingMediaList.length });
  }

  progressBar.stop();

  fs.writeFileSync(MISSING_MEDIA_FILE, JSON.stringify(missingMediaList, null, 2));
  console.log(chalk.yellow(`\n📄 Missing media report saved: ${MISSING_MEDIA_FILE}`));
  console.log(chalk.green("\n✅ Products check completed!"));

  await mongoose.disconnect();
}

checkProducts();