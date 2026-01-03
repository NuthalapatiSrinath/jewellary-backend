const express = require("express");
const router = express.Router();
const productController = require("../../controllers/admin/productController");
const upload = require("../../middleware/upload"); // Ensure this path is correct
const auth = require("../../middleware/auth");
const admin = require("../../middleware/admin");

// List Products (The missing link!)
router.get("/", auth, admin, productController.getProductsByAdmin);

// CRUD Operations
router.post("/", auth, admin, productController.createProductByAdmin);
router.put("/:id", auth, admin, productController.updateProductByAdmin);
router.delete("/:id", auth, admin, productController.deleteProductByAdmin);

// Status Toggles
router.patch(
  "/:id/deactivate",
  auth,
  admin,
  productController.deactivateProductByAdmin
);
router.patch(
  "/:id/activate",
  auth,
  admin,
  productController.activateProductByAdmin
);

// Bulk Upload (using the function from the controller you provided)
// Note: Ensure your upload middleware handles 'file' key
router.post(
  "/bulk-upload",
  auth,
  admin,
  upload.single("file"),
  productController.bulkUploadProductsBySku
);

module.exports = router;
