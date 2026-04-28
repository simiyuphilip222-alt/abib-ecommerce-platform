const mongoose = require("mongoose");
const Product = require("./models/Product");
require("dotenv").config();

mongoose.connect(process.env.MONGO_URI)
.then(() => console.log("MongoDB Connected"))
.catch(err => console.log(err));

const products = [
{
name: "Smartphone X1",
price: 499,
description: "Powerful smartphone with large display",
image: "https://via.placeholder.com/300",
countInStock: 10
},
{
name: "Laptop Pro 15",
price: 1200,
description: "High performance laptop",
image: "https://via.placeholder.com/300",
countInStock: 5
},
{
name: "Wireless Headphones",
price: 199,
description: "Noise cancelling headphones",
image: "https://via.placeholder.com/300",
countInStock: 20
},
{
name: "Smart Watch",
price: 149,
description: "Fitness and health tracking",
image: "https://via.placeholder.com/300",
countInStock: 15
},
{
name: "Gaming Mouse",
price: 59,
description: "High precision gaming mouse",
image: "https://via.placeholder.com/300",
countInStock: 30
},
{
name: "Mechanical Keyboard",
price: 129,
description: "RGB mechanical keyboard",
image: "https://via.placeholder.com/300",
countInStock: 25
},
{
name: "Bluetooth Speaker",
price: 89,
description: "Portable bluetooth speaker",
image: "https://via.placeholder.com/300",
countInStock: 18
},
{
name: "Tablet 10",
price: 399,
description: "10 inch display tablet",
image: "https://via.placeholder.com/300",
countInStock: 12
},
{
name: "External SSD",
price: 159,
description: "Fast portable storage",
image: "https://via.placeholder.com/300",
countInStock: 40
},
{
name: "4K Monitor",
price: 450,
description: "Ultra HD monitor",
image: "https://via.placeholder.com/300",
countInStock: 7
},
{
name: "Webcam HD",
price: 79,
description: "1080p streaming webcam",
image: "https://via.placeholder.com/300",
countInStock: 22
},
{
name: "USB-C Hub",
price: 49,
description: "Multi-port USB-C hub",
image: "https://via.placeholder.com/300",
countInStock: 35
}
];

const seedDB = async () => {
await Product.deleteMany({});
await Product.insertMany(products);
console.log("Products inserted");
mongoose.connection.close();
};

seedDB();