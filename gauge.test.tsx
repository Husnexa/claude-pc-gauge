import { expect, test } from 'claude-code/testing'

const usage = {
  rateLimits: [
    { kind: 'five_hour', percentUsed: 5, resetsAt: '2030-01-01T00:00:00Z' },
    { kind: 'seven_day', percentUsed: 1, resetsAt: '2030-01-02T00:00:00Z' },
  ],
  context: { percent: 21, used: 206000, max: 1000000 },
  cost: { usd: 0.45 },
  startedAt: 0,
}

const ABOVE = {
  plugin: 'husnexa-claude-pc-gauge',
  component: 'AbovePrompt',
  props: { hasSurvey: false, view: {} },
} as never

const HINT = {
  plugin: 'husnexa-claude-pc-gauge',
  component: 'PromptHint',
  props: { isDraft: false, isWorking: false, hint: '? for shortcuts' },
} as never

const memory = new Map<string, unknown>()
const spy: { runs: string[]; toasts: string[] } = { runs: [], toasts: [] }

// Every drawn Svg of a mounted tree, by its alt text (find only matches type, key and text).
type SvgFinder = { findAll: (q: object) => Promise<Array<{ props?: { alt?: string; source?: string; width?: number; height?: number } }>> }
async function svgs($ui: unknown) {
  return (await ($ui as SvgFinder).findAll({ type: 'Svg' })).map(one => one.props ?? {})
}
const hasSvg = async ($ui: unknown, alt: RegExp) => (await svgs($ui)).some(one => alt.test(one.alt ?? ''))

function stand($: never, on: never, options: { keepStore?: boolean; pc?: boolean } = {}) {
  const hook = on as (name: string, fn: (...a: never[]) => unknown) => void
  hook('session.usage', () => ({ value: usage }))
  hook('session.cwd', () => ({ value: 'C:/work/project' }))
  hook('command.register', () => ({ value: { command: 'gauge' } }))
  hook('ui.open', () => ({ value: { isPlaced: true } }))
  hook('clock.now', () => ({ value: 1_000_000 }))
  hook('clock.every', () => ({ value: { id: 1 } }))
  hook('session.start', (_: never, e: never) => ({ cwd: (e as { cwd: string }).cwd }))
  hook('process.run', (_: never, e: never) => {
    spy.runs.push(((e as { argv?: string[] }).argv ?? []).join(' '))
    return { value: { exitCode: 1, stdout: '', stderr: '' } }
  })
  hook('ui.toast', (_: never, e: never) => {
    spy.toasts.push((e as { text: string }).text)
    return { value: undefined }
  })
  hook('process.hookEnv', () => ({ value: {} }))
  memory.clear()
  if (options.keepStore === true) {
    hook('store.get', (_: never, e: never) => ({ value: memory.get((e as { key: string }).key) }))
    hook('store.set', (_: never, e: never) => {
      memory.set((e as { key: string }).key, (e as { value: unknown }).value)
      return { value: undefined }
    })
  } else {
    hook('store.get', () => ({ value: undefined }))
    hook('store.set', () => ({ value: undefined }))
  }
  if (options.pc === true) {
    // Fake PC readers: one line of Windows counters and one line from the graphics card.
    const served = new Set<string>()
    hook('process.spawn', async function* (_: never, e: never) {
      const argv = (e as { argv: string[] }).argv
      const kind = argv[0] === 'nvidia-smi' ? 'gpu' : 'main'
      if (served.has(kind)) return { value: { exitCode: 0 } } as never
      served.add(kind)
      const line = argv[0] === 'nvidia-smi'
        ? '0, Test GPU, 12, 40, 400, 8000, 50, 1500\n'
        : `${JSON.stringify({ cpu: 7, ramTotalMb: 32000, ramAvailMb: 12000, disks: [{ name: 'C:', freeMb: 200000, totalMb: 950000 }] })}\n`
      yield { stream: 'stdout', text: line } as never
      return { value: { exitCode: 0 } } as never
    } as never)
  }
  return $
}

test('the strip is drawn above the message box by default', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)
  const text = await (ui as never as { find: (q: object) => Promise<{ text?: string } | undefined> }).find({
    type: 'Text',
    text: /Context/,
  })
  expect(text?.text ?? '').toContain('Context')
  await (ui as never as { unmount: () => Promise<void> }).unmount()
})

