# Design system: Plonk Explorer

The app follows the **Plonk app UI guide** (Plonk brand kit, `08-app-ui`). The tokens and component classes of the kit
live in [`packages/theme`](packages/theme): `theme.css` (tokens, fonts, Tailwind names) and `app-ui.css` (the `.pk-*`
classes). Change a value there, never in a component.

## The rules that decide most things

1. **Glass around the edges, solid in the middle.** Title bar, sidebar and status bar are glass; what one reads and
   works in sits on a solid sheet.
2. **One lime button per screen**: the one thing most people came for. A dialog counts as a screen.
3. **Pink only means yours**: edited, favourite, the pin on the map, and the block of the logo.
4. **Plain words.** Every file says what it is ("Pictures for: van with a surfboard"), every type has a name anyone
   knows; the technical name is one click away, under Technical details.
5. **Read only until asked.** Edit mode is a switch, asks once, and never writes over the game's files.
6. **No boxes inside boxes.** Lines and space separate things; a fill marks something to press or type in.

## Values

| What     | Value                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------- |
| Type     | Rubik, 400 / 500 / 600; JetBrains Mono for code, hashes and offsets                                     |
| Sizes    | Body 14, details 13, status bar 12 (the smallest), titles 18 to 26; sentence case                       |
| Heights  | Title bar 46, toolbar 56, list row 42, tree row 30, control 34, main button 42                          |
| Widths   | Sidebar 280, preview 352; the smallest window is 1100 by 680                                            |
| Corners  | Window 14, sheet 12, button 11, control 9, row 8, tick 5; nothing is round                              |
| Motion   | 150 ms at most, and none when the system asks for less. One exception: the loading screen, `splash.css` |
| Contrast | 4.5:1 for text in both themes; a 2 px focus ring; nothing told by colour alone                          |

Dark is the default; light is one click away in the title bar, and remembered. Every colour comes from an `--app-*`
token, which is what makes both work.

## How things behave

- A click picks, a double click or Enter opens, a right click shows everything that can be done.
- The preview on the right is the same on every page: picture, name, what it is, details, the main button. Under 1180 px
  it folds behind a button.
- Anything over a second says what it is doing; anything long can be stopped.
- Empty, loading and failed are designed states: `SectionGate`, `skeleton`, `ErrorPanel`, `Guard`.

## Before shipping a screen

One lime button. No stray pink. Dark and light, on a dark and on a light wallpaper. Plain words. Its empty, loading and
failed states. The whole of it from the keyboard.

`pnpm --filter @plonk/desktop dev:web`, then <http://localhost:1420/?demo>, shows every screen on made-up sample data.
