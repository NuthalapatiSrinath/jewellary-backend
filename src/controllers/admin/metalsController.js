const Metal = require("../../models/admin/Metal");
const mongoose = require("mongoose");

// Create metal
exports.createMetal = async (req, res, next) => {
  try {
    const metalData = req.body;
    const metal = new Metal(metalData);
    await metal.save();
    res.status(201).json(metal);
  } catch (err) {
    next(err);
  }
};

// List all metals (FIXED: removed default filters that hid data)
exports.listMetals = async (req, res, next) => {
  try {
    const { active, available } = req.query;

    const query = {};
    // Only apply filters if specifically requested (e.g. ?active=true)
    if (active !== undefined) query.active = active === "true";
    if (available !== undefined) query.available = available === "true";

    const metals = await Metal.find(query).sort({ metal_type: 1 });
    res.json(metals);
  } catch (err) {
    next(err);
  }
};

// Get metal by metal_type or ID
exports.getMetal = async (req, res, next) => {
  try {
    const { metal_type } = req.params;

    // Try to find by metal_type string first
    let metal = await Metal.findOne({ metal_type });

    // If not found, check if it's a valid ObjectId and try searching by ID
    if (!metal && mongoose.Types.ObjectId.isValid(metal_type)) {
      metal = await Metal.findById(metal_type);
    }

    if (!metal) {
      return res.status(404).json({ message: "Metal not found" });
    }

    res.json(metal);
  } catch (err) {
    next(err);
  }
};

// Update metal (rate_per_gram, price_multiplier, etc.)
exports.updateMetal = async (req, res, next) => {
  try {
    const { metal_type } = req.params;
    const updateData = { ...req.body };

    // Remove immutable fields if present
    delete updateData.createdAt;
    delete updateData.updatedAt;

    // Try finding by metal_type
    let metal = await Metal.findOneAndUpdate(
      { metal_type: metal_type },
      { $set: updateData },
      { new: true }
    );

    // Fallback: Try finding by ID
    if (!metal && mongoose.Types.ObjectId.isValid(metal_type)) {
      metal = await Metal.findByIdAndUpdate(
        metal_type,
        { $set: updateData },
        { new: true }
      );
    }

    if (!metal) {
      return res.status(404).json({ message: "Metal not found" });
    }

    res.json({ message: "Metal updated successfully", metal });
  } catch (err) {
    next(err);
  }
};

// Bulk update metals (FIXED: Uses UPSERT to Create or Update)
exports.bulkUpdateMetals = async (req, res, next) => {
  try {
    const { metals } = req.body; // Array of { metal_type, rate_per_gram, price_multiplier }

    if (!Array.isArray(metals) || metals.length === 0) {
      return res
        .status(400)
        .json({ message: "Please provide an array of metals to update" });
    }

    const operations = metals.map((metal) => ({
      updateOne: {
        filter: { metal_type: metal.metal_type },
        update: {
          $set: {
            metal_code: metal.metal_code,
            rate_per_gram: Number(metal.rate_per_gram),
            price_multiplier: Number(metal.price_multiplier),
            // Default to true if not provided, else use provided value
            active: metal.active !== undefined ? metal.active : true,
            available: metal.available !== undefined ? metal.available : true,
          },
        },
        upsert: true, // <--- THIS CREATES THE METAL IF IT DOESN'T EXIST
      },
    }));

    const result = await Metal.bulkWrite(operations, { ordered: false });

    res.json({
      message: "Bulk operation completed",
      matched: result.matchedCount,
      modified: result.modifiedCount,
      upserted: result.upsertedCount,
      details: result,
    });
  } catch (err) {
    next(err);
  }
};

// Delete metal
exports.deleteMetal = async (req, res, next) => {
  try {
    const { metal_type } = req.params;

    // Try to find by metal_type first
    let metal = await Metal.findOneAndDelete({ metal_type });

    // If not found, try by ID
    if (!metal && mongoose.Types.ObjectId.isValid(metal_type)) {
      metal = await Metal.findByIdAndDelete(metal_type);
    }

    if (!metal) {
      return res.status(404).json({ message: "Metal not found" });
    }

    res.json({ message: "Metal deleted successfully" });
  } catch (err) {
    next(err);
  }
};

// Calculate price for custom build
exports.calculateCustomPrice = async (req, res, next) => {
  try {
    const {
      base_price = 0,
      metal_type,
      metal_weight = 0,
      diamond_price = 0,
      labor_cost = 0,
    } = req.body;

    let metalCost = 0;
    if (metal_type && metal_weight > 0) {
      // Find metal (removed active:true check to allow calc even if temporarily hidden)
      const metal = await Metal.findOne({ metal_type });

      if (metal && metal.rate_per_gram) {
        // Calculation: Rate * Weight * Multiplier
        const multiplier = metal.price_multiplier || 1;
        metalCost = metal.rate_per_gram * metal_weight * multiplier;
      }
    }

    const subtotal =
      Number(base_price) +
      metalCost +
      Number(diamond_price) +
      Number(labor_cost);
    const total = subtotal;

    res.json({
      total,
      subtotal,
      breakdown: {
        base_price: Number(base_price),
        metalCost,
        diamond_price: Number(diamond_price),
        labor_cost: Number(labor_cost),
      },
    });
  } catch (err) {
    next(err);
  }
};
