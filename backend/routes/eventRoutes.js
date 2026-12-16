import express from "express";
import mongoose from "mongoose";
import Event from "../models/Event.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// CREATE EVENT
router.post("/", protect, authorize("organizer", "admin"), async (req, res) => {
  try {
    const {
      title, description, category, venue,
      date, registrationDeadline, maxCapacity
    } = req.body;

    if (!title || !description || !category || !venue ||
        !date || !registrationDeadline || maxCapacity == null) {
      return res.status(400).json({
        success: false,
        message: "All fields are required"
      });
    }

    const eventDate = new Date(date);
    const deadline = new Date(registrationDeadline);
    const now = new Date();

    if (isNaN(eventDate.getTime()) || isNaN(deadline.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid event date or deadline"
      });
    }

    if (eventDate <= now || deadline >= eventDate) {
      return res.status(400).json({
        success: false,
        message: "Event date must be future and deadline must be before event"
      });
    }

    if (!Number.isInteger(Number(maxCapacity)) || Number(maxCapacity) < 1) {
      return res.status(400).json({
        success: false,
        message: "Capacity must be a positive integer"
      });
    }

    const event = await Event.create({
      title, description, category, venue,
      date: eventDate,
      registrationDeadline: deadline,
      maxCapacity: Number(maxCapacity),
      organizer: req.user.id
    });

    res.status(201).json({
      success: true,
      message: "Event created successfully",
      event
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// GET ALL EVENTS + SEARCH + UPCOMING/PAST
router.get("/", async (req, res) => {
  try {
    const { search, category, type } = req.query;

    const filter = {};

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { category: { $regex: search, $options: "i" } }
      ];
    }

    if (category) {
      filter.category = { $regex: category, $options: "i" };
    }

    if (type === "upcoming") {
      filter.date = { $gte: new Date() };
      filter.status = "upcoming";
    } else if (type === "past") {
      filter.date = { $lt: new Date() };
    }

    const events = await Event.find(filter)
      .populate("organizer", "name email")
      .sort({ date: 1 });

    res.json({
      success: true,
      count: events.length,
      events
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// GET SINGLE EVENT
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid event ID"
      });
    }

    const event = await Event.findById(req.params.id)
      .populate("organizer", "name email");

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    res.json({ success: true, event });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// UPDATE EVENT
router.put("/:id", protect, authorize("organizer", "admin"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid event ID"
      });
    }

    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    if (req.user.role !== "admin" &&
        event.organizer.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You cannot manage this event"
      });
    }

    const allowed = [
      "title", "description", "category", "venue",
      "date", "registrationDeadline", "maxCapacity"
    ];

    for (const field of allowed) {
      if (req.body[field] !== undefined) {
        event[field] = req.body[field];
      }
    }

    if (new Date(event.date) <= new Date() ||
        new Date(event.registrationDeadline) >= new Date(event.date) ||
        !Number.isInteger(Number(event.maxCapacity)) ||
        Number(event.maxCapacity) < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid event date, deadline or capacity"
      });
    }

    await event.save();

    res.json({
      success: true,
      message: "Event updated successfully",
      event
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

// CANCEL EVENT
router.patch("/:id/cancel", protect, authorize("organizer", "admin"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid event ID"
      });
    }

    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    if (req.user.role !== "admin" &&
        event.organizer.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You cannot cancel this event"
      });
    }

    event.status = "cancelled";
    await event.save();

    res.json({
      success: true,
      message: "Event cancelled successfully"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

export default router;
