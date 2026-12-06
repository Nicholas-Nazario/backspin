export function ArtworkCredits({
  standalone = false,
}: {
  standalone?: boolean;
}) {
  const Title = standalone ? "h1" : "h2";
  const Heading = standalone ? "h2" : "h3";
  return (
    <>
      <Title>Artwork credits</Title>
      <Heading>The listening nook</Heading>
      <p>
        AI-generated SVG illustration created with Codex for Backspin. The
        window, turntable, record cabinet, plants and coffee were developed for
        this app; no shortlisted third-party scene assets were reused or traced.
      </p>
      <p>
        <a href="/listening-room/source.svg" target="_blank" rel="noopener">
          Editable illustration source
        </a>{" "}
        · <a href="/listening-room/LICENSE.txt">MIT License</a>. The app
        presentation separates the album jacket and text from the illustration
        and simplifies the scene on small screens.
      </p>
      <Heading>Typography</Heading>
      <p>
        <a href="https://github.com/google/fonts/tree/main/ofl/fredoka">
          Fredoka
        </a>{" "}
        by Milena Brandão and Hafontia; copyright The Fredoka Project Authors.
        Self-hosted, unmodified.{" "}
        <a href="/fonts/fredoka-OFL.txt">SIL OFL 1.1</a>.
      </p>
      <p>
        <a href="https://github.com/google/fonts/tree/main/ofl/nunitosans">
          Nunito Sans
        </a>{" "}
        by Vernon Adams, Jacques Le Bailly, Manvel Shmavonyan and Alexei
        Vanyashin; copyright The Nunito Sans Project Authors. Self-hosted,
        unmodified. <a href="/fonts/nunito-sans-OFL.txt">SIL OFL 1.1</a>.
      </p>
      <Heading>Icons and album artwork</Heading>
      <p>
        <a href="https://github.com/phosphor-icons/react">Phosphor Icons</a>,
        copyright Phosphor Icons, MIT License. Album images and catalog data are
        provided by Discogs and remain credited to their respective owners. They
        are not included in the scene illustration’s license.
      </p>
    </>
  );
}
