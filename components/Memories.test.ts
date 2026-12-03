import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlainList } from "@/components/Memories";
import { CHAPTERS, CLOSING_LINE, LETTER, layoutMemories } from "@/content/memories";

/** The plain list (no WebGL, or reduced motion), as the page would show it. */
function plainPage() {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(createElement(PlainList, { memories: layoutMemories(CHAPTERS) }));
  return host;
}

describe("the plain list", () => {
  const page = plainPage();
  /** Where a piece of handwriting (drawn as an image with its words as the label) or a picture comes in the page. */
  const order = (label: string) => {
    const all = Array.from(page.querySelectorAll("[aria-label], img"));
    return all.findIndex((el) => el.getAttribute("aria-label") === label || el.getAttribute("alt") === label);
  };

  it("ends the Letter with its Sign-off, and no Closing line on the card", () => {
    const letter = page.querySelector(".letter-plain")!;
    const labels = Array.from(letter.querySelectorAll("[aria-label]")).map((el) => el.getAttribute("aria-label"));
    expect(labels[labels.length - 1]).toBe(LETTER.signOff);
    expect(labels).not.toContain(CLOSING_LINE);
  });

  it("follows the Letter with the Closing line, above a still picture of the two of them standing", () => {
    expect(order(LETTER.signOff)).toBeGreaterThan(order(LETTER.greeting));
    expect(order(CLOSING_LINE)).toBeGreaterThan(order(LETTER.signOff));
    expect(order("The two of us")).toBeGreaterThan(order(CLOSING_LINE));
    const still = page.querySelector<HTMLImageElement>('img[alt="The two of us"]')!;
    expect(still.getAttribute("src")).toBe("/celebration/flyers.png");
  });

  it("is the last thing on the page, with no Confetti and nothing to spin", () => {
    const sections = Array.from(page.querySelector("main")!.children);
    expect(sections[sections.length - 1].querySelector('img[alt="The two of us"]')).not.toBeNull();
    expect(page.querySelector("canvas")).toBeNull();
    expect(page.querySelector(".celebration-drag")).toBeNull();
  });
});
