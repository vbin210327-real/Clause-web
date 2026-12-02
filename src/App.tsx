import { useEffect, useState } from 'react'
import { Footer } from './components/Footer'
import { LiquidGlassCanvas } from './components/LiquidGlassCanvas'
import { Home } from './pages/Home'
import { LegalPage } from './pages/LegalPage'

type Page = '/' | '/privacy' | '/terms'

const TITLES: Record<Page, string> = {
  '/': 'Clause — The ebook reader made for ADHD',
  '/privacy': 'Privacy Policy — Clause',
  '/terms': 'Terms of Use — Clause',
}

function pageFor(pathname: string): Page {
  const path = pathname.replace(/\/+$/, '') || '/'
  return path === '/privacy' || path === '/terms' ? path : '/'
}

export default function App() {
  const [page, setPage] = useState<Page>(() => pageFor(window.location.pathname))

  useEffect(() => {
    const onPop = () => setPage(pageFor(window.location.pathname))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    document.title = TITLES[page]
  }, [page])

  return (
    <div className="page">
      <LiquidGlassCanvas subdued={page !== '/'} />
      {page === '/' ? <Home /> : <LegalPage kind={page === '/privacy' ? 'privacy' : 'terms'} />}
      <Footer />
    </div>
  )
}
