import { SITE } from "../config";
import { Copy } from "./ui";
/** The full contract address with a copy button. No status label: the owner does not want one. */
export default function Contract() { return SITE.contractAddress ? <Copy text={SITE.contractAddress} label={`$${SITE.ticker} contract`} /> : null; }
