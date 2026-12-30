// Server addresses typed without a scheme (address fields: sign-in, servers, Public Address).

const IP4 = /^\d{1,3}(\.\d{1,3}){3}$/;
/** Home networks, this machine and private networks between devices (100.64 to 100.127: Tailscale). */
const HOME4 = /^(10|127|192\.168|169\.254|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./;
const HOME6 = /^\[(::1|f[cd][0-9a-f]{2}:.*|fe[89ab][0-9a-f]:.*)\]$/i;
const HOME_NAME = /^(localhost|[^.[\]]+|.+\.(local|lan|home|internal|home\.arpa))$/i;

const isHome = (host: string) => (IP4.test(host) ? HOME4.test(host) : host.startsWith("[") ? HOME6.test(host) : HOME_NAME.test(host));
const hostOf = (rest: string) => rest.split(/[/?#]/)[0]!.replace(/^.*@/, "").replace(/:\d+$/, "");

/** The address for what was typed: https:// unless it has a scheme; http:// for a place at home (its IP address, localhost, a
 *  one-word name or .local / .lan / .home / .internal). Trailing slashes go. */
export function resolveAddress(typed: string): string {
  const t = typed.trim().replace(/\/+$/, "");
  if (!t || /^[a-z][a-z0-9+.-]*:\/\//i.test(t)) return t;
  return `${isHome(hostOf(t)) ? "http" : "https"}://${t}`;
}

/** http to a place outside the home: what is sent can be read on the way. */
export function isOpenAddress(typed: string): boolean {
  const m = /^http:\/\/(.+)/i.exec(resolveAddress(typed));
  const host = m ? hostOf(m[1]!) : "";
  return !!host && !isHome(host) && !(/^[\d.]+$/.test(host) && !IP4.test(host)); // half an IP address says nothing yet
}

/** The line under an address field when the address used differs from what was typed. */
export function addressNote(typed: string): string {
  const r = resolveAddress(typed);
  return r && r !== typed.trim().replace(/\/+$/, "") ? `Uses ${r}` : "";
}
