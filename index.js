require("dotenv").config()

const express = require("express")
const cors = require("cors")
const { Pool } = require("pg")

const app = express()

app.use(cors())
app.use(express.json())

const pool = new Pool({
connectionString: process.env.DATABASE_URL
})

app.get("/", (req,res)=>{
res.send("ABIB backend running")
})

/* -----------------------------
FEEDBACK ROUTES
----------------------------- */

app.post("/feedback", async (req,res)=>{

const {name,email,message} = req.body

try{

const result = await pool.query(
"INSERT INTO feedback(name,email,message) VALUES($1,$2,$3) RETURNING *",
[name,email,message]
)

res.json(result.rows[0])

}catch(err){

console.log(err)
res.status(500).json({error:"Server error"})

}

})

app.get("/admin/feedback", async (req,res)=>{

try{

const result = await pool.query(
"SELECT * FROM feedback ORDER BY created_at DESC"
)

res.json(result.rows)

}catch(err){

console.log(err)
res.status(500).json({error:"Server error"})

}

})

/* -----------------------------
AI ASSISTANT ZARIA
----------------------------- */

app.post("/ai/zaria",(req,res)=>{

const {question} = req.body

let answer = "I am Zaria. I can help you navigate the store."

if(question.toLowerCase().includes("product")){
answer="You can browse products on the home page."
}

if(question.toLowerCase().includes("buy")){
answer="To purchase a product, add it to cart then proceed to checkout."
}

res.json({answer})

})

/* -----------------------------
AI ASSISTANT JOHN (ADMIN)
----------------------------- */

app.post("/ai/john",(req,res)=>{

const {question} = req.body

let answer = "I am John, your store management assistant."

if(question.toLowerCase().includes("price")){
answer="You should price products based on demand and competition."
}

if(question.toLowerCase().includes("sales")){
answer="Monitor top selling products and restock quickly."
}

res.json({answer})

})

/* ----------------------------- */

const PORT = process.env.PORT || 5000

app.listen(PORT,()=>{
console.log("ABIB server running on port",PORT)
})