import { QueueEnqueueError } from "./sqs.js";

export function requestFailure(res, error) {
  console.error(error);
  if (error instanceof QueueEnqueueError) {
    return res.status(502).json({ error: error.message });
  }
  return res.status(500).json({ error: "Database error" });
}
