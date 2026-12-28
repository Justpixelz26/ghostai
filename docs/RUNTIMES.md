# Local runtimes

## Ollama

Tested with 0.40.26. Allow the site with `OLLAMA_ORIGINS`, then restart Ollama. The app's Settings page shows the exact command for each system.

## IronClaw

Tested with 1.2.0, built from source at commit b0b999d.

```bash
ironclaw onboard
# in ~/.ironclaw/reborn/config.toml
#   [webui]
#   allowed_origins = ["https://YOUR-SITE"]
REBORN_TOOL_DISCLOSURE=off ironclaw serve
cat ~/.ironclaw/reborn/webui-token
```

GhostAi uses the Responses API (`POST /api/v1/responses`) and offers its own tools as caller tools. Two behaviours found in 1.2.0:

- With tool disclosure on (the default), calling a caller tool ends the run with an internal error. Turning it off fixes that.
- A waiting caller tool is not returned over a stream, so runs with tools ask for one complete reply. IronClaw limits that to 120 seconds.
