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
  plugin: 'husnexa-pc-gauge',
  component: 'AbovePrompt',
  props: { hasSurvey: false, view: {} },
} as never

const HINT = {
  plugin: 'husnexa-pc-gauge',
  component: 'PromptHint',
  props: { isDraft: false, isWorking: false, hint: '? for shortcuts' },
} as never

function stand($: never, on: never) {
  const hook = on as (name: string, fn: (...a: never[]) => unknown) => void
  hook('session.usage', () => ({ value: usage }))
  hook('session.cwd', () => ({ value: 'C:/work/project' }))
  hook('command.register', () => ({ value: { command: 'gauge' } }))
  hook('ui.open', () => ({ value: { isPlaced: true } }))
  hook('clock.now', () => ({ value: 1_000_000 }))
  hook('clock.every', () => ({ value: { id: 1 } }))
  hook('session.start', (_: never, e: never) => ({ cwd: (e as { cwd: string }).cwd }))
  hook('process.run', () => ({ value: { exitCode: 1, stdout: '', stderr: '' } }))
  hook('process.hookEnv', () => ({ value: {} }))
  hook('store.get', () => ({ value: undefined }))
  hook('store.set', () => ({ value: undefined }))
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
    plugin: 'husnexa-pc-gauge',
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
    plugin: 'husnexa-pc-gauge',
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
  await $.ui.press({ plugin: 'husnexa-pc-gauge', key: 'view' } as never)
  await line.unmount()

  const full = (await $.ui.mount({
    plugin: 'husnexa-pc-gauge',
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
    plugin: 'husnexa-pc-gauge',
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
      plugin: 'husnexa-pc-gauge',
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
    plugin: 'husnexa-pc-gauge',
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
test('the smooth drawn bar is an option: off by default, a drawn Svg bar once on', async ($, on) => {
  stand($ as never, on as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  type Mounted = {
    find: (q: object) => Promise<{ props?: { alt?: string; source?: string } } | undefined>
    unmount: () => Promise<void>
  }
  const draw = async () => (await $.ui.mount({ ...(ABOVE as object), surface: 'desktop' } as never)) as never as Mounted
  const hasBar = async () => {
    const ui = await draw()
    const one = await ui.find({ type: 'Svg', alt: /^Context \d+%/ } as never)
    await ui.unmount()
    return one !== undefined
  }
  expect(await hasBar()).toBe(false)
  expect(JSON.stringify(await $.command.run({ command: 'gauge', args: 'barsmooth wide' } as never))).toContain('Use:')
  expect(JSON.stringify(await $.command.run({ command: 'gauge', args: 'barsmooth medium' } as never))).toContain('medium')
  expect(await hasBar()).toBe(true)
  expect(JSON.stringify(await $.command.run({ command: 'gauge', args: 'preset default' } as never))).toContain('first look')
  expect(await hasBar()).toBe(false)
})