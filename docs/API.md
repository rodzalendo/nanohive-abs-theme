# Reading NanoHive ratings from another app

NanoHive keeps its own data next to Audiobookshelf: every user's star ratings and
short reviews, and the Goodreads score of each book. If you build an Audiobookshelf
app, you can read (and write) these with the same login your app already uses.

## Where it lives

The endpoints live on the NanoHive address, the one people open in a browser
(for example `http://server:13378`). They don't exist on a plain Audiobookshelf
address. If a user points your app straight at Audiobookshelf, NanoHive's
endpoints answer 404, and your app should simply hide the feature.

## Login

Send the Audiobookshelf token your app already has:

```
Authorization: Bearer <accessToken>
```

NanoHive checks it against Audiobookshelf (`/api/me`) on every call, so a user
can only rate as themselves. No token, or an expired one, gets `401`.

## Is this a NanoHive server?

```
GET /_nh/api/ratings?item=<libraryItemId>
```

`200` with JSON means yes. `404` means no NanoHive here.

## Star ratings

```
GET /_nh/api/ratings?item=<libraryItemId>     one book
GET /_nh/api/ratings                          every rated book on the server
```

```json
{ "v": 1, "items": {
    "<libraryItemId>": {
      "<userId>": { "user": "anna", "stars": 4.5, "review": "Loved it.", "ts": 1753167600000 }
    } } }
```

- `stars` goes from 0.25 to 5 in quarter steps.
- `ts` is when it was last changed (milliseconds).
- A whole series can be rated too: its key is `series:<seriesId>`.
- Privacy: people can hide their name (then `user` is `""`) or keep their ratings
  to themselves (then they're left out). Your own ratings always come back in full.

To rate, change or remove a rating (always as the logged-in user):

```
POST /_nh/api/ratings
Content-Type: application/json

{ "itemId": "<libraryItemId>", "stars": 4.5, "review": "Optional, up to 1500 characters" }
```

`"stars": 0` removes the rating. The answer is that book's ratings after the change,
in the same shape as above. A bad value gets `400` with a short `error` text.

## Goodreads score

Only there when the server admin has switched on Goodreads ratings.

```
GET /_nh/api/community?item=<libraryItemId>
```

```json
{ "v": 1, "items": {
    "<libraryItemId>": { "r": 4.05, "n": 134145, "url": "https://www.goodreads.com/book/show/43587154",
                         "title": "Jade City (The Green Bone Saga, #1)", "by": "Fonda Lee" } } }
```

`r` is the Goodreads average and `n` how many people rated it. No entry, or one
with `"miss": 1`, means there's no Goodreads score for that book.

Questions or ideas: open an issue on GitHub.
