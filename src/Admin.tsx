import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, brl, menorPreco, DIAS, type Produto, type Config, type Pedido, type Tamanho } from './supabase'
import './admin.css'

type Aba = 'pedidos' | 'produtos' | 'config'

export default function Admin() {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined)
  const [autorizado, setAutorizado] = useState<boolean | null>(null)
  const [aba, setAba] = useState<Aba>('pedidos')

  useEffect(() => {
    document.title = 'Painel da Noemi'
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!sessao) { setAutorizado(null); return }
    supabase.rpc('is_admin').then(({ data }) => setAutorizado(!!data))
  }, [sessao])

  if (sessao === undefined) return null
  if (!sessao) return <Login />
  if (autorizado === null) return null
  if (!autorizado) return (
    <div className="login">
      <img src="/logo.webp" alt="" />
      <h1>Sem acesso</h1>
      <p className="a-sub" style={{ marginTop: 8 }}>O e-mail {sessao.user.email} ainda não foi liberado no painel. Peça pro Marcos liberar.</p>
      <button className="btn ghost" onClick={() => supabase.auth.signOut()}>Sair</button>
    </div>
  )

  return (
    <>
      <header className="a-top">
        <img src="/logo.webp" alt="" />
        <b>Painel da Noemi</b>
        <a href="/" target="_blank" rel="noopener">Ver loja</a>
        <a href="/natal" target="_blank" rel="noopener">Ver Natal</a>
        <button onClick={() => supabase.auth.signOut()}>Sair</button>
      </header>
      <nav className="a-tabs">
        {([['pedidos', 'Pedidos'], ['produtos', 'Produtos'], ['config', 'Loja e horários']] as const).map(([k, n]) => (
          <button key={k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{n}</button>
        ))}
      </nav>
      <main className="a-main">
        {aba === 'pedidos' && <Pedidos />}
        {aba === 'produtos' && <Produtos />}
        {aba === 'config' && <Configuracoes />}
      </main>
    </>
  )
}

function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [indo, setIndo] = useState(false)
  async function entrar(e: React.FormEvent) {
    e.preventDefault(); setIndo(true); setErro('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    setIndo(false)
    if (error) setErro('E-mail ou senha não conferem.')
  }
  return (
    <div className="login">
      <img src="/logo.webp" alt="" />
      <h1>Painel da Noemi</h1>
      <form onSubmit={entrar}>
        <label className="f" htmlFor="em">E-mail</label>
        <input className="in" id="em" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
        <label className="f" htmlFor="pw">Senha</label>
        <input className="in" id="pw" type="password" autoComplete="current-password" value={senha} onChange={e => setSenha(e.target.value)} required />
        <button className="btn" style={{ width: '100%', marginTop: 18, padding: 14 }} disabled={indo}>{indo ? 'Entrando…' : 'Entrar'}</button>
        {erro && <div className="msg">{erro}</div>}
      </form>
    </div>
  )
}

/* ---------------- Pedidos ---------------- */
const STATUS: Pedido['status'][] = ['novo', 'confirmado', 'pronto', 'entregue', 'cancelado']
const NOME_STATUS: Record<Pedido['status'], string> = { novo: 'Novo', confirmado: 'Confirmado', pronto: 'Pronto', entregue: 'Entregue', cancelado: 'Cancelado' }

