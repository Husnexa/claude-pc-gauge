import { expect, mock, test } from 'claude-code/testing'

const usage = {
  rateLimits: [
    { kind: 'five_hour', percentUsed: 5, resetsAt: '2030-01-01T00:00:00Z' },
    { kind: 'seven_day', percentUsed: 1, resetsAt: '2030-01-02T00:00:00Z' },
  ],
  context: { percent: 21, tokens: 206000, window: 1000000 },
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
    hook('store.get', (_: never, e: never) => {
      const { key, isVersioned } = e as { key: string; isVersioned?: boolean }
      const value = memory.get(key)
      return isVersioned === true ? { value, version: value === undefined ? 0 : 1 } : { value }
    })
    hook('store.set', (_: never, e: never) => {
      memory.set((e as { key: string }).key, (e as { value: unknown }).value)
      return { value: 'ifVersion' in (e as object) ? { isSet: true, version: 1 } : undefined }
    })
  } else {
    hook('store.get', (_: never, e: never) => ((e as { isVersioned?: boolean }).isVersioned === true ? { value: undefined, version: 0 } : { value: undefined }))
    hook('store.set', () => ({ value: { isSet: true, version: 1 } }))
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
// ------------------------------------------------ the fixes after the full review
// A world with a clock that moves, a store like the real one, and the shared folder in memory.

type FakeFile = { text: string; version: number; mtimeMs: number }
type World = {
  clock: { now: () => number; advance: (ms: number) => Promise<void>; settle: () => Promise<void> }
  files: Map<string, FakeFile>
  spawned: string[]
  runs: string[]
  toasts: Array<string | undefined>
  gpu: { temp: number; isSilent: boolean }
  store: Map<string, { value: unknown; version: number }>
  beforeSet?: (key: string) => void
  put: (name: string, value: object) => void
  live: () => Record<string, unknown>
}
const START = Date.parse('2026-12-24T10:00:00')
const FOLDER = 'C:/data'

function world(on: never, options: { prefs?: object; days?: object; usage?: object; platform?: string; share?: boolean; noMain?: boolean; start?: number } = {}): World {
  const hook = on as (name: string, fn: (...a: never[]) => unknown) => void
  const clock = mock.clock(on, { now: options.start ?? START })
  // The store every open chat shares: a write that names an old version is refused.
  const store = new Map<string, { value: unknown; version: number }>()
  for (const key of ['prefs', 'days', 'usage'] as const) if (options[key] !== undefined) store.set(key, { value: options[key], version: 1 })
  hook('store.get', (_: never, e: never) => {
    const { key, isVersioned } = e as { key: string; isVersioned?: boolean }
    const held = store.get(key)
    return isVersioned === true ? { value: held?.value, version: held?.version ?? 0 } : { value: held?.value }
  })
  hook('store.set', (_: never, e: never) => {
    const { key, value, ifVersion } = e as { key: string; value: unknown; ifVersion?: number }
    w.beforeSet?.(key)
    const held = store.get(key)?.version ?? 0
    if (ifVersion !== undefined && ifVersion !== held) return { value: { isSet: false, version: held } }
    store.set(key, { value: JSON.parse(JSON.stringify(value)), version: held + 1 })
    return { value: ifVersion === undefined ? undefined : { isSet: true, version: held + 1 } }
  })
  const files = new Map<string, FakeFile>()
  let version = 0
  const w: World = {
    clock: clock as never,
    files,
    spawned: [],
    runs: [],
    toasts: [],
    gpu: { temp: 40, isSilent: false },
    store,
    put: (name, value) => {
      version += 1
      files.set(`${FOLDER}/${name}`, { text: JSON.stringify(value), version, mtimeMs: clock.now() })
    },
    live: () => JSON.parse(files.get(`${FOLDER}/live.json`)?.text ?? '{}') as Record<string, unknown>,
  }
  const pathOf = (e: never) => (e as { path: string }).path.replace(/\\/g, '/').replace(/^.*C:\/data/, FOLDER)
  hook('session.usage', () => ({ value: usage }))
  hook('session.cwd', () => ({ value: 'C:/work/project' }))
  hook('session.info', () => ({ value: { platform: options.platform ?? 'windows' } }))
  hook('command.register', () => ({ value: { command: 'gauge' } }))
  hook('agent.list', () => ({ value: [] }))
  hook('session.start', (_: never, e: never) => ({ cwd: (e as { cwd: string }).cwd }))
  hook('session.end', (_: never, e: never) => ({ sessionId: (e as { sessionId: string }).sessionId }))
  hook('prompt.submit', (_: never, e: never) => ({ text: (e as { text: string }).text }))
  hook('turn.start', (_: never, e: never) => ({ turnId: (e as { turnId: string }).turnId }))
  hook('turn.complete', () => ({ text: '' }))
  hook('tool.call', () => ({ result: {} }))
  hook('process.hookEnv', () => ({ value: options.share === false ? {} : { CLAUDE_PLUGIN_DATA: FOLDER } }))
  hook('ui.toast', (_: never, e: never) => {
    w.toasts.push((e as { text?: string }).text)
    return { value: undefined }
  })
  hook('process.run', (_: never, e: never) => {
    w.runs.push((e as { argv: string[] }).argv.join(' '))
    return { value: { exitCode: 1, stdout: '', stderr: '' } }
  })
  hook('fs.stat', (_: never, e: never) => {
    const file = files.get(pathOf(e))
    if (file === undefined) throw new Error('fs.stat failed: ENOENT')
    return { value: { kind: 'file', size: file.text.length, mtimeMs: file.mtimeMs, isLink: false, version: file.version } }
  })
  hook('fs.read', (_: never, e: never) => {
    const file = files.get(pathOf(e))
    if (file === undefined) throw new Error('fs.read failed: ENOENT')
    return { value: file.text }
  })
  hook('fs.write', (_: never, e: never) => {
    const { text, ifVersion } = e as { text: string; ifVersion?: number }
    const held = files.get(pathOf(e))?.version ?? 0
    if (ifVersion !== undefined && ifVersion !== held) return { value: { isSet: false, version: held } }
    version += 1
    files.set(pathOf(e), { text, version, mtimeMs: clock.now() })
    return { value: ifVersion === undefined ? undefined : { isSet: true, version } }
  })
  // The PC's readers: a line a second for as long as they are wanted.
  hook('process.spawn', async function* (_: never, e: never) {
    const argv = (e as { argv: string[] }).argv
    const script = argv.join(' ')
    const kind = argv[0] === 'nvidia-smi' ? 'gpu' : script.includes('GetSystemTimes') ? 'fast' : script.includes('GPU Engine') ? 'extra' : 'main'
    w.spawned.push(kind)
    if (kind === 'main' && options.noMain === true) return { value: { exitCode: 1 } } as never
    while (true) {
      const line =
        kind === 'gpu'
          ? `0, Test GPU, 12, ${w.gpu.temp}, 400, 8000, 50, 1500`
          : kind === 'fast'
            ? '{"cpu":9}'
            : kind === 'extra'
              ? '{"gpu":3,"cpu":[{"n":"app","v":5}],"mem":[],"disk":[],"npu":0,"gapps":[]}'
              : JSON.stringify({ cpu: 7, ramTotalMb: 32000, ramAvailMb: 12000, disks: [], nets: [{ name: 'lan', down: 600, up: 400 }] })
      if (!(kind === 'gpu' && w.gpu.isSilent)) yield { stream: 'stdout', text: `${line}\n` } as never
      await clock.sleep(1_000)
    }
  } as never)
  return w
}

const begin = async ($: never, w: World) => {
  await ($ as unknown as { session: { start: (e: object) => Promise<unknown> } }).session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await w.clock.settle()
}
const seconds = async (w: World, count: number) => {
  for (let i = 0; i < count; i += 1) await w.clock.advance(1_000)
}
const strip = async ($: never, find: object, surface = 'desktop') => {
  const ui = (await ($ as unknown as { ui: { mount: (t: object) => Promise<unknown> } }).ui.mount({ ...(ABOVE as object), surface })) as {
    findAll: (q: object) => Promise<Array<{ text?: string }>>
    unmount: () => Promise<void>
  }
  const found = await ui.findAll(find)
  await ui.unmount()
  return found.map(one => one.text ?? '')
}
const has = async ($: never, text: RegExp) => (await strip($, { type: 'Text', text })).length > 0
const say = async ($: never, args: string) =>
  JSON.stringify(await ($ as unknown as { command: { run: (e: object) => Promise<unknown> } }).command.run({ command: 'gauge', args }))
const beepRuns = (w: World) => w.runs.filter(one => one.includes('$times='))

test('one chat reads the PC and shares it; the first one starts one set of readers', async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  await seconds(w, 6)
  expect(w.spawned.filter(one => one === 'main').length).toBe(1)
  expect(w.spawned.filter(one => one === 'gpu').length).toBe(1)
  const live = w.live()
  expect(typeof live.owner).toBe('string')
  expect((live.core as { cpu: number }).cpu).toBe(7)
  expect(w.clock.now() - (live.at as number)).toBeLessThan(2_000)
})

