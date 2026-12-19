# @takesix/react

> TakeSix is an open format and libraries that let an AI agent answer with a diagram you can click into instead of a wall of text: at most six blocks per screen, and any block opens into up to six more.
> **[takesix.vapnik.de](https://takesix.vapnik.de/)** · [FAQ](https://takesix.vapnik.de/faq/)

[![A TakeSix diagram of a web app architecture: a click zooms into a block, into one of its parts, into its text, and back to the top.](https://takesix.vapnik.de/demo.gif)](https://takesix.vapnik.de/examples/architecture/)

React viewer and editor for [takesix](https://github.com/vvapnik/takesix-core)
diagrams. One screen shows at most **6 blocks**; click a block to zoom into
its children. Links between blocks are drawn on every level, including links
between blocks nested deep inside different parents.

Use it to show an AI agent's answer as a diagram rather than a wall of text:
render the takesix JSON the agent wrote, let the reader zoom in, refine it in
the editor.

The document format and all editing logic live in
[`@takesix/core`](https://github.com/vvapnik/takesix-core); this package only
renders and edits.

## Examples

Live on the site, each with its `.takesix.json` and the prompt that gets one
like it from an agent:

| Example | What it shows |
|---|---|
| [Architecture](https://takesix.vapnik.de/examples/architecture/) | A SaaS web app layer by layer, from the clients down to the data |
| [Data model](https://takesix.vapnik.de/examples/data-model/) | A shop database: the tables and their relations, the columns inside |
| [Presentation](https://takesix.vapnik.de/examples/presentation/) | A team talk: the parts in order, slides and speaker notes inside |
| [To-do list](https://takesix.vapnik.de/examples/todo/) | A website launch in stages, a status on every task |

## Install

```bash
npm install @takesix/react @takesix/core
```

Peer dependencies: `react` and `react-dom` 18 or newer.

## Usage

```tsx
import { useState } from 'react'
import { parseDocument, type TakeSixDocument } from '@takesix/core'
import { TakeSix } from '@takesix/react'
import '@takesix/react/style.css'

export function Diagram({ json }: { json: string }) {
  const result = parseDocument(json)
  if (!result.ok) return <p>Invalid diagram</p>
  return <Editor initial={result.document} />
}

function Editor({ initial }: { initial: TakeSixDocument }) {
  const [doc, setDoc] = useState(initial)
  const [editing, setEditing] = useState(false)
  return (
    <>
      <button onClick={() => setEditing(e => !e)}>{editing ? 'Done' : 'Edit'}</button>
      <div style={{ height: 600 }}>
        <TakeSix document={doc} onChange={setDoc} editing={editing} />
      </div>
    </>
  )
}
```

`TakeSix` fills its container, so give the container a height. It is only the
view: the Edit toggle belongs to your app (a toolbar, a menu).

The diagram stays invisible until `style.css` is applied (at most 3 s) and the
fonts its text uses have loaded, so the first thing people see is the final
layout. Fonts that load later make it measure the text again.

The text is set in Inter when the page has it, otherwise in the system font.
Load Inter with the page (for example `@fontsource/inter`) rather than relying
on a copy installed on the computer: some browsers activate a local font only
after the first paint, and the whole page then reflows.

### Props

| Prop | Type | Meaning |
|---|---|---|
| `document` | `TakeSixDocument` | The diagram. Validate untrusted input with `parseDocument` first. |
| `onChange` | `(doc) => void` | Receives the edited document. Without it the diagram is read-only. |
| `editing` | `boolean` | Show the edit controls. Ignored without `onChange`. |
| `theme` | `'auto' \| 'light' \| 'dark'` | Colour theme. `auto` (default) follows the system setting. |
| `menu` | `boolean \| MenuOptions` | Logo button in the bottom-left corner while not editing: open in the online editor, copy links, save as HTML/JSON, version. Off by default. |
| `view` | `ViewAddress` | The screen shown: `{ in: id }`, `{ at: id }` or `null` (top level). With `onViewChange` it controls the screen; leave it out and the component keeps it itself. |
| `onViewChange` | `(view) => void` | The reader moved to another screen. |
| `syncUrl` | `boolean` | Keep the screen (and the journey step) in the page URL, with history. Off by default; ignored while `view` is set. See [Links to screens](#links-to-screens). |
| `journey` | `JourneyAddress \| null` | The journey on screen, `{ journey: id, step }` (`step` from 0), or `null`. With `onJourneyChange` it controls the journey, e.g. from your own Journeys menu; leave it out and the component keeps it itself. See [Journeys](#journeys). |
| `onJourneyChange` | `(journey) => void` | A journey started, moved to another step or closed. |
| `baseUrl` | `string` | The URL of the document, e.g. of its `.takesix.json`. Videos and pictures in a block's text with a relative path (`![Demo](./media/demo.mp4)`) load from there; without it, from the page's URL. `<take-six src>` sets it to `src`. |
| `className` | `string` | Extra class for the root element. |

### Links to screens

Every screen has an address made of a block id (see
[FORMAT.md](https://github.com/vvapnik/takesix-core/blob/main/FORMAT.md#screen-addresses)):
`#in=<id>` opens the screen inside the block, `#at=<id>` the level the block
lies on, with the block outlined. With `syncUrl` the viewer opens the screen
from the page URL straight away, writes each move to the browser history
(Back and Forward move between screens, reload keeps the screen) and keeps
other fragment keys such as `#takesix=…`. It works in a self-contained HTML
file opened from disk too: the standalone page turns `syncUrl` on.

Only one viewer per page should sync with the URL; the others keep their
screen to themselves, or take it from `view`. While viewing, each block has
a link button on hover, and the menu has **Copy link to this screen**.
`screenLink(view)` builds such a link for the current page; `parseViewAddress`,
`formatViewAddress` and `resolveView` from `@takesix/core` read and write
addresses.

### Journeys

A document can hold guided tours, `journeys` (see
[FORMAT.md](https://github.com/vvapnik/takesix-core/blob/main/FORMAT.md#journeys)).
While one is on, a floating bar at the bottom shows the step and its caption,
in every mode, editing included: previous and next, the list of steps and
close. The keys are those of any slide show, so a clicker works too: Space, →
and Page Down go to the next step, ←, Page Up and Backspace back, Esc closes.
Steps never move on by themselves; a step's `duration` is kept but not used.
Moving from step to step zooms level by level, up to the screen both steps
share and down again, as if the reader clicked; so do Back and Forward, and
any `view` change from outside. Moving around on your own leaves the step
where it was: the next key goes on from there.

Start a journey from the menu (Journeys) or with the `journey` prop. With
`syncUrl` the step is in the URL, `#journey=<id>&step=<n>` (from 1), next to
the screen, so a reload or a shared link opens the same step. Where the
document can be edited (`onChange`), the menu also has **New journey**, the
bar's + button adds the screen on view as a step after the current one, and
its ⋯ button removes a step, renames the journey or the step's caption, or
deletes the journey. The stack button lists all steps: click one to show it;
where the document can be edited, remove a step or drag it to another place
(or move it with Alt+↑ / Alt+↓).

Step `notes` (Markdown) are for the speaker: hidden until the notes button of
the bar or the N key shows them, and open from then on, step after step. The
⋯ button edits them. The audience sees the same screen, so leave them closed
when presenting on a shared one.

### Menu

`menu` (or `menu={{ ... }}`) adds a round logo button with a small menu:

- **Journeys**: the document's journeys, and **New journey** where it can be
  edited (see [Journeys](#journeys)).
- **Open in editor** opens the diagram in the
  [online editor](https://takesix.vapnik.de/editor/). The document travels in
  the URL fragment (`#takesix=…`, compressed), which is never sent to a
  server. Diagrams whose link would be longer than 100 000 characters show an
  error for now.
- **Copy link to this screen** (see [Links to screens](#links-to-screens)).
- **Copy view link**: a read-only link to the
  [view page](https://takesix.vapnik.de/view/) with the diagram inside, in
  the same `#takesix=…` fragment, opening the screen on view. Paste it in a
  chat, or where a page can be embedded by its link.
- **Save as** HTML (only with the `html` option) or JSON.
- The package version.

Options: `editorUrl` (another editor), `viewerUrl` (another view page), `html: () => string` (the page to save
as HTML), and `openLink(url)` / `download(file)` for sandboxed frames that
cannot open tabs or download, such as MCP Apps. To read such a link in your
own editor, use `readDocumentFromHash(location.hash)` and validate the result
with `parseDocument`; `createEditorLink(doc, url)` builds one.

### Self-contained HTML

One HTML file with the document and the viewer inside opens as the diagram
without a server or network. From the command line:

```bash
npx @takesix/react build diagram.takesix.json        # writes diagram.html
npx @takesix/react build diagram.json -o page.html
```

Videos and pictures in the text with a path relative to the diagram
(`![Demo](./media/demo.mp4)`) are copied next to the page, keeping their
path. `--inline-media` puts them into the page instead, each file up to 5 MB
(`--inline-media=20` for 20 MB); larger ones are still copied. Missing files
and links that show nothing are listed as warnings.

Relative paths work where the page is opened from its folder or a site: a
browser opening the file from disk, GitHub Pages, a docs site. Where the page
has no files next to it, use `--inline-media`: a preview pane that loads the
page under an address of its own, an MCP App in a chat, a page sent as a
single attachment.

In code, `@takesix/react/standalone` builds the same page (the viewer with
React is ~300 KB, so import it lazily):

```tsx
const { standaloneHtml } = await import('@takesix/react/standalone')
<TakeSix document={doc} menu={{ html: () => standaloneHtml(doc) }} />
```

### Pages without React

To put a diagram on a page that has no React (docs, a blog, a wiki), load
`dist/element.js` from a CDN. It registers the `<take-six>` web component,
with React and the viewer inside (~350 KB, ~110 KB gzipped):

```html
<script src="https://cdn.jsdelivr.net/npm/@takesix/react@1/dist/element.js" defer></script>

<take-six src="/diagrams/architecture.takesix.json" style="height: 480px"></take-six>
```

Without `src`, the element reads a `<script type="application/json">` inside
it. Other attributes: `theme` (`auto`, `light`, `dark`), `view` (the screen to
open, e.g. `in=api`) and `menu`. The diagram renders in a shadow root, so page
styles and diagram styles stay apart; the element is 30rem tall unless the
page sets a height. A self-contained HTML file (above) also works in an
`<iframe>`. More on [the Embed page](https://takesix.vapnik.de/embed/).

### Theming

All colours are CSS variables on the root element (`--ts-bg`, `--ts-surface`,
`--ts-text`, `--ts-accent`, …; see `src/components/TakeSix/TakeSix.module.css`). Pick a built-in
theme with the `theme` prop, or override variables through `className`:

```css
.myDiagram {
  --ts-accent: #0f9d58;
  --ts-bg: transparent;
}
```

Block tones take their colours from `--ts-tone-accent`, `--ts-tone-success`,
`--ts-tone-warning` and `--ts-tone-danger` (by default the theme's accent,
success, warning and danger colours); the card's fill and border are mixed
from them with `--ts-surface`.

### What is shown

- **One level per screen**, with a breadcrumb below the top level. The header
  shows the document's title and description on the top level, and the opened
  block's below it.
- **Short screens**: a level taller than the space it has is shrunk to fit
  (down to 60%), instead of scrolling.
- **Cards** show icon, title and description, and what the block opens
  into: "N more inside" when it has children (direct children only), "Read"
  when it has text (`details`). Click anywhere on such a card, text included,
  to open it; selecting text to copy it does not open it.
- **Figures**: a block with a `figure` (an inline SVG) shows that drawing
  over the whole card, at any size and in its own proportions, with one line
  under it: icon, title, description and what the block opens into. One column
  wide or one row tall, it shows the drawing alone, with the text in the
  tooltip and for screen readers. The SVG is an image: no scripts, no outside
  files; `@media (prefers-color-scheme: dark)` inside it follows the viewer's
  `theme`. While editing, the caption always shows; `shape` is not drawn.
- **Phones**: the level keeps its structure. Blocks of a third or a half show
  only icon, title and "N more inside"; the gaps between columns narrow. A
  level with figures is not squeezed: it keeps its layout at a readable size
  and scrolls sideways, with a shade at an edge that has more behind it. A
  link to a block, a journey step and the way back scroll to the block.

- **Arrows**: a link is drawn on the screen of the level both its blocks are
  on; links between blocks of different levels are not drawn. Several links
  between the same pair of blocks merge into one arrow labelled with their
  labels, or with the count when there are more than two. A straight arrow
  with a card in its way goes around it with right-angled turns: below the
  cards of a row, beside the cards of a column (the way back of a loop), on
  the side that stays clear of other cards.
- **Directions**: `forward` has one arrowhead, `both` two, `none` none.
  **Styles**: `solid`, `dashed` or `dotted` line.
- **Flowcharts**: `shape` draws a block as an ISO 5807 symbol within its
  cells: `terminator` (round ends), `decision` (diamond, its text in the
  middle half), `io` (parallelogram), `subprocess` (double sides),
  `loop-start` and `loop-end` (cut corners). Their text is centred. Arrows
  meet a diamond at its corners.
- **Tone**: `tone` colours a block by meaning (`accent`, `success`,
  `warning`, `danger`; `neutral` is the plain card) or with a colour of its
  own (`"#7a5af8"`): a light fill and a border mixed from that colour with the
  theme's surface, the same way in the light and the dark theme, flowchart
  symbols included. The text keeps the theme's colours.
- **Text**: a block opens either into blocks or into text (`details`, never
  both). Text opens like any level: the same zoom, the breadcrumb, the
  block's title and full description on top, and the text below in a column
  of reading width (about 70 characters). `details` is Markdown,
  a safe subset rendered without HTML: `#`–`###` headings, paragraphs, `-`/`1.`
  lists, fenced code, `**bold**`, `*italic*`, `` `code` ``, and links with
  `http(s)`/`mailto` URLs (other schemes are shown as plain text).
- **Grid**: every level is a 6×6 grid and each block covers the cells its
  `at` names (`"A1:C2"`). The six columns always share the full width; rows
  take the height of their content, and an empty row in between stays as a
  gap. Arrows run straight across the rows or columns two blocks share. A
  full-width single-row card is laid out as a row. On phone widths cards half
  the grid wide or narrower show only icon and title, and empty columns and
  rows shrink away; with figures the columns in use keep a least width.

### Editing

In edit mode you can:

- rename blocks and edit descriptions in place; pick a block's flowchart
  symbol from their outlines and its tone, or a colour of its own from the
  system colour picker, with the button in its top right corner (arrow keys
  move between the options, Esc closes);
- add and delete blocks: "Add block" in the toolbar puts one in the first free
  place, a click on an empty cell of the grid puts it there; a level stops
  offering "add" at 6 blocks or when the grid is full;
- group blocks: "Group blocks" in the toolbar, select two or more, Group. They
  move into a new block ("New group") that covers their place (or the first
  one's, when another block is in the way), which frees room on a full level;
- move blocks by dragging the dotted handle on their left onto other cells
  (the target lights up, red when it is taken), or focus the handle and use the
  arrow keys; drop on the middle of another card to move the block inside it,
  or on a breadcrumb to move it up to that level;
- link blocks: press the arrow button on the source, then click the target.
  The target is another block of the same level; opening a block or going
  back up stops linking. Clicking a linked target removes the link; Esc or
  Cancel stops;
- edit links: click an arrow or its label to change the label, direction
  (one way, both ways, none) and line (solid, dashed, dotted), reverse or
  delete it. A merged arrow lists every
  link it stands for, with their real endpoints;
- choose what an empty block opens into: "add inside: blocks · text" on its
  card. A text block's level edits the Markdown with a live preview; while
  its text is empty, "Blocks instead" turns it back. A block with children
  or with text keeps its kind;
- resize blocks: drag the card's bottom-right corner, which snaps to the
  cells, or Shift + arrow keys on the focused handle.

## Development

Node 24 LTS (see `.nvmrc`; with nvm: `nvm use`). `@takesix/core` comes from
npm; to try unreleased core changes, run `npm link` in a `takesix-core` checkout
and `npm link @takesix/core` here.

```bash
npm install
npm run dev      # demo app from examples/
npm test
npm run build
```

## AI-assisted development

This project is developed with the help of [Claude Code](https://claude.com/claude-code)
(Anthropic). Commits are authored and reviewed by the maintainer.

## License

MIT
