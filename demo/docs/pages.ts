export const host = 'https://stickies.umesh.lol'
export const author = 'Umesh Kumar Sharma'
export const portfolio = 'https://www.umesh.lol/'
export const repo = 'https://github.com/21H2/stickies-ui'
export const registry = 'https://www.npmjs.com/package/stickies-ui'

export const workspaceTitles = {
  playground: 'React sticky note playground | Stickies UI',
  lab: 'Paper lab – Sticky note materials and physics | Stickies UI',
}

export const pages = [
  {
    slug: '',
    searchTitle: 'Getting started with React sticky notes',
    group: 'Start',
    title: 'Getting started',
    description: 'Install Stickies UI and add your first interactive sticky note to a React project.',
    example: 'FirstNote',
    tables: [],
  },
  {
    slug: 'interaction',
    searchTitle: 'Dragging, peeling and placing notes',
    group: 'Start',
    title: 'Interaction',
    description: 'Move, rotate, peel and reattach notes with a mouse, keyboard or touch screen.',
    example: 'Pickup',
    tables: [],
  },
  {
    slug: 'sticky-note',
    searchTitle: 'StickyNote React component and props',
    group: 'Components',
    title: 'StickyNote',
    description:
      'Render an editable React note. Change the shape, material and curl, then drag or peel the sheet.',
    example: 'StickyNote',
    tables: ['StickyNoteProps'],
  },
  {
    slug: 'fastener',
    searchTitle: 'Fastener – Pins, tape and paper clips',
    group: 'Components',
    title: 'Fastener',
    description:
      'Add a pin, tape or paper clip to a custom surface. Switch the attachment to compare the four options.',
    example: 'Fastener',
    tables: ['Fastener'],
  },
  {
    slug: 'content',
    group: 'Examples',
    title: 'Text, ink and images',
    description:
      'Compose editable text, checklist items, SVG paths and images in the same local coordinates.',
    example: 'Content',
    tables: ['Block', 'Stroke', 'Photo'],
  },
  {
    slug: 'tools',
    group: 'Examples',
    title: 'Drawing and editing',
    description:
      'Draw on the note, change the ink color or remove a stroke. Switch to text or list to add a field.',
    example: 'Drawing',
    tables: [],
  },
  {
    slug: 'stacking',
    group: 'Examples',
    title: 'Stacking notes',
    description:
      'Layer multiple notes in React. Move one across the other to see how the upper sheet rests on the lower sheet.',
    example: 'Stack',
    tables: ['Support'],
  },
  {
    slug: 'methods',
    group: 'Reference',
    title: 'Ref methods',
    description:
      'Use a StickyNoteHandle ref to edit, add a task, release a sheet or bring it back after a fall.',
    example: 'Methods',
    tables: ['StickyNoteHandle'],
  },
  {
    slug: 'note',
    group: 'Reference',
    title: 'Note model',
    description:
      'Configure position, color, paper, content and adhesion. Pass partial options to createNote to fill in the defaults.',
    tables: ['Note'],
  },
  {
    slug: 'settings',
    group: 'Reference',
    title: 'Paper settings',
    description:
      'Tune paper stiffness, fiber direction, lighting and shadows through the paper field on a note.',
    example: 'Materials',
    tables: ['Settings'],
  },
  {
    slug: 'utilities',
    group: 'Reference',
    title: 'Utilities',
    description:
      'Use the exported functions, constants and types to build custom interactions, simulate a sheet or measure a render.',
    tables: ['Utilities', 'ShellState', 'ContactPoint', 'Visibility', 'Pixels'],
  },
]
export type Page = (typeof pages)[number]
export const docsTitle = (page: Page) => (page.searchTitle ?? page.title) + ' | Stickies UI Docs'
export const pathFor = (page: Page) => '/docs' + (page.slug ? '/' + page.slug : '')
export const groups = [...new Set(pages.map((p) => p.group))]
