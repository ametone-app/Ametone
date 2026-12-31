# Ametone Guide

The website is made from these pages, in this order.

## Start

- [Install](install.md): on a phone, a computer or a server.
- [Android App](android.md)
- [Linux App](desktop.md)
- [Your Own Server](server.md)

## Use Ametone

- [Add Music](add-music.md)
- [Play Music](playing.md)
- [Covers and Details](details.md)
- [Change the Look](look.md)
- [Share a Playlist](sharing.md)
- [Study](study.md)
- [Keyboard and TV Remote](keys.md)
- [Plugins](plugins.md)

## Connect

- [Phone to a Server](android-with-server.md)
- [Computer to a Server](desktop-with-server.md)
- [Several Devices](several-devices.md)
- [Without Internet](offline.md)
- [From Outside Your Home](https.md)
- [Cloudflare Tunnel](cloudflare.md)

## Special Servers

- [Plugin-Only Server](plugin-only-server.md): imports with effects, no library.
- [Phone to a Plugin-Only Server](android-with-plugin-only-server.md)
- [API Only](api-only.md): no web page at the server's address.
- [Web Client](web-client.md): the web app on another host.
- [Set Up From Files](setup-from-files.md): no setup card.

## Look Up

- [All Settings](configuration.md)
- [Backups](backup-and-restore.md)
- [Privacy](privacy.md)
- [Write a Plugin](writing-a-plugin.md)

## How a Page Is Written

Written for somebody who has never used Ametone and wants to get one thing done.

- **Title:** what the page or section is about, in plain general words ("Available Plugins"). No stories.
- **Lead:** one or two sentences: what it is, and what you need for it.
- **Something to do** is numbered steps. One action per step, its name in bold with a full stop, then a sentence at most.
- **Something to know** is a list of names: the name in bold with a colon, then one or two short sentences.
- **Paragraphs:** three lines at most, and never two in a row that could be a list. What only explains how Ametone works
  inside is left out.
- **A link** stands in the sentence it belongs to. No list of links at the end: the website adds the way to the next page.
  A list whose names are links in bold is only for choosing one of them.
- **A hint** is a quote that starts in bold (`> **Text.** More.`). One on a page, for what goes wrong when it is missed.
- **Code:** one command or option and its value per line, right when copied. A comment has a line of its own. A line stays
  under 70 characters; long addresses go on lines of their own.
- **A code block** can name its file and the lines to mark: ` ```yaml docker-compose.yml {8,12} `.
- **`<!-- show: name -->`** is where the website shows a picture or something to try. A picture beside steps goes right
  before them.

Say "you", "press" and "song". No dashes between sentences, no words that only praise. Read it aloud once.