test('placed below, the above slot is left to the engine and the hint line shows the strip', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const reply = await $.command.run({ command: 'gauge', args: 'place below' } as never)
  expect(JSON.stringify(reply)).toContain('below')

  const mount = (target: object) => $.ui.mount({ ...target, surface: 'desktop' } as never)
  const above = (await mount(ABOVE as object)) as never as {
    find: (q: object) => Promise<{ text?: string } | undefined>
    unmount: () => Promise<void>
  }
  expect(await above.find({ type: 'Text', text: /Context/ })).toBeUndefined()
  expect(await above.find({ type: 'Button', key: 'return' })).toBeDefined()
  await above.unmount()

  const hint = (await mount(HINT as object)) as never as {
    find: (q: object) => Promise<{ text?: string } | undefined>
    unmount: () => Promise<void>
  }
  expect((await hint.find({ type: 'Text', text: /Context/ }))?.text ?? '').toContain('Context')
  await hint.unmount()
})

test('commands check their numbers and the new options answer', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) =>
    JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  expect(await run('beepfrom abc')).toContain('Use: /gauge beepfrom')
  expect(await run('beepfrom 55')).toContain('55')
  expect(await run('theme constructor')).toContain('Themes')
  expect(await run('overheat cancel')).toContain('cooled down')
  expect(await run('barstyle cells')).toContain('cells')
  expect(await run('preset clear')).toContain('clear')
  expect(await run('place sideways')).toContain('Use: /gauge place')
})

