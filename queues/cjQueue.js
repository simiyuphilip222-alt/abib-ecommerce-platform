import { Queue } from "bullmq";
import { Redis } from "ioredis";

// ---------------- REDIS CONNECTION ----------------
const connection = new Redis({
  host: "127.0.0.1",
  port: 6379,
  maxRetriesPerRequest: null, // REQUIRED for BullMQ
});

// ---------------- QUEUE ----------------
export const cjQueue = new Queue("cj-products", {
  connection,
});