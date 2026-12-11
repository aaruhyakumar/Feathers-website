import { getDb, schema } from "@/db";

export async function queueNotification(params: {
  orderId?: string | null;
  channel: "email" | "sms" | "whatsapp";
  recipient: string;
  eventType: string;
  subject: string;
  body: string;
}) {
  const db = getDb();
  await db.insert(schema.notifications).values({
    orderId: params.orderId ?? null,
    channel: params.channel,
    recipient: params.recipient,
    eventType: params.eventType,
    subject: params.subject,
    body: params.body,
    status: "queued",
  });
}
