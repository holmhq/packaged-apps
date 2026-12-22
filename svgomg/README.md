# SVGOMG for Holm

Make SVG files smaller, and see the result as you change the settings. Everything runs in your browser.

- Upstream: SVGOMG v1.16.0, https://github.com/jakearchibald/svgomg at `436ceb67086cefa7f33676ff08a487a702d05307`
- Licence: MIT (see LICENSE)
- What Holm's package changes: Upstream source is not edited. After its own build, the package takes out Google Analytics, the forced jump to HTTPS and the link to upstream's preview picture, ties the offline copy to the package's version, and adds a content security policy that lets the preview show but blocks other servers.

An independent package, not made or endorsed by the SVGOMG project.
