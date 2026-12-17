import { IconeAlerta, IconeCritico } from "./icones.tsx";

export default function Situacao({ estoque, minimo }: { estoque: number; minimo: number }) {
  if (estoque === 0) return <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-critico-texto"><IconeCritico /> Zerado</span>;
  if (estoque <= minimo) return <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-alerta-texto"><span className="text-alerta"><IconeAlerta /></span> Repor</span>;
  return <span className="text-[12px] text-tinta-2">Ok</span>;
}
