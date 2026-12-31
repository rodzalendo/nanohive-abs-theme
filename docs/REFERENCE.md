# Settings and how it works

## Variables

Only `ABS_UPSTREAM` is required. The rest are what people see on their first visit. They can change it in the
app, and admins can save better defaults from Settings, NanoHive Theme, Server.

| Variable | Default | What it does |
|---|---|---|
| `ABS_UPSTREAM` | *(required)* | Address of your Audiobookshelf |
| `NH_APP_NAME` | *(empty)* | Replaces "audiobookshelf" in the top bar |
| `NH_SHOW_LOGO_TEXT` | `true` | Name next to the logo |
| `NH_LOGO_URL` | *(empty)* | Address of a logo, or `/_nh/logo.png` for one in `/data/nh` |
| `NH_COLORIZE_LOGO` | `false` | Colour the logo with the accent |
| `NH_ACCENT_COLOR` | `#e0c27a` | Any hex colour |
| `NH_BASE_THEME` | `warm` | See the table below |
| `NH_MAIN_FONT` | `Merriweather` | Any font from the settings panel |
| `NH_FONT_SCALE` | `1.0` | Text size |
| `NH_SHOW_HERO_CAROUSEL` | `true` | Big carousel on the home page |
| `NH_CAROUSEL_TIMING` | `15` | Seconds per slide, `0` stops it |
| `NH_SHOW_RECENT_SERIES` | `true` | Recent series on the home page |
| `NH_RECENT_SERIES_COUNT` | `12` | How many of them |
| `NH_CUSTOM_SERIES_CARDS` | `true` | Stacked series covers, `false` for the stock ones |
| `NH_SHOW_RATINGS` | `true` | Ratings and reviews |
| `NH_SOCIAL` | *(empty)* | `false` turns off everything shared between people |
| `NH_FOUC_BG` | `#181512` | Background before the page loads, match it to your base theme |
| `NH_GOODREADS_UPSTREAM` | *(empty)* | Address of the [Goodreads helper](SETUP.md#goodreads-ratings), for example `http://abs-tract:5555/goodreads` |
| `NH_RESOLVER` | *(found by itself)* | DNS servers, only if the helper can't be found by name |
| `NH_PROXY_BUFFER_SIZE` | `16k` | Raise it if single sign-on ends in a 502 |

The container won't start with a broken value, and its log says which one.

| Base theme | `NH_FOUC_BG` | Base theme | `NH_FOUC_BG` |
|---|---|---|---|
| `warm` | `#181512` | `plum` | `#1a1320` |
| `slate` | `#111625` | `crimson` | `#1d1212` |
| `black` | `#080808` | `ocean` | `#0b1618` |
| `navy` | `#0a111a` | `sand` | `#1c1814` |
| `mocha` | `#231c18` | `steel` | `#13171c` |
| `pine` | `#121a15` | `wine` | `#1a1014` |

## How it works

NanoHive is nginx. It passes everything on to Audiobookshelf and adds the theme to the pages on the way back.
It checks which version it's talking to and adds the matching theme. The theme sits on top of Audiobookshelf's own
pages, so a big change there can break something until NanoHive catches up.

## Security

Every request is checked against Audiobookshelf with the login of the person making it, so nobody can rate or
write as someone else. Admin actions are checked the same way. Ratings, reviews, stats and settings need a
login. Your logo, series covers and descriptions, profile photos and the default look don't, because the page needs them
before you log in.

## What's in `/data/nh`

| File | What it holds |
|---|---|
| `ratings.json` | ratings and reviews |
| `prefs.json` | everyone's settings |
| `server-config.json` | defaults saved by an admin |
| `social.json` | what is shared on this server |
| `stats.json`, `progress.json` | shared listening time and progress |
| `queue-<user>.json` | queue |
| `mine-<user>.json` | notes, bookmarks, did not finish, speed per book |
| `reader-<user>.json` | ebook bookmarks, highlights and notes |
| `community.json` | Goodreads scores |
| `editions.json` | versions of a book shown as one |
| `dates.json`, `reports.json` | finished dates and problem reports |
| `collection-art.json`, `series-covers/`, `series-desc/` | collection icons, series covers and descriptions |
| `user-avatars/`, `logo.*` | profile photos and your logo |

## Build it yourself

```bash
docker build -t nanohive-abs-theme .

# with readable theme files inside
docker build --build-arg NH_MINIFY=false -t nanohive-abs-theme .
```

Images are built for amd64 and arm64.
