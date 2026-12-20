import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase, brl, menorPreco, statusHorario, fmtHora, DIAS, type Produto, type Config } from './supabase'
import './loja.css'
import './natal.css'
import { TRENO, LUZES, LACO, ESTRELA } from './natalArte'

type ItemSacola = { k: string; id: string; v: number; f: string | null; q: number }
type Escolha = { p: Produto; v: number | null; f: string | null; q: number }

// Animações de Natal (neve, trenó, pisca-pisca e abertura) nos dois catálogos. Depois do Natal, troque pra false.
const ANIMACAO_NATAL = true
const CHAVE_SACOLA = 'noemi_sacola_v1'
const ESTRELAS: [number, number, number][] = [[14, 18, 0], [82, 22, .6], [24, 74, 1.1], [76, 68, .3], [50, 12, 1.6], [8, 46, .9], [92, 50, 1.3], [62, 86, .4]]
const ESCURO = '#3B1D11'
const CLARO = '#FFF6EC'

function lerSacola(): ItemSacola[] {
  try { return JSON.parse(localStorage.getItem(CHAVE_SACOLA) || '[]') } catch { return [] }
}

export default function Loja({ natal = false }: { natal?: boolean }) {
  const festa = natal || ANIMACAO_NATAL
  const [produtos, setProdutos] = useState<Produto[] | null>(null)
  const [config, setConfig] = useState<Config | null>(null)
  const [erro, setErro] = useState(false)
  const [idx, setIdx] = useState(0)
  const [parado, setParado] = useState(false)
  const [filtro, setFiltro] = useState<'' | 'pudim' | 'bolo' | 'biscoito'>('')
  const [sacola, setSacola] = useState<ItemSacola[]>(lerSacola)
  const [escolha, setEscolha] = useState<Escolha | null>(null)
  const [verSacola, setVerSacola] = useState(false)
  const [modo, setModo] = useState<'Vou buscar' | 'Quero entrega'>('Vou buscar')
  const [form, setForm] = useState({ nm: '', dt: '', ad: '', ob: '' })
  const [erroNome, setErroNome] = useState(false)
  const [toast, setToast] = useState('')
  const [solido, setSolido] = useState(false)
  const [pulo, setPulo] = useState(0)
  const [intro, setIntro] = useState(true)

  const trilho = useRef<HTMLDivElement>(null)
  const bolsa = useRef<HTMLButtonElement>(null)
  const fotoFicha = useRef<HTMLImageElement>(null)
  const fichaRef = useRef<HTMLDivElement>(null)
  const sacolaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    Promise.all([
      supabase.from('produtos').select('*').eq('ativo', true).order('ordem'),
      supabase.from('config').select('*').eq('id', 1).single()
    ]).then(([a, b]) => {
      if (a.error || b.error) { setErro(true); return }
      const lista = (a.data as Produto[]).map(p => ({ ...p, tamanhos: (p.tamanhos || []).map(t => ({ ...t, preco: Number(t.preco) })) }))
      setProdutos(lista)
      setConfig(b.data as Config)
      // remove da sacola itens que não existem mais
      setSacola(s => s.filter(i => { const p = lista.find(x => x.id === i.id); return p && p.tamanhos[i.v] }))
    })
    const t = setTimeout(() => setIntro(false), 2700)
    return () => clearTimeout(t)
  }, [])

  const vitrine = useMemo(() => {
    const v = (produtos || []).filter(p => p.destaque && p.recortada && p.foto_url)
    // no catálogo de Natal, os doces de Natal aparecem primeiro na vitrine
    return natal ? [...v.filter(p => p.natal), ...v.filter(p => !p.natal)] : v
  }, [produtos, natal])
  const ceia = useMemo(() => (produtos || []).filter(p => p.natal && p.foto_url), [produtos])
  const grade = useMemo(() => (produtos || []).filter(p => p.recortada && p.foto_url), [produtos])
  const lista = useMemo(() => (produtos || []).filter(p => !p.recortada || !p.foto_url), [produtos])
  const porId = (id: string) => produtos?.find(p => p.id === id)

  // salva sacola
  useEffect(() => { try { localStorage.setItem(CHAVE_SACOLA, JSON.stringify(sacola)) } catch { /* sem armazenamento */ } }, [sacola])
  const total = sacola.reduce((s, i) => { const p = porId(i.id); return s + (p ? p.tamanhos[i.v].preco * i.q : 0) }, 0)

  // vitrine: parallax e slide ativo
  useEffect(() => {
    const el = trilho.current
    if (!el || !vitrine.length) return
    let raf = 0
    const aoRolar = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const w = el.clientWidth, x = el.scrollLeft
        ;[...el.children].forEach((s, j) => {
          const o = (j * w - x) / w
          const palavra = s.querySelector<HTMLElement>('.word')
          const img = s.querySelector<HTMLElement>('.stage img')
          if (palavra) palavra.style.transform = `translateX(${o * 55}%)`
          if (img) { img.style.translate = `${o * -18}% 0`; img.style.rotate = `${o * 14}deg` }
        })
        setIdx(Math.min(vitrine.length - 1, Math.max(0, Math.round(x / w))))
      })
    }
    const parar = () => setParado(true)
    el.addEventListener('scroll', aoRolar, { passive: true })
    ;['touchstart', 'pointerdown', 'wheel'].forEach(e => el.addEventListener(e, parar, { passive: true }))
    return () => {
      el.removeEventListener('scroll', aoRolar)
      ;['touchstart', 'pointerdown', 'wheel'].forEach(e => el.removeEventListener(e, parar))
    }
  }, [vitrine])

  const irPara = (i: number) => { const el = trilho.current; if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' }) }
  const passo = (d: number) => irPara((idx + d + vitrine.length) % vitrine.length)

  // autoplay
  useEffect(() => {
    if (parado || intro || !vitrine.length || escolha || verSacola) return
    const t = setTimeout(() => { if (!document.hidden && scrollY < 200) passo(1) }, 5200)
    return () => clearTimeout(t)
  })

  // cabeçalho sólido e cor
  useEffect(() => {
    const f = () => setSolido(scrollY > innerHeight * 0.7)
    addEventListener('scroll', f, { passive: true })
    return () => removeEventListener('scroll', f)
  }, [])
  const atual = vitrine[idx]
  useEffect(() => {
    const m = document.querySelector('meta[name=theme-color]')
    if (m && atual) m.setAttribute('content', solido ? '#2A130B' : atual.cor_fundo)
  }, [atual, solido])

  // trava a rolagem com ficha aberta
  const aberto = !!escolha || verSacola
  useEffect(() => {
    document.body.style.overflow = aberto ? 'hidden' : ''
    if (aberto) setParado(true)
  }, [aberto])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fechar()
      if (!aberto && e.key === 'ArrowRight') passo(1)
      if (!aberto && e.key === 'ArrowLeft') passo(-1)
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })

  function avisar(m: string) { setToast(m); setTimeout(() => setToast(''), 1500) }
  function fechar() { setEscolha(null); setVerSacola(false) }
  function abrir(p: Produto) {
    setVerSacola(false)
    setEscolha({ p, v: p.tamanhos.length === 1 ? 0 : null, f: p.sabores.length ? null : '-', q: 1 })
    requestAnimationFrame(() => fichaRef.current?.scrollTo(0, 0))
  }
  function abrirSacola() { setEscolha(null); setVerSacola(true); requestAnimationFrame(() => sacolaRef.current?.scrollTo(0, 0)) }

  function voar() {
    const src = fotoFicha.current, alvo = bolsa.current
    if (!src || !alvo || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const a = src.getBoundingClientRect(), b = alvo.getBoundingClientRect()
    const c = src.cloneNode() as HTMLImageElement
    c.className = 'fly'
    Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', animation: 'none' })
    document.body.appendChild(c)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      c.style.transform = `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(.08) rotate(30deg)`
      c.style.opacity = '.6'
    }))
    setTimeout(() => { c.remove(); setPulo(x => x + 1) }, 760)
  }

  function adicionar() {
    if (!escolha || escolha.v === null || escolha.f === null) return
    voar()
    const { p, v, f, q } = escolha
    const sabor = f === '-' ? null : f
    const k = `${p.id}|${v}|${sabor ?? ''}`
    setSacola(s => {
      const e = s.find(i => i.k === k)
      return e ? s.map(i => i === e ? { ...i, q: i.q + q } : i) : [...s, { k, id: p.id, v, f: sabor, q }]
    })
    setTimeout(() => setEscolha(null), 120)
    avisar('Adicionado à sacola')
  }

  function mudarQtd(k: string, d: number) {
    setSacola(s => s.map(i => i.k === k ? { ...i, q: i.q + d } : i).filter(i => i.q > 0))
  }

  function enviar() {
    if (!config) return
    if (!form.nm.trim()) { setErroNome(true); document.getElementById('nm')?.focus(); return }
    const itens = sacola.map(i => {
      const p = porId(i.id)!
      return { produto: p.nome, tamanho: p.tamanhos[i.v].nome, sabor: i.f, qtd: i.q, preco: p.tamanhos[i.v].preco * i.q, foto: p.foto_url ? new URL(p.foto_url, location.origin).href : null }
    })
    let t = 'Oi, Noemi! Quero fazer um pedido:\n\n'
    itens.forEach(i => { t += `${i.qtd}x ${i.produto} (${i.tamanho}${i.sabor ? ', ' + i.sabor : ''}): ${brl(i.preco)}\n${i.foto ? `Foto: ${i.foto}\n` : ''}\n` })
    t += `\n*Total: ${brl(total)}*\n\nNome: ${form.nm.trim()}\n${modo}`
    if (form.dt.trim()) t += `\nPra quando: ${form.dt.trim()}`
    if (modo === 'Quero entrega' && form.ad.trim()) t += `\nEndereço: ${form.ad.trim()}`
    if (form.ob.trim()) t += `\nObservação: ${form.ob.trim()}`
    // registra o pedido no painel (sem esperar, pra não travar o WhatsApp)
    supabase.from('pedidos').insert({
      nome: form.nm.trim().slice(0, 120),
      entrega: modo === 'Quero entrega',
      endereco: modo === 'Quero entrega' ? form.ad.trim() || null : null,
      quando: form.dt.trim() || null,
      observacao: form.ob.trim() || null,
      itens: itens.map(({ foto: _f, ...resto }) => resto), total
    }).then(() => {})
    window.open(`https://wa.me/${config.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(t)}`, '_blank')
  }

  if (erro) return <div className="loading">Não deu pra carregar o cardápio. Confira a internet e tente de novo.</div>

  const hr = config ? statusHorario(config.horarios) : null
  const visiveis = grade.filter(p => !filtro || p.tipo === filtro)
  const fg = solido ? CLARO : atual?.cor_texto || CLARO
  const horariosTexto = config ? resumoHorarios(config.horarios) : ''

  return (
    <>
      {intro && (
        <div className={'intro' + (festa ? ' natal' : '')} aria-hidden="true">
          {festa && <Neve />}
          {festa && <div className="sleigh-intro" dangerouslySetInnerHTML={{ __html: TRENO }} />}
          {festa && <div className="stars">{ESTRELAS.map(([x, y, d], i) => <i key={i} style={{ left: x + '%', top: y + '%', animationDelay: d + 's' }} />)}</div>}
          <div><img src="/logo.webp" alt="" /><div>Noemi Pereira<small>Doceria</small>{festa && <span className="fn">Feliz Natal</span>}</div></div>
        </div>
      )}

      <header className={'top' + (solido ? ' solid' : '')} style={{ ['--fg' as string]: fg }}>
        <a className="brand" href="#"><img src="/logo.webp" alt="" /><span>Noemi Pereira<small>Doceria</small></span></a>
        <button key={pulo} ref={bolsa} className={'bag' + (pulo ? ' bump' : '')} onClick={abrirSacola} aria-label="Abrir sacola">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 7h12l-1 13H7L6 7z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
          <span>{sacola.length ? brl(total) : 'Sacola'}</span>
        </button>
      </header>

      {vitrine.length > 0 && (
        <section className="show" aria-label="Destaques" style={{ ['--fg' as string]: atual?.cor_texto }}>
          <div className="track" ref={trilho}>
            {vitrine.map((p, i) => (
              <article key={p.id} className={'slide' + (i === idx ? ' on' : '')} style={{ ['--bg' as string]: p.cor_fundo, ['--fg' as string]: p.cor_texto }}>
                <div className="word">{p.palavra}</div>
                <div className="stage"><img src={p.foto_url!} alt={p.nome} /></div>
                <div className="info">
                  <div className="kick">{p.chamada}</div>
                  <h2>{p.nome}</h2>
                  <p>{p.descricao}</p>
                  <div className="row">
                    <div className="price"><small>a partir de</small>{brl(menorPreco(p))}</div>
                    <button className="cta" onClick={() => abrir(p)}>Quero esse</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <div className="nav">
            <div className={'dots' + (parado ? ' stop' : '')}>
              {vitrine.map((p, i) => <button key={p.id + idx} className={i === idx ? 'on' : ''} aria-label={p.nome} onClick={() => { setParado(true); irPara(i) }} />)}
            </div>
            <div className="arrows">
              <button onClick={() => { setParado(true); passo(-1) }} aria-label="Anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M15 5l-7 7 7 7" /></svg></button>
              <button onClick={() => { setParado(true); passo(1) }} aria-label="Próximo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M9 5l7 7-7 7" /></svg></button>
            </div>
          </div>
        </section>
      )}

      <section className="menu" id="cardapio" style={!vitrine.length ? { paddingTop: 100 } : undefined}>
        {festa && <div className="lights" aria-hidden="true" dangerouslySetInnerHTML={{ __html: LUZES }} />}
        <div className="wrap">
          <h3>Cardápio</h3>
          <p className="lead">Tudo feito pela Noemi, sob encomenda. Escolha, monte sua sacola e mande pelo WhatsApp.</p>
          {hr && <div className={'hours' + (hr.aberto ? ' open' : '')}><i></i><span>{hr.texto}</span></div>}

          {natal && <>
            <div className="xmas">
              <span dangerouslySetInnerHTML={{ __html: LACO }} />
              <b>Encomendas de Natal abertas</b>
              <p>Garanta o doce da sua ceia. Peça com antecedência, porque nessa época a agenda da Noemi enche rápido.</p>
            </div>
            {ceia.length > 0 && (
              <div className="ceia">
                <h5><span style={{ color: 'var(--gold)' }} dangerouslySetInnerHTML={{ __html: ESTRELA }} />Pra ceia de Natal</h5>
                <p className="s">Os doces que mais saem no fim de ano.</p>
                <div className="strip">
                  {ceia.map(p => (
                    <button key={p.id} className="c" style={{ ['--bg' as string]: p.recortada ? p.cor_fundo : ESCURO, ['--fg' as string]: p.recortada ? p.cor_texto : CLARO }} onClick={() => abrir(p)}>
                      <img src={p.foto_url!} alt="" loading="lazy" /><b>{p.nome}</b><small>{brl(menorPreco(p))}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <h5 className="d" style={{ fontSize: 28, marginTop: 38 }}>Todo o cardápio</h5>
          </>}

          {!produtos ? <p className="lead" style={{ marginTop: 30 }}>Carregando os doces…</p> : (
            <>
              <div className="filt">
                {([['', 'Tudo'], ['pudim', 'Pudins'], ['bolo', 'Bolos'], ['biscoito', 'Biscoitos']] as const)
                  .filter(([f]) => !f || grade.some(p => p.tipo === f))
                  .map(([f, n]) => (
                    <button key={f} className={filtro === f ? 'on' : ''} onClick={() => setFiltro(f)}>{n}</button>
                  ))}
              </div>
              <div className="grid">
                {visiveis.map((p, i) => (
                  <button key={p.id} className={'tile' + (i % 3 === 2 ? ' wide' : '') + (natal && p.natal ? ' natal' : '')} style={{ ['--bg' as string]: p.cor_fundo, ['--fg' as string]: p.cor_texto }} onClick={() => abrir(p)}>
                    {natal && p.natal && <span className="star-tag"><span dangerouslySetInnerHTML={{ __html: ESTRELA }} />Natal</span>}
                    <img src={p.foto_url!} alt="" loading="lazy" />
                    <div className="t"><h4>{p.nome}</h4><div className="p"><small>a partir de </small>{brl(menorPreco(p))}</div></div>
                  </button>
                ))}
              </div>

              {lista.length > 0 && (
                <div className="more">
                  <h5>Também sai do forno</h5>
                  <div className="list">
                    {lista.map(p => (
                      <button key={p.id} className="li" onClick={() => abrir(p)}>
                        {p.foto_url ? <img src={p.foto_url} alt="" loading="lazy" /> : <div className="ph">N</div>}
                        <div><b>{p.nome}</b><span>{p.descricao}</span></div><em>{brl(menorPreco(p))}</em>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {config && (
            <div className="how">
              <div><b>Encomende com antecedência</b><p>{config.aviso_antecedencia}</p></div>
              <div><b>Retire ou receba</b><p>Busque com a Noemi ou peça entrega. A taxa é combinada no WhatsApp.</p></div>
              <div><b>Horários</b><p>{horariosTexto}</p></div>
            </div>
          )}
        </div>
        <footer>
          {festa && <span className="fn">Feliz Natal e um feliz Ano Novo</span>}
          <img src="/logo.webp" alt="Noemi Pereira Doceria" />
          Noemi Pereira Doceria{config?.cidade ? `, ${config.cidade}` : ''}<br />
          {config?.instagram && <a href={`https://instagram.com/${config.instagram}`} target="_blank" rel="noopener">@{config.instagram}</a>}
          <a className="zyon" href="https://zyoncodee.com.br" target="_blank" rel="noopener"><b>ZyonCode</b></a>
        </footer>
      </section>

      {festa && <Neve fixo />}

      <div className={'bar' + (sacola.length && total > 0 && !aberto ? ' vis' : '')}>
        <span>Total {brl(total)}</span><button onClick={abrirSacola}>Ver sacola</button>
      </div>

      <div className={'ov' + (aberto ? ' on' : '')} onClick={fechar}></div>

      <div className={'sheet' + (escolha ? ' on' : '')} ref={fichaRef} role="dialog" aria-modal="true">
        {escolha && <Ficha e={escolha} set={setEscolha} fotoRef={fotoFicha} outros={grade} abrir={abrir} fechar={fechar} adicionar={adicionar} />}
      </div>

      <div className={'sheet' + (verSacola ? ' on' : '')} ref={sacolaRef} role="dialog" aria-modal="true">
        {verSacola && (!sacola.length ? (
          <>
            <button className="x" onClick={fechar} aria-label="Fechar">×</button>
            <div className="body" style={{ padding: '34px 20px 30px', textAlign: 'center' }}>
              <h2 className="d" style={{ fontSize: 30 }}>Sua sacola está vazia</h2>
              <p className="note" style={{ margin: '8px 0 20px' }}>Escolha alguma coisa do cardápio pra começar.</p>
              <button className="go" style={{ margin: '0 auto', padding: '15px 24px', justifyContent: 'center' }} onClick={() => { fechar(); document.getElementById('cardapio')?.scrollIntoView({ behavior: 'smooth' }) }}>Ver cardápio</button>
            </div>
          </>
        ) : (
          <>
            <button className="x" onClick={fechar} aria-label="Fechar">×</button>
            <div className="body" style={{ paddingTop: 26 }}>
              <h2 className="d" style={{ fontSize: 32 }}>Sua sacola</h2>
              {sacola.map(i => {
                const p = porId(i.id); if (!p) return null
                return (
                  <div className="ci" key={i.k}>
                    <div className="th" style={{ ['--bg' as string]: p.recortada ? p.cor_fundo : ESCURO }}>{p.foto_url && <img src={p.foto_url} className={p.recortada ? '' : 'r'} alt="" />}</div>
                    <div className="t"><b>{p.nome}</b><small>{p.tamanhos[i.v].nome}{i.f ? ', ' + i.f : ''}</small><br />
                      <div className="qty"><button onClick={() => mudarQtd(i.k, -1)} aria-label="Menos">−</button><span>{i.q}</span><button onClick={() => mudarQtd(i.k, 1)} aria-label="Mais">+</button></div>
                    </div>
                    <em>{brl(p.tamanhos[i.v].preco * i.q)}</em>
                  </div>
                )
              })}
              <span className="lab">Como você vai receber</span>
              <div className="two">
                {(['Vou buscar', 'Quero entrega'] as const).map(m => <button key={m} className={'op' + (m === modo ? ' on' : '')} onClick={() => setModo(m)}>{m}<i></i></button>)}
              </div>
              <label className="lab" htmlFor="nm">Seu nome</label>
              <input className="field" id="nm" autoComplete="name" value={form.nm} onChange={e => { setForm({ ...form, nm: e.target.value }); setErroNome(false) }} />
              {erroNome && <div className="err" style={{ display: 'block' }}>Coloque seu nome pra Noemi saber de quem é o pedido.</div>}
              <label className="lab" htmlFor="dt">Pra quando?</label>
              <input className="field" id="dt" placeholder="Ex.: sábado de manhã" value={form.dt} onChange={e => setForm({ ...form, dt: e.target.value })} />
              {modo === 'Quero entrega' && <>
                <label className="lab" htmlFor="ad">Endereço</label>
                <input className="field" id="ad" autoComplete="street-address" value={form.ad} onChange={e => setForm({ ...form, ad: e.target.value })} />
              </>}
              <label className="lab" htmlFor="ob">Observação</label>
              <textarea className="field" id="ob" placeholder="Ex.: escrever Feliz aniversário, Ana" value={form.ob} onChange={e => setForm({ ...form, ob: e.target.value })} />
              <div className="sum"><span>Total</span><b>{brl(total)}</b></div>
              {modo === 'Quero entrega' && <p className="note">A taxa de entrega é combinada no WhatsApp.</p>}
            </div>
            <div className="foot"><button className="go wa" onClick={enviar}>Enviar pedido no WhatsApp</button></div>
          </>
        ))}
      </div>

      <div className={'toast' + (toast ? ' on' : '')}>{toast}</div>
    </>
  )
}

function Ficha({ e, set, fotoRef, outros, abrir, fechar, adicionar }: {
  e: Escolha; set: (e: Escolha) => void; fotoRef: React.RefObject<HTMLImageElement | null>
  outros: Produto[]; abrir: (p: Produto) => void; fechar: () => void; adicionar: () => void
}) {
  const { p, v, f, q } = e
  const ok = v !== null && f !== null
  const bg = p.recortada ? p.cor_fundo : ESCURO
  const fg = p.recortada ? p.cor_texto : CLARO
  const pares = p.recortada ? outros.filter(o => o.id !== p.id && o.tipo !== p.tipo).slice(0, 3) : []
  return (
    <>
      <button className="x" onClick={fechar} aria-label="Fechar">×</button>
      <div className="shead" key={p.id} style={{ ['--bg' as string]: bg, ['--fg' as string]: fg }}>
        {p.palavra && <div className="word">{p.palavra}</div>}
        {p.foto_url && <img ref={fotoRef} src={p.foto_url} alt="" style={p.recortada ? undefined : { borderRadius: '50%', width: 180, aspectRatio: '1', objectFit: 'cover', filter: 'none' }} />}
        <h2>{p.nome}</h2><p>{p.descricao}</p>
      </div>
      <div className="body">
        {p.sabores.length > 0 && <>
          <div className="gt">Sabor<span>escolha 1</span></div>
          <div className="chips">{p.sabores.map(x => <button key={x} className={'op' + (x === f ? ' on' : '')} onClick={() => set({ ...e, f: x })}>{x}<i></i></button>)}</div>
        </>}
        <div className="gt">Tamanho<span>escolha 1</span></div>
        <div className="opts">
          {p.tamanhos.map((t, i) => (
            <button key={i} className={'op' + (i === v ? ' on' : '')} onClick={() => set({ ...e, v: i })}>
              <span className="l">{t.nome}{t.detalhe && <small>{t.detalhe}</small>}</span><b>{brl(t.preco)}</b><i></i>
            </button>
          ))}
        </div>
        {pares.length > 0 && <>
          <div className="gt">Combina com</div>
          <div className="pair">
            {pares.map(o => (
              <button key={o.id} style={{ ['--bg' as string]: o.cor_fundo, ['--fg' as string]: o.cor_texto }} onClick={() => abrir(o)}>
                <img src={o.foto_url!} alt="" /><b>{o.nome}</b><small>{brl(menorPreco(o))}</small>
              </button>
            ))}
          </div>
        </>}
      </div>
      <div className="foot">
        <div className="qty"><button onClick={() => set({ ...e, q: Math.max(1, q - 1) })} aria-label="Menos">−</button><span>{q}</span><button onClick={() => set({ ...e, q: q + 1 })} aria-label="Mais">+</button></div>
        <button className="go" disabled={!ok} onClick={adicionar}>
          <span>{ok ? 'Adicionar' : v === null ? 'Escolha o tamanho' : 'Escolha o sabor'}</span>
          <span>{v !== null ? brl(p.tamanhos[v].preco * q) : ''}</span>
        </button>
      </div>
    </>
  )
}

function resumoHorarios(h: Config['horarios']) {
  // agrupa dias seguidos com o mesmo horário: "Terça a sexta, das 10h às 17h. Sábado, das 9h às 15h."
  const ordem = [1, 2, 3, 4, 5, 6, 0]
  const grupos: { de: number; ate: number; h: [number, number] }[] = []
  for (const d of ordem) {
    const x = h[String(d)]
    if (!x) continue
    const g = grupos[grupos.length - 1]
    const anterior = ordem[ordem.indexOf(d) - 1]
    if (g && g.ate === anterior && g.h[0] === x[0] && g.h[1] === x[1]) g.ate = d
    else grupos.push({ de: d, ate: d, h: x })
  }
  if (!grupos.length) return 'Só por encomenda.'
  const nome = (d: number) => DIAS[d][0].toUpperCase() + DIAS[d].slice(1)
  return grupos.map(g => `${g.de === g.ate ? nome(g.de) : nome(g.de) + ' a ' + DIAS[g.ate]}, das ${fmtHora(g.h[0])} às ${fmtHora(g.h[1])}.`).join(' ')
}

function Neve({ fixo = false }: { fixo?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const x = c.getContext('2d')!
    const dpr = Math.min(2, devicePixelRatio || 1)
    let W = 0, H = 0, raf = 0
    const tamanho = () => { W = c.clientWidth; H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0) }
    tamanho()
    addEventListener('resize', tamanho)
    const F = Array.from({ length: 90 }, () => {
      const big = Math.random() < .18
      return { x: Math.random() * W, y: Math.random() * H, r: big ? 4 + Math.random() * 4 : .8 + Math.random() * 2, big, s: big ? .35 + Math.random() * .5 : .25 + Math.random() * .7, d: Math.random() * 6.28, a: Math.random() * 6.28, o: .45 + Math.random() * .45 }
    })
    const quadro = () => {
      if (!document.hidden) {
        x.clearRect(0, 0, W, H)
        for (const p of F) {
          p.y += p.s; p.d += .01; p.x += Math.sin(p.d) * .35
          if (p.y > H + 8) { p.y = -8; p.x = Math.random() * W }
          if (p.big) {
            p.a += .006
            x.save(); x.translate(p.x, p.y); x.rotate(p.a)
            x.strokeStyle = `rgba(255,255,255,${p.o})`; x.lineWidth = 1.1; x.lineCap = 'round'
            for (let k = 0; k < 6; k++) {
              x.rotate(1.0472); x.beginPath()
              x.moveTo(0, 0); x.lineTo(0, p.r)
              x.moveTo(0, p.r * .55); x.lineTo(p.r * .28, p.r * .8)
              x.moveTo(0, p.r * .55); x.lineTo(-p.r * .28, p.r * .8)
              x.stroke()
            }
            x.restore()
          } else {
            x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fillStyle = `rgba(255,255,255,${p.o})`; x.fill()
          }
        }
      }
      raf = requestAnimationFrame(quadro)
    }
    quadro()
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', tamanho) }
  }, [])
  return <canvas className={'snow' + (fixo ? ' fixo' : '')} ref={ref} aria-hidden="true" />
}