test('while another chat reads the PC this one starts no reader, shows its readings, and takes over when it is gone', async ($, on) => {
  const w = world(on as never)
  const other = () =>
    w.put('live.json', {
      owner: 'another chat', at: w.clock.now(), core: { cpu: 41, ramTotalMb: 32000, ramAvailMb: 8000, disks: [], nets: [] }, coreAt: w.clock.now(),
      fastCpu: 41, fastAt: w.clock.now(), gpus: [{ index: 0, at: w.clock.now(), name: 'X', load: 33, tempC: 45 }], extra: {}, extraAt: w.clock.now(), extraEvery: 5,
      used: { today: 1, week: 1, month: 1 }, cpuHistory: [], gpuHistory: [], heat: null,
    })
  other()
  await begin($ as never, w)
  for (let i = 0; i < 5; i += 1) {
    other()
    await seconds(w, 1)
  }
  expect(w.spawned).toEqual([])
  expect(await has($ as never, /41%/), 'its CPU reading is shown').toBe(true)
  await seconds(w, 5)
  expect(w.spawned, 'not before its time is up').toEqual([])
  await seconds(w, 4)
  expect(w.spawned).toContain('main')
  expect(w.live().owner).not.toBe('another chat')
})

test('a reader whose place was taken stops, so two never read for long', async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  await seconds(w, 3)
  const count = w.spawned.length
  for (let i = 0; i < 40; i += 1) {
    w.put('live.json', { owner: 'another chat', at: w.clock.now(), core: { cpu: 55 }, coreAt: w.clock.now(), gpus: [], extraEvery: 5 })
    await seconds(w, 1)
  }
  expect(w.spawned.length, 'nothing is started again').toBe(count)
  expect(w.live().owner).toBe('another chat')
})

