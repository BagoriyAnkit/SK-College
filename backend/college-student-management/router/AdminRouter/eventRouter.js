const express = require("express");
const eventRouter = express.Router();

const eventController = require("../../controller/Admin/eventController");
const { eventValidation, updateValidation } = require("../../validation/adminValidation/eventValidation");
const validate = require("../../middleware/validate");
const upload = require("../../middleware/upload");
const { authorizeRoles } = require("../../middleware/veriifyToken");

eventRouter.post("/add", upload.single("image"), validate(eventValidation), eventController.addEvent);
eventRouter.get("/view/:id", eventController.viewEvent);
eventRouter.get("/find/:id", eventController.viewEvent);
eventRouter.get("/findOne/:id", eventController.viewEvent);
eventRouter.put("/update/:id", upload.single("image"), validate(updateValidation), eventController.updateEvent);
eventRouter.put("/updateStatus/:id", eventController.updateStatus);
eventRouter.patch("/status/:id", eventController.updateStatus);
eventRouter.delete("/delete/:id", authorizeRoles("admin"), eventController.deleteEvent);
eventRouter.get("/viewall", eventController.viewAllEvent);
eventRouter.get("/viewAll", eventController.viewAllEvent);

module.exports = eventRouter;