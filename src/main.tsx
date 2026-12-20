import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'
import Loja from './Loja'

const Admin = lazy(() => import('./Admin'))
const caminho = location.pathname.replace(/\/+$/, '')
const ehAdmin = caminho === '/admin'

createRoot(document.getElementById('root')!).render(
  ehAdmin ? <Suspense fallback={null}><Admin /></Suspense> : <Loja natal={caminho === '/natal'} />
)
