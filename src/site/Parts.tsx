import { useState } from "react";
import { fit, LOCAL_MODELS, probe, type Device } from "../lib/models";
const hex = (u: Uint8Array) => Array.from(u, (x) => x.toString(16).padStart(2, "0")).join("");
const size = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} GB` : `${m} MB`);
export function Models() {
  const [d, setD] = useState<Device | null>(null), [busy, setBusy] = useState(false);
  return (
    <div className="tbl"><table><thead><tr><th>Model</th><th>Made by</th><th>Download</th><th>{d?.ok ? "On this device" : ""}</th></tr></thead><tbody>{[...LOCAL_MODELS].sort((a, b) => a.size - b.size).map((m) => { const f = d?.ok ? fit(m, d) : null; return <tr key={m.id}><td><b>{m.name}</b></td><td>{m.maker}</td><td>{size(m.size)}</td><td className={f?.fit === "good" ? "ok" : f?.fit === "tight" ? "warn" : ""}>{f?.why}</td></tr>; })}</tbody></table>
      <div className="tbl-f"><button className="btn btn-side btn-sm" disabled={busy && !d} onClick={() => { setBusy(true); void probe().then(setD); }}>{busy && !d ? "Checking" : "See what fits this device"}</button>{d && !d.ok && <p role="status">{d.reason} Agents still work here without a model.</p>}</div></div>
  );
}
export function LockNote() {
  const [note, setNote] = useState("Moving half to cold storage on Friday."), [pass, setPass] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [box, setBox] = useState<{ salt: Uint8Array<ArrayBuffer>; iv: Uint8Array<ArrayBuffer>; ct: Uint8Array<ArrayBuffer> } | null>(null);
  const go = async () => {
    setBusy(true); setErr("");
    try { const C = await import("../lib/crypto"); if (!box) { const salt = C.random(16), s = await C.seal(await C.keyFromSecret(pass, salt), note, "demo"); setBox({ salt, ...s }); } else { setNote(await C.open<string>(await C.keyFromSecret(pass, box.salt), box, "demo")); setBox(null); } setPass(""); }
    catch { setErr("That passphrase does not open it."); } finally { setBusy(false); }
  };
  return (
    <form className="ln" onSubmit={(e) => { e.preventDefault(); void go(); }}>
      <div><label htmlFor="ln-n">{box ? "What is stored" : "Your note"}</label>{box ? <output className="ln-c">{hex(box.ct)}</output> : <textarea id="ln-n" value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} />}</div>
      <div><label htmlFor="ln-p">{box ? "Passphrase" : "Make up a passphrase"}</label><div className="tc-in"><input id="ln-p" autoComplete="off" value={pass} onChange={(e) => setPass(e.target.value)} /><button className="btn btn-main" disabled={busy || !pass || !note}>{busy ? "Working" : box ? "Unlock" : "Encrypt"}</button></div>{err && <p role="alert" className="warn">{err}</p>}</div>
    </form>
  );
}
