import { Queue } from "bullmq";
import { connection } from "../config/redis.js";

export const cjQueue = new Queue("cj-products", {
  connection,
});