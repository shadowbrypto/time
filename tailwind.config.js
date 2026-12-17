/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: ['./src/**/*.{js,jsx}', './index.html'],
  theme: {
    extend: {
      // One timing for every `transition-*` class: FADE and ARRIVAL in
      // src/components/motion.js.
      transitionDuration: { DEFAULT: "160ms" },
      transitionTimingFunction: { DEFAULT: "cubic-bezier(0.25, 0.8, 0.25, 1)" },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Text"',
          '"Segoe UI"',
          "Roboto",
          '"Helvetica Neue"',
          "Arial",
          "sans-serif",
        ],
      },
      colors: {
        surface: "hsl(var(--surface))",
        // What the dithered pictures are drawn in (the map, the globe, a
        // section's tick): the theme's own colour, not plain black or white.
        dither: "hsl(var(--dither))",
        // Your own place on the globe: vermilion in every theme, the opposite
        // of petrol, so it stands clear of the dither around it.
        place: "hsl(var(--place))",
        // The fill of whatever is selected (the page you are on, the chosen side
        // of a switch) and of tooltips; hovers and presses are tints of it.
        ink: {
          DEFAULT: "hsl(var(--ink))",
          foreground: "hsl(var(--ink-foreground))",
        },
        now: {
          DEFAULT: "hsl(var(--now))",
          text: "hsl(var(--now-text))",
          foreground: "hsl(var(--now-foreground))",
        },
        positive: {
          DEFAULT: "hsl(var(--positive))",
          text: "hsl(var(--positive-text))",
        },
        day: {
          DEFAULT: "hsl(var(--day))",
          foreground: "hsl(var(--day-foreground))",
          muted: "hsl(var(--day-muted))",
        },
        night: {
          DEFAULT: "hsl(var(--night))",
          foreground: "hsl(var(--night-foreground))",
          muted: "hsl(var(--night-muted))",
        },
        "tile-line": "hsl(var(--tile-line))",
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [],
}