test('the Details pane shows limits, context and spend', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const pane = {
    plugin: 'husnexa-claude-pc-gauge',
    component: 'Pane',
    requestId: 'gauge-details',
    surface: 'desktop',
    props: {
      title: 'Usage details',
      isFocused: false,
      bodyColumns: 60,
      placement: 'dock',
      scroll: { offset: 0, bodyRows: 30 },
      view: {},
    },
  }
  const ui = (await $.ui.mount(pane as never)) as never as {
    find: (q: object) => Promise<{ text?: string } | undefined>
    unmount: () => Promise<void>
  }
  expect((await ui.find({ type: 'Text', text: /Limits/ }))?.text ?? '').toContain('Limits')
  expect((await ui.find({ type: 'Text', text: /5-hour/ }))?.text ?? '').toContain('5-hour')
  expect((await ui.find({ type: 'Text', text: /Spend/ }))?.text ?? '').toContain('Spend')
  await ui.unmount()
})
test('the compact strip still has the Details and settings (gear) buttons', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'gauge', args: 'compact' } as never)
  const ui = (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as {
    find: (q: object) => Promise<{ text?: string } | undefined>
    unmount: () => Promise<void>
  }
  expect(await ui.find({ type: 'Button', key: 'gear' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'details' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'move' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'view' })).toBeDefined()
  await ui.unmount()
})
test('every layout, above or below, has the Compact/Expand button', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const place of ['above', 'below'] as const) {
    await $.command.run({ command: 'gauge', args: `place ${place}` } as never)
    for (const layout of ['rows', 'classic', 'original', 'lines', 'bars']) {
      await $.command.run({ command: 'gauge', args: `layout ${layout}` } as never)
      const target = place === 'above' ? ABOVE : HINT
      const ui = (await $.ui.mount({ ...(target as object), surface: 'desktop' } as never)) as never as {
        find: (q: object) => Promise<{ text?: string } | undefined>
        unmount: () => Promise<void>
      }
      expect(await ui.find({ type: 'Button', key: 'view' }), `${place} ${layout}`).toBeDefined()
      await ui.unmount()
    }
  }
})
test('an invisible hover layer over a whole item is accepted by the desktop surface', async ($, on) => {
  on('ui.render', ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text } = ui
    const Svg = 'Svg' in ui ? ui.Svg : undefined
    const source =
      '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="40" viewBox="0 0 480 40"><title>Using the most RAM:</title><rect width="480" height="40" fill="transparent"/></svg>'
    return (
      <Box key="item" position="relative">
        <Text>RAM 40%</Text>
        <Box position="absolute" top={0} left={0} right={0} bottom={0} overflow="hidden">
          {Svg !== undefined && <Svg source={source} alt="tip" width={480} height={40} isInteractive />}
        </Box>
      </Box>
    )
  })
  const ui = await $.ui.mount({
    plugin: 'husnexa-claude-pc-gauge',
    component: 'Pane',
    requestId: 'other',
    surface: 'desktop',
    props: { title: 'x', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
  } as never)
  expect(((await (ui as never as { find: (q: object) => Promise<{ text?: string } | undefined> }).find({ type: 'Text', text: /RAM/ }))?.text) ?? '').toBe('RAM 40%')
  await (ui as never as { unmount: () => Promise<void> }).unmount()
})
test('below the message box: one short line with Expand, and Expand opens the whole strip in a panel', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'gauge', args: 'expand' } as never)
  await $.command.run({ command: 'gauge', args: 'place below' } as never)
  type Mounted = {
    find: (q: object) => Promise<{ text?: string } | undefined>
    findAll: (q: object) => Promise<unknown[]>
    unmount: () => Promise<void>
  }
  const line = (await $.ui.mount({ ...(HINT as object), surface: 'desktop' } as never)) as never as Mounted
  expect((await line.find({ type: 'Button', key: 'view' }))?.text).toBe('Expand ▸')
  expect(await line.find({ type: 'Button', key: 'details' })).toBeDefined()
  expect(await line.find({ type: 'Button', key: 'move' })).toBeDefined()
  // One row: the compact line, not the rows of the full strip.
  expect(await line.find({ type: 'Text', text: /Last turn|Today:/ })).toBeUndefined()
  await $.ui.press({ plugin: 'husnexa-claude-pc-gauge', key: 'view' } as never)
  await line.unmount()

  const full = (await $.ui.mount({
    plugin: 'husnexa-claude-pc-gauge',
    component: 'Pane',
    requestId: 'gauge-full',
    surface: 'desktop',
    props: { title: 'Gauge', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} },
  } as never)) as never as Mounted
  expect((await full.find({ type: 'Text', text: /Context/ }))?.text ?? '').toContain('Context')
  expect((await full.find({ type: 'Text', text: /5-hour|Weekly/ }))?.text ?? '').toMatch(/5-hour|Weekly/)
  await full.unmount()
})
test('every settings change can be undone and redone, and the first look comes back', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) =>
    JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  expect(await run('barstyle cells')).toContain('cells')
  expect(await run('layout bars')).toContain('bars')

  // The strip offers Undo once there is something to undo.
  const ui = (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as {
    find: (q: object) => Promise<{ text?: string } | undefined>
    unmount: () => Promise<void>
  }
  expect(await ui.find({ type: 'Button', key: 'undo' })).toBeDefined()
  await ui.unmount()

  expect(await run('undo')).toContain('Undone')
  expect(await run('redo')).toContain('Redone')
  expect(await run('redo')).toContain('Nothing to redo')
  expect(await run('undo')).toContain('Undone')
  expect(await run('undo')).toContain('Undone')
  expect(await run('undo')).toContain('Nothing to undo')

  expect(await run('barstyle solid')).toContain('solid')
  expect(await run('preset default')).toContain('first look')
  expect(await run('barstyle heavyline')).toContain('heavyline')
  expect(await run('undo')).toContain('Undone')
})
test('bar thickness and the use-based colors are options, and they can be turned off', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) =>
    JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  expect(await run('barthick heavy')).toContain('heavy')
  expect(await run('barthick thick')).toContain('thick')
  expect(await run('barthick wide')).toContain('Use:')
  expect(await run('colors pc off')).toContain('off')
  expect(await run('colors claude off')).toContain('off')
  expect(await run('colors gpu on')).toContain('Use:')
  expect(await run('colors pc on')).toContain('on')
  expect(await run('preset default')).toContain('first look')

  // The settings panel offers all three, with a button each.
  const ui = (await $.ui.mount({
    plugin: 'husnexa-claude-pc-gauge',
    component: 'Pane',
    requestId: 'gauge-settings',
    surface: 'desktop',
    props: { title: 'Gauge settings', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 60 }, view: {} },
  } as never)) as never as {
    find: (q: object) => Promise<{ text?: string } | undefined>
    unmount: () => Promise<void>
  }
  for (const key of ['barthick', 'colorpc', 'colorclaude', 'look-first', 'undo', 'redo', 'place-above', 'place-below']) {
    expect(await ui.find({ type: 'Button', key }), key).toBeDefined()
  }
  await ui.unmount()
})
test('the live panel and the Details panel draw with thick bars and colors off', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'gauge', args: 'barthick heavy' } as never)
  await $.command.run({ command: 'gauge', args: 'colors pc off' } as never)
  await $.command.run({ command: 'gauge', args: 'colors claude off' } as never)
  for (const [id, pattern] of [['gauge-live', /Waiting|CPU|RAM|Top/], ['gauge-details', /Limits|5-hour|Spend|Context/]] as const) {
    const ui = (await $.ui.mount({
      plugin: 'husnexa-claude-pc-gauge',
      component: 'Pane',
      requestId: id,
      surface: 'desktop',
      props: { title: id, isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
    } as never)) as never as { find: (q: object) => Promise<{ text?: string } | undefined>; unmount: () => Promise<void> }
    expect(await ui.find({ type: 'Text', text: pattern }), id).toBeDefined()
    await ui.unmount()
  }
})
test('a look can be saved and restored, and the way back to the start always works', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) =>
    JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  expect(await run('restore')).toContain('No saved look')
  expect(await run('barstyle block')).toContain('block')
  expect(await run('save')).toContain('Saved')
  expect(await run('barstyle dots')).toContain('dots')
  expect(await run('theme red')).toBeDefined()
  expect(await run('restore')).toContain('saved look')
  expect(await run('barstyle')).toContain('Use:')
  expect(await run('restore start')).toContain('before you changed')
  expect(await run('undo')).toContain('Undone')

  const ui = (await $.ui.mount({
    plugin: 'husnexa-claude-pc-gauge',
    component: 'Pane',
    requestId: 'gauge-settings',
    surface: 'desktop',
    props: { title: 'Gauge settings', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 60 }, view: {} },
  } as never)) as never as { find: (q: object) => Promise<{ text?: string } | undefined>; unmount: () => Promise<void> }
  for (const key of ['save-look', 'restore-saved', 'restore-start', 'restore-first']) {
    expect(await ui.find({ type: 'Button', key }), key).toBeDefined()
  }
  await ui.unmount()
})
test('the smooth drawn bar is part of the first look (Card) and can be turned off', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  type Mounted = {
    find: (q: object) => Promise<{ props?: { alt?: string; source?: string } } | undefined>
    unmount: () => Promise<void>
  }
  const draw = async () => (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as Mounted
  const hasBar = async () => {
    const ui = await draw()
    const one = await hasSvg(ui, /^Context \d+%/)
    await ui.unmount()
    return one
  }
  expect(await hasBar()).toBe(true)
  expect(JSON.stringify(await $.command.run({ command: 'gauge', args: 'barsmooth wide' } as never))).toContain('Use:')
  expect(JSON.stringify(await $.command.run({ command: 'gauge', args: 'layout rows' } as never))).toContain('rows')
  expect(JSON.stringify(await $.command.run({ command: 'gauge', args: 'barsmooth off' } as never))).toContain('off')
  expect(await hasBar()).toBe(false)
  expect(JSON.stringify(await $.command.run({ command: 'gauge', args: 'barsmooth medium' } as never))).toContain('medium')
  expect(await hasBar()).toBe(true)
  expect(JSON.stringify(await $.command.run({ command: 'gauge', args: 'barsmooth off' } as never))).toContain('off')
  expect(JSON.stringify(await $.command.run({ command: 'gauge', args: 'preset default' } as never))).toContain('first look')
  expect(await hasBar()).toBe(true)
})
test('the card layout is a switch: every row is drawn, bars are drawn, and it can be left again', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) =>
    JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  type Mounted = {
    find: (q: object) => Promise<{ props?: { alt?: string }; text?: string } | undefined>
    unmount: () => Promise<void>
  }
  const draw = async () => (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as Mounted

  expect(await run('layout card')).toContain('card')
  let ui = await draw()
  expect(await ui.find({ type: 'Box', key: 'gauge-card' })).toBeDefined()
  expect(await hasSvg(ui, /^Context \d+%/)).toBe(true)
  expect(await hasSvg(ui, /^5-hour/)).toBe(true)
  expect(await ui.find({ type: 'Button', key: 'view' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'gear' })).toBeDefined()
  await ui.unmount()

  expect(await run('preset card')).toContain('Preset card')
  ui = await draw()
  expect(await ui.find({ type: 'Box', key: 'gauge-card' })).toBeDefined()
  await ui.unmount()
  expect(await run('off ctx_break')).toBeDefined()

  expect(await run('layout rows')).toContain('rows')
  ui = await draw()
  expect(await ui.find({ type: 'Box', key: 'gauge-card' })).toBeUndefined()
  await ui.unmount()
  expect(await run('undo')).toContain('Undone')
})
test('Card is its own look: switching Card, First look and back leaves each one as it was', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) =>
    JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  type Mounted = {
    find: (q: object) => Promise<{ props?: { alt?: string } } | undefined>
    unmount: () => Promise<void>
  }
  const seen = async (key: string) => {
    const ui = (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as Mounted
    const found = (await ui.find({ type: 'Box', key })) !== undefined
    await ui.unmount()
    return found
  }
  // A new install starts as the Card dashboard.
  expect(await seen('gauge-card')).toBe(true)
  expect(await seen('gauge-rows')).toBe(false)

  expect(await run('layout rows')).toContain('rows')
  expect(await seen('gauge-card')).toBe(false)
  expect(await seen('gauge-rows')).toBe(true)

  // First look (as built) brings the Card dashboard back.
  expect(await run('preset default')).toContain('first look')
  expect(await seen('gauge-card')).toBe(true)
  expect(await seen('gauge-rows')).toBe(false)

  expect(await run('layout rows')).toContain('rows')
  expect(await run('preset card')).toContain('Preset card')
  expect(await seen('gauge-card')).toBe(true)
  expect(await run('undo')).toContain('Undone')
  expect(await seen('gauge-rows')).toBe(true)
})
test('the background can be Light, System or Dark (and more), and the text stays readable', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) =>
    JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  type Mounted = {
    find: (q: object) => Promise<{ props?: { color?: string; backgroundColor?: string } } | undefined>
    unmount: () => Promise<void>
  }
  const draw = async () => (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as Mounted

  expect(await run('surface neon')).toContain('Use:')
  expect(await run('preset card')).toContain('Preset card')
  let ui = await draw()
  expect(await ui.find({ type: 'Box', key: 'gauge-surface' })).toBeUndefined()
  await ui.unmount()

  for (const [name, bg, fg] of [['light', '#f3f4f6', '#111827'], ['dark', '#1b1c1f', '#e5e7eb'], ['midnight', '#0f172a', '#e2e8f0']] as const) {
    expect(await run(`surface ${name}`)).toContain(name)
    ui = await draw()
    const box = await ui.find({ type: 'Box', key: 'gauge-surface' })
    expect(box?.props?.backgroundColor, name).toBe(bg)
    const plain = await ui.find({ type: 'Text', text: /project/ })
    expect(plain?.props?.color, `${name} text`).toBe(fg)
    await ui.unmount()
  }
  expect(await run('surface system')).toContain('system')
  ui = await draw()
  expect(await ui.find({ type: 'Box', key: 'gauge-surface' })).toBeUndefined()
  await ui.unmount()
  expect(await run('preset default')).toContain('first look')
})
test('on a Dark or Light background the header buttons are drawn in the background colors, not the app\'s', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) =>
    JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  type Found = { props?: Record<string, string | number | boolean>; children?: Array<{ props?: Record<string, string | number | boolean>; children?: unknown[] }> }
  type Mounted = { find: (q: object) => Promise<Found | undefined>; unmount: () => Promise<void> }
  const draw = async () => (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as Mounted

  expect(await run('preset card')).toContain('Preset card')
  for (const [name, btn] of [['dark', '#2e3036'], ['light', '#e5e7eb'], ['plum', '#3d1a30']] as const) {
    await run(`surface ${name}`)
    const ui = await draw()
    for (const key of ['copy', 'details', 'view', 'move']) {
      const one = await ui.find({ type: 'Button', key })
      expect(one, `${name} ${key}`).toBeDefined()
      expect(one?.props?.plain, `${name} ${key} plain`).toBe(true)
      expect(one?.children?.[0]?.props?.backgroundColor, `${name} ${key} box`).toBe(btn)
    }
    await ui.unmount()
  }
  await run('surface system')
  const ui = await draw()
  const one = await ui.find({ type: 'Button', key: 'details' })
  // On the app's own look the label is bold text in a plain button (the option is on by default).
  expect(one?.props?.plain).toBe(true)
  expect((one?.children?.[0]?.children?.[0] as { props?: { weight?: string } } | undefined)?.props?.weight).toBe('bold')
  await ui.unmount()
  // Switched off, the buttons are the app's own again.
  expect(await run('btnbold off')).toContain('off')
  const plainUi = await draw()
  expect((await plainUi.find({ type: 'Button', key: 'details' }))?.props?.plain).toBeUndefined()
  await plainUi.unmount()
  expect(await run('btnbold on')).toContain('on')
  expect(await run('btnbold maybe')).toContain('Use:')
})

