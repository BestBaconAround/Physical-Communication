# Setup

Four one-time steps. Steps 1 and 2 are on GitHub, steps 3 and 4 are in Supabase.

## 1. Make the repository public

GitHub Pages is free for public repositories. (A private repo needs a paid GitHub plan.)

GitHub > this repository > **Settings** > scroll to **Danger Zone** > **Change visibility** > **Make public** > confirm.

The site is unlisted: it isn't linked anywhere and asks search engines not to index it.

## 2. Turn on GitHub Pages

**Settings** > **Pages** (left sidebar) > under **Build and deployment**, set **Source** to **GitHub Actions**.

After the pull request is merged into `main`, the **Actions** tab shows a "Deploy site to GitHub Pages" run. When it turns green (about a minute), the site is live at:

https://bestbaconaround.github.io/Physical-Communication/

If the run went before Pages was turned on, open **Actions** > **Deploy site to GitHub Pages** > **Run workflow**.

## 3. Create the progress tables

Supabase > **SQL Editor** > **New query** > paste all of `supabase/schema.sql` > **Run**.

It's safe to run again: it only adds what's missing. Run it again after updates that add tables, such as the `user_items` table that syncs your daily review schedule, drill scores and mission notes. Until it's there, those stay on the device you used.

## 4. Tell Supabase where the site lives

Without this, sign-in emails link to `localhost` and won't work.

Supabase > **Authentication** > **URL Configuration**:

- **Site URL:** `https://bestbaconaround.github.io/Physical-Communication/`
- **Redirect URLs** > **Add URL:** `https://bestbaconaround.github.io/Physical-Communication/**`

Also check **Authentication** > **Sign In / Providers** > **Email** is enabled.

### Optional: sign in with a code on your phone

Phone mail apps sometimes open links in their own browser. The site already handles that, but you can also add a 6-digit code to the email so you can type it instead:

**Authentication** > **Emails** > **Magic Link** template > add a line such as `Or enter this code: {{ .Token }}` > **Save**.

### Optional: lock sign-ups after you join

Once you've signed in once, you can stop anyone else creating an account:
**Authentication** > **Sign In / Providers** > turn off **Allow new users to sign up**.

## Keys

`js/config.js` holds the Supabase Project URL and the **publishable** key. Both are meant to be public; the database rules in `schema.sql` keep each person's progress private. Never put the **secret** or **service_role** key in this repository.
