import type { ACTIVITY_TYPES } from "../modules/tickets/models.js";

export type AppEvent = {
  ticketId: string;
  actorId: string;
  type: (typeof ACTIVITY_TYPES)[number];
  message: string;
  metadata?: Record<string, unknown>;
};

type Listener = (event: AppEvent) => Promise<void>;

const listeners: Listener[] = [];

export function onAppEvent(listener: Listener) {
  listeners.push(listener);
}

export async function publishEvent(event: AppEvent) {
  await Promise.all(listeners.map((listener) => listener(event)));
}
