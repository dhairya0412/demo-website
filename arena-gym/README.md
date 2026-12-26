# Arena Ultimate Fitness website

One page, no build step. Everything is in `index.html` and `assets/`.

## Change details (CONFIG)

Open `index.html` and search for `const CONFIG`. Edit only between the quotes. A value left as `''` is hidden.

| Setting | What it does |
|---|---|
| `sunday` | `'closed'` (current) or `'open'`. Changes the hero, hours, open/closed status, late-hours section, Sunday question and footer. `'open'` also adds Sunday to the Google data. |
| `rating`, `reviews` | Google rating and count. Update by hand. |
| `trainers` | `photo`, `experience`, `speciality`, `certificates` |
| `plans` | Fill `price`, for example `'₹1,500'`. Plans with a price show, and the "Ask for current fees" panel goes away. |
| `gallery` | List of photos, see below |
| `messages` | WhatsApp text for each button |

**Gym starts opening on Sunday?** Set `sunday: 'open'`. The hero then reads "Open 6 AM to midnight, every day."

**Changing the phone number, address or opening hours?** These are also written in the page itself. Search `index.html` for the old value and replace every copy (the number also appears as `916300779839`).

## Add photos

1. Save photos as JPG, about 1200px wide and under 300 KB, in `assets/gallery/`.
2. Add a line for each in CONFIG:

```js
gallery: [
  { src: 'assets/gallery/dumbbells.jpg', alt: 'Dumbbell rack by the mirror' },
  { src: 'assets/gallery/steam.jpg', alt: 'Steam bath' },
  { src: 'assets/gallery/entrance.jpg', alt: 'Gym entrance' }
],
```

The gallery shows once there are 3 photos. For trainers, save a portrait photo and set `photo: 'assets/rahul.jpg'`.

## The animations

| Moment | What moves it |
|---|---|
| Doors open, lights come on, the steel man lifts, one word per rep | Scrolling |
| "Late shift?" with pieces of the real gym photo flying past | Scrolling |
| Gym floor numbers light up | Scrolling, or tapping a number |
| Dumbbell | Scrolling, or dragging it |
| Trainer cards swing in, cards glow | Scrolling, touch or mouse |

- **Change the four words:** search `index.html` for `class="roll"` and change them there, and in the line just above it (screen readers use that one). Keep each word to 11 letters or fewer.
- **The room and the man are a 3D drawing**, not a photo of the gym. The pictures are in `assets/scene/`: `land` for wide screens, `port` for phones, `bell` for the dumbbell.
- **Turned off automatically** for people who ask their phone for less motion, or who use data saver. They see one still picture and all four words.

## See it on your computer

Double-click `index.html`.

## Put it online

- **Vercel:** this repository is linked to `demo-website-ten-beryl.vercel.app`. Once this folder is on the main branch, the page should be at `/arena-gym/`.
- **Netlify:** drag the `arena-gym` folder onto app.netlify.com/drop.

**If the address is different**, search `index.html` for `https://demo-website-ten-beryl.vercel.app/arena-gym/` and replace every copy. Without this, the picture will not show when the link is shared on WhatsApp.

After it is live, add the address to the gym's Google Business Profile as the website.
