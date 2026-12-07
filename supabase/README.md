# Setting up Supabase for Shrimply

You do this once. It takes about two minutes.

## 1. Create the tables (one paste)

1. Open the SQL editor: https://supabase.com/dashboard/project/jvtdtyqzmbrqrnhfdbdt/sql/new
2. Copy everything in `supabase/migrations/0001_init.sql` and paste it in.
3. Click **Run**. You should see "Success. No rows returned".

This creates the worlds, members, adventures, albums and memories tables, a private `photos`
storage bucket, the invite functions, and the row-level security rules that keep each world
private to its two people.

## 2. Check the sign-in settings

In **Authentication**:

- **URL Configuration**: set **Site URL** to `https://shrimply-app.vercel.app`.
- **Sign In / Providers → Email**: keep **Email** on. If you'd rather skip the confirmation
  email while you try it out, turn **Confirm email** off (you can turn it back on later).

## 3. Use it

1. Open the app and **Create an account**.
2. Choose **Start our world**. The home screen shows an **invite code**.
3. Your partner creates their own account, chooses **Join my partner**, and pastes the code.

A world holds exactly two people. After that, memories, adventures, albums and photos are
shared, and changes appear for both of you.

## What's safe to share

The project URL and the publishable key in the app are public by design. Never put the
`service_role` key or the database password in this repository or in chat.
