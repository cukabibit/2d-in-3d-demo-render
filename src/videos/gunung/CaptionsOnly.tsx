import React from "react";
import { AbsoluteFill } from "remotion";
import { GunungCaptionOverlay } from "./GunungCaptionOverlay";

export const GunungCaptions: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "transparent" }}>
    <GunungCaptionOverlay />
  </AbsoluteFill>
);
