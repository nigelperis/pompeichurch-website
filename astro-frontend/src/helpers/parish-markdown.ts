import { micromark } from "micromark";
import { gfm, gfmHtml } from "micromark-extension-gfm";

// Keep micromark's raw HTML and unsafe URL protections enabled.
export function parishMarkdown(markdown: string) {
  return micromark(markdown, {
    extensions: [gfm({ singleTilde: false })],
    htmlExtensions: [gfmHtml()],
  });
}
