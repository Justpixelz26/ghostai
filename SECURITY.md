# Security

This code has had an AI-assisted review and automated tests. It has not had a professional audit.

## What protects what

- **Storage:** every record is encrypted with AES-256-GCM and bound to its own place, so a changed or swapped record fails to open. Without a passphrase the key is a non-extractable key in the same browser. With one, the data key is wrapped using Argon2id (64 MB, 3 passes).
- **Sign-in and encryption are separate.** A wallet signature is never used as a key.
- **Sign-in:** one-time text naming the site, 5-minute expiry, deleted in the same database step that reads it, so it cannot be replayed. The session is an HttpOnly, Secure, SameSite=Strict cookie.
- **Agents:** every tool call passes `gate()` in `runner.ts`. It checks the agent's tool list, the permission saved right now, and each input. "Ask" waits for a click. The model has no way to change any of these.
- **Network:** tools can only reach the hosts in `net.ts`, over https, with no redirects. Ollama and IronClaw must be on a loopback address.
- **Keys:** agent wallet keys are never put in prompts, logs, backups or requests. Using or showing one needs the passphrase again. No tool can sign or send.
- **Text from outside** is boxed, stripped of hidden characters and labelled as data. Private keys and common API keys are removed from anything a person types before a model reads it.
- **Pages:** the content policy allows only our own scripts, no framing and no plugins.

## Known limits

- The content policy allows connections to any https address, because people may set their own Solana RPC. Injected script is blocked, but if that failed, it could send data out.
- Malware or a hostile browser extension can read an open vault.
- Prompt injection can still spoil an answer.
- In a browser, NEAR's SDK cannot check the gateway's TLS certificate. Hardware evidence and end-to-end encryption are still checked.
- IronClaw's own tools and memory follow IronClaw's settings. We did not confirm that its memory files are encrypted.
- Agents in one browser tab are separated by the app, not by process or hardware.

## Report a problem

Use GitHub's private vulnerability reporting on this repository.
