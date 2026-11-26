import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { authenticate, requireRole, type AuthUser } from "../../middleware/auth.js";
import { ApiError, asyncHandler } from "../../utils/http.js";
import { publishEvent } from "../../events/bus.js";
import { Activity, Comment, Ticket, TICKET_CATEGORY, TICKET_PRIORITY, TICKET_STATUS } from "./models.js";

const router = Router();
router.use(authenticate);

const createSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().min(10).max(5000),
    category: z.enum(TICKET_CATEGORY),
    priority: z.enum(TICKET_PRIORITY).default("medium")
  })
  .strict();

const editSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    category: z.enum(TICKET_CATEGORY).optional()
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Provide a field to update");

const querySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(TICKET_STATUS).optional(),
  priority: z.enum(TICKET_PRIORITY).optional(),
  category: z.enum(TICKET_CATEGORY).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  sort: z.enum(["newest", "oldest", "updated"]).default("newest")
});

const idParam = z.string().refine(Types.ObjectId.isValid, "Invalid ticket ID");

function currentUser(res: import("express").Response) {
  return res.locals.authUser as AuthUser;
}

function serializeTicket(doc: any) {
  const data = doc.toObject();
  const { _id, ownerId: rawOwner, ...rest } = data;
  const ownerId = rawOwner?._id?.toString?.() ?? rawOwner?.toString?.();
  return {
    ...rest,
    id: String(_id),
    ownerId,
    owner: rawOwner?.name ? { name: rawOwner.name, email: rawOwner.email } : null
  };
}

function serializeComment(doc: any) {
  const data = doc.toObject();
  const { _id, authorId, ...rest } = data;
  const authorIdString = authorId?._id?.toString?.() ?? authorId?.toString?.();
  return {
    ...rest,
    id: String(_id),
    author: authorId?.name
      ? { id: authorIdString, name: authorId.name, role: authorId.role }
      : { id: authorIdString, name: "User", role: "user" }
  };
}

function serializeActivity(doc: any) {
  const data = doc.toObject();
  const { _id, actorId, ...rest } = data;
  return {
    ...rest,
    id: String(_id),
    actor: actorId?.name
      ? { id: actorId._id.toString(), name: actorId.name }
      : { id: String(actorId), name: "User" }
  };
}

async function accessibleTicket(ticketId: string | string[] | undefined, user: AuthUser) {
  const id = typeof ticketId === "string" ? ticketId : ticketId?.[0];
  if (!id || !idParam.safeParse(id).success) {
    throw new ApiError(400, "Invalid ticket ID");
  }

  const ticket = await Ticket.findById(id);
  if (!ticket) throw new ApiError(404, "Ticket not found");

  if (user.role !== "admin" && String(ticket.ownerId) !== user.id) {
    throw new ApiError(404, "Ticket not found");
  }

  return ticket;
}

router.get(
  "/admin/stats",
  requireRole("admin"),
  asyncHandler(async (_req, res) => {
    const [total, statuses, priorities] = await Promise.all([
      Ticket.countDocuments(),
      Ticket.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Ticket.aggregate([{ $group: { _id: "$priority", count: { $sum: 1 } } }])
    ]);

    res.json({
      total,
      status: Object.fromEntries(statuses.map((row: any) => [row._id, row.count])),
      priority: Object.fromEntries(priorities.map((row: any) => [row._id, row.count]))
    });
  })
);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const user = currentUser(res);
    const query = querySchema.parse(req.query);

    const filter: Record<string, any> = {};
    if (user.role !== "admin") filter.ownerId = user.id;
    if (query.status) filter.status = query.status;
    if (query.priority) filter.priority = query.priority;
    if (query.category) filter.category = query.category;

    if (query.q) {
      const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } }
      ];
    }

    const sort: Record<string, 1 | -1> =
      query.sort === "oldest"
        ? { createdAt: 1 }
        : query.sort === "updated"
          ? { updatedAt: -1 }
          : { createdAt: -1 };

    const find = Ticket.find(filter)
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit);

    const docs =
      user.role === "admin"
        ? await find.populate("ownerId", "name email")
        : await find;

    const total = await Ticket.countDocuments(filter);

    res.json({
      items: docs.map(serializeTicket),
      page: query.page,
      limit: query.limit,
      total,
      pages: Math.ceil(total / query.limit)
    });
  })
);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const user = currentUser(res);
    const input = createSchema.parse(req.body);

    const ticket = await Ticket.create({ ...input, ownerId: user.id });

    await publishEvent({
      ticketId: ticket._id.toString(),
      actorId: user.id,
      type: "ticket.created",
      message: "Ticket created"
    });

    res.status(201).json({ ticket: serializeTicket(ticket) });
  })
);