type Probe = {
  find: (q: object) => Promise<{ text?: string; props?: Record<string, unknown> } | undefined>
  unmount: () => Promise<void>
}
const mountOn = async ($: never, target: object) =>
  (await ($ as unknown as { ui: { mount: (a: object) => Promise<unknown> } }).ui.mount({ ...target, surface: 'desktop' })) as Probe
const gauge = async ($: never, args: string) =>
  JSON.stringify(await ($ as unknown as { command: { run: (a: object) => Promise<unknown> } }).command.run({ command: 'gauge', args }))

test('the card puts CPU, RAM, DISK on the left and GPU, GPU TEMP, GPU MEM on the right, with real readings', async ($, on) => {
  stand($ as never, on as never, { pc: true })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await gauge($ as never, 'preset card')).toContain('Preset card')
  // Let the fake readers deliver their lines.
  for (let i = 0; i < 20; i += 1) await new Promise(done => setTimeout(done, 10))
  const ui = await mountOn($ as never, ABOVE as object)
  const left = (await ui.find({ type: 'Box', key: 'pc-left' }))?.text ?? ''
  const right = (await ui.find({ type: 'Box', key: 'pc-right' }))?.text ?? ''
  expect(left, 'left column has readings').toContain('CPU')
  expect(left.indexOf('CPU')).toBeLessThan(left.indexOf('RAM'))
  expect(left.indexOf('RAM')).toBeLessThan(left.indexOf('DISK C:'))
  expect(left).not.toContain('GPU')
  expect(right, 'right column has readings').toContain('GPU')
  expect(right.indexOf('GPU TEMP')).toBeGreaterThan(right.indexOf('GPU'))
  expect(right.indexOf('GPU MEM')).toBeGreaterThan(right.indexOf('GPU TEMP'))
  expect(right).not.toContain('CPU')
  await ui.unmount()
  await gauge($ as never, 'preset default')
})

