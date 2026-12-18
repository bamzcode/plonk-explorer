<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/plonk/cover-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/media/plonk/cover-lime.webp" />
  <img src="docs/media/plonk/cover-dark.webp" width="100%" alt="Plonk Explorer: see, preview and edit every game file" />
</picture>

<p><strong>Look through, search and export the files of your own copy of the game. Part of the Plonk Suite.</strong></p>

<p>
  <a href="https://github.com/bamzcode/plonk-explorer/releases/latest"><img src="https://img.shields.io/github/v/release/bamzcode/plonk-explorer?style=for-the-badge&label=Download%20for%20Windows&logo=windows&logoColor=1b0f26&labelColor=d6ff3f&color=ff4fa3" alt="Download for Windows" height="36" /></a>
  &nbsp;
  <a href="https://discord.gg/HPG6hCUdEq"><img src="https://img.shields.io/badge/Join%20the%20Discord-1b0f26?style=for-the-badge&logo=discord&logoColor=white" alt="Join the Discord" height="36" /></a>
</p>

<p><a href="CHANGELOG.md">Changelog</a> · <a href="DESIGN.md">Design</a> · <a href="docs/LEGAL.md">Legal notes</a></p>

[![License: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-d6ff3f)](LICENSE) [![Built with Tauri 2](https://img.shields.io/badge/Tauri-2-1b0f26)](https://v2.tauri.app)

<sub>An official application made by Plonk. Plonk is not associated with Rockstar Games.</sub>

</div>

<br />

<p align="center">
  <img src="docs/media/plonk/feature-preview.webp" width="49%" alt="Preview anything: spin models, flip through textures and play sounds, all in one place" />
  <img src="docs/media/plonk/feature-search.webp" width="49%" alt="Find it fast: search the whole game at once, descriptions and game text included" />
</p>
<p align="center">
  <img src="docs/media/plonk/feature-props.webp" width="98%" alt="See every prop: thumbnails for every model and texture in a folder" />
</p>
<p align="center">
  <img src="docs/media/plonk/feature-edit.webp" width="49%" alt="Edit safely: changes save to your mods folder, your game files stay untouched" />
  <img src="docs/media/plonk/feature-export.webp" width="49%" alt="Blender ready: export models as glTF or OBJ, textures included" />
</p>

> [!NOTE]
> The pictures here are illustrative and show made-up sample data, not the game: the app comes with none of its files.

> [!WARNING]
> Early development. The app reads files you own, and never decrypts, uploads or changes them: edits go to a `mods`
> folder beside them. There is no Plonk release feed yet, so the app does not look for updates.

## What it is

A desktop file explorer for the files of games built on the RAGE engine: folders and archives on the left, what is
in them in the middle, and the thing you picked on the right, in 3D, as a picture or as text. On top of that it
builds a searchable index of the archives, and a library: vehicles, characters, clothes, weapons, the map, interiors,
animations, cutscenes, audio, text, shaders, and what changed between two versions of the game.

It runs on Windows, macOS and Linux.

| Game   | Support                                                |
| ------ | ------------------------------------------------------ |
| GTA VI | Archives (RPF9), as far as their data is not encrypted |
| GTA V  | Not yet                                                |
| GTA IV | Not yet                                                |
| RDR 2  | Not yet                                                |

The earlier games encrypt the table of contents of their archives; Plonk Explorer does not decrypt anything, so what it will
be able to read of them is not established yet.

## A look inside

<table>
  <tr>
    <td width="50%"><img src="docs/media/plonk/search.webp" alt="The search over the whole game" /><br /><sub><b>Search</b>: Ctrl+K finds anything, with <code>type:</code>, <code>in:</code> and <code>size:</code>.</sub></td>
    <td width="50%"><img src="docs/media/plonk/model.webp" alt="A van in the full 3D view" /><br /><sub><b>3D view</b>: textured, clay, normals or wires; photos and turntable clips.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/plonk/edit.webp" alt="A settings file being edited, with the changes not saved yet" /><br /><sub><b>Edit mode</b>: off by default; what you change is saved to a mods folder, never over the game.</sub></td>
    <td><img src="docs/media/plonk/outfits.webp" alt="The outfit editor" /><br /><sub><b>Outfit editor</b>: swap clothes, hair and body, and export to Blender.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/plonk/world.webp" alt="Flying over the map in 3D" /><br /><sub><b>World</b>: fly or walk through the whole map, at any hour and in any weather.</sub></td>
    <td><img src="docs/media/plonk/light.webp" alt="The light theme" /><br /><sub><b>Light and dark</b>: one click away, and remembered.</sub></td>
  </tr>
</table>

## Roadmap

| Feature                                                                     | Status   |
| --------------------------------------------------------------------------- | -------- |
| Explorer: folder tree, grouped details list, path bar, filter, history      | ✅ done  |
| Archive view: resources inside RPF9 archives, by type, with recovered names | ✅ done  |
| Viewers and exports: 3D models, textures, text, audio; glTF, PNG, CSV, JSON | ✅ done  |
| Search: resource names across the index, and the game's text                | ✅ done  |
| Sections: vehicles, characters, clothes, weapons, animations, cutscenes     | ✅ done  |
| World in 3D in the spirit of CodeWalker: levels of detail, layers, weathers | ✅ done  |
| Outfit editor, data mining, hash names                                      | ✅ done  |
| World: sun shadows, sea, clouds, walking                                    | ✅ done  |
| Missions, whole cutscenes, grass and rain in the world                      | 💭 next  |
| Edit mode: text edits and replaced files, saved to a `mods` folder          | ✅ done  |
| Loading that folder in the game: needs a mod loader                         | 💭 later |

> [!NOTE]
> The table of contents of RPF9 archives is encrypted, and the app does not decrypt it. Inside an archive you will
> see resources grouped by type, named where the name can be recovered from the data itself, not the original folder
> tree. See [ARCHITECTURE.md](docs/ARCHITECTURE.md#what-the-encrypted-table-of-contents-means).

## How it works

```mermaid
flowchart LR
  install["Your game install<br/>(folders, archives)"] --> backend["Rust backend<br/>(Tauri commands)"]
  backend --> decoders["sixng-core<br/>(format decoders)"]
  decoders --> index[("Local index<br/>SQLite + full-text search")]
  backend --> ui["React UI<br/>explorer, viewers, search"]
  index --> ui
  ui -->|export| out["glTF · PNG · JSON · CSV<br/>on your machine only"]
```

## Built by AI

Plonk Explorer is developed by AI agents ([Claude Code](https://claude.com/claude-code)): code, documentation and
design. The maintainer decides what gets built and tests it on real hardware. Human and agent contributions follow the
same rules ([CONTRIBUTING.md](CONTRIBUTING.md)).

## Build from source

**Prerequisites**

- [Node.js](https://nodejs.org) 26.13 (see [`.nvmrc`](.nvmrc)) and [pnpm](https://pnpm.io) 12
- [Rust](https://rustup.rs) 1.90 or newer
- The [Tauri 2 system prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS

```sh
pnpm install
pnpm dev          # runs the desktop app with hot reload
```

Without a copy of the game, `pnpm --filter @plonk/desktop dev:web` and <http://localhost:1420/?demo> show the whole
interface on made-up sample data (`?demo=light`, `?demo&welcome` and `?demo&fresh` show its other states). It is left
out of every build.

| Command                                                              | What it does                              |
| -------------------------------------------------------------------- | ----------------------------------------- |
| `pnpm dev`                                                           | Desktop app in development mode           |
| `pnpm --filter @plonk/desktop build:desktop`                         | Release build and installers for your OS  |
| `pnpm lint` · `pnpm check-types`                                     | Lint (oxlint) and type-check the frontend |
| `pnpm format`                                                        | Format with oxfmt                         |
| `cargo clippy --workspace -- -D warnings` · `cargo test --workspace` | Lint and test the Rust backend            |

## Project layout

```text
apps/desktop/          the app
  src/                 React UI (components/, lib/, and demo/: the sample data)
  src-tauri/           Rust backend: Tauri commands, file system access
packages/theme/        visual identity: theme.css and app-ui.css
packages/typescript/   shared TypeScript configuration
docs/                  architecture and legal notes
```

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first: the clean-room rules in particular are not
negotiable. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md). Security issues go through
[SECURITY.md](SECURITY.md).

## Acknowledgements

Plonk Explorer stands on the research of the GTA VI reverse-engineering community, in particular
[SixNG](https://github.com/holdmysocks/SixNG) (format decoders),
[bcpack-rs](https://github.com/Ahmet-Dedeler/bcpack-rs),
[GTA6-Asset-Info](https://github.com/TrinitronClient/GTA6-Asset-Info) and the list at
[awesome-gta6-reverse-engineering](https://github.com/Ahmet-Dedeler/awesome-gta6-reverse-engineering).
The explorer layout pays tribute to [OpenIV](https://openiv.com); Plonk Explorer is not affiliated with it.

## License

Plonk Explorer is free software under the [GNU General Public License v3.0 only](LICENSE).

Plonk Explorer is an official application made by Plonk. Plonk is not associated with, endorsed by or sponsored by Rockstar Games, Take-Two
Interactive or the OpenIV team. Grand Theft Auto and related names are trademarks of their respective owners.
It ships no game files and decrypts nothing: it reads the unencrypted data of files you own, for interoperability
and research.
