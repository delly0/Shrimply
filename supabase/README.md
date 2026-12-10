# Setting up Supabase for Shrimply

You do this once. It takes about two minutes.

## 1. Create the tables (one paste)

1. Open the SQL editor: https://supabase.com/dashboard/project/jvtdtyqzmbrqrnhfdbdt/sql/new
2. Copy everything in `supabase/migrations/0001_init.sql` and paste it in.
3. Click **Run**. You should see "Success. No rows returned".

This creates the worlds, members, adventures, albums and memories tables, a private `photos`
storage bucket, the invite functions, and the row-level security rules that keep each world
private to its two people.

## 2. Add display names (second paste)

Open the SQL editor again, paste everything in `supabase/migrations/0002_display_names.sql`,
and click **Run**. It's safe to run more than once. This lets each of you choose a name, which
shows on your home screen and on the memories you keep.

## 2b. Let keepsakes be arranged (third paste)

Paste everything in `supabase/migrations/0003_keepsake_placement.sql` and click **Run**. It's
safe to run more than once. This lets either of you drag keepsakes around the terrarium, and
the other sees them move.

## 2c. Terrarium shelves (fourth paste)

Paste everything in `supabase/migrations/0004_terrariums.sql` and click **Run**. It's safe to
run more than once. It puts everything you've kept so far into your first terrarium, and lets
you close a terrarium onto the shelf and choose a colour for each of your shrimp.

## 2d. Hand-drawn keepsakes (fifth paste)

Paste everything in `supabase/migrations/0005_sketches.sql` and click **Run**. It's safe to run
more than once. This lets a memory carry a drawing that stands in the terrarium instead of a
preset.

## 2e. Idea lists (sixth paste)

Paste everything in `supabase/migrations/0006_idea_lists.sql` and click **Run**. It's safe to run
more than once. Everything you've added so far stays as a date idea. This adds the Date ideas,
Watch together and Places lists.

## 2f. Little Notes (seventh paste)

Paste everything in `supabase/migrations/0007_notes.sql` and click **Run**. It's safe to run
more than once. Both of you can read every note, only the writer can take one back, and a note
from your partner stays folded until you open it.

## 2g. Collections (eighth paste)

Paste everything in `supabase/migrations/0008_collections.sql` and click **Run**. It's safe to
run more than once. Both of you can start collections and add to or tidy any of them.

## 2h. Memory links in collections (ninth paste)

Paste everything in `supabase/migrations/0009_collection_memory_links.sql` and click **Run**.
It lets a collection item point at one of your memories. Deleting the memory just unlinks the
item. If you ever re-run 0008, run 0009 again after it.

## 3. Check the sign-in settings

In **Authentication**:

- **URL Configuration**: set **Site URL** to `https://shrimply-app.vercel.app`, and add it under
  **Redirect URLs** too. "Forgot your password?" emails a link that returns there.
- **Sign In / Providers → Email**: keep **Email** on. If you'd rather skip the confirmation
  email while you try it out, turn **Confirm email** off (you can turn it back on later).

> Supabase's built-in email sender is rate-limited and may only deliver to addresses on your
> own team. If a reset or confirmation email never arrives for your partner, set up custom
> SMTP under **Authentication → Emails**.

## 4. Use it

1. Open the app and **Create an account**.
2. Choose **Start our world** and pick the name you want to be called. The home screen shows an **invite code**.
3. Your partner creates their own account, chooses **Join my partner**, pastes the code, and picks their name.

A world holds exactly two people. After that, memories, adventures, albums and photos are
shared, and changes appear for both of you.

## What's safe to share

The project URL and the publishable key in the app are public by design. Never put the
`service_role` key or the database password in this repository or in chat.
