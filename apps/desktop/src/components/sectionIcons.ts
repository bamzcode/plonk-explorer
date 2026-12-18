import {
  AudioLines,
  CarFront,
  Clapperboard,
  Crosshair,
  DoorOpen,
  Film,
  Folder,
  GitCompareArrows,
  House,
  type LucideIcon,
  Map,
  Palette,
  Shirt,
  TextAlignStart,
  Users,
} from 'lucide-react';

import type { Section } from '../lib/places';

export const sectionIcons: Record<Section, LucideIcon> = {
  home: House,
  explorer: Folder,
  vehicles: CarFront,
  characters: Users,
  clothes: Shirt,
  weapons: Crosshair,
  animations: Film,
  cutscenes: Clapperboard,
  audio: AudioLines,
  text: TextAlignStart,
  shaders: Palette,
  map: Map,
  interiors: DoorOpen,
  mining: GitCompareArrows,
};
