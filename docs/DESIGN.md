# Binged Design System ("Afterglow")

Binged uses a dark-first visual system designed to keep interface chrome quiet so movie and series posters carry the colour.

## Colour Tokens

Defined in `tailwind.config.ts`:

| Token | Hex | Usage |
| --- | --- | --- |
| `bg` | `#0F0D24` | Page background, text on `pink` / `teal` fills |
| `surface` | `#1C1940` | Cards, sheets, sidebar |
| `surface-2` | `#262257` | Inputs, hover states, secondary surfaces |
| `border` | `#3A3580` | 1px hairlines and dividers |
| `text` | `#F4F2FF` | Primary text |
| `muted` | `#A9A4D6` | Secondary text, labels, metadata |
| `pink` | `#FF5C7A` | Single primary action per view, ratings, active nav |
| `teal` | `#3EE0C4` | Stats, data highlights, success states, focus rings |

## Typography

- **Headings & Numbers:** `Bricolage Grotesque` (weights 500, 700)
- **Body & UI:** `DM Sans` (weights 400, 500)
- **Scale:** `12px` (`xs`), `14px` (`sm`), `16px` (`base`), `20px` (`lg`), `28px` (`xl`), `40px` (`2xl`)

## Shape & Spacing

- **Buttons:** `4px` radius (`rounded-btn`), `40px` height on desktop, `44px` minimum on touch
- **Posters:** `8px` radius (`rounded-poster`), fixed `2:3` aspect ratio
- **Cards & Modals:** `12px` radius (`rounded-card`)
- **Chips:** Full pill (`rounded-full`)
- **Gutters:** `16px` on mobile, `32px` on desktop, max content width `1100px`

## Anti-Template Rules

1. **Dark-first only:** No light mode in v1.
2. **No decorative gradients or glassmorphism:** No purple-to-blue hero gradients, no blur/glow shadows, and no emoji used as UI icons.
3. **Quiet chrome:** Posters carry the colour. Pink is reserved for one primary action per view and ratings; teal is reserved for numbers, stats, success states, and focus rings.
4. **No nested cards:** Use hairlines (`border`) and spacing instead of cards inside cards.
5. **Complete states:** Every screen has a loading skeleton, empty state, and error state.
6. **Purposeful motion:** `150–250ms` `ease-out` transitions; `prefers-reduced-motion` disables animations and smooth scrolling.
