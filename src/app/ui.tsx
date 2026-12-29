import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy as CopyIcon, X } from "lucide-react";

export function Copy({ text, label }: { text: string; label: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div>
      <span className="hint block">{label}</span>
      <button className="mt-1 inline-flex min-h-11 max-w-full items-center gap-3 text-left" aria-label={`Copy ${label}`} onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1600); } catch { /* the text stays selectable */ } }}>
        <span className="tnum break-all text-[.95rem]">{text}</span>{ok ? <span className="inline-flex shrink-0 items-center gap-1 text-good"><Check size={18} aria-hidden /> Copied</span> : <CopyIcon size={18} className="shrink-0 text-soft" aria-hidden />}
      </button>
    </div>
  );
}
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = r.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={r} onClose={onClose} onClick={(e) => { if (e.target === r.current) onClose(); }} aria-label={title}>
      {open && <div className="p-5 sm:p-6"><div className="mb-4 flex items-start justify-between gap-4"><h2 className="sub">{title}</h2><button className="icon-btn -mr-2 -mt-2" aria-label="Close" onClick={onClose}><X size={20} aria-hidden /></button></div>{children}</div>}
    </dialog>
  );
}
export const Err = ({ children }: { children?: ReactNode }) => (children ? <p role="alert" className="text-bad">{children}</p> : null);
/** Runs a promise from a button and shows its own failure. */
export function useAct() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const act = async (f: () => Promise<unknown>) => { setBusy(true); setError(undefined); try { await f(); return true; } catch (e) { setError((e as Error).message || "That did not work."); return false; } finally { setBusy(false); } };
  return { busy, error, act, setError };
}
export function Confirm({ label, ask, yes, onYes, className = "btn btn-bad btn-sm" }: { label: ReactNode; ask: string; yes: string; onYes: () => Promise<unknown> | void; className?: string }) {
  const [on, setOn] = useState(false);
  const { busy, error, act } = useAct();
  return (<>
    <button className={className} onClick={() => setOn(true)}>{label}</button>
    <Dialog open={on} onClose={() => setOn(false)} title={yes}>
      <p>{ask}</p><div className="mt-3"><Err>{error}</Err></div>
      <div className="mt-5 flex flex-wrap gap-3"><button className="btn btn-bad" disabled={busy} onClick={async () => { if (await act(async () => onYes())) setOn(false); }}>{busy ? "Working…" : yes}</button><button className="btn btn-side" onClick={() => setOn(false)}>Keep it</button></div>
    </Dialog>
  </>);
}

const inline = (t: string): ReactNode[] =>
  t.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\(https:\/\/[^\s)]+\))/g).map((s, i) => {
    if (/^`.+`$/.test(s)) return <code key={i}>{s.slice(1, -1)}</code>;
    if (/^\*\*.+\*\*$/.test(s)) return <strong key={i} className="font-semibold">{s.slice(2, -2)}</strong>;
    const m = /^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/.exec(s);
    // Links written by a model show where they really go.
    if (m) { let h = ""; try { h = new URL(m[2]).hostname; } catch { return s; } return <a key={i} className="link" href={m[2]} target="_blank" rel="noopener noreferrer nofollow">{m[1]} ({h})</a>; }
    return s;
  });
/** A small, safe formatter. It builds elements, never raw HTML. */
export function Said({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const parts = text.split(/```/);
  parts.forEach((part, pi) => {
    if (pi % 2) { out.push(<pre key={`c${pi}`} className="code" tabIndex={0}>{part.replace(/^[\w-]*\n/, "").trimEnd()}</pre>); return; }
    for (const [bi, block] of part.split(/\n{2,}/).entries()) {
      let list: { o: boolean; from: number; items: string[] } | null = null, para: string[] = [], quote: string[] = [];
      const k = `${pi}-${bi}`;
      const flush = () => {
        if (quote.length) out.push(<blockquote key={`${k}q${out.length}`}>{quote.flatMap((l, i) => (i ? [<br key={`b${i}`} />, ...inline(l)] : inline(l)))}</blockquote>);
        if (para.length) out.push(<p key={`${k}p${out.length}`}>{para.flatMap((l, i) => (i ? [<br key={`b${i}`} />, ...inline(l)] : inline(l)))}</p>);
        if (list) { const items = list.items.map((l, i) => <li key={i}>{inline(l)}</li>); out.push(list.o ? <ol key={`${k}l${out.length}`} start={list.from}>{items}</ol> : <ul key={`${k}l${out.length}`}>{items}</ul>); }
        para = []; list = null; quote = [];
      };
      for (const l of block.split("\n")) {
        const q = /^\s*>\s?(.*)/.exec(l), h = /^#{1,6}\s+(.*)/.exec(l), li = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/.exec(l);
        if (q) { if (para.length || list) flush(); if (q[1].trim()) quote.push(q[1]); continue; }
        if (quote.length) flush();
        if (/^\s*(?:-{3,}|\*{3,})\s*$/.test(l)) { flush(); continue; }
        if (h) { flush(); out.push(<h4 key={`${k}h${out.length}`}>{inline(h[1])}</h4>); }
        else if (li) { if (para.length || (list && list.o !== !!li[1])) flush(); (list ??= { o: !!li[1], from: Number(li[1] ?? 1), items: [] }).items.push(li[2]); }
        else if (l.trim()) { if (list) flush(); para.push(l); }
      }
      flush();
    }
  });
  return <div className="said break-words">{out}</div>;
}
export const ago = (t: number) => { const s = (Date.now() - t) / 1000; if (s < 60) return "just now"; if (s < 3600) return `${Math.floor(s / 60)} min ago`; if (s < 86400) return `${Math.floor(s / 3600)} h ago`; return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" }); };
export const save = (name: string, text: string, type = "application/json") => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
