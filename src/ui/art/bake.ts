import {
  Skia, PaintStyle, StrokeCap, StrokeJoin, TileMode, ImageFormat,
  type SkCanvas, type SkImage, type SkPaint, type SkPath,
} from '@shopify/react-native-skia';

/** Drawing once into a picture, for everything that has no painted art yet. */

export const bake = (w: number, h: number, draw: (c: SkCanvas) => void): SkImage | null => {
  const surface = Skia.Surface.Make(w, h);
  if (!surface) return null;
  draw(surface.getCanvas());
  surface.flush();
  return surface.makeImageSnapshot();
};

export const uriOf = (img: SkImage | null): string | null =>
  img ? `data:image/png;base64,${img.encodeToBase64(ImageFormat.PNG, 100)}` : null;

export const fill = (color: string, alpha = 1): SkPaint => {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(Skia.Color(color));
  if (alpha < 1) p.setAlphaf(alpha);
  return p;
};

export const pen = (color: string, width: number): SkPaint => {
  const p = fill(color);
  p.setStyle(PaintStyle.Stroke);
  p.setStrokeWidth(width);
  p.setStrokeCap(StrokeCap.Round);
  p.setStrokeJoin(StrokeJoin.Round);
  return p;
};

/** Top to bottom. */
export const shade = (y0: number, y1: number, colors: string[], stops?: number[]): SkPaint => {
  const p = fill('#ffffff');
  p.setShader(Skia.Shader.MakeLinearGradient(
    { x: 0, y: y0 }, { x: 0, y: y1 }, colors.map(c => Skia.Color(c)), stops ?? null, TileMode.Clamp,
  ));
  return p;
};

export const glow = (x: number, y: number, r: number, colors: string[]): SkPaint => {
  const p = fill('#ffffff');
  p.setShader(Skia.Shader.MakeRadialGradient(
    { x, y }, r, colors.map(c => Skia.Color(c)), null, TileMode.Clamp,
  ));
  return p;
};

export const svg = (d: string): SkPath =>
  Skia.Path.MakeFromSVGString(d) ?? Skia.PathBuilder.Make().detach();

export const oval = (c: SkCanvas, x: number, y: number, rx: number, ry: number, p: SkPaint) =>
  c.drawOval(Skia.XYWHRect(x - rx, y - ry, rx * 2, ry * 2), p);
