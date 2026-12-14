import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { LandingRoot } from "./LandingPage";
import "../index.css";

const container = document.getElementById("root")!;
const page = <LandingRoot />;

// The production build prerenders the page into #root, so it is hydrated; the dev server sends it empty.
// https://bun.com/docs/bundler/hot-reloading#import-meta-hot-data
const hotData = import.meta.hot.data as { root?: Root };
if (hotData.root) {
  hotData.root.render(page);
} else if (container.hasChildNodes()) {
  hotData.root = hydrateRoot(container, page);
} else {
  hotData.root = createRoot(container);
  hotData.root.render(page);
}