test('Most used and Recent come back for the same session only, and are saved as they happen', async ($, on) => {
  ;(on as unknown as (name: string, hook: () => unknown) => void)('tool.call', () => ({ result: {} }))
  stand($ as never, on as never, { keepStore: true })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  const saved = memory.get('work') as { session?: number; toolTotals?: Record<string, number> } | undefined
  expect(saved?.session, 'the session is saved with the counts').toBe(0)
  expect(saved?.toolTotals?.Bash ?? 0).toBeGreaterThan(0)

  // A reload of the same session: the saved counts and turns come back.
  memory.set('work', {
    at: 1_000_000,
    session: 0,
    toolTotals: { Seeded: 7 },
    recentTurns: [{ secs: 15, usd: 0.17, tokens: 1, model: 'claude-opus-5-5', cache: 76 }],
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await gauge($ as never, 'preset card')).toContain('Preset card')
  let ui = await mountOn($ as never, ABOVE as object)
  expect((await ui.find({ type: 'Text', text: /Most used/ }))?.text ?? '').toContain('Seeded 7')
  const recent = (await ui.find({ type: 'Text', text: /Recent/ }))?.text ?? ''
  expect(recent).toContain('15s opus-5-5 76%')
  expect(recent).toContain('$0.17')
  await ui.unmount()

  // Counts saved by another session do not come into this one.
  memory.set('work', { at: 1_000_000, session: 99, toolTotals: { Other: 3 }, recentTurns: [{ secs: 5, usd: null, tokens: 1 }] })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  ui = await mountOn($ as never, ABOVE as object)
  expect((await ui.find({ type: 'Text', text: /Most used/ }))?.text ?? '').not.toContain('Other')
  await ui.unmount()
  await gauge($ as never, 'preset default')
})

test('a coloured background is left off the one-line hint below the message box', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await gauge($ as never, 'surface dark')
  let ui = await mountOn($ as never, ABOVE as object)
  expect(await ui.find({ type: 'Box', key: 'gauge-surface' })).toBeDefined()
  await ui.unmount()
  await gauge($ as never, 'place below')
  ui = await mountOn($ as never, HINT as object)
  expect(await ui.find({ type: 'Box', key: 'gauge-surface' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'view' })).toBeDefined()
  await ui.unmount()
  await gauge($ as never, 'preset default')
})

