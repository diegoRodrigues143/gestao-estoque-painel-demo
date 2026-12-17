"use client";
// Botão de ação destrutiva com confirmação.
export default function BotaoConfirmar({ mensagem, children, className }: { mensagem: string; children: React.ReactNode; className?: string }) {
  return (
    <button className={className} onClick={(e) => { if (!confirm(mensagem)) e.preventDefault(); }}>{children}</button>
  );
}
