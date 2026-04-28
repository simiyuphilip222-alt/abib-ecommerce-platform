module.exports = {
  apps: [
    {
      name: "abib-api",
      script: "server.js",
    },
    {
      name: "abib-worker",
      script: "src/workers/cjProductWorker.js",
    },
    {
      name: "abib-producer",
      script: "src/producers/cjProducer.js",
      autorestart: false,
    },
  ],
};