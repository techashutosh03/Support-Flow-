import { Activity } from "../modules/tickets/models.js";
import { onAppEvent } from "./bus.js";

onAppEvent(async (event) => {
  await Activity.create({ ...event, metadata: event.metadata ?? {} });
});
