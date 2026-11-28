// Worker entry point: receives Telegram webhook updates and replies in the webhook response
// (Telegram lets a webhook answer with a Bot API method call, so replies need no outbound request).

import { handleText } from "./commands";

export interface Env {
  DB: D1Database;
  /** Must match the secret_token given to setWebhook. Set with `wrangler secret put TELEGRAM_WEBHOOK_SECRET`. */
  TELEGRAM_WEBHOOK_SECRET: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    chat: { id: number; type: string };
    text?: string;
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** Constant-time string comparison. */
function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/") return new Response("ok");
    if (url.pathname !== "/webhook") return new Response("not found", { status: 404 });
    if (request.method !== "POST") return new Response("method not allowed", { status: 405 });

    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "";
    if (!env.TELEGRAM_WEBHOOK_SECRET || !safeEqual(secret, env.TELEGRAM_WEBHOOK_SECRET)) {
      return new Response("unauthorized", { status: 401 });
    }

    let update: TelegramUpdate;
    try {
      update = await request.json();
    } catch {
      return new Response("bad request", { status: 400 });
    }

    const msg = update.message;
    // Private chats only; ignore non-text messages. Always 200 so Telegram doesn't retry.
    if (!msg?.text || msg.chat.type !== "private") return json({});

    try {
      const text = await handleText(env.DB, msg.chat.id, msg.text);
      return json({
        method: "sendMessage",
        chat_id: msg.chat.id,
        text,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      });
    } catch (err) {
      console.error("handler error", err instanceof Error ? err.message : String(err));
      return json({ method: "sendMessage", chat_id: msg.chat.id, text: "Something went wrong — please try again later." });
    }
  },
} satisfies ExportedHandler<Env>;
