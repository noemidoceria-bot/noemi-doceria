import { createClient } from '@supabase/supabase-js'

// Chave publicável (pode ficar no código; o acesso é controlado pelas regras RLS do banco)
const url = import.meta.env.VITE_SUPABASE_URL || 'https://xvdnfmfpxnkwcgjrpiyi.supabase.co'
const key = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_0zi9JDrsm9hoUFeqqzXzsQ_sUZs2XHG'

export const supabase = createClient(url, key)

export type Tamanho = { nome: string; detalhe: string; preco: number }

export type Produto = {
  id: string
  nome: string
  descricao: string
  tipo: 'pudim' | 'bolo' | 'biscoito' | 'outro'
  palavra: string
  chamada: string
  cor_fundo: string
  cor_texto: string
  foto_url: string | null
  recortada: boolean
  tamanhos: Tamanho[]
  sabores: string[]
  destaque: boolean
  natal: boolean
  ativo: boolean
  ordem: number
}

export type Config = {
  id: number
  whatsapp: string
  instagram: string
  cidade: string
  horarios: Record<string, [number, number]>
  aviso_antecedencia: string
}

export type ItemPedido = { produto: string; tamanho: string; sabor: string | null; qtd: number; preco: number }

export type Pedido = {
  id: string
  created_at: string
  nome: string
  entrega: boolean
  endereco: string | null
  quando: string | null
  observacao: string | null
  itens: ItemPedido[]
  total: number
  status: 'novo' | 'confirmado' | 'pronto' | 'entregue' | 'cancelado'
}

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const menorPreco = (p: Produto) => (p.tamanhos.length ? Math.min(...p.tamanhos.map(t => Number(t.preco))) : 0)

export const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

export function statusHorario(h: Config['horarios'], agora = new Date()): { aberto: boolean; texto: string } {
  const w = agora.getDay()
  const hr = agora.getHours() + agora.getMinutes() / 60
  const hoje = h[String(w)]
  if (hoje && hr >= hoje[0] && hr < hoje[1]) return { aberto: true, texto: `Aberto agora, até ${fmtHora(hoje[1])}` }
  let n = w, k = 0
  if (!(hoje && hr < hoje[0])) {
    do { n = (n + 1) % 7; k++ } while (!h[String(n)] && k < 8)
  }
  const prox = h[String(n)]
  if (!prox) return { aberto: false, texto: 'Fechado agora' }
  const quando = k === 0 ? 'hoje' : k === 1 ? 'amanhã' : DIAS[n]
  return { aberto: false, texto: `Fechado agora. Abre ${quando} às ${fmtHora(prox[0])}` }
}

export function fmtHora(v: number) {
  const h = Math.floor(v), m = Math.round((v - h) * 60)
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}
