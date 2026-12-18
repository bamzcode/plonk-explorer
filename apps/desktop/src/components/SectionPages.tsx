import type { ReactNode } from 'react';

import type { Entry } from '../lib/fs';
import type { Interior } from '../lib/map';
import type { SectionPlace } from '../lib/places';
import { AnimationsView } from './AnimationsView';
import { AudioView } from './AudioView';
import { CharacterPreview } from './CharacterPreview';
import { CharactersView } from './CharactersView';
import { ClothesView, GarmentPreview } from './ClothesView';
import { CutscenesView } from './CutscenesView';
import { InteriorPreview } from './InteriorPreview';
import { InteriorsView } from './InteriorsView';
import { MapView } from './MapView';
import { MiningView } from './MiningView';
import { OutfitEditor } from './OutfitEditor';
import { ShadersView } from './ShadersView';
import { TextView } from './TextView';
import { VehiclePreview } from './VehiclePreview';
import { VehiclesView } from './VehiclesView';
import { WeaponPreview } from './WeaponPreview';
import { WeaponsView } from './WeaponsView';

export type SectionActions = {
  filter: string;
  onFilter: (text: string) => void;
  /** Shows an item on its own. */
  onItem: (place: SectionPlace) => void;
  /** Opens a file of the game. */
  onEntry: (entry: Entry) => void;
  /** Lists the files with that in their name. */
  onSearch: (query: string) => void;
  onShowInterior: (interior: Interior) => void;
  /** Where the map centres when it opens. */
  mapFocus: { x: number; y: number } | null;
};

/** The page of a section of the library. */
export function SectionPage({
  root,
  section,
  actions,
}: {
  root: string;
  section: SectionPlace['section'];
  actions: SectionActions;
}): ReactNode {
  const { onItem, onSearch } = actions;
  const shared = { root, filter: actions.filter, onFilter: actions.onFilter };
  switch (section) {
    case 'vehicles':
      return (
        <VehiclesView {...shared} onOpen={(item) => onItem({ kind: 'section', section, item })} onFind={onSearch} />
      );
    case 'characters':
      return <CharactersView {...shared} onOpen={(item) => onItem({ kind: 'section', section, item })} />;
    case 'clothes':
      return <ClothesView {...shared} onOpen={(item) => onItem({ kind: 'section', section, item })} />;
    case 'weapons':
      return <WeaponsView {...shared} onOpen={(item) => onItem({ kind: 'section', section, item })} />;
    case 'animations':
      return <AnimationsView {...shared} />;
    case 'cutscenes':
      return <CutscenesView {...shared} />;
    case 'audio':
      return <AudioView {...shared} />;
    case 'text':
      return <TextView {...shared} />;
    case 'shaders':
      return <ShadersView {...shared} />;
    case 'map':
      return <MapView {...shared} focus={actions.mapFocus} onFind={onSearch} />;
    case 'interiors':
      return (
        <InteriorsView
          {...shared}
          onOpen={(item) => onItem({ kind: 'section', section, item })}
          onShow={actions.onShowInterior}
        />
      );
    case 'mining':
      return <MiningView {...shared} onOpen={actions.onEntry} onSearch={onSearch} />;
  }
}

/** An item of a section open on its own, over its page. */
export function SectionItem({
  root,
  place,
  onBack,
  actions,
}: {
  root: string;
  place: SectionPlace;
  onBack: () => void;
  actions: SectionActions;
}): ReactNode {
  if (!place.item) return null;
  switch (place.section) {
    case 'vehicles':
      return <VehiclePreview root={root} vehicle={place.item} onBack={onBack} onFind={actions.onSearch} />;
    case 'characters':
      return place.item.kind === 'animal' ? (
        <CharacterPreview root={root} character={place.item} onBack={onBack} />
      ) : (
        <OutfitEditor root={root} character={place.item} onBack={onBack} />
      );
    case 'clothes':
      return <GarmentPreview root={root} garment={place.item} onBack={onBack} />;
    case 'weapons':
      return <WeaponPreview root={root} weapon={place.item} onBack={onBack} />;
    case 'interiors':
      return <InteriorPreview root={root} interior={place.item} onBack={onBack} onShow={actions.onShowInterior} />;
    default:
      return null;
  }
}
