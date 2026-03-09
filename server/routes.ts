import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import {
  reservationRequestSchema,
  additionalSlotRequestValidationSchema,
  slotChangeRequestValidationSchema,
  insertPromoSlotSchema,
  insertRequesterSchema,
  insertManagerSchema,
  slotTypes,
} from "@shared/schema";
import { startOfMonth, endOfMonth, format, parseISO } from "date-fns";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.get("/api/slots", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      
      let start: string;
      let end: string;
      
      if (startDate && endDate) {
        start = startDate as string;
        end = endDate as string;
      } else {
        const now = new Date();
        const monthStart = startOfMonth(now);
        const monthEnd = endOfMonth(now);
        start = format(monthStart, "yyyy-MM-dd");
        end = format(monthEnd, "yyyy-MM-dd");
      }
      
      const slots = await storage.getSlots(start, end);
      res.json(slots);
    } catch (error) {
      console.error("Error fetching slots:", error);
      res.status(500).json({ error: "Failed to fetch slots" });
    }
  });

  app.get("/api/slots/by-project", async (req, res) => {
    try {
      const { projectName } = req.query;
      if (!projectName || typeof projectName !== "string") {
        return res.status(400).json({ error: "projectName parameter required" });
      }
      const slots = await storage.getSlotsByProject(projectName);
      res.json(slots);
    } catch (error) {
      console.error("Error fetching slots by project:", error);
      res.status(500).json({ error: "Failed to fetch slots by project" });
    }
  });

  app.post("/api/slots", async (req, res) => {
    try {
      const parsed = insertPromoSlotSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      const slot = await storage.createSlot(parsed.data);
      res.status(201).json(slot);
    } catch (error) {
      console.error("Error creating slot:", error);
      res.status(500).json({ error: "Failed to create slot" });
    }
  });

  app.post("/api/slots/generate", async (req, res) => {
    try {
      const { month } = req.query;
      if (!month || typeof month !== "string") {
        return res.status(400).json({ error: "Month parameter required (YYYY-MM)" });
      }
      
      const slots = await storage.generateSlotsForMonth(month);
      res.status(201).json({ created: slots.length, slots });
    } catch (error) {
      console.error("Error generating slots:", error);
      res.status(500).json({ error: "Failed to generate slots" });
    }
  });

  app.post("/api/slots/reserve", async (req, res) => {
    try {
      const parsed = reservationRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      const { slotId, pid, projectLink, category, outreachPackage, requesterId, scheduledOpenDate, fundingStartDate, fundingEndDate } = parsed.data;

      // Fetch PID info if provided
      let pidInfo = null;
      if (pid) {
        pidInfo = await storage.getPidInfo(pid);
      }

      // Atomic reservation: only succeeds if slot is still available
      const updatedSlot = await storage.reserveSlotAtomically(slotId, {
        status: "reserved",
        reservedAt: new Date().toISOString(),
        pid,
        projectLink,
        category,
        outreachPackage,
        requesterId,
        pricingPlan: pidInfo?.pricingPlan,
        scheduledOpenDate: scheduledOpenDate || pidInfo?.scheduledOpenDate,
        fundingStartDate: fundingStartDate || pidInfo?.fundingStartDate,
        fundingEndDate: fundingEndDate || pidInfo?.fundingEndDate,
      });

      if (!updatedSlot) {
        return res.status(409).json({ error: "Slot is no longer available" });
      }

      res.json(updatedSlot);
    } catch (error) {
      console.error("Error reserving slot:", error);
      res.status(500).json({ error: "Failed to reserve slot" });
    }
  });

  app.post("/api/slots/:id/cancel", async (req, res) => {
    try {
      const { id } = req.params;
      
      const slot = await storage.getSlotById(id);
      if (!slot) {
        return res.status(404).json({ error: "Slot not found" });
      }
      
      if (slot.status !== "reserved") {
        return res.status(400).json({ error: "Slot is not reserved" });
      }
      
      const updatedSlot = await storage.updateSlot(id, {
        status: "available",
        reservedBy: null,
        reservedAt: null,
        pid: null,
        projectLink: null,
        campaignName: null,
        teamName: null,
        managerId: null,
        category: null,
        pricingPlan: null,
        outreachPackage: null,
        requesterId: null,
        scheduledOpenDate: null,
        fundingStartDate: null,
        fundingEndDate: null,
      });
      
      res.json(updatedSlot);
    } catch (error) {
      console.error("Error canceling reservation:", error);
      res.status(500).json({ error: "Failed to cancel reservation" });
    }
  });

  app.patch("/api/slots/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { slotType, date } = req.body;
      
      const slot = await storage.getSlotById(id);
      if (!slot) {
        return res.status(404).json({ error: "Slot not found" });
      }
      
      if (slot.status !== "reserved") {
        return res.status(400).json({ error: "Can only modify reserved slots" });
      }

      if (slotType && !["weekly_main_promo", "app_main_popup", "app_push", "coming_soon_list", "home_list", "sns_twitter"].includes(slotType)) {
        return res.status(400).json({ error: "Invalid slot type" });
      }

      if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ error: "Invalid date format (YYYY-MM-DD)" });
      }
      
      const updatedSlot = await storage.updateSlot(id, {
        slotType: slotType || slot.slotType,
        date: date || slot.date,
      });
      
      res.json(updatedSlot);
    } catch (error) {
      console.error("Error updating slot:", error);
      res.status(500).json({ error: "Failed to update slot" });
    }
  });

  app.delete("/api/slots/:id", async (req, res) => {
    try {
      const { id } = req.params;
      
      const slot = await storage.getSlotById(id);
      if (!slot) {
        return res.status(404).json({ error: "Slot not found" });
      }
      
      if (slot.status === "reserved") {
        return res.status(400).json({ error: "Cannot delete reserved slot" });
      }
      
      await storage.deleteSlot(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting slot:", error);
      res.status(500).json({ error: "Failed to delete slot" });
    }
  });

  app.get("/api/additional-requests", async (req, res) => {
    try {
      const requests = await storage.getAdditionalRequests();
      res.json(requests);
    } catch (error) {
      console.error("Error fetching additional requests:", error);
      res.status(500).json({ error: "Failed to fetch requests" });
    }
  });

  app.get("/api/additional-requests/all", async (req, res) => {
    try {
      const requests = await storage.getAllAdditionalRequests();
      res.json(requests);
    } catch (error) {
      console.error("Error fetching all additional requests:", error);
      res.status(500).json({ error: "Failed to fetch requests" });
    }
  });

  app.post("/api/additional-requests", async (req, res) => {
    try {
      const parsed = additionalSlotRequestValidationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      const request = await storage.createAdditionalRequest(parsed.data);
      res.status(201).json(request);
    } catch (error) {
      console.error("Error creating additional request:", error);
      res.status(500).json({ error: "Failed to create request" });
    }
  });

  app.post("/api/additional-requests/:id/approve", async (req, res) => {
    try {
      const { id } = req.params;
      
      const request = await storage.getAdditionalRequestById(id);
      if (!request) {
        return res.status(404).json({ error: "Request not found" });
      }
      
      if (request.status !== "pending") {
        return res.status(400).json({ error: "Request already processed" });
      }
      
      await storage.updateAdditionalRequest(id, { status: "approved" });
      
      const existingSlots = await storage.getSlots(request.requestedDate, request.requestedDate);
      const sameTypeSlots = existingSlots.filter((s) => s.slotType === request.slotType);
      const maxSlotNumber = sameTypeSlots.length > 0 
        ? Math.max(...sameTypeSlots.map((s) => s.slotNumber)) 
        : 0;
      
      const newSlot = await storage.createSlot({
        slotType: request.slotType,
        date: request.requestedDate,
        slotNumber: maxSlotNumber + 1,
        isAdditional: true,
        status: "reserved",
        reservedAt: new Date().toISOString(),
        pid: request.pid,
        projectLink: request.projectLink,
        category: request.category,
        outreachPackage: request.outreachPackage,
        requesterId: request.requesterId,
      });
      
      res.json({ request: await storage.getAdditionalRequestById(id), slot: newSlot });
    } catch (error) {
      console.error("Error approving request:", error);
      res.status(500).json({ error: "Failed to approve request" });
    }
  });

  app.post("/api/additional-requests/:id/reject", async (req, res) => {
    try {
      const { id } = req.params;
      
      const request = await storage.getAdditionalRequestById(id);
      if (!request) {
        return res.status(404).json({ error: "Request not found" });
      }
      
      if (request.status !== "pending") {
        return res.status(400).json({ error: "Request already processed" });
      }
      
      const updatedRequest = await storage.updateAdditionalRequest(id, { status: "rejected" });
      res.json(updatedRequest);
    } catch (error) {
      console.error("Error rejecting request:", error);
      res.status(500).json({ error: "Failed to reject request" });
    }
  });

  app.patch("/api/additional-requests/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { slotType, requestedDate } = req.body;
      
      const request = await storage.getAdditionalRequestById(id);
      if (!request) {
        return res.status(404).json({ error: "Request not found" });
      }
      
      if (request.status !== "pending") {
        return res.status(400).json({ error: "Can only modify pending requests" });
      }

      const validSlotTypes = ["weekly_main_promo", "app_main_popup", "app_push", "coming_soon_list", "home_list", "sns_twitter"];
      if (slotType && !validSlotTypes.includes(slotType)) {
        return res.status(400).json({ error: "Invalid slot type" });
      }

      if (requestedDate && !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
        return res.status(400).json({ error: "Invalid date format (YYYY-MM-DD)" });
      }
      
      const updatedRequest = await storage.updateAdditionalRequest(id, {
        slotType: slotType || request.slotType,
        requestedDate: requestedDate || request.requestedDate,
      });
      
      res.json(updatedRequest);
    } catch (error) {
      console.error("Error updating additional request:", error);
      res.status(500).json({ error: "Failed to update request" });
    }
  });

  app.delete("/api/additional-requests/:id", async (req, res) => {
    try {
      const { id } = req.params;
      
      const request = await storage.getAdditionalRequestById(id);
      if (!request) {
        return res.status(404).json({ error: "Request not found" });
      }
      
      if (request.status !== "pending") {
        return res.status(400).json({ error: "Can only cancel pending requests" });
      }
      
      await storage.deleteAdditionalRequest(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting additional request:", error);
      res.status(500).json({ error: "Failed to delete request" });
    }
  });

  // Requester management APIs
  app.get("/api/requesters", async (req, res) => {
    try {
      const requesters = await storage.getRequesters();
      res.json(requesters);
    } catch (error) {
      console.error("Error fetching requesters:", error);
      res.status(500).json({ error: "Failed to fetch requesters" });
    }
  });

  app.post("/api/requesters", async (req, res) => {
    try {
      const parsed = insertRequesterSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      const requester = await storage.createRequester(parsed.data);
      res.status(201).json(requester);
    } catch (error) {
      console.error("Error creating requester:", error);
      res.status(500).json({ error: "Failed to create requester" });
    }
  });

  app.delete("/api/requesters/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteRequester(id);
      if (!deleted) {
        return res.status(404).json({ error: "Requester not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting requester:", error);
      res.status(500).json({ error: "Failed to delete requester" });
    }
  });

  // Manager management APIs
  app.get("/api/managers", async (req, res) => {
    try {
      const managers = await storage.getManagers();
      res.json(managers);
    } catch (error) {
      console.error("Error fetching managers:", error);
      res.status(500).json({ error: "Failed to fetch managers" });
    }
  });

  app.post("/api/managers", async (req, res) => {
    try {
      const parsed = insertManagerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      
      const manager = await storage.createManager(parsed.data);
      res.status(201).json(manager);
    } catch (error) {
      console.error("Error creating manager:", error);
      res.status(500).json({ error: "Failed to create manager" });
    }
  });

  app.delete("/api/managers/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteManager(id);
      if (!deleted) {
        return res.status(404).json({ error: "Manager not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting manager:", error);
      res.status(500).json({ error: "Failed to delete manager" });
    }
  });

  // Admin: direct additional slot creation (추가구좌 직접 생성)
  app.post("/api/slots/additional", async (req, res) => {
    try {
      const { slotType, date } = req.body;

      if (!slotType || !slotTypes.includes(slotType)) {
        return res.status(400).json({ error: "Invalid slot type" });
      }

      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ error: "Invalid date format (YYYY-MM-DD)" });
      }

      const existingSlots = await storage.getSlots(date, date);
      const sameTypeSlots = existingSlots.filter((s) => s.slotType === slotType);
      const maxSlotNumber = sameTypeSlots.length > 0
        ? Math.max(...sameTypeSlots.map((s) => s.slotNumber))
        : 0;

      const newSlot = await storage.createSlot({
        slotType,
        date,
        slotNumber: maxSlotNumber + 1,
        isAdditional: true,
        status: "available",
      });

      res.status(201).json(newSlot);
    } catch (error) {
      console.error("Error creating additional slot:", error);
      res.status(500).json({ error: "Failed to create additional slot" });
    }
  });

  // Slot change requests (날짜 변경 요청)
  app.get("/api/slot-change-requests", async (req, res) => {
    try {
      const requests = await storage.getSlotChangeRequests();
      res.json(requests);
    } catch (error) {
      console.error("Error fetching slot change requests:", error);
      res.status(500).json({ error: "Failed to fetch slot change requests" });
    }
  });

  app.get("/api/slot-change-requests/all", async (req, res) => {
    try {
      const requests = await storage.getAllSlotChangeRequests();
      res.json(requests);
    } catch (error) {
      console.error("Error fetching all slot change requests:", error);
      res.status(500).json({ error: "Failed to fetch slot change requests" });
    }
  });

  app.post("/api/slot-change-requests", async (req, res) => {
    try {
      const parsed = slotChangeRequestValidationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const slot = await storage.getSlotById(parsed.data.slotId);
      if (!slot) {
        return res.status(404).json({ error: "Slot not found" });
      }
      if (slot.status !== "reserved") {
        return res.status(400).json({ error: "Can only request date change for reserved slots" });
      }

      const request = await storage.createSlotChangeRequest(parsed.data);
      res.status(201).json(request);
    } catch (error) {
      console.error("Error creating slot change request:", error);
      res.status(500).json({ error: "Failed to create slot change request" });
    }
  });

  app.post("/api/slot-change-requests/:id/approve", async (req, res) => {
    try {
      const { id } = req.params;

      const request = await storage.getSlotChangeRequestById(id);
      if (!request) {
        return res.status(404).json({ error: "Request not found" });
      }
      if (request.status !== "pending") {
        return res.status(400).json({ error: "Request already processed" });
      }

      await storage.updateSlot(request.slotId, { date: request.desiredDate });
      await storage.updateSlotChangeRequest(id, { status: "approved" });

      res.json({ request: await storage.getSlotChangeRequestById(id) });
    } catch (error) {
      console.error("Error approving slot change request:", error);
      res.status(500).json({ error: "Failed to approve slot change request" });
    }
  });

  app.post("/api/slot-change-requests/:id/reject", async (req, res) => {
    try {
      const { id } = req.params;

      const request = await storage.getSlotChangeRequestById(id);
      if (!request) {
        return res.status(404).json({ error: "Request not found" });
      }
      if (request.status !== "pending") {
        return res.status(400).json({ error: "Request already processed" });
      }

      const updatedRequest = await storage.updateSlotChangeRequest(id, { status: "rejected" });
      res.json(updatedRequest);
    } catch (error) {
      console.error("Error rejecting slot change request:", error);
      res.status(500).json({ error: "Failed to reject slot change request" });
    }
  });

  app.delete("/api/slot-change-requests/:id", async (req, res) => {
    try {
      const { id } = req.params;

      const request = await storage.getSlotChangeRequestById(id);
      if (!request) {
        return res.status(404).json({ error: "Request not found" });
      }
      if (request.status !== "pending") {
        return res.status(400).json({ error: "Can only cancel pending requests" });
      }

      await storage.deleteSlotChangeRequest(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting slot change request:", error);
      res.status(500).json({ error: "Failed to delete slot change request" });
    }
  });

  // PID lookup API (placeholder for external API integration)
  app.get("/api/pid/:pid", async (req, res) => {
    try {
      const { pid } = req.params;
      const pidInfo = await storage.getPidInfo(pid);
      
      if (!pidInfo) {
        // Return placeholder response indicating API not connected
        return res.json({
          pid,
          connected: false,
          message: "외부 API 연동 전입니다. API 엔드포인트 설정 후 자동 조회됩니다.",
        });
      }
      
      res.json({ ...pidInfo, connected: true });
    } catch (error) {
      console.error("Error fetching PID info:", error);
      res.status(500).json({ error: "Failed to fetch PID info" });
    }
  });

  storage.initializeDefaults().catch(console.error);

  return httpServer;
}
