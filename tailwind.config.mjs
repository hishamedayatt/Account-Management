const semanticColors = Object.fromEntries(
  ['bg', 'surface', 'surface2', 'ink', 'muted', 'line', 'accent', 'onaccent', 'crit', 'warn', 'ok', 'info', 'guar']
    .map((name) => [name, `rgb(var(--${name}) / <alpha-value>)`]),
);

export default {
  content: ['./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: semanticColors,
      opacity: { 8: '0.08', 12: '0.12' },
      fontFamily: {
        display: ['Almarai', 'Tahoma', 'system-ui', 'sans-serif'],
      },
    },
  },
};