test('the hover list of busy apps is there within a second', async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  await seconds(w, 1)
  expect(w.spawned.filter(one => one === 'extra').length).toBe(1)
  const ui = await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)
  expect(await hasSvg(ui, /^Apps using the most CPU/)).toBe(true)
})

test('on macOS and Linux no reader is started, and the strip says why', async ($, on) => {
  const w = world(on as never, { platform: 'macos' })
  await begin($ as never, w)
  await seconds(w, 30)
  expect(w.spawned).toEqual([])
  expect(await has($ as never, /work on Windows only/)).toBe(true)
})

test('a run nobody sees starts no reader until the strip is drawn', async ($, on) => {
  const w = world(on as never)
  await $.session.start({ cwd: '/', surface: null, isInteractive: false })
  await seconds(w, 10)
  expect(w.spawned).toEqual([])
  await strip($ as never, { type: 'Text' })
  await seconds(w, 2)
  expect(w.spawned).toContain('main')
})

test('without the Windows counters the CPU and the graphics card still show and still alert', async ($, on) => {
  const w = world(on as never, { noMain: true })
  await begin($ as never, w)
  w.gpu.temp = 52
  await seconds(w, 4)
  expect(await has($ as never, /9%/)).toBe(true)
  expect(await has($ as never, /52°C/)).toBe(true)
  expect(w.toasts).toContain('GPU is 52°C')
})

