"use client";
import { MediaGrid } from "../media/MediaLibrary";
import { useAdmin, Panel } from "./kit";

export function MediaPage() {
  const { lang, A } = useAdmin();
  return (<Panel title={A("Media library")}>
    <p className="mb-3 text-sm text-muted">{A("Pictures and videos for banners and products. Pick them from the storefront designer or the product form.")}</p>
    <MediaGrid lang={lang} manage />
  </Panel>);
}
