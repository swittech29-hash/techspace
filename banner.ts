import { Router } from "express";
import { Banner } from "../models/Banner.js";
import { auth } from "../middleware/auth.js";
import { adminAuth } from "../middleware/admin.js";

const router = Router();

// ===== PUBLIC: Get active banners =====
router.get("/active", async (req, res) => {
  try {
    const banners = await Banner.find({ active: true })
      .sort({ order: 1 })
      .select("imageUrl link title description platform destination order");
    
    res.json({ success: true, banners });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== ADMIN: Get all banners =====
router.get("/admin/all", auth, adminAuth, async (req, res) => {
  try {
    const banners = await Banner.find().sort({ createdAt: -1 });
    res.json({ success: true, banners });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== ADMIN: Create banner =====
router.post("/admin", auth, adminAuth, async (req, res) => {
  try {
    const { imageUrl, link, title, description, platform, destination, active, order } = req.body;
    
    if (!imageUrl || !link || !title) {
      return res.status(400).json({ success: false, message: "Image URL, link and title are required" });
    }

    const banner = await Banner.create({
      imageUrl,
      link,
      title,
      description: description || "",
      platform: platform || "website",
      destination: destination || "Visit Site",
      active: active !== undefined ? active : true,
      order: order || 0
    });

    res.status(201).json({ success: true, banner });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== ADMIN: Update banner =====
router.put("/admin/:id", auth, adminAuth, async (req, res) => {
  try {
    const { imageUrl, link, title, description, platform, destination, active, order } = req.body;
    
    const banner = await Banner.findByIdAndUpdate(
      req.params.id,
      { imageUrl, link, title, description, platform, destination, active, order },
      { new: true }
    );
    
    if (!banner) {
      return res.status(404).json({ success: false, message: "Banner not found" });
    }
    
    res.json({ success: true, banner });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== ADMIN: Delete banner =====
router.delete("/admin/:id", auth, adminAuth, async (req, res) => {
  try {
    const banner = await Banner.findByIdAndDelete(req.params.id);
    if (!banner) {
      return res.status(404).json({ success: false, message: "Banner not found" });
    }
    res.json({ success: true, message: "Banner deleted successfully" });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== ADMIN: Bulk update banners =====
router.post("/admin/bulk", auth, adminAuth, async (req, res) => {
  try {
    const { banners } = req.body;
    
    if (!Array.isArray(banners) || banners.length === 0) {
      return res.status(400).json({ success: false, message: "No banners provided" });
    }

    const updates = banners.map(async (b: any) => {
      await Banner.findByIdAndUpdate(b.id, {
        active: b.active,
        order: b.order
      });
    });
    
    await Promise.all(updates);
    res.json({ success: true, message: `Updated ${banners.length} banners` });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ===== Track banner click =====
router.post("/:id/click", async (req, res) => {
  try {
    await Banner.findByIdAndUpdate(
      req.params.id,
      { $inc: { clicks: 1 } }
    );
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;