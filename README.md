<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/logo-gold.png">
    <img src="docs/nanohive-logo.png" width="96" alt="NanoHive">
  </picture>
</p>

<h1 align="center">NanoHive for Audiobookshelf</h1>

<p align="center">
  A new look and a pile of missing features for <a href="https://github.com/audiobookshelf/audiobookshelf">Audiobookshelf</a>.<br>
  One small container in front of your server, and everyone who opens it gets the upgrade.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Audiobookshelf-3.x%20and%202.x-e0c27a?style=flat-square" alt="Works with Audiobookshelf 3.x and 2.x">
  <a href="https://github.com/rodzalendo/nanohive-abs-theme/releases"><img src="https://img.shields.io/github/v/release/rodzalendo/nanohive-abs-theme?style=flat-square&color=5b8a62" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4f728c?style=flat-square" alt="MIT license"></a>
</p>

<picture><source type="image/avif" srcset="docs/media/hero.avif"><img src="docs/media/hero.jpg" alt="NanoHive home page, then the same library in different colours"></picture>

> [!IMPORTANT]
> **It's safe to update to Audiobookshelf 3.** The same NanoHive image works with 2.x and 3.x and
> picks the right theme by itself. Ratings, reviews, colours, goals and progress all carry over.
>
> 1. Update NanoHive: `docker compose pull && docker compose up -d`
> 2. Make a backup in Audiobookshelf, then update it
> 3. Press Ctrl+R once in the browser
>
> Updated Audiobookshelf first and it looks plain? Nothing is lost, your NanoHive is just too old.
> Do step 1.

## Try it

```bash
docker run -d \
  -p 8080:80 \
  -v nh_theme_data:/data/nh \
  -e ABS_UPSTREAM=http://your-abs-host:80 \
  ghcr.io/rodzalendo/nanohive-abs-theme:latest
```

Open port 8080 instead of Audiobookshelf and log in as usual. Don't like it? Remove the container and
you're back to stock. Nothing gets installed into Audiobookshelf itself.

Compose, TrueNAS, Unraid and reverse proxies: [setup guide](docs/SETUP.md).

## Make it yours

30 colours or any of your own, 12 base themes, light and dark, 27 fonts, 8 icon sets. Everyone picks
their own look and it follows their account. Admins can set one for the whole server.

<picture><source type="image/avif" srcset="docs/media/customize.avif"><img src="docs/media/customize.jpg" alt="Changing colours, fonts and icons"></picture>

## Search everything at once

One search box for all your libraries: books, series, authors, narrators and podcast episodes.
Filters stack too: genre, author, narrator, rating, "not finished" and more.

<picture><source type="image/avif" srcset="docs/media/search.avif"><img src="docs/media/search.jpg" alt="Searching all libraries"></picture>

## A queue and a proper player

Line up books and podcast episodes from any library and drag them into order. The queue lives on your
server, so you can start on the computer and carry on from your phone. The player remembers the speed for
each book, steps back a few seconds when you resume, and has bookmarks with notes.

<picture><source type="image/avif" srcset="docs/media/queue.avif"><img src="docs/media/queue.jpg" alt="Adding a book to the queue and reordering it"></picture>

## Series and books that look the part

Series get their own cover, page and rating. Book pages take their colours from the cover.

| | |
|:--:|:--:|
| ![Series page](docs/media/series.jpg) | ![Book page](docs/media/book.jpg) |
| ![Full screen player](docs/media/player.jpg) | ![Ebook reader](docs/media/reader.jpg) |

The ebook reader has one page, two pages or scrolling, highlights, notes, and fonts made for
easier reading.

## Stats and a ranking

Streaks, a yearly book goal, favourite authors and narrators, a Year in Review, and a server ranking
to settle who really listens the most.

<picture><source type="image/avif" srcset="docs/media/stats.avif"><img src="docs/media/stats.jpg" alt="Listening stats"></picture>

![Server ranking](docs/media/ranking.jpg)

## Better with other people

Rate and review books for everyone on your server, and see who else is reading the same thing. Nobody's
book titles are shared unless the admin allows it, and each person can switch their own sharing off.

| | |
|:--:|:--:|
| ![Ratings and reviews](docs/media/reviews.jpg) | ![Who else is reading a book](docs/media/who.jpg) |

- Bring your ratings from Goodreads, StoryGraph or Hardcover, or send them back
- Show Goodreads scores next to your own ([needs one more small container](docs/SETUP.md#goodreads-ratings))

## On your phone

Works in the browser, or tap **Install app** in Chrome to put it on your home screen (needs https).

![Home, book page, player and queue on a phone](docs/media/phones.jpg)

## And the small stuff

- Up next: the next book in every series you're reading
- "Did not finish" as its own mark, and notes on any book
- Several versions of a book shown as one, and a check for duplicates
- Books stuck at 99% can be marked finished in one tap
- Collections with icons, proper author and narrator pages
- Server stats, user photos, your own logo and problem reports for admins
- 40 languages

**Still on Audiobookshelf 2.x?** You get the look, search, filters, ratings, stats, ranking and admin tools.
The queue, the new player, the phone app, light mode, icon sets, the book goal, notes and the new reader
need version 3.

## Questions

<details>
<summary><b>Does it change my Audiobookshelf?</b></summary>

No. It sits in front of it and adds the theme to the pages on the way to your browser. What NanoHive
stores (ratings, settings, pictures) is in its own `/data/nh` folder, so keep that volume.
</details>

<details>
<summary><b>Do the Audiobookshelf phone apps still work?</b></summary>

Yes, you can point them at the same address. They just keep their own look.
</details>

<details>
<summary><b>Does it work behind my reverse proxy, with https and single sign-on?</b></summary>

Yes, OIDC included. Point your proxy at NanoHive instead of Audiobookshelf.
</details>

<details>
<summary><b>Something looks off after an update</b></summary>

Ctrl+R first. Still wrong? [Open an issue](https://github.com/rodzalendo/nanohive-abs-theme/issues) with your
Audiobookshelf version and a screenshot.
</details>

More: [setup guide](docs/SETUP.md) · [all settings and how it works](docs/REFERENCE.md) ·
[ratings API for app makers](docs/API.md)

## License

MIT, see [LICENSE](LICENSE). Fonts are under the SIL Open Font License
([list](theme3/fonts/LICENSES.txt)), icons come from several free sets ([list](theme3/icons/LICENSES.txt)).
Not affiliated with the Audiobookshelf project.