function Pedidos() {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null)
  const [filtro, setFiltro] = useState<'abertos' | Pedido['status'] | 'todos'>('abertos')

  async function carregar() {
    const { data } = await supabase.from('pedidos').select('*').order('created_at', { ascending: false }).limit(300)
    setPedidos((data || []) as Pedido[])
  }
  useEffect(() => {
    carregar()
    const canal = supabase.channel('pedidos').on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, carregar).subscribe()
    const t = setInterval(carregar, 30000)
    return () => { supabase.removeChannel(canal); clearInterval(t) }
  }, [])

  async function mudar(p: Pedido, status: Pedido['status']) {
    setPedidos(ps => ps!.map(x => x.id === p.id ? { ...x, status } : x))
    await supabase.from('pedidos').update({ status }).eq('id', p.id)
  }

  if (!pedidos) return <p className="vazio">Carregando pedidos…</p>
  const lista = pedidos.filter(p => filtro === 'todos' ? true : filtro === 'abertos' ? ['novo', 'confirmado', 'pronto'].includes(p.status) : p.status === filtro)

  return (
    <>
      <h1>Pedidos</h1>
      <p className="a-sub">Cada pedido enviado pelo site aparece aqui. A conversa com o cliente continua no WhatsApp.</p>
      <div className="filtros">
        {([['abertos', 'Em aberto'], ...STATUS.map(s => [s, NOME_STATUS[s]]), ['todos', 'Todos']] as [typeof filtro, string][]).map(([k, n]) => (
          <button key={k} className={filtro === k ? 'on' : ''} onClick={() => setFiltro(k)}>{n}</button>
        ))}
      </div>
      {!lista.length && <p className="vazio">Nenhum pedido aqui.</p>}
      {lista.map(p => (
        <div className="card ped" key={p.id}>
          <div className="row">
            <div className="sp"><h3>{p.nome}</h3><div className="meta">{new Date(p.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</div></div>
            <select className={'st ' + p.status} value={p.status} onChange={e => mudar(p, e.target.value as Pedido['status'])} aria-label="Situação do pedido">
              {STATUS.map(s => <option key={s} value={s}>{NOME_STATUS[s]}</option>)}
            </select>
          </div>
          <ul>
            {p.itens.map((i, n) => <li key={n}><span>{i.qtd}x {i.produto} ({i.tamanho}{i.sabor ? ', ' + i.sabor : ''})</span><b>{brl(Number(i.preco))}</b></li>)}
            <li><span><b>Total</b></span><b>{brl(Number(p.total))}</b></li>
          </ul>
          <div className="meta">
            {p.entrega ? <>Entrega{p.endereco ? `: ${p.endereco}` : ''}</> : 'Vai buscar'}
            {p.quando && <><br />Pra quando: {p.quando}</>}
            {p.observacao && <><br />Observação: {p.observacao}</>}
          </div>
        </div>
      ))}
    </>
  )
}

/* ---------------- Produtos ---------------- */
const NOVO: Omit<Produto, 'id'> = {
  nome: '', descricao: '', tipo: 'pudim', palavra: '', chamada: '', cor_fundo: '#E3862C', cor_texto: '#2A130B',
  foto_url: null, recortada: true, tamanhos: [{ nome: 'Grande', detalhe: 'serve 12 pessoas', preco: 0 }], sabores: [],
  destaque: false, natal: false, ativo: true, ordem: 999
}

function Produtos() {
  const [lista, setLista] = useState<Produto[] | null>(null)
  const [editando, setEditando] = useState<Produto | Omit<Produto, 'id'> | null>(null)

  async function carregar() {
    const { data } = await supabase.from('produtos').select('*').order('ordem')
    setLista((data || []) as Produto[])
  }
  useEffect(() => { carregar() }, [])

  async function mover(i: number, d: number) {
    if (!lista) return
    const nova = [...lista]
    const [x] = nova.splice(i, 1)
    nova.splice(i + d, 0, x)
    setLista(nova)
    await Promise.all(nova.map((p, n) => p.ordem !== n + 1 ? supabase.from('produtos').update({ ordem: n + 1 }).eq('id', p.id) : null))
    carregar()
  }
  async function alternar(p: Produto, campo: 'ativo' | 'destaque') {
    setLista(l => l!.map(x => x.id === p.id ? { ...x, [campo]: !p[campo] } : x))
    await supabase.from('produtos').update({ [campo]: !p[campo] }).eq('id', p.id)
  }

  if (editando) return <Editor produto={editando} voltar={() => { setEditando(null); carregar() }} />
  if (!lista) return <p className="vazio">Carregando produtos…</p>

  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="sp"><h1>Produtos</h1><p className="a-sub" style={{ margin: 0 }}>Toque num produto pra mudar preço, foto ou descrição.</p></div>
        <button className="btn" onClick={() => setEditando({ ...NOVO, ordem: lista.length + 1 })}>Novo produto</button>
      </div>
      {lista.map((p, i) => (
        <div className="card pr" key={p.id}>
          <div className="ord">
            <button disabled={i === 0} onClick={() => mover(i, -1)} aria-label="Subir">▲</button>
            <button disabled={i === lista.length - 1} onClick={() => mover(i, 1)} aria-label="Descer">▼</button>
          </div>
          <button className="th" style={{ background: p.recortada ? p.cor_fundo : '#F4ECE3' }} onClick={() => setEditando(p)} aria-label={'Editar ' + p.nome}>
            {p.foto_url && <img src={p.foto_url} className={p.recortada ? '' : 'r'} alt="" />}
          </button>
          <button className="t" style={{ textAlign: 'left' }} onClick={() => setEditando(p)}>
            <b>{p.nome}</b>
            <small>a partir de {brl(menorPreco(p))}</small><br />
            {!p.ativo && <span className="tag off">Escondido</span>}
            {p.destaque && <span className="tag star">Na vitrine</span>}
            {p.natal && <span className="tag star">Natal</span>}
          </button>
          <label className="sw" style={{ border: 0, padding: 0, flex: 'none' }} title="Aparece no site">
            <input type="checkbox" checked={p.ativo} onChange={() => alternar(p, 'ativo')} aria-label="Aparece no site" />
          </label>
        </div>
      ))}
    </>
  )
}

