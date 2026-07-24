import { Router, type IRouter } from "express";
import { PLUGIN_REGISTRY } from "../plugins/index";

const router: IRouter = Router();

/** GET /plugins — returns all registered plugins with live status */
router.get("/plugins", (_req, res): void => {
  const plugins = PLUGIN_REGISTRY.map((p) => {
    let liveStatus = p.status;
    // Promote "requires_config" → "active" if all required env vars are present
    if (p.status === "requires_config" && p.requiredConfig?.length) {
      const allPresent = p.requiredConfig.every((k) => !!process.env[k]);
      if (allPresent) liveStatus = "active";
    }
    return { ...p, liveStatus };
  });

  const summary = {
    total: plugins.length,
    active: plugins.filter((p) => p.liveStatus === "active").length,
    requiresConfig: plugins.filter((p) => p.liveStatus === "requires_config").length,
    stubs: plugins.filter((p) => p.liveStatus === "stub").length,
  };

  res.json({ ok: true, plugins, summary });
});

export default router;
