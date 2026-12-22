import { colors, createNote, createText, formats } from '../src'
import type { Note, Stroke, Format } from '../src'
export type Item = Note & { id: string }
const black = '#242321'
function path(d: string, width = 3, fill?: string, color = black): Stroke {
  return { d, width, color, fill }
}
const title = (text: string, y: number, size: number, width = 280) =>
  createText(text, { x: 0, y, size, width, align: 'center', color: black })
function star(x: number, y: number, r: number) {
  return path(
    'M' +
      x +
      ' ' +
      (y - r) +
      'q1 ' +
      r +
      ' ' +
      r +
      ' ' +
      r +
      'q-' +
      r +
      ' 1 -' +
      r +
      ' ' +
      r +
      'q-1 -' +
      r +
      ' -' +
      r +
      ' -' +
      r +
      'q' +
      r +
      ' -1 ' +
      r +
      ' -' +
      r +
      'Z',
    2.4,
  )
}
const smile = [
  path('M119 193q-3 16 0 13M145 190q-3 17 0 14', 5.8),
  path('M96 211C104 244 156 249 174 210M90 214l11 -6M169 206l10 5', 4.3),
  path('M66 166Q132 155 211 161Q176 158 95 172', 4),
  path('M238 35l7 -14M247 46l14 -9M249 59l15 0', 3.7),
  star(58, 206, 10),
  star(213, 226, 13),
  star(228, 207, 5),
]
const hearts = [
  path('M32 73Q91 68 132 73M45 77L109 74', 2.8),
  path(
    'M222 236C216 226 183 206 195 195Q206 185 217 203C223 177 250 184 242 204Q238 216 222 236Z',
    3.8,
    undefined,
    '#be354c',
  ),
  path('M227 179q-1 -5 1 -10M242 182l7 -9M250 195l10 -3', 2.8, undefined, '#be354c'),
]
const scenery = [
  path(
    'M20 150L43 128L53 120L66 103L75 110L92 93L101 95L134 52L148 69L155 71L184 112L199 93L205 95L218 80L250 118L260 123L293 155',
    3.1,
  ),
  path(
    'M72 153L109 108L113 99L134 54L131 76L140 78L144 90L153 92L159 103L173 117M93 140L114 122L125 98L129 103L138 82M124 138L143 115L147 104L153 116L174 139M164 142L184 112L196 131L214 144M187 116L199 112L218 81L217 99L223 106L225 115L239 125M36 147L66 104L63 118L70 127L79 129M75 111L89 122L101 95',
    2,
  ),
  path(
    'M110 85l9 1L129 79M160 80L155 82L147 74L144 81M205 95L211 100L216 97L220 105L229 99M98 101L95 109M96 120L83 136M104 124L94 139M118 129L108 143M131 118L113 141M141 122L130 136M149 125L159 137M151 120L156 128M218 120L223 128M241 116L256 134M244 123L251 133M59 129L48 143',
    1.6,
  ),
  path(
    'M22 162Q79 147 115 155T185 155T293 159M43 168L159 165M204 165L264 164M95 176Q147 171 223 174M137 181l44 -1',
    2.3,
  ),
  path('M177 61a18 18 0 1 0 .01 0', 2.4, '#ffe382'),
  path(
    'M176 52L175 43M193 58L201 50M203 74L213 72M158 60L151 51M202 85L207 87M57 76q10 -4 17 5q4 -10 13 -10M88 58Q95 57 99 63Q103 56 108 56',
    2.3,
  ),
  ...[
    [30, 118, 43],
    [49, 132, 25],
    [65, 112, 44],
    [253, 125, 31],
    [274, 102, 55],
    [289, 128, 30],
  ].map(([x, y, h]) =>
    path(
      'M' +
        x +
        ' ' +
        y +
        'v' +
        h +
        Array.from(
          { length: 5 },
          (_, i) =>
            'M' +
            (x - 3 - i * 2) +
            ' ' +
            (y + h * (0.25 + i * 0.16)) +
            'l' +
            (3 + i * 2) +
            ' -' +
            h * 0.21 +
            'l' +
            (4 + i * 2) +
            ' ' +
            h * 0.2,
        ).join(''),
      2.6,
    ),
  ),
]
const flower = [
  path(
    'M148 191Q151 223 139 254M144 237Q119 239 107 211Q133 214 144 237M145 246Q162 212 189 215Q178 243 145 246',
    3.4,
    '#75c58a',
  ),
  path(
    'M138 165C96 138 138 109 147 157C147 112 190 134 160 164C201 139 211 187 167 178C208 193 172 225 157 189C170 231 125 224 141 189C112 222 90 183 130 177C85 182 103 139 138 165Z',
    3.3,
    '#fffdf1',
  ),
  path('M148 160C167 160 169 189 149 189C126 189 128 159 148 160Z', 3.2, '#ffcc4d'),
  star(82, 171, 11),
  star(204, 134, 9),
  star(208, 203, 6),
  path('M88 210l-8 7M97 217l-4 10M199 166l9 -4', 3),
]
export function samples(): Item[] {
  return [
    {
      ...createNote({
        seed: 19,
        x: 54,
        y: 30,
        angle: -7,
        attachment: 'Pin',
        curl: 19,
        blocks: [
          { ...title('Back in', 34, 45), font: 'Marker', angle: -2 },
          { ...title('5 min!', 82, 53), font: 'Marker', angle: 1 },
        ],
        strokes: smile,
      }),
      id: 'hero',
    },
    {
      ...createNote({
        seed: 54,
        x: 382,
        y: 39,
        angle: 6,
        scale: 0.9,
        attachment: 'Tape',
        curl: 10,
        color: colors[2][1],
        blocks: [
          createText('Picnic', { x: 34, y: 17, size: 43, angle: -2 }),
          ...['Buy limes', 'Get ice', 'Text Noor'].map((text, i) =>
            createText(text, {
              x: 72,
              y: 86 + i * 46,
              width: 203,
              size: 33,
              angle: [1, -3, 1][i],
              checked: i === 0,
            }),
          ),
        ],
        strokes: hearts,
      }),
      id: 'todo',
    },
    {
      ...createNote({
        seed: 89,
        x: 18,
        y: 350,
        angle: 5,
        scale: 0.97,
        format: 'Wide',
        color: colors[4][1],
        curl: 8,
        attachment: 'Clip',
        blocks: [{ ...title('Mt. Hood, 6am', 8, 32, 310), angle: -1 }],
        strokes: scenery,
      }),
      id: 'hills',
    },
    {
      ...createNote({
        seed: 124,
        x: 365,
        y: 333,
        angle: -6,
        scale: 0.92,
        color: colors[5][1],
        curl: 13,
        blocks: [
          { ...title('Daisies', 25, 45), angle: -2 },
          { ...title('for Jo', 70, 44), angle: 2 },
        ],
        strokes: flower,
      }),
      id: 'flower',
    },
    {
      ...createNote({
        seed: 159,
        x: 199,
        y: 537,
        angle: -4,
        scale: 0.93,
        format: 'Flag',
        color: colors[3][1],
        curl: 0,
        blocks: [createText('Drag me', { x: 0, y: 12, width: 205, size: 36, align: 'center' })],
      }),
      id: 'drag',
    },
  ]
}
export function makeItem(format: Format, i: number): Item {
  const [w, h] = formats[format]
  return {
    ...createNote({
      format,
      x: 350 - w / 2 + ((i % 4) - 2) * 24,
      y: 310 - h / 2 + ((i % 3) - 1) * 24,
      color: colors[i % 14][1],
      seed: i * 43 + 91,
      angle: Math.sin(i * 6.92) * 2,
    }),
    id: crypto.randomUUID(),
  }
}

