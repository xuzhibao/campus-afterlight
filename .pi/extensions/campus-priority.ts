import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

// Project-only request override. Does not change reasoning, credentials or permissions.
const PROVIDER = "openai-codex";
const MODEL = "gpt-6.1-sol";
const STATUS = "campus-priority";
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const configFile = (ctx: ExtensionContext) => join(ctx.cwd, ".pi", "campus-priority.json");
const target = (ctx: ExtensionContext) => ctx.model?.provider === PROVIDER && ctx.model.id === MODEL;

function settings(ctx: ExtensionContext): Record<string, unknown> {
  const value: unknown = JSON.parse(readFileSync(configFile(ctx), "utf8"));
  if (!record(value) || typeof value.enabled !== "boolean") throw new Error("Priority 配置无效，未启用覆盖。");
  return value;
}

function showConfigured(ctx: ExtensionContext) {
  if (!target(ctx)) return ctx.ui.setStatus(STATUS, undefined);
  try {
    ctx.ui.setStatus(STATUS, settings(ctx).enabled ? "Priority 已配置 · 待服务端回执" : undefined);
  } catch {
    ctx.ui.setStatus(STATUS, "Priority 配置不可读 · 未启用覆盖");
  }
}

export default function (pi: ExtensionAPI) {
  pi.on("session_start", (_event, ctx) => showConfigured(ctx));
  pi.on("model_select", (_event, ctx) => showConfigured(ctx));

  pi.on("before_provider_request", (event, ctx) => {
    if (!target(ctx) || !record(event.payload) || event.payload.model !== MODEL) return;
    try {
      if (!settings(ctx).enabled) return ctx.ui.setStatus(STATUS, undefined);
      ctx.ui.setStatus(STATUS, "Priority 已请求 · 待服务端回执");
      return { ...event.payload, service_tier: "priority" };
    } catch {
      ctx.ui.setStatus(STATUS, "Priority 配置不可读 · 未启用覆盖");
    }
  });

  // Observe only terminal receipts; never label a requested tier as confirmed.
  pi.on("provider_stream_event", (event, ctx) => {
    if (!target(ctx) || event.provider !== PROVIDER || event.model !== MODEL || !record(event.data)) return;
    if (!["response.completed", "response.done", "response.incomplete"].includes(String(event.data.type))) return;
    try { if (!settings(ctx).enabled) return; } catch { return; }
    const response = event.data.response;
    ctx.ui.setStatus(STATUS, record(response) && response.service_tier === "priority"
      ? "Priority · 服务端已回执"
      : "Priority 请求 · 服务端未确认采用");
  });

  pi.registerCommand("campus-priority", {
    description: "项目 Priority 请求开关：on | off | status（可能额外计费）",
    handler: async (args, ctx) => {
      const action = args.trim().toLowerCase() || "status";
      if (!["on", "off", "status"].includes(action)) {
        ctx.ui.notify("用法：/campus-priority on|off|status", "warning");
        return;
      }
      try {
        const config = settings(ctx);
        if (action !== "status") {
          config.enabled = action === "on";
          writeFileSync(configFile(ctx), JSON.stringify(config, null, 2) + "\n");
        }
        showConfigured(ctx);
        ctx.ui.notify(config.enabled
          ? "已配置本项目 Priority 优先请求，可能额外计费；是否采用以服务端回执为准。"
          : "已关闭本扩展的 Priority 覆盖，后续沿用提供商设置。", "info");
      } catch {
        showConfigured(ctx);
        ctx.ui.notify("Priority 配置无法读取或保存，未确认开关变更。", "error");
      }
    },
  });
}