test('the PC bars of the card can be moved up, down and to the other side, and the rows can be moved', async ($, on) => {
  stand($ as never, on as never, { pc: true })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await gauge($ as never, 'preset card')).toContain('Preset card')
  for (let i = 0; i < 20; i += 1) await new Promise(done => setTimeout(done, 10))
  expect(await gauge($ as never, 'pcbar nothing up')).toContain('Use:')

  // RAM first, then GPU into the left column under DISK.
  expect(await gauge($ as never, 'pcbar ram up')).toContain('RAM')
  expect(await gauge($ as never, 'pcbar gpu left')).toContain('GPU')
  let ui = await mountOn($ as never, ABOVE as object)
  let left = (await ui.find({ type: 'Box', key: 'pc-left' }))?.text ?? ''
  let right = (await ui.find({ type: 'Box', key: 'pc-right' }))?.text ?? ''
  expect(left.indexOf('RAM')).toBeGreaterThanOrEqual(0)
  expect(left.indexOf('RAM')).toBeLessThan(left.indexOf('CPU'))
  expect(left.indexOf('CPU')).toBeLessThan(left.indexOf('DISK C:'))
  expect(left.indexOf('DISK C:')).toBeLessThan(left.indexOf('GPU'))
  expect(left).not.toContain('GPU TEMP')
  expect(right.indexOf('GPU TEMP')).toBeGreaterThanOrEqual(0)
  expect(right.indexOf('GPU TEMP')).toBeLessThan(right.indexOf('GPU MEM'))
  await ui.unmount()

  // Everything to the left leaves no right column at all.
  for (const id of ['gpu_temp', 'gpu_mem']) await gauge($ as never, `pcbar ${id} left`)
  ui = await mountOn($ as never, ABOVE as object)
  expect(await ui.find({ type: 'Box', key: 'pc-right' })).toBeUndefined()
  await ui.unmount()

  // The Settings panel has the buttons, and a row can be moved by a command.
  expect(await gauge($ as never, 'move today up')).toContain('Moved today up')
  const settings = (await $.ui.mount({ plugin: 'husnexa-claude-pc-gauge', component: 'Pane', requestId: 'gauge-settings', surface: 'desktop', props: { title: 'Gauge settings', isFocused: true, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as never)) as never as Probe
  expect(await settings.find({ type: 'Button', key: 'pcup-cpu' })).toBeDefined()
  expect(await settings.find({ type: 'Button', key: 'pcflip-gpu' })).toBeDefined()
  expect(await settings.find({ type: 'Button', key: 'rowup-today' })).toBeDefined()
  // Undo and Redo sit beside each group, and they work from there.
  for (const tag of ['looks', 'bg', 'rows', 'pcbars', 's-Header']) {
    expect(await settings.find({ type: 'Button', key: `undo-${tag}` }), `undo ${tag}`).toBeDefined()
    expect(await settings.find({ type: 'Button', key: `redo-${tag}` }), `redo ${tag}`).toBeDefined()
  }
  await settings.unmount()
  await gauge($ as never, 'preset default')
})

test('each item has its own alert: pop-up, beeps and steps can be set and switched off', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) =>
    JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  const list = await run('alert')
  for (const name of ['GPU TEMP', 'CPU', 'GPU:', 'GPU MEM', 'RAM', 'DISK']) expect(list).toContain(name)
  // the user's own steps: at 50 one beep, at 55 two, at 60 three
  expect(await run('alert cpu steps 50:1 55:2 60:3')).toContain('50% = 1 beep, 55% = 2 beeps, 60% = 3 beeps')
  expect(await run('alert cpu on')).toContain('CPU: watched')
  expect(await run('alert cpu popup off')).toContain('pop-up off')
  expect(await run('alert cpu beep off')).toContain('beep off')
  expect(await run('alert temp steps 50:1,55:2,60:3')).toContain('50°C = 1 beep, 55°C = 2 beeps, 60°C = 3 beeps')
  // wrong input is refused and nothing changes
  expect(await run('alert cpu steps 50:9')).toContain('Each step is')
  expect(await run('alert cpu steps abc')).toContain('Use: /gauge alert')
  expect(await run('alert nothing')).toContain('Use: /gauge alert')
  expect(await run('alert')).toContain('50% = 1 beep, 55% = 2 beeps, 60% = 3 beeps')
  // pop-ups or beeps for every item at once
  expect(await run('alert popup off')).toContain('off for every item')
  expect(await run('alert beep on')).toContain('on for every item')
  // the old first beep / beep every pair still sets the GPU TEMP steps
  expect(await run('beepfrom 60')).toContain('60')
  expect(await run('alert temp')).toContain('60°C = 1 beep')
})

