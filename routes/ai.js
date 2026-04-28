import express from "express"
import zaria from "../services/zariaAI.js"
import holySpirit from "../services/holySpiritAI.js"

const router = express.Router()

// Zaria AI endpoint (customer assistant)
router.post("/zaria", async (req, res) => {
  try {
    const result = await zaria(req.body.message)
    res.json(result)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// Holy Spirit AI endpoint (admin insights)
router.get("/holyspirit", async (req, res) => {
  try {
    const result = await holySpirit()
    res.json(result)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

export default router