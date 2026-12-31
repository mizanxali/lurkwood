import { Config } from "@remotion/cli/config";

Config.setRspack(true);
// The game's own art, fonts and sounds, straight from the app: nothing is copied.
Config.setPublicDir("../assets");
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);
