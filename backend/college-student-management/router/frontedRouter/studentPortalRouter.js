const express = require("express");
const router = express.Router();
const controller = require("../../controller/Fronted/studentPortalController");

router.get("/profile", controller.getMyProfile);
router.get("/results", controller.getMyResults);
router.get("/fees", controller.getMyFees);
router.get("/fees/:feeId/receipt/:paymentId", controller.getMyFeeReceipt);
router.get("/notices", controller.getMyNotices);

module.exports = router;
