import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, useLocation } from "react-router-dom";
import Household from "@src/household/Household";
import AppShell from "@src/app/AppShell";
function App() {
  const loc = useLocation();
  if (loc.pathname === "/household") return <Household />;
  return <AppShell finance><div style={{color:"#fff"}}><h1 style={{fontSize:32,fontWeight:600}}>Presupuesto</h1><p style={{color:"#94a3b8"}}>(página de finanzas con Tailwind, sin cambios)</p><button style={{background:"#3b82f6",color:"#fff",padding:"10px 16px",borderRadius:16,marginTop:16}}>+ Añadir gasto</button></div></AppShell>;
}
createRoot(document.getElementById("root")).render(<BrowserRouter><App /></BrowserRouter>);
