# Beyond the Frame

A photography exhibition for Shreyansh Kumar Singh. The public exhibition lives at `/`. The private editor and inquiry inbox live at `/studio`. Open the site while signed into the owner’s ChatGPT account.

## Preparing the first exhibition

1. In **Photographs**, choose each AI demo and use **Replace image** to preserve the filmstrip, collection and journal links. Update its title, description, story and crop. The first featured photograph opens the exhibition. Use **Make opening photograph** to change it.
2. In **Collections**, edit the category name, chapter title, layout and introduction. Uncheck **Published** to hide the entire group. Empty groups stay hidden.
3. Edit **Journal** and **Profile**. The initial essays and first-person artist statement are draft copy inspired by the creative brief. Review or replace them before sharing. Enter only the email address and social URLs you want visitors to see.
4. Choose **Save changes** and refresh the exhibition. A stale draft will be refused if another editor window has already saved changes.
5. Read **Inbox** for messages. This is a stored inbox, without email forwarding. Use the sender’s email link to compose a reply. The web page must be refreshed to check for new messages.

The site starts owner-private. Publishing a collection in the editor does not change who can reach the site. Use the hosting access settings separately when ready to invite visitors.

## Curating the experience

**Play exhibition** starts with the current cover. The screening moves through the published collections in studio order. Each frame stays up for about seven seconds. Switching tabs pauses playback. The archive can also play a search result, one collection, or a personal selection.

**In conversation** displays pairs of photographs in the exhibition and journal. In the studio, create a journal entry, enter `Diptych` as its type, select two photographs in viewing order, and write a short note. Publish both images and the entry. The five sample spreads disappear automatically when either of their demo images is hidden or replaced. The monochrome preview is temporary and leaves the files untouched.

**Saved** keeps an ordered list of photo IDs in the visitor’s browser. It stays on that device. **Copy photograph link** links to the individual photograph and does not grant access or include anyone’s bookmarks. Replacing an image gives it a new ID. For uploaded photographs, **Details** opens the print inquiry form with a draft message that visitors can edit. Demo images cannot be ordered.

Use the left and right keys to change frames. In the viewer, press **P** for playback, **S** to save, **H** to hide or show the controls, and **I** for details. **Escape** dismisses the current layer. Open a photo at a specific point to zoom in, then drag to pan.

## Images

Demo photographs are AI-generated. The [prompt record](docs/demo-prompts.md) and [design studies](docs/art-direction.md) are included. Demo assets are served locally in AVIF and WebP with small WebP previews.

For uploads, choose JPEG, PNG, WebP or AVIF files supported by the browser. The editor reads available EXIF camera and exposure fields locally. Location is manual. It exports WebP derivatives at the original pixel dimensions, 1200px and 256px, without embedding the original file metadata. Keep the master files separately. Input limit 45 MB, full-size WebP limit 28 MB, subject to browser canvas limits. A modern browser with WebP export is needed. Removing a photograph detaches it from the catalog. Previously uploaded files remain in private storage.

## Development

Use Node 24 and npm. This is a React and TypeScript application built with Vinext, Cloudflare Workers, D1 and R2. Sites supplies authenticated identity headers. The hosted secret `STUDIO_OWNER` is used only for matching the signed-in owner email. It is never used for public contact. The production editor denies access by default when that secret is absent.

Run `npm ci`, then `npm run build`. On a clean local database, apply the schema once from the project folder.

```powershell
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_sharp_tombstone.sql
npm run dev -- --hostname 127.0.0.1
```

This checkout has already been initialized. Local data and hosted data are separate. The development middleware provides a simulated login only on loopback. Use the sign-in link on the studio screen. Keep the development server on loopback.

The D1 database stores catalog revisions and inquiries. R2 stores image variants. The initial content comes from `lib/seed.ts` until the first save. Later deployments keep the saved catalog. Use `npm run db:generate` after changing the schema, then apply only new migrations. The hosting manifest and starter build scripts are required for Sites.