test('an alert comes once for a step, also after the reader was silent for a while', async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  w.gpu.temp = 71
  await seconds(w, 5)
  expect(w.toasts.filter(one => one === 'GPU is 71°C').length).toBe(1)
  expect(beepRuns(w).length).toBe(1)
  w.gpu.isSilent = true
  await seconds(w, 20)
  w.gpu.isSilent = false
  await seconds(w, 15)
  expect(w.toasts.filter(one => one === 'GPU is 71°C').length).toBe(1)
  expect(beepRuns(w).length).toBe(1)
  // It cools and heats again: that is news.
  w.gpu.temp = 45
  await seconds(w, 12)
  w.gpu.temp = 71
  await seconds(w, 5)
  expect(beepRuns(w).length).toBe(2)
})

test('a chat that only follows shows the pop-up but leaves the beep to the one that reads', async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  for (let i = 0; i < 4; i += 1) {
    w.put('live.json', { owner: 'another chat', at: w.clock.now(), core: { cpu: 5 }, coreAt: w.clock.now(), gpus: [{ index: 0, at: w.clock.now(), name: 'X', load: 5, tempC: 63 }], extraEvery: 5 })
    await seconds(w, 1)
  }
  expect(w.toasts).toContain('GPU is 63°C')
  expect(beepRuns(w)).toEqual([])
})

test('the work timer runs with a model turn only, and a prompt typed meanwhile does not reset it', async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  await $.prompt.submit({ text: '/cost', command: { name: 'cost', args: '' }, wait: false } as never)
  await seconds(w, 3)
  expect(await has($ as never, /Working/)).toBe(false)
  await $.prompt.submit({ text: 'hello', wait: false } as never)
  await $.turn.start({ text: 'hello', turnId: 't1' } as never)
  await seconds(w, 5)
  await $.prompt.submit({ text: 'and this', wait: false, turnId: 't1' } as never)
  await $.turn.start({ text: 'x', turnId: 'helper', agentId: 'a1' } as never)
  await seconds(w, 2)
  expect(await has($ as never, /Working 7s/)).toBe(true)
  expect(await has($ as never, /2 prompts/)).toBe(true)
  await $.turn.complete({ answer: '', durationMs: 7000, isAborted: false, turnId: 't1', reason: 'answer' } as never)
  expect(await has($ as never, /Working/)).toBe(false)
  expect(await has($ as never, /Last turn 7s/)).toBe(true)
})

test("a helper agent's tools are not counted, and /clear starts the counts over", async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  await $.session.end({ reason: 'clear', sessionId: 's0', resume: { id: 's0' } } as never)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  expect(await has($ as never, /Most used: Bash 1/)).toBe(true)
  await $.turn.complete({ answer: '', durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer' } as never)
  expect(await has($ as never, /Recent/)).toBe(true)
  await $.session.end({ reason: 'clear', sessionId: 's', resume: { id: 's' } } as never)
  await w.clock.settle()
  expect(await has($ as never, /Most used/)).toBe(false)
  expect(await has($ as never, /Recent/)).toBe(false)
})

test('Recent shows the newest turns', async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  for (let i = 1; i <= 5; i += 1) await $.turn.complete({ answer: '', durationMs: i * 1000, isAborted: false, turnId: `t${i}`, reason: 'answer' } as never)
  const text = (await strip($ as never, { type: 'Text', text: /Recent/ })).join(' ')
  expect(text).toContain('5s')
  expect(text).not.toContain(' 1s')
})

test('every word of a command reads the same in capitals', async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  expect(await say($ as never, 'ON CLOCK')).toContain('clock is on')
  expect(await say($ as never, 'features')).toContain('  on   clock ')
  expect(await say($ as never, 'HIDE pc')).toContain('pc is hidden')
  expect(await say($ as never, 'WARN 60')).toContain('warn 60%')
  expect(await say($ as never, 'Alert CPU ON')).toContain('CPU: watched')
  expect(await say($ as never, 'temps 90 60')).toContain('must not be above')
  expect(await say($ as never, 'temps 60 90')).toContain('60°C and 90°C')
  for (const word of ['card', 'barsmooth', 'barthick', 'surface', 'btnbox', 'btnbold', 'pcbar', 'heavyline', 'preset default']) {
    expect(await say($ as never, 'help'), word).toContain(word)
  }
})

