import { Kafka } from "kafkajs";

export const kafka = new Kafka({
  clientId: "abib",
  brokers: ["kafka:9092"],
});