// Tailwind pelo PostCSS: o mesmo caminho no Turbopack (desenvolvimento e CI) e no webpack
// (build da Hostinger, onde o Turbopack não roda; infra/hostinger/README.md).
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
