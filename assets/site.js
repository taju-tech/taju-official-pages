(() => {
  const header = document.querySelector('.site-header')
  const menu = document.querySelector('.mobile-nav')
  const summary = menu.querySelector('summary')
  const updateHeader = () => header.classList.toggle('scrolled', window.scrollY > 12)
  updateHeader()
  window.addEventListener('scroll', updateHeader, {passive:true})
  menu.addEventListener('toggle', () => header.classList.toggle('expanded', menu.open))
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false
      summary.focus()
    }
  })
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false
  })
  document.addEventListener('focusin', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false
  })
  window.matchMedia('(min-width: 861px)').addEventListener('change', event => {
    if (event.matches) menu.open = false
  })

  function fallbackCopy(text) {
    const field = document.createElement('textarea')
    field.value = text
    field.setAttribute('readonly', '')
    field.style.cssText = 'position:fixed;left:-10000px;top:0;opacity:0'
    const active = document.activeElement
    document.body.append(field)
    field.focus()
    field.select()
    field.setSelectionRange(0, text.length)
    try {
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      field.remove()
      active?.focus({preventScroll:true})
    }
  }
  document.querySelectorAll('[data-copy]').forEach(button => {
    button.hidden = false
    const feedback = button.parentElement.querySelector('[role=status]')
    let timer
    button.addEventListener('click', async () => {
      const address = button.dataset.copy
      let ok = false
      try {
        await navigator.clipboard.writeText(address)
        ok = true
      } catch {
        ok = fallbackCopy(address)
      }
      clearTimeout(timer)
      button.classList.toggle('copied', ok)
      feedback.textContent = ok ? '邮箱已复制' : '请长按或选中邮箱地址，手动复制'
      if (!ok) {
        const link = button.closest('.address, .mailbox')?.querySelector('a[href^="mailto:"]')
        if (link) {
          const selected = document.createRange()
          selected.selectNodeContents(link)
          const selection = window.getSelection()
          selection.removeAllRanges()
          selection.addRange(selected)
        }
      }
      timer = setTimeout(() => {
        button.classList.remove('copied')
        feedback.textContent = ''
      }, ok ? 2350 : 5600)
    })
  })

  const topics = document.querySelector('.topic-selection fieldset')
  if (topics) {
    const controls = Array.from(topics.querySelectorAll('input[name=topic]'))
    const direction = new URLSearchParams(location.search).get('mesh')
    const setSubject = (input, syncUrl=false) => {
      input.checked = true
      const validMesh = ['M','E','S','H','ME','MS','MH','ES','EH','SH']
      const custom = input.value === 'research' && validMesh.includes(direction)
      const subject = custom ? input.dataset.subject+'｜MESH '+direction.split('').join(' + ') : input.dataset.subject
      document.querySelector('[data-subject-display]').textContent = subject
      document.querySelector('[data-hint-display]').textContent = input.dataset.hint
      const mail = input.dataset.mail.split('?')[0]+'?subject='+encodeURIComponent(subject)
      document.querySelectorAll('.compose, .mail-address').forEach(link => link.href = mail)
      if (syncUrl) {
        const url = new URL(location.href)
        if (input.value === 'general') url.searchParams.delete('topic')
        else url.searchParams.set('topic', input.value)
        if (custom) url.searchParams.set('mesh',direction)
        else url.searchParams.delete('mesh')
        history.replaceState(null, '', url)
      }
    }
    const readSubject = () => {
      const current = new URLSearchParams(location.search).get('topic')
      setSubject(controls.find(input => input.value === current) || controls[0])
    }
    topics.hidden = false
    readSubject()
    window.addEventListener('pageshow',readSubject)
    controls.forEach(input => input.addEventListener('change', () => setSubject(input, true)))
  }

  const anchorLinks = Array.from(document.querySelectorAll('.subnav a'))
  if (anchorLinks.length) {
    const sections = anchorLinks.map(a => document.getElementById(a.hash.slice(1)))
    function markSection() {
      let active = 0
      sections.forEach((section,i) => {
        if (section.getBoundingClientRect().top < window.innerHeight*.4) active = i
      })
      anchorLinks.forEach((link,i) => {
        if (active === i) link.setAttribute('aria-current','location')
        else link.removeAttribute('aria-current')
      })
    }
    markSection()
    window.addEventListener('scroll', markSection, {passive:true})
    window.addEventListener('resize', markSection, {passive:true})
  }
})()
;(() => {
  const graph = document.querySelector('.mesh-graph')
  if (!graph) return
  const nodes = Array.from(graph.querySelectorAll('[data-node]'))
  const wires = graph.querySelectorAll('[data-wire]')
  const descriptions = document.querySelectorAll('[data-result]')
  const hint = document.getElementById('mesh-instruction')
  hint.hidden = false
  function render(active, syncUrl = true) {
    let key = ''
    for (const node of nodes) {
      const selected = active.has(node.dataset.node)
      node.setAttribute('aria-pressed', String(selected))
      if (selected) key += node.dataset.node
    }
    for (const wire of wires) wire.classList.toggle('active', wire.dataset.wire === key)
    for (const info of descriptions) info.hidden = info.dataset.result !== (key || 'all')
    hint.textContent = key.length === 2 ? '点选一个节点了解方向，选两个查看交叉研究' :
      key.length === 1 ? '再选一个节点，查看两个方向的交叉研究' : '选择一个节点，了解对应的研究方向'
    const contact = new URL('/contact/?topic=research',location.origin)
    if (key) contact.searchParams.set('mesh',key)
    document.querySelector('.mesh-hero .actions a').href = contact.pathname+contact.search
    if (syncUrl) {
      const url = new URL(location.href)
      url.searchParams.set('mesh',key || 'all')
      history.replaceState(null, '', url)
    }
  }
  // From a pair the next click starts a fresh selection, even on a lit endpoint.
  function select(letter) {
    const active = new Set(nodes.filter(n=>n.getAttribute('aria-pressed')==='true').map(n=>n.dataset.node))
    if (active.size === 2) active.clear()
    if (active.has(letter)) active.delete(letter)
    else active.add(letter)
    render(active)
  }
  const initial = new URLSearchParams(location.search).get('mesh')
  const known = Array.from(descriptions).some(p => p.dataset.result === initial)
  render(new Set(known ? (initial === 'all' ? '' : initial) : 'ES'), false)
  nodes.forEach(node => {
    node.disabled = false
    node.addEventListener('click', () => select(node.dataset.node))
  })
})()
