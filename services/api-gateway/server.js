import express from "express";
import proxy from "express-http-proxy";

const app = express();

app.use(express.json());

app.use("/products", proxy("http://product-service:5000"));
app.use("/orders", proxy("http://order-service:5000"));
app.use("/payments", proxy("http://payment-service:5000"));

app.get("/", (req, res) => {
  res.send("ABIB API Gateway Running");
});

app.listen(5000, () => {
  console.log("API Gateway running on port 5000");
});