test('the settings panel lists every item with its steps and the on/off buttons', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = (await $.ui.mount({
    plugin: 'husnexa-claude-pc-gauge',
    component: 'Pane',
    requestId: 'gauge-settings',
    surface: 'desktop',
    props: {},
  } as never)) as never as { find: (q: object) => Promise<{ text?: string } | undefined>; unmount: () => Promise<void> }
  for (const key of ['al-on-cpu', 'al-pop-cpu', 'al-beep-cpu', 'al-add-cpu', 'al-on-gpu_temp', 'al-b-plus-gpu_temp-0', 'al-at-minus-ram-0']) {
    expect(await ui.find({ type: 'Button', key }), key).toBeDefined()
  }
  await ui.unmount()
})

test('the settings gear is the drawn gear icon, medium size, with no word, on every look', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) => JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  type Node = { props?: Record<string, unknown>; children?: Node[] }
  for (const surface of ['system', 'dark', 'light']) {
    await run(`surface ${surface}`)
    const ui = (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as {
      find: (q: object) => Promise<Node | undefined>
      unmount: () => Promise<void>
    }
    const gear = await ui.find({ type: 'Button', key: 'gear' })
    expect(gear, surface).toBeDefined()
    const icon = (await svgs(ui)).find(one => one.alt === 'Settings')
    expect(icon, `${surface} icon`).toBeDefined()
    expect(icon?.width, `${surface} width`).toBe(18)
    expect(icon?.height, `${surface} height`).toBe(18)
    expect(await ui.find({ type: 'Text', text: /Settings/ })).toBeUndefined()
    await ui.unmount()
  }
  // Where no drawing is possible the gear stays a bigger bold text glyph.
  const plain = (await $.ui.mount({ ...(ABOVE as object), surface: 'terminal' } as never)) as never as {
    find: (q: object) => Promise<Node | undefined>
    unmount: () => Promise<void>
  }
  expect((await plain.find({ type: 'Button', key: 'gear' }))?.props?.label ?? '⚙').toBe('⚙')
  await plain.unmount()
})
test('an alert beeps the number of times set for its step, and the pop-up and beeps can be off', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) => JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  const beeps = () => spy.runs.filter(one => one.includes('$times=')).map(one => Number(/\$times=(\d+)/.exec(one)?.[1]))
  await run('alert cpu steps 50:1 55:2 60:3 100:5')
  spy.runs.length = 0
  spy.toasts.length = 0
  // below the first step: nothing
  expect(await run('alert cpu try 49')).toContain('below the first step')
  expect(beeps()).toEqual([])
  expect(spy.toasts).toEqual([])
  // each step beeps its own number of times, with a pop-up
  expect(await run('alert cpu try 50')).toContain('1 beep, pop-up shown')
  expect(await run('alert cpu try 57')).toContain('step 55%, 2 beeps')
  expect(await run('alert cpu try 61')).toContain('step 60%, 3 beeps')
  expect(await run('alert cpu try 100')).toContain('5 beeps')
  expect(beeps()).toEqual([1, 2, 3, 5])
  expect(spy.toasts).toEqual(['CPU is at 50%', 'CPU is at 57%', 'CPU is at 61%', 'CPU is at 100%'])
  // the GPU temperature says °C
  await run('alert temp steps 50:1')
  expect(await run('alert temp try 52')).toContain('1 beep')
  expect(spy.toasts[spy.toasts.length - 1]).toBe('GPU TEMP is 52°C')
  // beep off for the item: the pop-up still shows, no beep
  spy.runs.length = 0
  await run('alert cpu beep off')
  expect(await run('alert cpu try 60')).toContain('no beep, pop-up shown')
  expect(beeps()).toEqual([])
  // pop-up off too: nothing happens
  spy.toasts.length = 0
  await run('alert cpu popup off')
  expect(await run('alert cpu try 60')).toContain('no beep, no pop-up')
  expect(spy.toasts).toEqual([])
  // the overall switches win over the item's own
  await run('alert cpu popup on')
  await run('alert cpu beep on')
  await run('off temp_alert')
  await run('off temp_beep')
  spy.runs.length = 0
  expect(await run('alert cpu try 60')).toContain('no beep, no pop-up')
  expect(beeps()).toEqual([])
  expect(spy.toasts).toEqual([])
})

