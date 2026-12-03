import type { EngineInterface, Register } from 'claude-code'

// The built-in browser's JavaScript tool, as a desktop session and as a
// cloud session linked to the desktop app name it.
const TARGETS: ReadonlyArray<readonly [string, string]> = [
  ['Claude_Browser', 'javascript_tool'],
  ['remote-devices', 'Claude_Browser__javascript_tool'],
]
const POLL_MS = 2500
const TAKE = `(() => {
  if (!document.getElementById('__yf_draw__')) return '@@"closed"@@'
  const o = window.__yfDrawOutbox
  if (!o || o.taken) return '@@null@@'
  o.taken = 1
  return '@@' + JSON.stringify(o) + '@@'
})()`

type Outbox = {
  url: string
  title: string
  message: string
  notes: string[]
  marks: number
}

let target: readonly [string, string] | undefined

async function run($: EngineInterface, code: string): Promise<unknown> {
  for (const t of target ? [target] : TARGETS) {
    try {
      const r = await $.mcp.call(t[0], t[1], { action: 'javascript_exec', text: code })
      if (r.isError) continue
      target = t
      const text = r.content.map(c => ('text' in c ? String(c.text) : '')).join('\n')
      const m = /@@([\s\S]*?)@@/.exec(text)
      return m && m[1] !== undefined ? (JSON.parse(m[1]) as unknown) : text
    } catch {
      // try the next spelling
    }
  }
  return undefined
}

export const register: Register = on => {
  let isArmed = false
  let isBusy = false
  let failures = 0
  let pending: Outbox | undefined

  // What the chat box gets: a short line naming the page and its notes, for
  // the person to finish in their own words, and a hidden note telling
  // Claude how to look at the marks.
  const summary = (o: Outbox) => {
    const notes = o.notes.length ? `，筆記：${o.notes.map(n => `「${n}」`).join('、')}` : ''
    return `〔畫記：${o.title || o.url}，${o.marks} 筆圈畫${notes}〕 `
  }
  const howTo = (o: Outbox) =>
    `（畫記工具的說明：她在內建瀏覽器的 ${o.url} 上畫了記號。請用內建瀏覽器截圖看她的畫記；截圖前執行 document.querySelector('#__yf_draw__ > div:last-child').style.visibility='hidden'，截完改回 ''。）`

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'draw',
      description: '在內建瀏覽器目前的頁面開啟畫記工具（畫完按 ✈️ 傳給 Claude）',
    })

    $.clock.every(POLL_MS, async () => {
      if (!isArmed || isBusy) return
      isBusy = true
      try {
        const got = await run($, TAKE)
        if (got === undefined) {
          failures += 1
          if (failures >= 4) isArmed = false
          return
        }
        failures = 0
        if (got === 'closed') {
          isArmed = false
          $.ui.status(undefined)
          return
        }
        if (got && typeof got === 'object') {
          const o = got as Outbox
          if (o.message) {
            // A comment sent with ↑ goes straight to Claude, as a typed message would.
            $.ui.toast('留言已送給 Claude')
            await $.prompt.submit({ text: `${o.message}\n\n${summary(o)}\n${howTo(o)}`, asUser: true })
            return
          }
          pending = o
          const filled = await $.prompt.fill({ text: summary(o), mode: 'append' })
          if (!filled.isFilled) {
            pending = undefined
            await $.prompt.submit({ text: `${summary(o)}\n${howTo(o)}` })
          } else {
            $.ui.toast('畫記已放進對話框，打字後按 Enter 送出')
          }
        }
      } finally {
        isBusy = false
      }
    })

    // After a reload, pick up a tool that is already open.
    void run($, `'@@' + JSON.stringify(!!document.getElementById('__yf_draw__')) + '@@'`).then(open => {
      if (open === true) isArmed = true
    })

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    const o = pending
    if (o && typeof e.text === 'string' && e.text.includes('〔畫記：')) {
      pending = undefined
      return next({ ...e, text: `${e.text}\n\n${howTo(o)}` })
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  // Claude opening the tool itself (the web-annotate skill) arms the watch too.
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    const input = e as unknown as { text?: unknown }
    if (
      /Claude_Browser__javascript_tool$/.test(e.tool) &&
      typeof input.text === 'string' &&
      input.text.includes('__yfDrawViaClaude')
    ) {
      isArmed = true
      failures = 0
      $.ui.status('畫記：等你按 ✈️')
    }
    return ran
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'draw' }, async $ => {
    const code = await $.fs.read(`${$.plugin.root}/assets/draw.js`)
    const src = typeof code === 'string' ? code : ''
    const got = await run(
      $,
      `window.__yfDrawViaClaude = true;
       if (!document.getElementById('__yf_draw__')) (0, eval)(${JSON.stringify(src)});
       '@@' + JSON.stringify(!!document.getElementById('__yf_draw__')) + '@@'`,
    )
    if (got !== true) {
      return { text: '沒辦法在內建瀏覽器開啟畫記：請先打開 Claude 的內建瀏覽器並進入要畫的網頁。' }
    }
    isArmed = true
    failures = 0
    $.ui.status('畫記：等你按 ✈️')
    return { text: '畫記工具已開在內建瀏覽器。畫完按工具列的 ✈️ 傳給 Claude。' }
  })
}
