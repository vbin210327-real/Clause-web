import { AppIcon } from '../components/AppIcon'
import { Link } from '../components/Link'
import { SITE } from '../config/site'

const mail = <a href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>

function Privacy() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="legal__lead">
        Clause needs no account. It has no ads, no cross-app tracking and no third-party analytics.
      </p>

      <h2>Your books and reading</h2>
      <p>
        The books you import, their covers, your reading positions, reading statistics, word
        lookups, translations and listening audio are stored on your device. So are the profile
        photo and nickname you choose. When you share a file to Clause, the share extension keeps it
        briefly in a container on your device and removes that copy once the book is imported. None
        of this is sent to us.
      </p>

      <h2>Lookups, translation and listening</h2>
      <p>
        Word lookups, translation and read-aloud run on your device. If you choose to download an
        extra offline voice, Clause fetches the voice files from Hugging Face. That request carries
        no book files and none of your reading.
      </p>

      <h2>Purchases</h2>
      <p>
        Apple handles payments, subscriptions and restored purchases. Clause reads your purchase
        records through StoreKit and keeps your Premium status on your device. We never see your
        card details or Apple Account password.
      </p>

      <h2>Deleting your data</h2>
      <p>
        Deleting a book from your shelf removes its reading position, translations and audio. Word
        lookups are kept on your device so they can be reused across books. You can remove your
        photo or clear your nickname in Account. Deleting Clause removes all of its data from your
        device. iOS backups follow your system settings, and Apple keeps App Store purchase records.
      </p>

      <h2>This website</h2>
      <p>
        This site uses no cookies, analytics or trackers. Our hosting provider may process basic
        request data, such as your IP address, to deliver the page.
      </p>

      <h2>Contact</h2>
      <p>
        For privacy questions or deletion requests, email {mail}. We use your email address and
        message only to answer you.
      </p>
    </>
  )
}

function Terms() {
  return (
    <>
      <h1>Terms of Use</h1>
      <p className="legal__lead">
        These terms cover Clause and Clause Premium. The software license for the App Store version
        is the{' '}
        <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener noreferrer">
          Apple Standard End User License Agreement
        </a>
        .
      </p>

      <h2>Importing and reading</h2>
      <p>
        Import only ebooks and files you have the right to use, and follow the law and the rights
        holder’s permissions. Copyright in everything you import stays with its rights holder.
      </p>

      <h2>Premium and purchases</h2>
      <p>
        Clause Premium adds the 3D bookshelf, Immersive Mode, listening and unlimited imports. You
        can buy it as a monthly or yearly subscription, or once as Lifetime Premium, through the App
        Store. The App Store shows the price, billing period and any free trial before you confirm.
      </p>
      <p>
        Subscriptions renew automatically until you cancel. A free trial becomes a paid subscription
        at the confirmed price when it ends. To avoid the next charge, cancel in your Apple Account
        subscription settings at least 24 hours before the current period or trial ends. Lifetime
        Premium is a one-time purchase.
      </p>
      <p>
        If your subscription ends, your books stay readable and Premium features lock. To restore a
        purchase, sign in with the Apple Account you bought it with and tap Restore in Clause. Apple
        handles payments and refunds:{' '}
        <a href="https://support.apple.com/en-us/118428" target="_blank" rel="noopener noreferrer">
          manage or cancel a subscription
        </a>{' '}
        or{' '}
        <a href="https://support.apple.com/en-us/118223" target="_blank" rel="noopener noreferrer">
          request a refund
        </a>
        .
      </p>

      <h2>Definitions and narration</h2>
      <p>
        Definitions, translations and narration are generated on your device and can contain
        mistakes. Check the original text when accuracy matters.
      </p>

      <h2>Privacy and contact</h2>
      <p>
        The <Link to="/privacy">Privacy Policy</Link> explains how your data is handled. For
        questions about these terms or Clause, email {mail}. Nothing here limits your rights under
        consumer law.
      </p>
    </>
  )
}

export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  return (
    <main className="legal">
      <Link to="/" className="legal__brand">
        <AppIcon size="32px" />
        <span>Clause</span>
      </Link>
      <article className="legal__body">
        <p className="legal__date">Updated {SITE.legalUpdated}</p>
        {kind === 'privacy' ? <Privacy /> : <Terms />}
      </article>
    </main>
  )
}
