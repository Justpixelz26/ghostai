import { json, read, sameSite, setCookie } from "../../server/session.js";
export function GET(r: Request) { try { return json({ address: read(r.headers.get("cookie")) }); } catch { return json({ address: null }); } }
export function DELETE(r: Request) { return sameSite(r) ? json({ address: null }, 200, { "set-cookie": setCookie("", 0) }) : json({ error: "Wrong site." }, 403); }