test('the step buttons never make a step vanish, and the two hot levels keep their order', async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  await say($ as never, 'alert cpu steps 50:1 55:2 120:3')
  await say($ as never, 'temps 80 85')
  const ui = (await $.ui.mount({ plugin: 'husnexa-claude-pc-gauge', component: 'Pane', requestId: 'gauge-settings', surface: 'desktop', props: {} } as never)) as never as {
    press: (q: object) => Promise<unknown>
    unmount: () => Promise<void>
  }
  await ui.press({ key: 'al-at-plus-cpu-0' })
  await w.clock.settle()
  expect(await say($ as never, 'alert cpu')).toContain('55% = 2 beeps, 60% = 1 beep, 120% = 3 beeps')
  await ui.press({ key: 'al-add-cpu' })
  await w.clock.settle()
  expect(await say($ as never, 'alert cpu')).toContain('119% = 2 beeps, 120% = 3 beeps')
  await ui.press({ key: 'tempWarn-plus' })
  await ui.press({ key: 'tempWarn-plus' })
  await w.clock.settle()
  await ui.unmount()
  expect(await strip($ as never, { type: 'Text', text: /never/ })).toEqual([])
  expect(await say($ as never, 'temps 90 91')).toContain('90°C and 91°C')
})

test('a setting saved by another chat is kept, and shows here too', async ($, on) => {
  const w = world(on as never)
  await begin($ as never, w)
  await say($ as never, 'theme forest')
  const stored = () => w.store.get('prefs')?.value as { theme: string; warn: number; features: Record<string, boolean> }
  const others = (change: object) => {
    const held = w.store.get('prefs')
    w.store.set('prefs', { value: { ...stored(), ...change }, version: (held?.version ?? 0) + 1 })
  }
  // Another chat saves in the very moment this one does.
  w.beforeSet = key => {
    if (key !== 'prefs') return
    w.beforeSet = undefined
    others({ warn: 61, features: { ...stored().features, clock: true } })
  }
  await say($ as never, 'on battery')
  expect(stored().warn).toBe(61)
  expect(stored().theme).toBe('forest')
  expect(stored().features.clock).toBe(true)
  expect(stored().features.battery).toBe(true)
  others({ warn: 62 })
  await seconds(w, 6)
  expect(await say($ as never, 'features')).toContain('  on   clock ')
  await say($ as never, 'off battery')
  expect(stored().warn, 'their newer value stays').toBe(62)
})

