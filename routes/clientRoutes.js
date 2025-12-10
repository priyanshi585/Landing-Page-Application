const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const sharp = require("sharp");
const Client = require("../models/Client");

const router = express.Router();

const ensureUploadsDir = () => {
  const dir = path.join(__dirname, "..", "uploads");
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, ensureUploadsDir());
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `client-${Date.now()}${ext}`);
  }
});

const upload = multer({ storage });

// Get all clients
router.get("/", async (req, res) => {
  try {
    const clients = await Client.find().sort({ createdAt: -1 });
    res.json(clients);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch clients" });
  }
});

// Add a client with cropped avatar
router.post("/", upload.single("image"), async (req, res) => {
  try {
    const { name, description, designation } = req.body;
    if (!name || !description || !designation || !req.file) {
      return res.status(400).json({ message: "All fields including image are required" });
    }

    const processedName = `client-${Date.now()}${path.extname(req.file.originalname)}`;
    const processedPath = path.join("uploads", processedName);

    await sharp(req.file.path)
      .resize(300, 300, { fit: "cover" })
      .toFile(processedPath);

    fs.unlinkSync(req.file.path);

    const client = await Client.create({
      name,
      description,
      designation,
      image: processedPath
    });

    res.status(201).json(client);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to create client" });
  }
});

module.exports = router;
