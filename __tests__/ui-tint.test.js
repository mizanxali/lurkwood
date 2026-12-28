/** @jest-environment node */
import { TINT } from '../src/ui/scene/tint';

const MODE = { dstATop: 'DstATop', srcATop: 'SrcATop' };

/** One red pixel beside a clear one, drawn through an atlas with a tint over it. */
const draw = async (mode, tint) => {
  const kit = await require('canvaskit-wasm/bin/full/canvaskit')();
  const info = { width: 2, height: 1, colorType: kit.ColorType.RGBA_8888, alphaType: kit.AlphaType.Unpremul, colorSpace: kit.ColorSpace.SRGB };
  const sprite = kit.MakeImage(info, new Uint8Array([200, 0, 0, 255, 0, 0, 0, 0]), 8);
  const surface = kit.MakeSurface(2, 1);
  const canvas = surface.getCanvas();
  canvas.clear(kit.TRANSPARENT);
  canvas.drawAtlas(sprite, [0, 0, 2, 1], [1, 0, 0, 0], new kit.Paint(), kit.BlendMode[MODE[mode]], [kit.Color4f(...tint)]);
  return [...canvas.readPixels(0, 0, info)];
};

test('a tint colours the creature and leaves the air around it alone', async () => {
  expect(await draw(TINT, [0, 0, 1, 1])).toEqual([0, 0, 255, 255, 0, 0, 0, 0]);
});

test('no tint leaves the creature as painted', async () => {
  // With srcATop this pixel vanished, and with it the player's own creature.
  expect(await draw(TINT, [1, 1, 1, 0])).toEqual([200, 0, 0, 255, 0, 0, 0, 0]);
  expect((await draw('srcATop', [1, 1, 1, 0]))[3]).toBe(0);
});
