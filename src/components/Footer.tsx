import { SITE } from '../config/site'
import { Link } from './Link'

export function Footer() {
  return (
    <footer className="footer">
      <span>© {new Date().getFullYear()} Clause</span>
      <nav aria-label="Legal" className="footer__links">
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
        <a href={`mailto:${SITE.supportEmail}`}>Support</a>
      </nav>
    </footer>
  )
}