test('two chats add to the same day', async ($, on) => {
  const w = world(on as never, { days: { '2026-12-24': { turns: 4, tokens: 1000, usd: 0.5 } } })
  await begin($ as never, w)
  w.beforeSet = key => {
    if (key !== 'days') return
    w.beforeSet = undefined
    w.store.set('days', { value: { '2026-12-24': { turns: 5, tokens: 2000, usd: 1 } }, version: 9 })
  }
  await $.turn.complete({ answer: '', durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer' } as never)
  await w.clock.settle()
  expect((w.store.get('days')?.value as Record<string, { turns: number }>)['2026-12-24']?.turns).toBe(6)
})

test('data used is counted once a second and kept', async ($, on) => {
  const w = world(on as never, { usage: { '2026-12-24': 5000, broken: 1 } })
  await begin($ as never, w)
  await seconds(w, 40)
  const kept = w.store.get('usage')?.value as Record<string, number>
  const added = (kept['2026-12-24'] ?? 0) - 5000
  expect(added).toBeGreaterThan(20_000)
  expect(added).toBeLessThan(45_000)
})

test('smooth bars can be off on the Card, and an old Card look keeps its drawn bars', async ($, on) => {
  const w = world(on as never, { prefs: { layout: 'card', version: 8, barSmooth: 'off', features: {} } })
  await begin($ as never, w)
  const drawn = async () => {
    const ui = await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)
    const found = await hasSvg(ui, /^Context \d+%/)
    await (ui as never as { unmount: () => Promise<void> }).unmount()
    return found
  }
  expect(await drawn()).toBe(true)
  await say($ as never, 'barsmooth off')
  expect(await drawn()).toBe(false)
  await say($ as never, 'layout rows')
  await say($ as never, 'layout card')
  expect(await drawn(), 'choosing the Card draws them again').toBe(true)
})

test('old settings from before version 8 come over whole: the first beep and its steps agree', async ($, on) => {
  const w = world(on as never, { prefs: { layout: 'rows', version: 7, tempWarn: 75, beepFrom: 70, speedMs: 'x', warn: 900 } })
  await begin($ as never, w)
  expect(await say($ as never, 'alert temp')).toContain('50°C = 1 beep')
})

test('every layout shows one Compact button, the most used tools and today', async ($, on) => {
  const w = world(on as never, { days: { '2026-12-24': { turns: 4, tokens: 1000, usd: 0.5 }, broken: 'x' } })
  await begin($ as never, w)
  await $.session.end({ reason: 'clear', sessionId: 's0', resume: { id: 's0' } } as never)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  for (const layout of ['card', 'rows', 'classic', 'original', 'lines', 'bars']) {
    await say($ as never, `layout ${layout}`)
    expect((await strip($ as never, { type: 'Button', key: 'view' })).length, `${layout} view`).toBe(1)
    expect(await has($ as never, /Bash 1/), `${layout} tools`).toBe(true)
    if (layout !== 'lines') expect(await has($ as never, /4 turns/), `${layout} today`).toBe(true)
  }
})

test('Today starts over at midnight by itself', async ($, on) => {
  const w = world(on as never, { days: { '2026-12-24': { turns: 4, tokens: 1000, usd: 0.5 } }, start: Date.parse('2026-12-24T23:59:50') })
  await begin($ as never, w)
  expect(await has($ as never, /4 turns/)).toBe(true)
  await seconds(w, 16)
  expect(await has($ as never, /4 turns/)).toBe(false)
})

const overheat = async ($: never, w: World, action: string) => {
  await begin($, w)
  await say($, `overheat ${action}`)
  await say($, 'overheattemp 90')
  w.gpu.temp = 95
}
const acted = (w: World) => w.runs.filter(one => /SetSuspendState|shutdown/.test(one))

test('the overheat action warns for a full minute, and sleep really means sleep', async ($, on) => {
  const w = world(on as never)
  await overheat($ as never, w, 'sleep')
  await seconds(w, 65)
  expect(acted(w)).toEqual([])
  expect(w.toasts.filter(one => one?.startsWith('Overheat at 95°C') === true).length).toBeGreaterThan(4)
  await seconds(w, 12)
  expect(acted(w).length).toBe(1)
  expect(acted(w)[0]).toContain("SetSuspendState('Suspend'")
})

test('the overheat action can be cancelled, and by the card cooling down', async ($, on) => {
  const w = world(on as never)
  await overheat($ as never, w, 'shutdown')
  await seconds(w, 20)
  w.gpu.temp = 60
  await seconds(w, 4)
  expect(w.toasts.some(one => one?.includes('cooled down') === true)).toBe(true)
  w.gpu.temp = 95
  await seconds(w, 14)
  expect(await say($ as never, 'overheat cancel')).toContain('cancelled')
  await seconds(w, 62)
  expect(acted(w)).toEqual([])
})

test('the overheat action can be cancelled from another chat', async ($, on) => {
  const w = world(on as never)
  await overheat($ as never, w, 'shutdown')
  await seconds(w, 14)
  expect((w.live().heat as { action?: string } | null)?.action, 'other chats see the countdown').toBe('shutdown')
  w.put('cancel.json', { at: w.clock.now() })
  await seconds(w, 65)
  expect(acted(w)).toEqual([])
})
