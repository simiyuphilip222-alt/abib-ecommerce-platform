// imports/cleanupOldFiles.js
import fs from "fs";
import path from "path";
import { DateTime } from "luxon";

const CSV_BASE_DIR = "./csv";
const LOG_DIR = "./logs";
const DAYS_TO_KEEP = 30;

// ---------- Delete old files ----------
function deleteOldFiles(dir) {
  if (!fs.existsSync(dir)) return;

  const files = fs.readdirSync(dir);
  files.forEach(file => {
    const fullPath = path.join(dir, file);
    const stats = fs.statSync(fullPath);

    const fileAgeDays = DateTime.utc().diff(DateTime.fromJSDate(stats.mtime), "days").days;
    if (fileAgeDays > DAYS_TO_KEEP) {
      if (stats.isDirectory()) {
        fs.rmSync(fullPath, { recursive: true, force: true });
        console.log(`🗑️ Deleted old folder: ${fullPath}`);
      } else {
        fs.unlinkSync(fullPath);
        console.log(`🗑️ Deleted old file: ${fullPath}`);
      }
    }
  });
}

// ---------- Cleanup CSV and Logs ----------
deleteOldFiles(CSV_BASE_DIR);
deleteOldFiles(LOG_DIR);

console.log(`✅ Cleanup completed. Removed files/folders older than ${DAYS_TO_KEEP} days.`);
process.exit();