// Only used to seed a fresh board. Saved positions and writing stay untouched.
export function starterBoard(): Item[] {
  const [invite, list, trip, plant, flag] = samples()
  invite.blocks = [
    { ...title('Save me', 34, 43), font: 'Marker', angle: -2 },
    { ...title('a seat!', 81, 53), font: 'Marker', angle: 1 },
  ]
  list.blocks = [
    createText('Friday', { x: 32, y: 20, size: 42, angle: -3 }),
    ...['Pick up film', 'Coffee at 4', 'Call Mia'].map((text, i) =>
      createText(text, {
        x: 72,
        y: 87 + i * 45,
        width: 201,
        size: 32,
        angle: [1, -2, 1][i],
        checked: i === 0,
      }),
    ),
  ]
  trip.blocks = [{ ...title('Rainier, July 24', 7, 32, 310), angle: 1 }]
  plant.blocks = [
    { ...title('Water the', 31, 42), angle: -3 },
    { ...title('basil', 70, 45), angle: 2 },
  ]
  flag.angle = -3
  const wide = innerWidth >= 940 && innerWidth / innerHeight > 1.18
  const positions = wide
    ? [
        [-135, 92],
        [220, 15],
        [200, 332],
        [560, 164],
        [-98, 425],
      ]
    : [
        [45, 37],
        [376, 35],
        [20, 369],
        [370, 342],
        [85, 625],
      ]
  return [invite, list, trip, plant, flag].map((item, i) => ({
    ...item,
    x: positions[i][0],
    y: positions[i][1],
  }))
}
