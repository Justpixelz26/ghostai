import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Route, Switch } from "wouter";
import "./styles/app.css";
import { Catch, quietly } from "./fresh";
import { Landing } from "./site/Landing";
const getApp = () => import("./app/App"), getDocs = () => import("./site/Docs");
const App = lazy(getApp);
const Docs = lazy(getDocs);
// Fetch the app in the background, so Open app is instant and still works if the site is updated in the meantime.
if (!location.pathname.startsWith("/app")) addEventListener("load", () => setTimeout(() => { quietly(getApp); quietly(getDocs); }, 1200));
createRoot(document.getElementById("root")!).render(
  <StrictMode><Catch>
    <Suspense fallback={<p className="p-6 text-soft" role="status">Opening…</p>}>
      <Switch>
        <Route path="/"><Landing /></Route>
        <Route path="/docs"><Docs /></Route>
        <Route path="/app/*?"><App /></Route>
        <Route>
          <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center"><h1 className="head">Nothing is under this one.</h1><p className="text-soft">That page does not exist.</p><a className="btn btn-main mx-auto" href="/">Go to the start</a></main>
        </Route>
      </Switch>
    </Suspense>
  </Catch></StrictMode>,
);
