import mongoose, { model, Schema } from "mongoose";

export const TICKET_STATUS = [
  "open",
  "in_progress",
  "resolved",
  "closed"
] as const;

export const TICKET_PRIORITY = ["low", "medium", "high", "urgent"] as const;
export const TICKET_CATEGORY = ["account", "billing", "technical", "general"] as const;

export const ACTIVITY_TYPES = [
  "ticket.created",
  "ticket.updated",
  "ticket.deleted",
  "ticket.status_changed",
  "ticket.priority_changed",
  "ticket.resolved",
  "comment.added"
] as const;

const ticketSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    category: { type: String, enum: TICKET_CATEGORY, required: true },
    priority: { type: String, enum: TICKET_PRIORITY, default: "medium" },
    status: { type: String, enum: TICKET_STATUS, default: "open" },
    resolvedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

ticketSchema.index({ ownerId: 1, createdAt: -1 });
ticketSchema.index({ status: 1, priority: 1, createdAt: -1 });

const commentSchema = new Schema(
  {
    ticketId: { type: Schema.Types.ObjectId, ref: "Ticket", required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 }
  },
  { timestamps: true }
);

commentSchema.index({ ticketId: 1, createdAt: 1 });

const activitySchema = new Schema(
  {
    ticketId: { type: Schema.Types.ObjectId, ref: "Ticket", required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ACTIVITY_TYPES, required: true },
    message: { type: String, required: true, maxlength: 200 },
    metadata: { type: Schema.Types.Mixed, default: {} }
  },
  { timestamps: true }
);

activitySchema.index({ ticketId: 1, createdAt: -1 });

const TicketModel = model("Ticket", ticketSchema);
const CommentModel = model("Comment", commentSchema);
const ActivityModel = model("Activity", activitySchema);

export const Ticket = (mongoose.models.Ticket as unknown as typeof TicketModel) ?? TicketModel;
export const Comment = (mongoose.models.Comment as unknown as typeof CommentModel) ?? CommentModel;
export const Activity = (mongoose.models.Activity as unknown as typeof ActivityModel) ?? ActivityModel;
