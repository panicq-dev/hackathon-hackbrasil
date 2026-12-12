type Props = {
  habilidadesBncc?: string[];
  preRequisitos?: string[];
};

/** Códigos BNCC da dificuldade e o que revisar antes dela (pré-requisitos curriculares). */
export default function CurriculoCausa({ habilidadesBncc, preRequisitos }: Props) {
  if (!habilidadesBncc?.length && !preRequisitos?.length) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] font-semibold text-[#4A6B85]">
      {habilidadesBncc?.map((codigo) => (
        <span
          key={codigo}
          title={`Habilidade ${codigo} da BNCC`}
          className="rounded-full border border-[#0A2E4A]/20 bg-white px-1.5 py-0.5 font-mono font-bold text-[#14507F]"
        >
          {codigo}
        </span>
      ))}
      {preRequisitos?.length ? <span>Depende de: {preRequisitos.join(", ")}</span> : null}
    </div>
  );
}
