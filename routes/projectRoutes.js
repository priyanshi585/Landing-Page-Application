const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const sharp = require("sharp");
const Project = require("../models/Project");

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
    cb(null, `project-${Date.now()}${ext}`);
  }
});

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported image type. Please upload JPG, PNG, or WEBP."));
    }
  }
});

// Get all projects
router.get("/", async (req, res) => {
  try {
    const projects = await Project.find().sort({ createdAt: -1 });
    res.json(projects);
  } catch (error) {
    res.status(500).json({ message: "Failed to fetch projects" });
  }
});

// Add a project with optional image cropping
router.post("/", upload.single("image"), async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || !description || !req.file) {
      return res.status(400).json({ message: "Name, description and image are required" });
    }

    const processedName = `project-${Date.now()}${path.extname(req.file.originalname)}`;
    const processedPath = path.join("uploads", processedName);

    await sharp(req.file.path)
      .resize(450, 350, { fit: "cover" })
      .toFile(processedPath);

    fs.unlinkSync(req.file.path);

    const project = await Project.create({
      name,
      description,
      image: processedPath
    });

    res.status(201).json(project);
  } catch (error) {
    console.error(error);
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    const message =
      error.message && error.message.toLowerCase().includes("unsupported")
        ? error.message
        : "Failed to create project. Please use JPG, PNG, or WEBP images.";
    res.status(400).json({ message });
  }
});

module.exports = router;
