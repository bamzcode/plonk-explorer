import type { Section } from './places';

export type SectionInfo = { id: Section; label: string; hint: string; filter: string };

/** The pages of the library, by family: what the game holds, put together from its archives. */
export const sectionGroups: { label: string; sections: SectionInfo[] }[] = [
  {
    label: 'People and things',
    sections: [
      { id: 'vehicles', label: 'Vehicles', hint: 'Every vehicle, how it drives and how it looks', filter: 'Filter' },
      { id: 'characters', label: 'Characters', hint: 'People and animals, and what they wear', filter: 'Filter' },
      { id: 'clothes', label: 'Clothes', hint: 'Every garment, tried on a mannequin', filter: 'Filter' },
      { id: 'weapons', label: 'Weapons', hint: 'Weapons, built from their parts', filter: 'Filter' },
    ],
  },
  {
    label: 'World',
    sections: [
      { id: 'map', label: 'Map', hint: 'The whole map, from above and in 3D', filter: 'Find a model on the map' },
      { id: 'interiors', label: 'Interiors', hint: 'The insides of buildings', filter: 'Filter' },
    ],
  },
  {
    label: 'Sound, motion and words',
    sections: [
      { id: 'animations', label: 'Animations', hint: 'Moves, played on a character', filter: 'Filter' },
      { id: 'cutscenes', label: 'Cutscenes', hint: 'Scenes of the story, their cast and cameras', filter: 'Filter' },
      { id: 'audio', label: 'Audio', hint: 'Sounds, played and saved', filter: 'Filter' },
      { id: 'text', label: 'Text', hint: 'Everything the game says in writing', filter: 'Search the text' },
    ],
  },
  {
    label: 'For modders',
    sections: [
      { id: 'shaders', label: 'Shaders', hint: 'How surfaces are drawn', filter: 'Filter' },
      { id: 'mining', label: 'What changed', hint: 'What updates add, and what nothing uses', filter: 'Filter' },
    ],
  },
];

export const sections = sectionGroups.flatMap((group) => group.sections);

export function sectionInfo(id: Section): SectionInfo {
  if (id === 'home') return { id, label: 'Home', hint: 'The library and what you opened last', filter: '' };
  if (id === 'explorer') return { id, label: 'Files', hint: 'Folders and archives of the game', filter: 'Filter' };
  const info = sections.find((section) => section.id === id);
  if (!info) throw new Error(`unknown section ${id}`);
  return info;
}
