import Link from "next/link";
import styles from "../components/reading-page.module.css";

export const metadata = { title: "Privacy and connections · Backspin" };

export default function PrivacyPage() {
  return (
    <main className={styles.page}>
      <Link href="/">Back to Backspin</Link>
      <h1>Privacy and connections</h1>
      <p>
        Backspin helps you choose a record from your Discogs collection. Discogs
        and Spotify handle their own sign-in and permission screens. Backspin
        does not receive or store your password for either service.
      </p>
      <h2>Discogs</h2>
      <p>
        Backspin reads your authorized collection or the public collection you
        select to make album picks. Collection responses are cached for up to
        six hours outside the application database. Responses fetched with your
        Discogs account are scoped to that connection. Original release years
        come from a local catalog built from Discogs’ monthly masters data.
        Backspin may look up and cache years for masters missing from that
        catalog.
      </p>
      <h2>Listening history</h2>
      <p>
        If you connect Discogs, Backspin stores the ListenBrainz username you
        select with your Discogs account until you remove it in Settings. For
        guests, an encrypted browser cookie remembers the selected ListenBrainz
        username for up to eight hours. Explore requests recent public listens
        to match albums to the selected collection. Listening history and picks
        stay in request and page memory. Online catalog searches may send album
        titles and artist names to Discogs.
      </p>
      <h2>Spotify</h2>
      <p>
        An optional Spotify connection shows your display name in Connected
        Accounts. Explore uses ListenBrainz for personalized picks.
      </p>
      <h2>Cookies and stored data</h2>
      <p>
        Each service has its own encrypted, HttpOnly session cookie. Cookies use
        HTTPS protection in production and are not accessible to application
        JavaScript. Discogs sessions last up to eight hours. If you select a
        public collection, an encrypted cookie remembers the username for up to
        eight hours. Spotify connections last until the access token expires,
        usually about an hour, and never longer than eight hours. Spotify
        refresh tokens are discarded. Browser localStorage is not used for
        credentials.
      </p>
      <p>
        The database contains original release years and expiring one-use
        authorization attempt IDs. It does not contain service access tokens,
        refresh tokens, or passwords. Pending authorization cookies and attempt
        IDs expire after ten minutes. Expired attempt IDs are cleaned up during
        authorization processing. Older databases and backups may retain legacy
        year corrections.
      </p>
      <p>
        If you block an album from recommendations, Backspin stores your Discogs
        account ID and the album’s Discogs master or release ID. The preference
        has no expiration and survives disconnecting. Use the recommendation
        button on the album’s Collection card to remove the block.
      </p>
      <h2>Disconnecting and removing access</h2>
      <p>
        Disconnect either service in Settings to clear that service’s connection
        from this browser. The other service stays connected. You can also clear
        Backspin’s cookies in your browser. Disconnecting does not remove a
        permission grant at the provider: revoke it in{" "}
        <a href="https://www.discogs.com/settings/applications">
          Discogs settings
        </a>{" "}
        or{" "}
        <a href="https://www.spotify.com/account/apps/">Spotify’s apps page</a>.
      </p>
      <h2>Other services</h2>
      <p>
        Discogs supplies album artwork, and your browser requests those images
        directly. Your browser requests listening-album thumbnails from Cover
        Art Archive. The hosting provider processes network requests to serve
        Backspin. Backspin does not implement advertising, analytics tracking,
        or a listening-history database. Spotify’s own handling of your data is
        described in its{" "}
        <a href="https://www.spotify.com/legal/privacy-policy/">
          privacy policy
        </a>
        .
      </p>
    </main>
  );
}
