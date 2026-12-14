export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'sans-serif'],
        sans: ['"DM Sans"', 'sans-serif'],
        outfit: ['"Outfit"', 'sans-serif'],
        space: ['"Space Grotesk"', 'sans-serif'],
      },
      colors: {
        ink: '#14122B',
        violet: '#5B3DF5',
        gold: '#FFB627',
        mist: '#F1EFFA',
        jamDark: '#0A0817',
        jamCard: '#120f26',
        jamAccent: '#7928CA',
        jamPink: '#FF0080',
        jamCyan: '#00DFD8',
      },
    },
  },
  plugins: [],
};
