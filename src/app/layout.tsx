import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Estoque · Empório Serra Azul (demo)", template: "%s · Estoque (demo)" },
  description: "Demonstração de sistema de controle de estoque com painel de indicadores. Empresa fictícia.",
};

export default function Raiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
