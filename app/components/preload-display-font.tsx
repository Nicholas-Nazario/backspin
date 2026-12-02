"use client";

import { preload } from "react-dom";

export function PreloadDisplayFont() {
  preload("/fonts/fredoka.ttf", {
    as: "font",
    type: "font/ttf",
    crossOrigin: "",
  });
  return null;
}
