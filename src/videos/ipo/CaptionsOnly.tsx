import React from "react";
import { AbsoluteFill } from "remotion";
import { IpoCaptionOverlay } from "./IpoCaptionOverlay";

export const IpoCaptions: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "transparent" }}>
    <IpoCaptionOverlay />
  </AbsoluteFill>
);