router.get(
  "/:id/comments",
  asyncHandler(async (req, res) => {
    const user = currentUser(res);
    const ticket = await accessibleTicket(req.params.id, user);

    const docs = await Comment.find({ ticketId: ticket._id })
      .sort({ createdAt: 1 })
      .limit(200)
      .populate("authorId", "name role");

    res.json({ items: docs.map(serializeComment) });
  })
);

router.post(
  "/:id/comments",
  asyncHandler(async (req, res) => {
    const user = currentUser(res);
    const ticket = await accessibleTicket(req.params.id, user);

    const { body } = z
      .object({ body: z.string().trim().min(1).max(2000) })
      .strict()
      .parse(req.body);

    const comment = await Comment.create({
      ticketId: ticket._id,
      authorId: user.id,
      body
    });

    await comment.populate("authorId", "name role");

    await publishEvent({
      ticketId: ticket._id.toString(),
      actorId: user.id,
      type: "comment.added",
      message: "Comment added"
    });

    res.status(201).json({ comment: serializeComment(comment) });
  })
);

router.get(
  "/:id/activity",
  asyncHandler(async (req, res) => {
    const user = currentUser(res);
    const ticket = await accessibleTicket(req.params.id, user);

    const docs = await Activity.find({ ticketId: ticket._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("actorId", "name");

    res.json({ items: docs.map(serializeActivity) });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const ticket = await accessibleTicket(req.params.id, currentUser(res));
    await ticket.populate("ownerId", "name email");

    res.json({ ticket: serializeTicket(ticket) });
  })
);

router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const user = currentUser(res);
    const ticket = await accessibleTicket(req.params.id, user);
    const input = editSchema.parse(req.body);

    if (
      user.role !== "admin" &&
      (String(ticket.ownerId) !== user.id || ticket.status !== "open")
    ) {
      throw new ApiError(403, "Only your open tickets can be edited");
    }

    const changes = Object.entries(input).filter(
      ([key, value]) => (ticket as any).get(key) !== value
    );

    if (!changes.length) {
      res.json({ ticket: serializeTicket(ticket) });
      return;
    }

    for (const [key, value] of changes) {
      (ticket as any).set(key, value);
    }

    await ticket.save();

    await publishEvent({
      ticketId: ticket._id.toString(),
      actorId: user.id,
      type: "ticket.updated",
      message: "Ticket details updated"
    });

    res.json({ ticket: serializeTicket(ticket) });
  })
);

router.patch(
  "/:id/status",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const user = currentUser(res);
    const ticket = await accessibleTicket(req.params.id, user);
    const { status } = z
      .object({ status: z.enum(TICKET_STATUS) })
      .strict()
      .parse(req.body);

    const previous = ticket.status;
    if (previous === status) {
      res.json({ ticket: serializeTicket(ticket) });
      return;
    }

    ticket.status = status;
    ticket.resolvedAt = status === "resolved" ? new Date() : null;
    await ticket.save();

    await publishEvent({
      ticketId: ticket._id.toString(),
      actorId: user.id,
      type: "ticket.status_changed",
      message: `Status changed from ${previous} to ${status}`,
      metadata: { previous, status }
    });

    if (status === "resolved") {
      await publishEvent({
        ticketId: ticket._id.toString(),
        actorId: user.id,
        type: "ticket.resolved",
        message: "Ticket resolved"
      });
    }

    res.json({ ticket: serializeTicket(ticket) });
  })
);

router.patch(
  "/:id/priority",
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const user = currentUser(res);
    const ticket = await accessibleTicket(req.params.id, user);
    const { priority } = z
      .object({ priority: z.enum(TICKET_PRIORITY) })
      .strict()
      .parse(req.body);

    const previous = ticket.priority;
    ticket.priority = priority;
    await ticket.save();

    if (previous !== priority) {
      await publishEvent({
        ticketId: ticket._id.toString(),
        actorId: user.id,
        type: "ticket.priority_changed",
        message: `Priority changed from ${previous} to ${priority}`,
        metadata: { previous, priority }
      });
    }

    res.json({ ticket: serializeTicket(ticket) });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const user = currentUser(res);
    const ticket = await accessibleTicket(req.params.id, user);

    if (
      user.role !== "admin" &&
      (String(ticket.ownerId) !== user.id || ticket.status !== "open")
    ) {
      throw new ApiError(403, "Only your open tickets can be deleted");
    }

    await ticket.deleteOne();

    await publishEvent({
      ticketId: ticket._id.toString(),
      actorId: user.id,
      type: "ticket.deleted",
      message: "Ticket deleted"
    });

    res.status(204).end();
  })
);

export default router;
