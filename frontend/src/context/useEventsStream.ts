// frontend/src/context/useEventsStream.ts
import { useContext } from "react";
import { EventsStreamContext, type EventsStreamValue } from "./EventsStreamContext";

export function useEventsStream(): EventsStreamValue {
  const ctx = useContext(EventsStreamContext);
  if (!ctx) throw new Error("useEventsStream must be used within EventsStreamProvider");
  return ctx;
}
