import React, { memo } from 'react';
import { Image, View, type StyleProp, type ViewStyle, type ImageStyle } from 'react-native';
import type { SpeciesId } from '../../core/species';
import { formOf } from '../../core/creature';
import { drawnPortrait } from './creature';
import { ICONS, iconUri, type IconName } from './icons';
import { items, portraits } from './manifest';
import { artKey } from './sheets';

const isIcon = (n: string): n is IconName => n in ICONS;

/** An item from the painted set, or one of our own inked signs. */
export const Art = memo(({ name, size, style, dim }: {
  name: string;
  size: number;
  style?: StyleProp<ImageStyle>;
  dim?: boolean;
}) => {
  const box = { width: size, height: size, opacity: dim ? 0.4 : 1 };
  const painted = items[name];
  if (painted !== undefined) {
    return <Image source={painted} style={[box, style]} resizeMode="contain" fadeDuration={0} />;
  }
  const uri = iconUri(isIcon(name) ? name : 'star');
  if (!uri) return <View style={[box, style as StyleProp<ViewStyle>]} />;
  return <Image source={{ uri }} style={[box, style]} resizeMode="contain" fadeDuration={0} />;
});

export const Portrait = memo(({ species, level, size, flip, style }: {
  species: SpeciesId;
  level: number;
  size: number;
  flip?: boolean;
  style?: StyleProp<ImageStyle>;
}) => {
  const painted = portraits[artKey(species, level)];
  const drawn = painted === undefined ? drawnPortrait(species, (formOf(level) + 1) as 1 | 2 | 3) : null;
  const source = painted ?? (drawn ? { uri: drawn } : null);
  const box = { width: size, height: size, transform: [{ scaleX: flip ? -1 : 1 }] };
  if (!source) return <View style={[box, style as StyleProp<ViewStyle>]} />;
  return <Image source={source} style={[box, style]} resizeMode="contain" fadeDuration={0} />;
});
