import React, { createContext, useContext, useState, useEffect } from "react";
const Ctx = createContext(null);
function parse() { const h = window.location.hash.slice(1) || "/household"; const [pathname, search=""] = h.split("?"); return { pathname, search: search ? "?"+search : "", hash: "" }; }
export function BrowserRouter({ children }) {
  const [loc, setLoc] = useState(parse);
  useEffect(() => { const f = () => setLoc(parse()); window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  return <Ctx.Provider value={loc}>{children}</Ctx.Provider>;
}
export const useLocation = () => useContext(Ctx);
export const useNavigate = () => (to) => { window.location.hash = to; };
export function Link({ to, children, ...rest }) { return <a href={"#" + to} {...rest}>{children}</a>; }
export const NavLink = Link;
export function useSearchParams() { const loc = useLocation(); return [new URLSearchParams(loc.search), (o) => { window.location.hash = loc.pathname + "?" + new URLSearchParams(o).toString(); }]; }
export const Navigate = () => null; export const Routes = ({children}) => children; export const Route = () => null;
