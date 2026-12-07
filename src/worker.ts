import handler, { createScheduledHandler, PluginBridge } from "@emdash-cms/cloudflare/worker";

export { PluginBridge };

// The scheduled handler runs EmDash scheduled publishing and the analytics plugin's
// background tasks (daily summaries, retention, salt rotation).
export default {
	...handler,
	scheduled: createScheduledHandler(),
} satisfies ExportedHandler;
