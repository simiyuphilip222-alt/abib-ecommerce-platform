const mongoose = require("mongoose")

const supplierSchema = new mongoose.Schema({

name:String,

apiUrl:String,

apiKey:String,

shippingSpeed:String,

rating:Number

})

module.exports = mongoose.model("Supplier",supplierSchema)
