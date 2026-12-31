import { Composition } from "remotion";
import { Launch, TOTAL } from "./Launch";

const FPS = 60;
export const RemotionRoot = () => <Composition id="Launch" component={Launch} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1920} height={1080} />;
