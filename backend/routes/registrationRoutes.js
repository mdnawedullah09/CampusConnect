import express from "express";
import mongoose from "mongoose";
import Registration from "../models/Registration.js";
import Event from "../models/Event.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// REGISTER FOR EVENT
router.post("/:eventId/register", protect, authorize("student"), async (req, res) => {
  let registration;

  try {
    const { eventId } = req.params;

    if (!mongoose.isValidObjectId(eventId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid event ID"
      });
    }

    const event = await Event.findById(eventId);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    if (event.status !== "upcoming") {
      return res.status(400).json({
        success: false,
        message: "Event is cancelled"
      });
    }

    const existing = await Registration.findOne({
      student: req.user.id,
      event: eventId
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Already registered for this event"
      });
    }

    registration = await Registration.create({
      student: req.user.id,
      event: eventId
    });

    // Atomically reserve one seat
    const result = await Event.updateOne(
      {
        _id: eventId,
        status: "upcoming",
        registrationDeadline: { $gt: new Date() },
        date: { $gt: new Date() },
        $expr: { $lt: ["$registeredCount", "$maxCapacity"] }
      },
      {
        $inc: { registeredCount: 1 }
      }
    );

    if (result.modifiedCount !== 1) {
      await Registration.findByIdAndDelete(registration._id);
      registration = null;

      const latestEvent = await Event.findById(eventId);

      if (!latestEvent || latestEvent.status !== "upcoming") {
        return res.status(400).json({
          success: false,
          message: "Event is unavailable"
        });
      }

      if (latestEvent.registrationDeadline <= new Date()) {
        return res.status(400).json({
          success: false,
          message: "Registration deadline has passed"
        });
      }

      if (latestEvent.date <= new Date()) {
        return res.status(400).json({
          success: false,
          message: "Event has already started"
        });
      }

      return res.status(409).json({
        success: false,
        message: "Event is full"
      });
    }

    res.status(201).json({
      success: true,
      message: "Event registration successful",
      registration
    });

  } catch (error) {
    if (registration?._id) {
      await Registration.findByIdAndDelete(registration._id);
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Already registered for this event"
      });
    }

    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// STUDENT: MY REGISTRATIONS
router.get("/my", protect, authorize("student"), async (req, res) => {
  try {
    const registrations = await Registration.find({
      student: req.user.id
    })
      .populate("event")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: registrations.length,
      registrations
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// STUDENT: CANCEL REGISTRATION
router.delete("/:id", protect, authorize("student"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid registration ID"
      });
    }

    const registration = await Registration.findOne({
      _id: req.params.id,
      student: req.user.id
    });

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: "Registration not found"
      });
    }

    const event = await Event.findById(registration.event);

    if (!event || event.status !== "upcoming" || event.date <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Registration cannot be cancelled"
      });
    }

    await Registration.deleteOne({ _id: registration._id });

    await Event.updateOne(
      { _id: event._id, registeredCount: { $gt: 0 } },
      { $inc: { registeredCount: -1 } }
    );

    res.json({
      success: true,
      message: "Registration cancelled successfully"
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ORGANIZER: VIEW ATTENDEES
router.get("/event/:eventId/attendees", protect, authorize("organizer", "admin"), async (req, res) => {
  try {
    const { eventId } = req.params;

    if (!mongoose.isValidObjectId(eventId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid event ID"
      });
    }

    const event = await Event.findById(eventId);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: "Event not found"
      });
    }

    if (
      req.user.role !== "admin" &&
      event.organizer.toString() !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot view this event's attendees"
      });
    }

    const registrations = await Registration.find({
      event: eventId
    }).populate("student", "name email");

    const availableSeats = Math.max(
      0,
      event.maxCapacity - event.registeredCount
    );

    res.json({
      success: true,
      totalRegistrations: event.registeredCount,
      availableSeats,
      registrations
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

export default router;