# trotzdem-opspile

opspile as a plugin for [Trotzdem](https://github.com/benpeter/trotzdem-app). Threads you are in that wait for us become tasks in your inbox, with a link to the thread. A task you haven't changed goes again when the thread is
resolved or waits for someone else. When someone writes again, there is a new one.

It only reads: `whoami` and `list_threads` are the only tools it calls. The sign-in itself allows more, since opspile has one scope for everything.

## Add it

1. In Trotzdem, open the settings (`⌘,`), go to Plugins and press `⏎` on "Add a plugin from GitHub".
2. Type `benpeter/trotzdem-opspile`. The repository is private, so Trotzdem needs a GitHub account that can read it, under GitHub in the settings.
3. Read what it may do, then press `⏎`.
4. Press `⏎` on "Sign in". The browser opens opspile.
5. Under Customers, say what each one means for you, such as `+example #a/work`.

## Settings

- Only from these teams. None ticked means all of yours.
- Threads you posted in or are mentioned in, or only those you are mentioned in.
- Automated alerts, off at first.
- What each customer and each urgency means for a task. Critical starts as `!1`, high as `!2`.
- Critical ones into the top 3, if you also let the plugin put tasks there.

Threads without a link of their own make no task. How plugins work is in [Trotzdem's docs](https://github.com/benpeter/trotzdem-app/blob/main/docs/plugins.md).
