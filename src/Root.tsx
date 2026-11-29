import React from "react";
import { Composition, Folder } from "remotion";
import {
  DemoShort,
  DemoShortWithCaptions,
  DemoFrames,
} from "./videos/demo/Bridge";
import { DemoCaptionOverlay } from "./videos/demo/DemoCaptionOverlay";
import { DemoCaptionsOnly } from "./videos/demo/CaptionsOnly";
import {
  GunungShort,
  GunungShortWithCaptions,
  GunungFrames,
} from "./videos/gunung/Bridge";
import { GunungCaptionOverlay } from "./videos/gunung/GunungCaptionOverlay";
import { GunungCaptions } from "./videos/gunung/CaptionsOnly";
import {
  IpoShort,
  IpoShortWithCaptions,
  IpoFrames,
} from "./videos/ipo/Bridge";
import { IpoCaptionOverlay } from "./videos/ipo/IpoCaptionOverlay";
import { IpoCaptions } from "./videos/ipo/CaptionsOnly";

export const Root: React.FC = () => {
  return (
    <>
      <Folder name="Demo">
        <Composition
          id="DemoShort"
          component={DemoShort}
          durationInFrames={DemoFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="DemoShortWithCaptions"
          component={DemoShortWithCaptions}
          durationInFrames={DemoFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="DemoCaptionOverlay"
          component={DemoCaptionOverlay}
          durationInFrames={DemoFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="DemoCaptionGreenScreen"
          component={() => <DemoCaptionOverlay bg="#00FF00" />}
          durationInFrames={DemoFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="DemoCaptions"
          component={DemoCaptionsOnly}
          durationInFrames={DemoFrames}
          fps={30}
          width={1080}
          height={1920}
        />
      </Folder>
      <Folder name="Gunung">
        <Composition
          id="GunungShort"
          component={GunungShort}
          durationInFrames={GunungFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="GunungShortWithCaptions"
          component={GunungShortWithCaptions}
          durationInFrames={GunungFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="GunungCaptionOverlay"
          component={GunungCaptionOverlay}
          durationInFrames={GunungFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="GunungCaptionGreenScreen"
          component={() => <GunungCaptionOverlay bg="#00FF00" />}
          durationInFrames={GunungFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="GunungCaptions"
          component={GunungCaptions}
          durationInFrames={GunungFrames}
          fps={30}
          width={1080}
          height={1920}
        />
      </Folder>
      <Folder name="Ipo">
        <Composition
          id="IpoShort"
          component={IpoShort}
          durationInFrames={IpoFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="IpoShortWithCaptions"
          component={IpoShortWithCaptions}
          durationInFrames={IpoFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="IpoCaptionOverlay"
          component={IpoCaptionOverlay}
          durationInFrames={IpoFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="IpoCaptionGreenScreen"
          component={() => <IpoCaptionOverlay bg="#00FF00" />}
          durationInFrames={IpoFrames}
          fps={30}
          width={1080}
          height={1920}
        />
        <Composition
          id="IpoCaptions"
          component={IpoCaptions}
          durationInFrames={IpoFrames}
          fps={30}
          width={1080}
          height={1920}
        />
      </Folder>
    </>
  );
};