async function prepararFoto(arquivo: File): Promise<Blob> {
  // reduz pra no máximo 1000px e converte pra WebP (mantém o fundo transparente do PNG)
  const bmp = await createImageBitmap(arquivo)
  const s = Math.min(1, 1000 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return await new Promise((ok, falha) => c.toBlob(b => b ? ok(b) : falha(new Error('foto')), 'image/webp', 0.85))
}

function Editor({ produto, voltar }: { produto: Produto | Omit<Produto, 'id'>; voltar: () => void }) {
  const [p, setP] = useState({ ...produto, tamanhos: produto.tamanhos.map(t => ({ ...t })), sabores: [...produto.sabores] })
  const [saboresTxt, setSaboresTxt] = useState(produto.sabores.join(', '))
  const [salvando, setSalvando] = useState(false)
  const [subindo, setSubindo] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const id = 'id' in produto ? produto.id : null
  const up = (x: Partial<Produto>) => setP(v => ({ ...v, ...x }))
  const upT = (i: number, x: Partial<Tamanho>) => setP(v => ({ ...v, tamanhos: v.tamanhos.map((t, n) => n === i ? { ...t, ...x } : t) }))

  async function enviarFoto(f: File | undefined) {
    if (!f) return
    setSubindo(true); setMsg(null)
    try {
      const blob = await prepararFoto(f)
      const caminho = `produtos/${crypto.randomUUID()}.webp`
      const { error } = await supabase.storage.from('fotos').upload(caminho, blob, { contentType: 'image/webp', cacheControl: '31536000' })
      if (error) throw error
      up({ foto_url: supabase.storage.from('fotos').getPublicUrl(caminho).data.publicUrl })
    } catch {
      setMsg({ ok: false, t: 'Não deu pra enviar a foto. Tente outra imagem.' })
    }
    setSubindo(false)
  }

  async function salvar() {
    if (!p.nome.trim()) { setMsg({ ok: false, t: 'Coloque o nome do produto.' }); return }
    const tamanhos = p.tamanhos.filter(t => t.nome.trim()).map(t => ({ nome: t.nome.trim(), detalhe: t.detalhe.trim(), preco: Number(String(t.preco).replace(',', '.')) || 0 }))
    if (!tamanhos.length) { setMsg({ ok: false, t: 'Coloque pelo menos um tamanho com preço.' }); return }
    const dados = { ...p, nome: p.nome.trim(), tamanhos, sabores: saboresTxt.split(',').map(s => s.trim()).filter(Boolean) }
    delete (dados as Partial<Produto>).id
    setSalvando(true)
    const { error } = id ? await supabase.from('produtos').update(dados).eq('id', id) : await supabase.from('produtos').insert(dados)
    setSalvando(false)
    if (error) setMsg({ ok: false, t: 'Não deu pra salvar. Tente de novo.' })
    else voltar()
  }

  async function apagar() {
    if (!id || !confirm(`Apagar "${p.nome}" do cardápio? Isso não dá pra desfazer. Se quiser só tirar do site por um tempo, desmarque "Aparece no site".`)) return
    await supabase.from('produtos').delete().eq('id', id)
    voltar()
  }

  return (
    <>
      <button className="btn ghost" onClick={voltar} style={{ marginBottom: 14 }}>← Voltar</button>
      <h1>{id ? 'Editar produto' : 'Novo produto'}</h1>

      <div className="card">
        <label className="f" htmlFor="nome">Nome</label>
        <input className="in" id="nome" value={p.nome} onChange={e => up({ nome: e.target.value })} placeholder="Ex.: Pudim de doce de leite" />
        <label className="f" htmlFor="desc">Descrição</label>
        <textarea className="in" id="desc" value={p.descricao} onChange={e => up({ descricao: e.target.value })} placeholder="Conte do que é feito, em uma ou duas frases." />
        <label className="f" htmlFor="tipo">Tipo</label>
        <select className="in" id="tipo" value={p.tipo} onChange={e => up({ tipo: e.target.value as Produto['tipo'] })}>
          <option value="pudim">Pudim</option><option value="bolo">Bolo</option><option value="biscoito">Biscoito</option><option value="outro">Outro</option>
        </select>
      </div>

      <div className="card">
        <b>Tamanhos e preços</b>
        <p className="dica">Ex.: Grande, serve 12 pessoas, 85</p>
        <div style={{ marginTop: 10 }}>
          {p.tamanhos.map((t, i) => (
            <div className="tm" key={i}>
              <input className="in" value={t.nome} onChange={e => upT(i, { nome: e.target.value })} placeholder="Tamanho" aria-label="Tamanho" />
              <input className="in" value={t.detalhe} onChange={e => upT(i, { detalhe: e.target.value })} placeholder="Detalhe (opcional)" aria-label="Detalhe" />
              <input className="in" inputMode="decimal" value={String(t.preco)} onChange={e => upT(i, { preco: e.target.value as unknown as number })} placeholder="R$" aria-label="Preço" />
              <button onClick={() => setP(v => ({ ...v, tamanhos: v.tamanhos.filter((_, n) => n !== i) }))} aria-label="Remover tamanho">×</button>
            </div>
          ))}
        </div>
        <button className="btn ghost" onClick={() => setP(v => ({ ...v, tamanhos: [...v.tamanhos, { nome: '', detalhe: '', preco: 0 }] }))}>Adicionar tamanho</button>
        <label className="f" htmlFor="sab">Sabores <small>(separe com vírgula; deixe vazio se não tiver)</small></label>
        <input className="in" id="sab" value={saboresTxt} onChange={e => setSaboresTxt(e.target.value)} placeholder="Ex.: Laranja, Fubá, Cenoura" />
      </div>

      <div className="card">
        <b>Foto</b>
        <div className="foto" style={{ marginTop: 10 }}>
          <div className="th">{p.foto_url && <img src={p.foto_url} alt="" />}</div>
          <div>
            <label className="btn ghost" style={{ cursor: 'pointer' }}>
              {subindo ? 'Enviando…' : p.foto_url ? 'Trocar foto' : 'Escolher foto'}
              <input type="file" accept="image/*" hidden onChange={e => enviarFoto(e.target.files?.[0])} disabled={subindo} />
            </label>
            <p className="dica">Melhor resultado: PNG sem fundo, com o doce inteiro aparecendo.</p>
          </div>
        </div>
        <label className="sw">
          <input type="checkbox" checked={p.recortada} onChange={e => up({ recortada: e.target.checked })} />
          <span>A foto é sem fundo<small>Marcado: aparece grande no cardápio com cor própria. Desmarcado: vai pra lista "Também sai do forno".</small></span>
        </label>
      </div>

      {p.recortada && (
        <div className="card">
          <b>Visual no cardápio</b>
          <label className="f" htmlFor="pal">Palavra gigante de fundo <small>(uma palavra só)</small></label>
          <input className="in" id="pal" value={p.palavra} onChange={e => up({ palavra: e.target.value })} placeholder="Ex.: Morango" />
          <label className="f" htmlFor="cha">Frase curta acima do nome</label>
          <input className="in" id="cha" value={p.chamada} onChange={e => up({ chamada: e.target.value })} placeholder="Ex.: O mais pedido" />
          <label className="f">Cores</label>
          <div className="cores">
            <label><input type="color" value={p.cor_fundo} onChange={e => up({ cor_fundo: e.target.value })} />Fundo</label>
            <label><input type="color" value={p.cor_texto} onChange={e => up({ cor_texto: e.target.value })} />Texto</label>
          </div>
          <div className="prev" style={{ background: p.cor_fundo, color: p.cor_texto }}>
            <div className="w">{p.palavra}</div>
            {p.foto_url && <img src={p.foto_url} alt="" />}
            <b>{p.nome || 'Nome do produto'}</b>
          </div>
        </div>
      )}

      <div className="card">
        <label className="sw"><input type="checkbox" checked={p.ativo} onChange={e => up({ ativo: e.target.checked })} /><span>Aparece no site<small>Desmarque pra esconder sem apagar.</small></span></label>
        <label className="sw"><input type="checkbox" checked={p.natal} onChange={e => up({ natal: e.target.checked })} /><span>Doce de Natal<small>Aparece em "Pra ceia de Natal" e com o selo Natal no catálogo de Natal.</small></span></label>
        {p.recortada && <label className="sw" style={{ border: 0 }}><input type="checkbox" checked={p.destaque} onChange={e => up({ destaque: e.target.checked })} /><span>Mostrar na vitrine do topo<small>A tela cheia que passa sozinha quando o site abre.</small></span></label>}
      </div>

      {msg && <div className={'msg' + (msg.ok ? ' ok' : '')}>{msg.t}</div>}
      <div className="stick">
        {id && <button className="btn bad" onClick={apagar}>Apagar</button>}
        <div className="sp" />
        <button className="btn ghost" onClick={voltar}>Cancelar</button>
        <button className="btn" onClick={salvar} disabled={salvando || subindo}>{salvando ? 'Salvando…' : 'Salvar'}</button>
      </div>
    </>
  )
}

/* ---------------- Configurações ---------------- */
function Configuracoes() {
  const [c, setC] = useState<Config | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [salvando, setSalvando] = useState(false)
  useEffect(() => { supabase.from('config').select('*').eq('id', 1).single().then(({ data }) => setC(data as Config)) }, [])
  if (!c) return <p className="vazio">Carregando…</p>

  const dias = [1, 2, 3, 4, 5, 6, 0]
  const setDia = (d: number, v: [number, number] | null) => {
    const h = { ...c.horarios }
    if (v) h[String(d)] = v; else delete h[String(d)]
    setC({ ...c, horarios: h })
  }
  const paraHora = (s: string) => { const [h, m] = s.split(':').map(Number); return h + (m || 0) / 60 }
  const deHora = (v: number) => `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`

  async function salvar() {
    setSalvando(true); setMsg(null)
    const { error } = await supabase.from('config').update({
      whatsapp: c!.whatsapp.replace(/\D/g, ''), instagram: c!.instagram.replace('@', '').trim(),
      cidade: c!.cidade.trim(), horarios: c!.horarios, aviso_antecedencia: c!.aviso_antecedencia.trim()
    }).eq('id', 1)
    setSalvando(false)
    setMsg(error ? { ok: false, t: 'Não deu pra salvar. Tente de novo.' } : { ok: true, t: 'Salvo. O site já mostra as mudanças.' })
  }

  return (
    <>
      <h1>Loja e horários</h1>
      <p className="a-sub">O que aparece no rodapé do site e pra onde os pedidos vão.</p>
      <div className="card">
        <label className="f" htmlFor="wa">WhatsApp que recebe os pedidos <small>(com DDD)</small></label>
        <input className="in" id="wa" inputMode="tel" value={c.whatsapp} onChange={e => setC({ ...c, whatsapp: e.target.value })} />
        <div className="grid2">
          <div><label className="f" htmlFor="ig">Instagram</label><input className="in" id="ig" value={c.instagram} onChange={e => setC({ ...c, instagram: e.target.value })} /></div>
          <div><label className="f" htmlFor="cid">Cidade</label><input className="in" id="cid" value={c.cidade} onChange={e => setC({ ...c, cidade: e.target.value })} /></div>
        </div>
        <label className="f" htmlFor="av">Aviso de antecedência</label>
        <textarea className="in" id="av" value={c.aviso_antecedencia} onChange={e => setC({ ...c, aviso_antecedencia: e.target.value })} />
      </div>
      <div className="card">
        <b>Horário de funcionamento</b>
        <div style={{ marginTop: 8 }}>
          {dias.map(d => {
            const h = c.horarios[String(d)]
            return (
              <div className="dia" key={d}>
                <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>{DIAS[d]}</span>
                <input type="checkbox" checked={!!h} onChange={e => setDia(d, e.target.checked ? [9, 17] : null)} aria-label={`Abre ${DIAS[d]}`} />
                {h ? <>
                  <input className="in" type="time" value={deHora(h[0])} onChange={e => setDia(d, [paraHora(e.target.value), h[1]])} aria-label="Abre às" />
                  <input className="in" type="time" value={deHora(h[1])} onChange={e => setDia(d, [h[0], paraHora(e.target.value)])} aria-label="Fecha às" />
                </> : <span style={{ gridColumn: 'span 2', color: 'var(--mute)' }}>Fechado</span>}
              </div>
            )
          })}
        </div>
      </div>
      {msg && <div className={'msg' + (msg.ok ? ' ok' : '')}>{msg.t}</div>}
      <div className="stick"><button className="btn" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button></div>
    </>
  )
}
