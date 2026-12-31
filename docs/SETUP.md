# Setup guide

[Docker Compose](#docker-compose) · [TrueNAS](#truenas-scale) · [Unraid and Portainer](#unraid-and-portainer) ·
[Reverse proxy](#reverse-proxy-https-and-sso) · [Updating](#updating) · [Phone app](#install-it-on-your-phone) ·
[Goodreads ratings](#goodreads-ratings) · [Bring your ratings](#bring-your-ratings-with-you) ·
[Sharing](#what-people-on-your-server-can-see) · [Problems](#problems)

## Docker Compose

Add this next to Audiobookshelf, then open port 8080:

```yaml
services:
  abs-theme:
    image: ghcr.io/rodzalendo/nanohive-abs-theme:latest
    restart: unless-stopped
    ports:
      - "8080:80"
    environment:
      ABS_UPSTREAM: "http://audiobookshelf:80"   # name and port of your Audiobookshelf
    volumes:
      - nh_theme_data:/data/nh                   # keep this, your ratings and settings live here

volumes:
  nh_theme_data:
```

A full example is in [docker-compose.example.yml](../docker-compose.example.yml).

People already use the old port? Give Audiobookshelf another one and let NanoHive take its place.

## TrueNAS SCALE

Apps, Discover, Custom App, Install via YAML:

```yaml
services:
  abs-theme:
    image: ghcr.io/rodzalendo/nanohive-abs-theme:latest
    restart: unless-stopped
    ports:
      - "30081:80"                                 # any free port
    environment:
      ABS_UPSTREAM: "http://<truenas-ip>:30013"    # web port of your Audiobookshelf app
    volumes:
      - /mnt/tank/apps/nanohive:/data/nh
```

Use the IP of the machine. `localhost` and container names don't work here, because catalog apps sit on
networks a custom app can't see.

## Unraid and Portainer

Add a container with the image, port, volume and `ABS_UPSTREAM` from above. Icon address:

`https://raw.githubusercontent.com/rodzalendo/nanohive-abs-theme/main/docs/nanohive-logo.png`

## Reverse proxy, https and SSO

Point your proxy or tunnel at NanoHive instead of Audiobookshelf, that's all. Websockets and single
sign-on (OIDC) pass straight through.

## Updating

```bash
docker compose pull && docker compose up -d
```

Then press Ctrl+R once in the browser.

**From Audiobookshelf 2.x to 3.x:** update NanoHive first, make a backup in Audiobookshelf, then update
Audiobookshelf. Tested by updating a 2.36 server to 3.0.1 with an old NanoHive on it: accounts, progress,
ratings, reviews, colours and goals were all still there.

If you did it the other way around, you'll see plain Audiobookshelf until NanoHive is on 3.0 or newer.

## Install it on your phone

*Audiobookshelf 3 only.* Open your server in Chrome, tap your account picture, then **Install app**. It
needs https, so use your domain and not a local IP address.

## Goodreads ratings

Shows what Goodreads readers think on every book page, and lets you sort and filter by it. It needs one
more small container that looks up the numbers. No account and no API key.

1. Add it next to NanoHive, under `services:`

   ```yaml
     abs-tract:
       image: ghcr.io/rodzalendo/abs-tract-ratings:latest
       restart: unless-stopped
       expose:
         - "5555"
   ```

2. Run `docker compose up -d` and open Settings, NanoHive Theme, Server, Goodreads ratings. It finds the
   container by itself. If not, paste its address there or set `NH_GOODREADS_UPSTREAM`.

3. Book pages fill in as people browse. To do a whole library at once, tick it and press **Scan for
   ratings**. You can close the tab, it carries on.

Wrong book? The small **?** next to a score shows the match, and admins can change it there. **Refresh
numbers** updates the scores you already have, by hand or every month.

The container is [abs-tract](https://github.com/ahobsonsayers/abs-tract) (MIT) with a small addition for
ratings. Already using abs-tract for metadata? Swap the image, it does both.

## Bring your ratings with you

Settings, NanoHive Theme, Ratings & sharing.

| From | How |
|---|---|
| Goodreads | My Books, Import and export |
| StoryGraph | Manage Your Data, Export |
| Hardcover | paste your API key, or Account, Exports |

You see every match before anything is saved. It works the other way too: download a file for Goodreads or
StoryGraph, or let Hardcover update by itself.

## What people on your server can see

- **Listening time** is shared by default, the ranking needs it
- **Book titles** are not shared until an admin turns it on
- Everyone can switch their own sharing off
- `NH_SOCIAL=false` turns all of it off for good

Profile photos, series covers and your logo load before login, so anyone who can reach your server can
see them.

## Problems

**It looks like plain Audiobookshelf.** Ctrl+R first. Still plain? Update NanoHive, Audiobookshelf 3 needs
NanoHive 3.0 or newer.

**502 when logging in with single sign-on.** Set `NH_PROXY_BUFFER_SIZE` to `32k`. Happens to people with
many groups.

**Ratings are gone after an update.** The `/data/nh` volume was missing. Add it so it can't happen again.

**Start over with your own settings.** Clear the site's data in your browser, or run this in its console:

```js
Object.keys(localStorage).filter(k => k.startsWith('nh-settings')).forEach(k => localStorage.removeItem(k));
location.reload();
```
