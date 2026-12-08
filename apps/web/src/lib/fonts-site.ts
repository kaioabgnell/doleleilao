/**
 * Fontes do site (D-50): Host Grotesk + JetBrains Mono, as mesmas do site institucional. Usadas na
 * tela de entrada (D-53) e na página Ao vivo (D-72). Ficam fora de `fonts.ts` para só serem baixadas
 * nas telas que importam este módulo.
 */
import { Host_Grotesk, JetBrains_Mono } from "next/font/google";

const hostGrotesk = Host_Grotesk({ subsets: ["latin"], variable: "--font-host-grotesk", display: "swap" });

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const siteFontVariables = `${hostGrotesk.variable} ${jetbrainsMono.variable}`;