test('a saved look is never changed by the new default: someone who saved the rows look keeps it', async ($, on) => {
  stand($ as never, on as never, { keepStore: true })
  memory.set('prefs', { layout: 'rows', version: 9, features: {} })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as {
    find: (q: object) => Promise<unknown>
    unmount: () => Promise<void>
  }
  expect(await ui.find({ type: 'Box', key: 'gauge-card' })).toBeUndefined()
  expect(await ui.find({ type: 'Box', key: 'gauge-rows' })).toBeDefined()
  await ui.unmount()
})

test('the card keeps Context est., Recent and Most used to one line each, so the box does not need scrolling', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as {
    findAll: (q: object) => Promise<Array<{ props?: { wrap?: string }; text?: string }>>
    unmount: () => Promise<void>
  }
  const lines = await ui.findAll({ type: 'Text', text: /Context est\.|Recent:|Most used/ })
  for (const line of lines) expect(line.props?.wrap, line.text).toBe('truncate-end')
  await ui.unmount()
})

test('the header buttons have no border box by default (so the strip stays short), and the boxes can be turned on', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const run = async (args: string) => JSON.stringify(await $.command.run({ command: 'gauge', args } as never))
  type Found = { props?: Record<string, unknown>; children?: Array<{ props?: Record<string, unknown> }> }
  const boxOf = async (surface: string) => {
    await run(`surface ${surface}`)
    const ui = (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as {
      find: (q: object) => Promise<Found | undefined>
      unmount: () => Promise<void>
    }
    const box = (await ui.find({ type: 'Button', key: 'details' }))?.children?.[0]?.props
    await ui.unmount()
    return box
  }
  for (const surface of ['system', 'dark', 'light']) {
    expect((await boxOf(surface))?.borderStyle, `${surface} default`).toBeUndefined()
  }
  expect(await run('btnbox on')).toContain('on')
  for (const surface of ['system', 'dark', 'light']) {
    expect((await boxOf(surface))?.borderStyle, `${surface} boxed`).toBe('round')
  }
  expect(await run('btnbox maybe')).toContain('Use:')
})