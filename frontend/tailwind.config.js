/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        'xs': '320px',
        'sm': '640px',
        'md': '768px',
        'lg': '1024px',
        'xl': '1280px',
        '2xl': '1536px',
      },
      colors: {
        brand: {
          DEFAULT: '#0F766E',
          hover: '#0D9488',
          soft: '#E7F4F1',
          ink: '#115E59',
          hero: '#0E2A27',
          'hero-mid': '#17403C',
        },
        accent: {
          DEFAULT: '#7C4F24',
          hover: '#654019',
          soft: '#F6EEE4',
          ink: '#7C4F24',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#FBF7F1',
          sidebar: '#F4EEE5',
          border: '#E5DCCD',
        },
        ink: {
          DEFAULT: '#2A1F17',
          muted: '#7D6B5D',
          subtle: '#A8998A',
        },
        // Legacy aliases → Lab QA cool
        linear: {
          bg:           '#FBF7F1',
          surface:      '#FFFFFF',
          sidebar:      '#F4EEE5',
          border:       '#E5DCCD',
          accent:       '#0F766E',
          'accent-hover': '#0D9488',
          text:         '#2A1F17',
          muted:        '#7D6B5D',
          subtle:       '#A8998A',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'DM Sans', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      animation: {
        'fade-in':  'fadeIn 0.35s ease-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'hero-in':  'heroIn 0.55s ease-out',
      },
      keyframes: {
        fadeIn: {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        heroIn: {
          from: { opacity: '0', transform: 'translateY(18px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
